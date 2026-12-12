import {nativePageMargin} from './page-margins.mjs';
import {paperDimensions,paperFromDimensions} from './paper-sizes.mjs';
import {odtPageNumberStyle} from './page-numbering.mjs';
import {fontFamily,fontCSS} from './font-families.mjs';
import {FONTS,normalizeLayout} from './document-model.mjs';
export const ODT_NS={loext:'urn:org:documentfoundation:names:experimental:office:xmlns:loext:1.0',draw:'urn:oasis:names:tc:opendocument:xmlns:drawing:1.0',xlink:'http://www.w3.org/1999/xlink',svg:'urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0',style:'urn:oasis:names:tc:opendocument:xmlns:style:1.0',fo:'urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0',text:'urn:oasis:names:tc:opendocument:xmlns:text:1.0',table:'urn:oasis:names:tc:opendocument:xmlns:table:1.0'};
export const odtAttr=(node,prefix,name)=>node?.getAttributeNS(ODT_NS[prefix],name)||'';
const attr=odtAttr;
export function odtLength(value){const m=/^(-?\d+(?:\.\d+)?)(pt|cm|mm|in|px)$/.exec(value||'');return m?Number(m[1])*({pt:1,cm:72/2.54,mm:72/25.4,in:72,px:.75})[m[2]]:null}
export function odtColor(value){if(/^#[a-f\d]{6}$/i.test(value||''))return value;const m=/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/i.exec(value||'');return m&&m.slice(1).every(v=>Number(v)<=255)?'#'+m.slice(1).map(v=>Number(v).toString(16).padStart(2,'0')).join(''):null}
export function createOdtStyles(content,stylesXML,Parser){
 const documents=[];if(stylesXML){if(/<!DOCTYPE|<!ENTITY/i.test(stylesXML))throw Error('ODT style XML entities are unsupported.');const parsed=new Parser().parseFromString(stylesXML,'application/xml');if(parsed.doctype||parsed.querySelector('parsererror'))throw Error('Invalid ODT styles XML.');documents.push(parsed)}documents.push(content);
 const definitions=new Map(),defaults=new Map(),defaultDefinitions=new Map(),fonts=new Map(),cache=new Map(),warnings=new Set();
 const properties=node=>{const result={};if(attr(node,'style','master-page-name'))result['style:master-page-name']=attr(node,'style','master-page-name');for(const part of node.children)if(['graphic-properties','text-properties','paragraph-properties','section-properties','table-properties','table-cell-properties'].includes(part.localName)){for(const a of part.attributes){const prefix=Object.keys(ODT_NS).find(key=>ODT_NS[key]===a.namespaceURI);if(prefix)result[prefix+':'+a.localName]=a.value}const columns=[...part.children].find(child=>child.namespaceURI===ODT_NS.style&&child.localName==='columns');if(columns)result['fo:column-count']=attr(columns,'fo','column-count')}return result};
 for(const doc of documents){for(const face of doc.getElementsByTagNameNS(ODT_NS.style,'font-face'))fonts.set(attr(face,'style','name'),face.getAttributeNS('urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0','font-family'));for(const node of doc.getElementsByTagNameNS(ODT_NS.style,'default-style')){const family=attr(node,'style','family');defaults.set(family,properties(node));defaultDefinitions.set(family,node)}for(const node of doc.getElementsByTagNameNS(ODT_NS.style,'style')){if(definitions.size>=10000)throw Error('ODT has too many named styles.');definitions.set(attr(node,'style','family')+':'+attr(node,'style','name'),node)}}
 function combine(base,extra){const result={...base,...extra};if(extra?.['style:font-name']&&!extra?.['fo:font-family'])delete result['fo:font-family'];if(extra?.['fo:font-family']&&!extra?.['style:font-name'])delete result['style:font-name'];return result}
 function resolve(family,name,seen=new Set()){const key=family+':'+name;if(cache.has(key))return cache.get(key);if(seen.has(key)||seen.size>=64)throw Error('ODT style inheritance is cyclic or too deep.');const node=definitions.get(key);if(!node)return family==='paragraph'||!name?{...defaults.get(family)}:{};seen.add(key);const parent=attr(node,'style','parent-style-name'),result=combine(parent?resolve(family,parent,seen):family==='paragraph'?defaults.get(family):{},properties(node));cache.set(key,result);return result}
 // Bounded importers can require complete named-style ancestry without changing
 // the permissive fallback used by ordinary document content.
 function hasResolvedStyle(family,name){const seen=new Set();while(name){const key=family+':'+name;if(seen.has(key)||seen.size>=64)return false;seen.add(key);const node=definitions.get(key);if(!node)return false;name=attr(node,'style','parent-style-name')}return true}
 // Group paint must not consume paragraph/text properties from a graphic style.
 // Preserve default-vs-named provenance so inert drawing defaults are not confused
 // with explicit group paint overrides.
 function graphicStyleProperties(name){
  if(!hasResolvedStyle('graphic',name))throw Error('This native ODT canvas contains unsupported geometry or formatting: unresolved group style ancestry.');
  function graphicProperties(node){const result={};for(const part of node?.children||[]){if(part.namespaceURI!==ODT_NS.style||part.localName!=='graphic-properties')continue;if(part.children.length)throw Error('This native ODT canvas contains unsupported geometry or formatting: complex group graphic properties.');for(const a of part.attributes){if(a.namespaceURI==='http://www.w3.org/2000/xmlns/')continue;const prefix=Object.keys(ODT_NS).find(key=>ODT_NS[key]===a.namespaceURI);if(!prefix)throw Error('This native ODT canvas contains unsupported geometry or formatting: unknown group graphic property namespace.');result[prefix+':'+a.localName]=a.value}}return result}
  const defaultProps=graphicProperties(defaultDefinitions.get('graphic')),chain=[];while(name){const node=definitions.get('graphic:'+name);chain.push(node);name=attr(node,'style','parent-style-name')}const named={};for(const node of chain.reverse())Object.assign(named,graphicProperties(node));return {defaults:defaultProps,named,effective:{...defaultProps,...named}};
 }
 // Named group text overrides can affect descendants independently of graphics.
 // The bounded group reader refuses those styles rather than inventing inheritance.
 function hasGroupTextOverrides(name){
  if(!hasResolvedStyle('graphic',name))return true;
  while(name){const node=definitions.get('graphic:'+name);for(const part of node.children)if(part.namespaceURI===ODT_NS.style&&['text-properties','paragraph-properties'].includes(part.localName)&&([...part.attributes].some(a=>a.namespaceURI!=='http://www.w3.org/2000/xmlns/')||part.children.length))return true;name=attr(node,'style','parent-style-name')}
  return false;
 }
 function textCSS(props){const css=[],font=(props['fo:font-family']||fonts.get(props['style:font-name'])||'').replace(/^['"]|['"]$/g,'');if(font){if(fontFamily(font))css.push('font-family:'+fontCSS(font));else warnings.add('An unsupported ODT font uses the document font.')}const size=odtLength(props['fo:font-size']);if(size!==null&&size>=8&&size<=72)css.push('font-size:'+Number(size.toFixed(3))+'pt');const color=odtColor(props['fo:color']),background=odtColor(props['fo:background-color']);if(color)css.push('color:'+color);if(background)css.push('background-color:'+background);return css.join(';')}
 function paragraphAttrs(props){const css=[],data=[],alignment=props['fo:text-align'];if(['rl-tb','lr-tb'].includes(props['style:writing-mode']))data.push('dir="'+(props['style:writing-mode']==='rl-tb'?'rtl':'ltr')+'"');else if(props['style:writing-mode']&&props['style:writing-mode']!=='page')warnings.add('Unsupported ODT vertical writing uses horizontal text.');if(['left','right','center','justify','start','end'].includes(alignment))css.push('text-align:'+({start:'left',end:'right'}[alignment]||alignment));const indent=odtLength(props['fo:margin-left']);if(indent!==null&&indent>=0)css.push('margin-left:'+Math.min(144,Math.round(indent/24)*24)+'pt');const space=odtLength(props['fo:margin-bottom']);if(space!==null){const supported=[0,6,8,12,18,24].find(v=>Math.abs(v-space)<.05);if(supported!==undefined)css.push('margin-bottom:'+supported+'pt');else warnings.add('Unsupported ODT paragraph spacing uses the document default.')}const line=props['fo:line-height'];if(line){const supported={'130%':'1.3','165%':'1.65','200%':'2'}[line];if(supported)css.push('line-height:'+supported);else warnings.add('Unsupported ODT line spacing uses the document default.')}
 if(props['fo:keep-together']==='always')data.push('data-keep-together="true"');if(props['fo:keep-with-next']==='always')data.push('data-keep-next="true"');if(props['fo:break-before']==='page')data.push('data-break-before="true"');if(props['fo:orphans']==='1'&&props['fo:widows']==='1')data.push('data-widow-control="false"');if(css.length)data.push('style="'+css.join(';')+'"');return data.length?' '+data.join(' '):''}
 function inline(html,props){if(!html)return html;const css=textCSS(props);if(css)html='<span style="'+css+'">'+html+'</span>';if(odtColor(props['fo:background-color']))html='<mark style="background-color:'+odtColor(props['fo:background-color'])+'">'+html+'</mark>';if(props['fo:font-weight']==='bold'||Number(props['fo:font-weight'])>=600)html='<strong>'+html+'</strong>';if(props['fo:font-style']==='italic')html='<em>'+html+'</em>';if(props['style:text-underline-style']&&props['style:text-underline-style']!=='none')html='<u>'+html+'</u>';if(props['style:text-line-through-style']&&props['style:text-line-through-style']!=='none')html='<s>'+html+'</s>';if(/^super(?:\s|$)/.test(props['style:text-position']||''))html='<sup>'+html+'</sup>';if(/^sub(?:\s|$)/.test(props['style:text-position']||''))html='<sub>'+html+'</sub>';return html}
 const masters=[...documents[0].getElementsByTagNameNS(ODT_NS.style,'master-page')],usedMasters=new Set(),pageCache=new Map(),geometryCache=new Map();
 function masterLayout(name=attr(masters[0],'style','name')){
  if(pageCache.has(name)){usedMasters.add(name);return pageCache.get(name)}const master=masters.find(node=>attr(node,'style','name')===name);
  if(name&&!master){warnings.add('An unresolved ODT master page uses the document page design.');return null}if(master)usedMasters.add(name);
  const doc=documents[0],pageName=attr(master,'style','page-layout-name'),page=[...doc.getElementsByTagNameNS(ODT_NS.style,'page-layout')].find(n=>attr(n,'style','name')===pageName)||(!master?doc.getElementsByTagNameNS(ODT_NS.style,'page-layout')[0]:null),props=page?.getElementsByTagNameNS(ODT_NS.style,'page-layout-properties')[0],width=odtLength(attr(props,'fo','page-width')),height=odtLength(attr(props,'fo','page-height')),shorthandMargin=odtLength(attr(props,'fo','margin')),margin=odtLength(attr(props,'fo','margin-left'))??shorthandMargin,defaultText=resolve('paragraph',''),fontCSS=textCSS(defaultText),font=/font-family:([^;]+)/.exec(fontCSS)?.[1],line={'130%':'1.3','165%':'1.65','200%':'2'}[defaultText['fo:line-height']];let size='A4';
  if(master&&!page)warnings.add('An unresolved ODT page layout uses the document page design.');
  if(width&&height){const matched=paperFromDimensions(width,height,72/25.4,2);if(matched)size=matched;else warnings.add('Unsupported ODT paper size uses A4.')}
  const supportedMargin=margin===null?null:nativePageMargin(margin*25.4/72,.02);if(margin!==null&&supportedMargin===null)warnings.add('Custom ODT margins use supported page margins.');const sideMargins=['left','right','top','bottom'].map(side=>odtLength(attr(props,'fo','margin-'+side))??shorthandMargin).filter(value=>value!==null);if(sideMargins.some(value=>Math.abs(value-sideMargins[0])>.2))warnings.add('Unequal ODT margins were simplified to one margin.');
  if(attr(master,'style','next-style-name')||[...master?.children||[]].some(node=>['header-left','footer-left','header-first','footer-first'].includes(node.localName)))warnings.add('Alternating or first-page ODT furniture was simplified to one page design.');
  const furniture=kind=>{const node=master?.getElementsByTagNameNS(ODT_NS.style,kind)[0];return node?[...node.getElementsByTagNameNS(ODT_NS.text,'p')].map(p=>{const copy=p.cloneNode(true);for(const number of [...copy.getElementsByTagNameNS(ODT_NS.text,'page-number')])number.remove();return copy.textContent}).join(' ').trim():''},columns=props?.getElementsByTagNameNS(ODT_NS.style,'columns')[0],columnCount=Number(attr(columns,'fo','column-count')||1);if(![1,2,3].includes(columnCount))warnings.add('Unsupported ODT page columns use one column.');
  const shortSide=Math.min(width,height),longSide=Math.max(width,height),canonical=paperDimensions(size).map(mm=>mm*72/25.4);geometryCache.set(name,!!page&&width>0&&height>0&&Math.abs(shortSide-canonical[0])<.1&&Math.abs(longSide-canonical[1])<.1&&supportedMargin!==null&&sideMargins.length===4&&sideMargins.every(value=>Math.abs(value-supportedMargin*72/25.4)<.1));
  const footerFields=[...master?.getElementsByTagNameNS(ODT_NS.style,'footer')||[]].flatMap(node=>[...node.getElementsByTagNameNS(ODT_NS.text,'page-number')]),field=footerFields[0],pageNumberStyle=odtPageNumberStyle(attr(field,'style','num-format')||attr(props,'style','num-format')||'1',attr(field,'style','num-letter-sync')||attr(props,'style','num-letter-sync'));
  const pageNumberingSupported=!!pageNumberStyle&&footerFields.length<=1&&!attr(props,'style','num-prefix')&&!attr(props,'style','num-suffix')&&footerFields.every(n=>['','current'].includes(attr(n,'text','select-page'))&&['','0'].includes(attr(n,'text','page-adjust'))&&!attr(n,'style','num-prefix')&&!attr(n,'style','num-suffix'));
  if(!pageNumberingSupported)warnings.add('Unsupported ODT page-number style uses decimal numbering.');
  const result={...normalizeLayout({size,pageNumberStyle:pageNumberingSupported?pageNumberStyle:undefined,orientation:width>height?'landscape':'portrait',margin:supportedMargin||22,font,line,header:furniture('header'),footer:furniture('footer'),pageNumbers:!!master?.getElementsByTagNameNS(ODT_NS.text,'page-number').length}),columns:[1,2,3].includes(columnCount)?columnCount:1,pageNumberingSupported};pageCache.set(name,result);return result;
 }
 function pageGeometrySupported(name=attr(masters[0],'style','name')){masterLayout(name);return geometryCache.get(name)===true}
 function plainFurniture(name=attr(masters[0],'style','name')){const master=masters.find(n=>attr(n,'style','name')===name);if(!master||attr(master,'style','next-style-name')||masterLayout(name)?.pageNumberingSupported===false)return false;const pageName=attr(master,'style','page-layout-name'),page=[...documents[0].getElementsByTagNameNS(ODT_NS.style,'page-layout')].find(n=>attr(n,'style','name')===pageName),pageProps=page?.getElementsByTagNameNS(ODT_NS.style,'page-layout-properties')[0];if(!odtPageNumberStyle(attr(pageProps,'style','num-format')||'1',attr(pageProps,'style','num-letter-sync')))return false;for(const kind of ['header','footer']){const containers=[...master.children].filter(n=>n.localName===kind);if(containers.length>1)return false;const node=containers[0];if(!node)continue;const ps=[...node.getElementsByTagNameNS(ODT_NS.text,'p')];if(ps.length!==1||[...ps[0].attributes].length)return false;const numbers=[...ps[0].getElementsByTagNameNS(ODT_NS.text,'page-number')];if(numbers.length>(kind==='footer'?1:0))return false;for(const n of node.getElementsByTagName('*'))if(n.namespaceURI!==ODT_NS.text||!['p','page-number'].includes(n.localName))return false;for(const n of numbers)if(!['','current'].includes(attr(n,'text','select-page'))||!odtPageNumberStyle(attr(n,'style','num-format')||attr(pageProps,'style','num-format')||'1',attr(n,'style','num-letter-sync')||attr(pageProps,'style','num-letter-sync'))||!['','0'].includes(attr(n,'text','page-adjust')))return false;const copy=ps[0].cloneNode(true);for(const n of [...copy.getElementsByTagNameNS(ODT_NS.text,'page-number')])n.remove();const text=copy.textContent.trim();if(text.length>120||copy.textContent!==text+(kind==='footer'&&numbers.length&&text?' ':''))return false;}return ![...master.children].some(n=>['header-left','header-first','footer-left','footer-first'].includes(n.localName));}
 // A first-page master is selected by paragraph style, never by declaration order.
 function coverNumbering(root){
  if(masters.length!==2)return null;
  const is=(node,ns,name)=>node?.namespaceURI===ODT_NS[ns]&&node.localName===name;
  const blocks=[...root.children].filter(n=>!is(n,'text','sequence-decls'));
  if(!blocks.length||blocks.some(n=>!is(n,'text','p')))return null;
  const paragraph=node=>{
   const name=attr(node,'text','style-name');
   if(!hasResolvedStyle('paragraph',name))return null;
   const props=resolve('paragraph',name);
   return !props['style:page-number']||props['style:page-number']==='auto'?props:null;
  };
  const first=blocks[0],name=paragraph(first)?.['style:master-page-name'];
  if(!name||!attr(first,'text','style-name')||defaults.get('paragraph')?.['style:master-page-name']||
     blocks.some((node,i)=>{
   const props=paragraph(node);
   return !props||(i&&props['style:master-page-name'])||[...node.getElementsByTagName('*')].some(child=>
    child.namespaceURI!==ODT_NS.text||!['span','a','s','tab','line-break','soft-page-break'].includes(child.localName));
  }))return null;
  const cover=masters.find(n=>attr(n,'style','name')===name),next=attr(cover,'style','next-style-name');
  const normal=masters.find(n=>attr(n,'style','name')===next);
  if(!next||!normal||next===name||attr(normal,'style','next-style-name'))return null;
  const layoutName=attr(normal,'style','page-layout-name');
  if(!layoutName||attr(cover,'style','page-layout-name')!==layoutName)return null;
  const layouts=[...documents[0].getElementsByTagNameNS(ODT_NS.style,'page-layout')].filter(n=>attr(n,'style','name')===layoutName);
  if(layouts.length!==1||!['','all'].includes(attr(layouts[0],'style','page-usage')))return null;
  const props=layouts[0].getElementsByTagNameNS(ODT_NS.style,'page-layout-properties')[0];
  if(!props||!['','continue'].includes(attr(props,'style','first-page-number'))||
     !['','1'].includes(attr(props,'style','num-format'))||props.getElementsByTagNameNS(ODT_NS.style,'columns').length)return null;
  function furnitureParagraph(container){
   const p=container?.firstElementChild;
   if(!container||container.attributes.length||container.children.length!==1||
      !is(p,'text','p')||container.textContent.trim()!==p.textContent.trim()||
      [...p.attributes].some(a=>!is(a,'text','style-name')))return null;
   const style=paragraph(p);
   return style&&!style['style:master-page-name']?p:null;
  }
  const headers=[];
  for(const master of [cover,normal]){
   const children=[...master.children];
   const footer=children.pop();
   if(!is(footer,'style','footer')||children.length>1)return null;
   if(children.length){
    const header=children[0],p=is(header,'style','header')&&furnitureParagraph(header);
    if(!p||p.children.length||!p.textContent||p.textContent.length>120||
       p.textContent!==p.textContent.trim()||/[^\S ]| {2}/.test(p.textContent))return null;
    headers.push(p);
   }
   const p=furnitureParagraph(footer);
   if(!p)return null;
   if(master===cover){if(p.children.length||p.textContent)return null;continue}
   const field=p.firstElementChild;
   if(p.children.length!==1||!is(field,'text','page-number')||field.children.length||
      p.textContent!==field.textContent||!/^[0-9]*$/.test(field.textContent)||
      [...field.attributes].some(a=>!is(a,'text','select-page')&&!is(a,'text','page-adjust')&&!is(a,'style','num-format')))return null;
  }
  if(headers.length&&(headers.length!==2||headers[0].textContent!==headers[1].textContent||
     attr(headers[0],'text','style-name')!==attr(headers[1],'text','style-name')))return null;
  // Inspect the successor without marking a rejected chain as consumed.
  const page=masterLayout(next);
  usedMasters.delete(next);
  if(!geometryCache.get(next)||!page.pageNumberingSupported||page.pageNumberStyle||
     (attr(props,'style','print-orientation')||page.orientation)!==page.orientation)return null;
  return {first,page:{...page,hideFirstPageNumber:true}};
 }
 function layout(){const {columns,...result}=masterLayout()||{};if(masters.some(master=>!usedMasters.has(attr(master,'style','name'))))warnings.add('Unsupported or unused ODT master pages were simplified to the document page design.');return normalizeLayout(result)}

 const lists=new Map();for(const doc of documents)for(const node of doc.getElementsByTagNameNS(ODT_NS.text,'list-style'))lists.set(attr(node,'style','name'),node);
 function isNumbered(name,level){const definition=lists.get(name),entry=[...(definition?.children||[])].find(n=>Number(attr(n,'text','level'))===level);return entry?.localName==='list-level-style-number'}
 return {markers:name=>documents.flatMap(doc=>[...doc.getElementsByTagNameNS(ODT_NS.draw,'marker')]).filter(node=>attr(node,'draw','name')===name),fontName:props=>(props['fo:font-family']||fonts.get(props['style:font-name'])||'Arial').replace(/^['"]|['"]$/g,''),resolve,graphicStyleProperties,hasGroupTextOverrides,combine,inline,paragraphAttrs,layout,coverNumbering,masterLayout,pageGeometrySupported,plainFurniture,warnings,isNumbered};
}
