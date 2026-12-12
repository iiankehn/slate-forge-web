import {nativePageMargin} from './page-margins.mjs';
import {paperFromDimensions,paperDimensions} from './paper-sizes.mjs';
import {isPageNumberStyle} from './page-numbering.mjs';
import {sectionAttrs,importedFurniture,importedGeometry,importedNumbering,nativePageStart} from './sections.mjs';
import {normalizeLayout} from './document-model.mjs';
const W='http://schemas.openxmlformats.org/wordprocessingml/2006/main',R='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const child=(n,name)=>[...(n?.children||[])].find(c=>c.namespaceURI===W&&c.localName===name),attr=(n,name)=>n?.getAttributeNS(W,name)||'',all=(n,name)=>[...(n?.getElementsByTagNameNS(W,name)||[])],on=n=>!!n&&!['false','0','off'].includes(attr(n,'val'));
// Only infer a percentage when the physical extent identifies an authored
// integer width to within half a twip. Do not pair pictures by media ID or order.
function continuousPictureDesign(p,columnEMU){
 const props=child(p,'pPr'),drawing=all(p,'drawing');
 const nativeAlignment=attr(child(props,'jc'),'val');
 const alignment=({start:'left',end:'right'})[nativeAlignment]??nativeAlignment;
 if(p.localName!=='p'||drawing.length!==1||drawing[0].parentElement?.parentElement!==p||
    all(p,'t').some(t=>t.textContent.trim())||child(props,'numPr')||on(child(props,'bidi'))||
    !['','left','center','right'].includes(alignment))return;
 const wp='http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing';
 const inline=drawing[0].firstElementChild;
 if(inline?.namespaceURI!==wp||inline.localName!=='inline')return;
 const extent=inline.getElementsByTagNameNS(wp,'extent')[0],cx=Number(extent?.getAttribute('cx'));
 const percent=Math.round(cx*100/columnEMU);
 if(Number.isSafeInteger(cx)&&percent>=15&&percent<100&&
    Math.abs(cx-Math.round(columnEMU*percent/100))<=317)return {percent,alignment:['center','right'].includes(alignment)?alignment:'left'};
}
// A temporary marker travels through Mammoth's existing paragraph transform.
// It is allocated from unused style IDs and removed before any HTML is returned.
export function prepareWordSections(xml,files,Parser,warnings=[],hasHistory=false){
 const body=child(xml.documentElement,'body'),sections=all(body,'sectPr');if(!body||!sections.length)return null;
 const fallback=message=>{warnings.push('DOCX sections use the document fallback: '+message);return null};
 if(sections.length>100)throw Error('DOCX exceeds 100 sections.');
 if(sections.some(s=>s.parentElement!==body&&!(s.parentElement?.localName==='pPr'&&s.parentElement.parentElement?.parentElement===body)))return fallback('nested or historical section assignments are unsupported.');

 let settings=null;if(files['word/settings.xml']){settings=new Parser().parseFromString(new TextDecoder().decode(files['word/settings.xml']),'application/xml');if(settings.doctype||settings.querySelector('parsererror'))throw Error('Invalid DOCX settings XML.');}
 const sequential=on(all(settings,'noColumnBalance')[0]);
 let relationships=null;if(files['word/_rels/document.xml.rels'])relationships=new Parser().parseFromString(new TextDecoder().decode(files['word/_rels/document.xml.rels']),'application/xml');
 const inherited={header:{text:'',numbers:false},footer:{text:'',numbers:false}};
 function furniture(section,kind,type='default'){const allRefs=all(section,kind+'Reference');if(allRefs.some(n=>!['default','first','even'].includes(attr(n,'type'))))throw Error('unknown furniture reference.');if(on(all(settings,'evenAndOddHeaders')[0]))throw Error('active even-page furniture is unsupported.');const refs=allRefs.filter(n=>attr(n,'type')===type);if(!refs.length)return type==='default'?inherited[kind]:null;if(refs.length!==1)throw Error('duplicate furniture reference.');const id=refs[0].getAttributeNS(R,'id'),link=[...(relationships?.getElementsByTagNameNS('*','Relationship')||[])].find(n=>n.getAttribute('Id')===id);const target=link?.getAttribute('Target')||'';if(!link||link.getAttribute('TargetMode')==='External'||!new RegExp('^(?:word/)?'+kind+'[a-zA-Z0-9_-]*\\.xml$').test(target.replace(/^\//,'')))throw Error('unsupported furniture relationship.');const path=target.startsWith('/')?target.slice(1):'word/'+target;if(!files[path])throw Error('missing furniture part.');const part=new Parser().parseFromString(new TextDecoder().decode(files[path]),'application/xml');if(part.doctype||part.querySelector('parsererror'))throw Error('invalid furniture XML.');if(['drawing','pict','tbl','hyperlink','tab','br'].some(name=>all(part,name).length)||all(part,'p').length>1)throw Error('complex furniture is unsupported.');const paragraph=child(part.documentElement,'p');
 const properties=child(paragraph,'pPr');
 const elements=[...part.documentElement.getElementsByTagName('*')];
 const plainHeader=kind==='header'&&part.documentElement.namespaceURI===W&&part.documentElement.localName==='hdr'&&
   ['','left','start'].includes(attr(child(properties,'jc'),'val'))&&
   ['','Normal','Header'].includes(attr(child(properties,'pStyle'),'val'))&&
   elements.every(n=>n.namespaceURI===W&&['p','pPr','pStyle','jc','r','rPr','t'].includes(n.localName));
 if(type==='first'&&kind==='header')
  return {plainHeader,text:all(part,'t').map(n=>n.textContent).join('').trimEnd()};
 if(type==='first'){
  const blank=part.documentElement.namespaceURI===W&&part.documentElement.localName==='ftr'&&
    !part.documentElement.textContent.trim()&&[...part.documentElement.getElementsByTagName('*')].every(n=>
      n.namespaceURI===W&&['p','pPr','pStyle','jc','r','rPr','t'].includes(n.localName));
  return {blank};
 }
 let text='',depth=0,instruction='',numbers=false;for(const n of part.getElementsByTagName('*')){if(n.namespaceURI!==W)continue;if(n.localName==='fldChar'){const type=attr(n,'fldCharType');if(type==='begin'){if(depth)throw Error('nested furniture fields are unsupported.');depth=1;instruction=''}else if(type==='separate'){if(!/^\s*PAGE\s*$/i.test(instruction))throw Error('only PAGE furniture fields are supported.');numbers=true}else if(type==='end')depth=0;}else if(n.localName==='instrText')instruction+=n.textContent;else if(n.localName==='fldSimple'){if(!/^\s*PAGE\s*$/i.test(attr(n,'instr')))throw Error('only PAGE furniture fields are supported.');numbers=true}else if(n.localName==='t'&&!depth){let owner=n.parentElement,inSimple=false;while(owner){if(owner.namespaceURI===W&&owner.localName==='fldSimple')inSimple=true;owner=owner.parentElement}if(!inSimple)text+=n.textContent;}}
 if(depth)throw Error('unclosed furniture field.');if(text.trimEnd().length>120)throw Error('furniture exceeds the editable limit.');
 const plainNumber=part.documentElement.namespaceURI===W&&part.documentElement.localName==='ftr'&&
   ['right','end'].includes(attr(child(child(paragraph,'pPr'),'jc'),'val'))&&
   all(part,'fldSimple').length+all(part,'fldChar').filter(n=>attr(n,'fldCharType')==='begin').length===1&&
   [...part.documentElement.getElementsByTagName('*')].every(n=>
     n.namespaceURI===W&&['p','pPr','pStyle','jc','r','rPr','t','fldChar','instrText','fldSimple'].includes(n.localName));
 return inherited[kind]={text:text.trimEnd(),numbers,plainNumber,plainHeader};}
 const descriptors=[];let nodes=[];
 try{for(const node of [...body.children]){if(node.namespaceURI!==W)return fallback('foreign body blocks are unsupported.');if(node.localName!=='sectPr')nodes.push(node);const section=node.localName==='sectPr'?node:child(child(node,'pPr'),'sectPr');if(!section)continue;const size=child(section,'pgSz'),margin=child(section,'pgMar'),cols=child(section,'cols'),type=attr(child(section,'type'),'val')||'nextPage';if(!['nextPage','continuous'].includes(type))return fallback('odd/even/next-column section starts are unsupported.');const width=Number(attr(size,'w')),height=Number(attr(size,'h')),paper=paperFromDimensions(width,height,1440/25.4,3,true);if(!paper)return fallback('custom paper sizes are unsupported.');const margins=['top','bottom','left','right'].map(key=>Number(attr(margin,key))*25.4/1440),mm=nativePageMargin(margins[0]);if(mm===null||!margins.every(n=>Math.abs(n-mm)<.05))return fallback('asymmetric or out-of-range margins are unsupported.');const count=Number(attr(cols,'num')||1);if(![1,2,3].includes(count)||all(cols,'col').length||on(child(section,'bidi'))||['0','false','off'].includes(attr(cols,'equalWidth')))return fallback('unequal, excessive or right-to-left columns are unsupported.');if(['1','true','on'].includes(attr(cols,'sep'))||Number(attr(margin,'gutter')||0)!==0||['tbRl','btLr','lrTbV','tbRlV','tbLrV'].includes(attr(child(section,'textDirection'),'val')))return fallback('column separators, gutters or vertical text are unsupported.');if(count>1&&attr(cols,'space')&&Math.abs(Number(attr(cols,'space'))-360)>2)return fallback('custom column gaps are unsupported.');const numbering=child(section,'pgNumType'),numberStyle=numbering?attr(numbering,'fmt')||'decimal':descriptors.at(-1)?.layout.pageNumberStyle||'decimal',startValue=attr(numbering,'start'),pageStart=nativePageStart(startValue);if(attr(child(section,'pgNumType'),'chapStyle')||attr(child(section,'pgNumType'),'chapSep')||startValue&&(pageStart===undefined||type==='continuous'&&descriptors.length>0)||!isPageNumberStyle(numberStyle))return fallback('first-page furniture, custom numbering or unsupported page-number restarts are unsupported.');const header=furniture(section,'header'),footer=furniture(section,'footer');if(header.numbers)return fallback('header page-number fields are unsupported.');
 const hideFirstPageNumber=on(child(section,'titlePg'));
 if(hideFirstPageNumber){
  if(sections.length!==1||count!==1||numberStyle!=='decimal'||startValue||hasHistory||
     footer.text||!footer.numbers||!footer.plainNumber||!furniture(section,'footer','first')?.blank)
   return fallback('complex first-page furniture is unsupported.');
  const firstHeader=furniture(section,'header','first');
  if(header.text?(!header.plainHeader||!firstHeader?.plainHeader||firstHeader.text!==header.text):firstHeader)
   return fallback('first-page header differs from the supported plain running header.');
 }
 if(sequential&&count>1&&nodes.some(n=>all(n,'tbl').length||n.localName==='tbl'||all(n,'drawing').length||all(n,'footnoteReference').length||all(n,'endnoteReference').length))return fallback('sequential columns with objects or notes are unsupported.');descriptors.push({nodes,pageStart,layout:normalizeLayout({size:paper,margin:mm,orientation:attr(size,'orient')==='landscape'||width>height?'landscape':'portrait',header:header.text,footer:footer.text,pageNumbers:footer.numbers,hideFirstPageNumber,pageNumberStyle:numberStyle}),columns:count,pageBreak:descriptors.length?type!=='continuous':false});nodes=[];}}
 catch(error){return fallback(error.message)}
 if(nodes.length||descriptors.length!==sections.length)return fallback('a terminal section assignment is missing.');const first=descriptors[0];
 if(descriptors.length===1&&first.columns===1&&first.pageStart===undefined)return {layout:first.layout,markers:new Map()};
 if(hasHistory)return fallback('sections with native review history are unsupported.');
 const ids=new Set();const used=[...xml.getElementsByTagName('*')];if(files['word/styles.xml']){const styles=new Parser().parseFromString(new TextDecoder().decode(files['word/styles.xml']),'application/xml');for(const node of styles.getElementsByTagNameNS(W,'style'))used.push(node);}if(used.length>100000)throw Error('DOCX section content exceeds safety limits.');for(const n of used){if(n.hasAttributeNS(W,'val'))ids.add(attr(n,'val'));if(n.hasAttributeNS(W,'styleId'))ids.add(attr(n,'styleId'));}let nextMarker=0;const markers=new Map();
 for(const [index,d]of descriptors.entries()){if(!d.nodes.length)return fallback('empty sections are unsupported.');const attrs=sectionAttrs({...(d.pageStart!==undefined?{pageStart:d.pageStart}:{}),columns:d.columns,orientation:d.layout.orientation,...importedFurniture(d.layout,first.layout),...importedGeometry(d.layout,first.layout),...importedNumbering(d.layout,first.layout),pageBreak:d.pageStart!==undefined||d.pageBreak,columnFlow:sequential&&d.columns>1?'sequential':null});if(attrs.columnFlow==='sequential'&&index>0&&!attrs.pageBreak)return fallback('continuous sequential sections are unsupported.');do{d.marker='ForgeWordSection'+nextMarker++;}while(ids.has(d.marker));ids.add(d.marker);markers.set(d.marker,attrs);}
 for(const [index,d]of descriptors.entries()){const p=xml.createElementNS(W,'w:p'),props=xml.createElementNS(W,'w:pPr'),style=xml.createElementNS(W,'w:pStyle'),run=xml.createElementNS(W,'w:r'),text=xml.createElementNS(W,'w:t');style.setAttributeNS(W,'w:val',d.marker);props.append(style);text.textContent='\uFFFC';run.append(text);p.append(props,run);body.insertBefore(p,d.nodes[0]);}
 const pictures=new Map();
 for(const [index,d] of descriptors.entries()){
  if(!index||d.columns<2||d.pageBreak||sequential)continue;
  const [w,h]=paperDimensions(d.layout.size);
  const bodyEMU=((d.layout.orientation==='landscape'?h:w)-2*d.layout.margin)*36000;
  const columnEMU=(bodyEMU-(d.columns-1)*360*635)/d.columns;
  for(const p of d.nodes){
   const picture=continuousPictureDesign(p,columnEMU);
   if(!picture)continue;
   let props=child(p,'pPr');
   if(!props){props=xml.createElementNS(W,'w:pPr');p.prepend(props)}
   let style=child(props,'pStyle');
   if(!style){style=xml.createElementNS(W,'w:pStyle');props.prepend(style)}
   let id;
   do{id='ForgeInlinePicture'+nextMarker++}while(ids.has(id));
   pictures.set(id,{...picture,original:attr(style,'val')});
   style.setAttributeNS(W,'w:val',id);
  }
 }
 return {layout:first.layout,markers,pictures};
}
export function restoreWordSections(html,expected){if([...html.body.children].filter(n=>n.hasAttribute('data-forge-word-section')).length!==expected)throw Error('DOCX section boundaries could not be restored safely.');let content=null;for(const node of [...html.body.children]){if(node.hasAttribute('data-forge-word-section')){const section=html.createElement('section');section.setAttribute('data-forge-section',node.getAttribute('data-forge-word-section'));content=html.createElement('div');content.setAttribute('data-forge-section-content','');section.append(content);node.replaceWith(section);}else if(content)content.append(node);}}
