import {paperDimensions} from './paper-sizes.mjs';
import {formatPageNumber} from './page-numbering.mjs';
import {trimSectionCursorTail} from './section-output.mjs';
import {flowExcludedParagraph} from './image-exclusions.mjs';
import {fragmentContour,wrapTablesAroundImages} from './image-wrap-flow.mjs';
import {fitPageImage,placementFromElement} from './image-placement.mjs';
import {listFlowUnits,listFlowLeaf} from './list-flow.mjs';
import {graphemeBoundary} from './text-boundaries.mjs';
import {fontCSS} from './font-families.mjs';
import {collectPageNotes,pageNoteSection,allocatePageNotes} from './page-notes.mjs';
import {balanceLineBreak,textCoordinates} from './line-pagination.mjs';
import {normalizeLayout} from './document-model.mjs';
import {typographyCSS} from './document-styles.mjs';
import {sectionAttrs,sectionFurniture,sectionGeometry,sectionNumbering} from './sections.mjs';
import {rowSpanGroups} from './table-pagination.mjs';
export const MM=96/25.4;
export function pageGeometry(settings={}){const l=normalizeLayout(settings),paper=paperDimensions(l.size),[width,height]=l.orientation==='landscape'?[paper[1],paper[0]]:paper;return {width:width*MM,height:height*MM,margin:l.margin*MM,contentWidth:(width-2*l.margin)*MM,contentHeight:(height-2*l.margin)*MM}}
// Split a DOM block at a text offset while retaining inline marks and attributes.
export function splitTextBlock(element,offset){
 offset=graphemeBoundary(element.textContent,offset);const doc=element.ownerDocument,walker=doc.createTreeWalker(element,4);let node,remaining=offset,target=null;
 while(node=walker.nextNode()){if(remaining<=node.textContent.length){target=node;break}remaining-=node.textContent.length}if(!target)return null;
 const leftRange=doc.createRange(),rightRange=doc.createRange();leftRange.selectNodeContents(element);rightRange.selectNodeContents(element);
 const atomic=target.parentElement?.closest('[data-forge-footnote],[data-forge-comment-anchor],[data-keep-together="true"]'),block=target.parentElement?.closest('p,h1,h2,h3,h4,h5,h6,pre,li');let boundary=null,after=false;
 for(const candidate of [atomic,block]){
  if(!candidate||candidate===element||!element.contains(candidate))continue;
  const prefix=doc.createRange();prefix.selectNodeContents(element);prefix.setEndBefore(candidate);const start=prefix.toString().length,end=start+candidate.textContent.length;
  if(offset===start){boundary=candidate;break}if(offset===end){boundary=candidate;after=true;break}
  if(candidate===atomic&&offset>start&&offset<end){boundary=candidate;break}
 }
 if(boundary&&after&&boundary.nextElementSibling&&boundary.matches('h1,h2,h3,h4,h5,h6,[data-keep-next="true"]')){while(boundary.previousElementSibling?.matches('h1,h2,h3,h4,h5,h6,[data-keep-next="true"]'))boundary=boundary.previousElementSibling;after=false}
 if(boundary){if(after){leftRange.setEndAfter(boundary);rightRange.setStartAfter(boundary)}else{leftRange.setEndBefore(boundary);rightRange.setStartBefore(boundary)}}else{leftRange.setEnd(target,remaining);rightRange.setStart(target,remaining)}
 const left=element.cloneNode(false),right=element.cloneNode(false);left.append(leftRange.cloneContents());right.append(rightRange.cloneContents());return [left,right];
}

export async function paginateDocument(root,html,settings,{signal,onProgress=()=>{}}={}){
 const pageBottomNotes=normalizeLayout(settings).notePlacement==='page',parsed=new DOMParser().parseFromString(html,'text/html'),article=parsed.querySelector('article')||parsed.body,notes=parsed.querySelector('.forge-footnotes');trimSectionCursorTail(article);if(pageBottomNotes){for(const section of parsed.querySelectorAll('.forge-footnotes'))section.remove();collectPageNotes(article)}else if(notes&&!article.contains(notes))article.append(notes.cloneNode(true));
 root.replaceChildren();root.onclick=event=>{const link=event.target.closest('a');const href=link?.getAttribute('href');if(href?.startsWith('#sf-')){event.preventDefault();const target=[...root.querySelectorAll('[data-source-id]')].find(el=>el.dataset.sourceId===href.slice(1));target?.scrollIntoView({block:'center'})}};root.classList.add('paginated-document');const source=document.createElement('div');source.style.cssText='position:fixed;left:-100000px;top:0;visibility:hidden;width:'+pageGeometry(settings).contentWidth+'px';source.inert=true;source.setAttribute('aria-hidden','true');source.append(article);document.body.append(source);const style=document.createElement('style');style.textContent='.paginated-document p{orphans:2;widows:2}.paginated-document [data-widow-control="false"]{orphans:1;widows:1}.paginated-document [data-keep-together="true"]{break-inside:avoid}.paginated-document :is(h1,h2,h3,h4,h5,h6,[data-keep-next="true"]){break-after:avoid}';root.append(style);try{const pages=[],warnings=[],styles=new Map(),pageInfo=new Map(),floatContinuations=[],pageExclusions=new Map(),imageDimensions=new Map(),exclusionMargins=new WeakMap();let page=null,body=null,layout=normalizeLayout(settings),columns=1,columnFlow='balance',settingsKey='',steps=0,nextPageNumber=1;
 function check(){if(signal?.aborted)throw Error('Page preview cancelled.');if(pages.length>200)throw Error('Preview is limited to 200 pages. Use DOCX for larger documents.');if(++steps>50000)throw Error('Document layout is too complex for page preview.')}
 function measureNoteArea(items,info){if(!items.length)return 0;const area=pageNoteSection(items,root.ownerDocument);area.style.cssText='position:absolute;left:-100000px;top:0;width:'+info.geometry.contentWidth+'px;margin:0;visibility:hidden';root.append(area);try{return area.getBoundingClientRect().height+12}finally{area.remove()}}
 function syncNotes(target=page,targetBody=body){if(!pageBottomNotes||!target||!targetBody)return;const info=pageInfo.get(target),items=[...(info.incoming||[]),...collectPageNotes(targetBody)],signature=JSON.stringify(items);if(signature!==info.signature){const allocation=allocatePageNotes(items,info.geometry.contentHeight/2,notes=>measureNoteArea(notes,info));info.area?.remove();info.area=null;info.outgoing=allocation.pending;info.noteHeight=allocation.height;if(allocation.notes.length){info.area=pageNoteSection(allocation.notes,target.ownerDocument);info.area.style.cssText='position:absolute;left:'+info.geometry.margin+'px;bottom:'+info.geometry.margin+'px;width:'+info.geometry.contentWidth+'px;margin:0';target.append(info.area)}info.signature=signature}targetBody.style.height=Math.max(0,info.geometry.contentHeight-info.noteHeight)+'px'}

 const overflow=()=>{syncNotes();reserveExcludedBlocks();return body.scrollHeight>body.clientHeight+2||body.scrollWidth>body.clientWidth+2};
 function newPage(force=false){check();const previous=pages.at(-1);if(previous)syncNotes(previous,previous.querySelector('.preview-body'));const incoming=pageBottomNotes&&previous?pageInfo.get(previous).outgoing||[]:[];if(!force&&page&&!body.childNodes.length)return;if(pages.length>=200)throw Error('Preview is limited to 200 pages. Use DOCX for larger documents.');const g=pageGeometry(layout),key=JSON.stringify([layout,columns,columnFlow]);if(!styles.has(key)){const id='forgepage'+styles.size;styles.set(key,id);style.textContent+='@page '+id+'{size:'+g.width/MM+'mm '+g.height/MM+'mm;margin:0}\n'+typographyCSS(layout,'.preview-page[data-page-style="'+id+'"] .preview-body')}
  settingsKey=key;const id=styles.get(key),sheet=document.createElement('div');sheet.className='preview-sheet';sheet.style.page=id;sheet.style.setProperty('--page-width',g.width+'px');sheet.style.setProperty('--page-height',g.height+'px');page=document.createElement('section');page.className='preview-page';page.dataset.pageStyle=id;page.style.page=id;page.style.width=g.width+'px';page.style.height=g.height+'px';page.style.padding=g.margin+'px';page.setAttribute('aria-label','Page '+(pages.length+1));const header=document.createElement('div');header.className='preview-header';header.textContent=layout.header;header.style.left=header.style.right=g.margin+'px';header.style.maxHeight=(g.margin-6*MM)+'px';const footer=document.createElement('div');footer.className='preview-footer';footer.textContent=layout.footer;footer.style.left=footer.style.right=g.margin+'px';footer.style.maxHeight=(g.margin-6*MM)+'px';if(layout.pageNumbers&&!(layout.hideFirstPageNumber&&!pages.length)){const number=document.createElement('span');number.textContent=formatPageNumber(nextPageNumber,layout.pageNumberStyle||'decimal');number.className='preview-page-number';footer.append(number)}body=document.createElement('div');body.className='preview-body tiptap';body.style.cssText='height:'+g.contentHeight+'px;width:'+g.contentWidth+'px;font-family:'+fontCSS(layout.font)+';line-height:'+layout.line+';column-count:'+columns+';column-fill:'+columnFlow+(columnFlow==='auto'?';column-gap:24px;direction:ltr':'');page.append(header,body,footer);pageInfo.set(page,{geometry:g,layout:{...layout},columns,signature:null,area:null,noteHeight:0,incoming,outgoing:[]});sheet.append(page);root.append(sheet);pages.push(page);nextPageNumber++;placeFloatContinuations();onProgress(pages.length)}
 function splitFlowBlock(element,cut){const parts=splitTextBlock(element,cut);if(parts&&exclusionMargins.has(element))for(const part of parts)part.style.marginTop=exclusionMargins.get(element);return parts}
 function exclusionObstacles(includeFloats=false){
  const result=[...(pageExclusions.get(page)||[])];if(!includeFloats)return result;const area=body.getBoundingClientRect();
  for(const element of body.querySelectorAll('img[data-image-wrap="left"],img[data-image-wrap="right"],.preview-float-fragment')){if(element.dataset.imagePlacement==='page'||element.matches('img')&&element.closest('.preview-float-fragment'))continue;const style=getComputedStyle(element);if(!['left','right'].includes(style.float))continue;const rect=element.getBoundingClientRect();result.push({x:rect.left-area.left,y:rect.top-area.top,width:rect.width,height:rect.height,gap:Math.max(0,parseFloat(style.float==='left'?style.marginRight:style.marginLeft)||0),mode:style.float==='left'?'right':'left',shape:'rectangle'})}return result;
 }
 function reserveExcludedBlocks(){
  const obstacles=exclusionObstacles();if(!obstacles.length)return;const area=body.getBoundingClientRect();
  for(const element of body.children){if(element.matches('.preview-exclusion-paragraph,.preview-float-fragment,[data-preview-page-image]'))continue;if(!exclusionMargins.has(element))exclusionMargins.set(element,element.style.marginTop);element.style.marginTop=exclusionMargins.get(element);let box=element.getBoundingClientRect(),shift=0;
   for(let pass=0;pass<=obstacles.length;pass++){let next=shift;for(const obstacle of obstacles){if(obstacle.anchor?.isConnected&&!(obstacle.anchor.compareDocumentPosition(element)&4))continue;const gap=obstacle.gap||0,left=box.left-area.left,right=box.right-area.left,top=box.top-area.top+shift,bottom=box.bottom-area.top+shift;if(right>obstacle.x-gap&&left<obstacle.x+obstacle.width+gap&&bottom>obstacle.y-gap&&top<obstacle.y+obstacle.height+gap)next=Math.max(next,obstacle.y+obstacle.height+gap-(box.top-area.top))}if(next<=shift+.1)break;shift=next}
   if(shift){const margin=parseFloat(getComputedStyle(element).marginTop)||0;element.style.marginTop=margin+shift+'px'}
  }
 }
 const pageImages=[];
 function extractPageImages(element){
  const images=element.matches('img[data-image-placement="page"]')?[element]:[...element.querySelectorAll('img[data-image-placement="page"]')];
  for(const image of images){if(pageImages.length>=1000)throw Error('Preview supports up to 1,000 page-positioned images.');const id=String(pageImages.length),marker=document.createElement('span');marker.dataset.previewPageImage=id;marker.style.cssText='display:inline-block;width:0;height:0;font-size:0;line-height:0';marker.setAttribute('aria-hidden','true');const record={image,id};pageImages.push(record);const placement=placementFromElement(image);if(placement.imagePageFlow!=='overlay'&&page){const geometry=pageInfo.get(page).geometry,size=imageDimensions.get(image.getAttribute('src')),fit=fitPageImage(placement,{width:geometry.width/MM,height:geometry.height/MM},size?size.width/size.height:1),obstacle={x:fit.x*MM-geometry.margin,y:fit.y*MM-geometry.margin,width:fit.width*MM,height:fit.height*MM,gap:Math.max(0,Math.min(48,Number(image.dataset.imageGap)||0)),mode:placement.imagePageFlow,anchor:marker,shape:image.dataset.imageShape,contour:image.dataset.imageContour};record.exclusionPage=page;if(!pageExclusions.has(page))pageExclusions.set(page,[]);pageExclusions.get(page).push(obstacle)}if(image===element)return marker;image.replaceWith(marker)}return element;
 }
 function clean(element){element=extractPageImages(element);for(const node of [element,...element.querySelectorAll('*')]){if(node.id){node.dataset.sourceId=node.id;node.removeAttribute('id')}node.removeAttribute('contenteditable');node.classList.remove('ProseMirror-selectednode','search-match','focus-block');if(node.matches('button')){const span=document.createElement('span');span.textContent=node.textContent;node.replaceWith(span)}}element.querySelectorAll('.forge-change.delete').forEach(el=>el.remove());element.querySelectorAll('.forge-change.insert,.forge-comment,.forge-format-change,.forge-paragraph-change').forEach(el=>{el.className=''});return element}
 function floatFragment(item,first=false){
  check();const remaining=item.height-item.offset,width=Math.min(item.width,Math.max(1,body.clientWidth-item.gap)),scale=width/item.width,frame=document.createElement('div');frame.className='preview-float-fragment';frame.dataset.wrapSide=item.side;frame.style.cssText='float:'+item.side+';width:'+width+'px;height:0;margin:0;'+(item.side==='left'?'margin-right:':'margin-left:')+item.gap+'px;';if(first)frame.style.marginTop=item.marginTop+'px';body.append(frame);
  const top=frame.getBoundingClientRect().top-body.getBoundingClientRect().top,available=Math.max(0,body.clientHeight-top-1);if(available<2){frame.remove();return false}
  const shown=Math.min(remaining,available/scale),height=shown*scale,image=item.image.cloneNode(true);frame.style.height=height+'px';frame.style.shapeOutside=fragmentContour(item.shape,item.contour,item.height,item.offset,shown)+' border-box';frame.style.shapeMargin=item.gap+'px';image.style.setProperty('width',width+'px','important');image.style.setProperty('height',item.height*scale+'px','important');image.style.top=-item.offset*scale+'px';if(item.offset){image.alt='';image.setAttribute('aria-hidden','true')}frame.append(image);item.offset=Math.min(item.height,item.offset+shown);if(item.offset>=item.height-.01)frame.style.marginBottom=item.marginBottom+'px';return true;
 }
 function placeFloatContinuations(){const pending=floatContinuations.splice(0);for(const item of pending){floatFragment(item);if(item.offset<item.height-.01)floatContinuations.push(item)}wrapTablesAroundImages(body)}
 async function addWrappedImage(image){
  if(pageBottomNotes||columns!==1||image.dataset.imagePlacement==='page'||!['left','right'].includes(image.dataset.imageWrap))return false;
  try{await image.decode?.()}catch{}check();body.append(image);reserveExcludedBlocks();const box=image.getBoundingClientRect(),top=box.top-body.getBoundingClientRect().top;const bodyBox=body.getBoundingClientRect();if(box.height<=body.clientHeight-top+1&&box.left>=bodyBox.left-1&&box.right<=bodyBox.right+1)return true;
  const computed=getComputedStyle(image),item={image,width:image.offsetWidth||box.width,height:image.offsetHeight||box.height,offset:0,side:image.dataset.imageWrap,shape:image.dataset.imageShape,contour:image.dataset.imageContour,gap:Number(image.dataset.imageGap)||0,marginTop:parseFloat(computed.marginTop)||0,marginBottom:parseFloat(computed.marginBottom)||0};image.remove();if(!item.width||!item.height)return false;
  floatFragment(item,true);if(item.offset<item.height-.01)floatContinuations.push(item);return true;
 }
 function shrink(element){const box=element.getBoundingClientRect(),g=pageGeometry(layout),scale=Math.min(1,Math.min(g.contentHeight,parseFloat(body.style.height)||g.contentHeight)/Math.max(box.height,1),g.contentWidth/Math.max(box.width,1));const wrapper=document.createElement('div');wrapper.className='preview-scaled-block';wrapper.style.cssText='position:relative;height:'+(box.height*scale)+'px;width:100%;clear:both';element.replaceWith(wrapper);wrapper.append(element);element.style.cssText+=';position:absolute;top:0;left:0;transform-origin:top left;transform:scale('+scale+');width:'+g.contentWidth+'px';warnings.push('An oversized object or table row was scaled to fit a page. Review it before printing.')}
 // Carry trailing headings only when the next block cannot contribute even a
 // line to this page. The retry flag prevents impossible groups from looping.
 function contentPage(carry=true){
  const headings=[];
  if(carry)while(body.lastElementChild?.matches('h1,h2,h3,h4,h5,h6,[data-keep-next="true"]')){const heading=body.lastElementChild;headings.unshift(heading);heading.remove()}
  else if(body.lastElementChild?.matches('h1,h2,h3,h4,h5,h6,[data-keep-next="true"]'))warnings.push('A heading group is too tall to keep with following content. Shorten it or add a page break.');
  newPage(true);body.append(...headings);return headings.length>0;
 }
 async function add(element,carry=true){check();if(!page)newPage();if(element.getAttribute('data-break-before')==='true'){if(body.childNodes.length)newPage(true);element.removeAttribute('data-break-before');element.style.removeProperty('break-before');carry=false;}if(element.matches('.forge-footnotes')&&element.querySelector(':scope > ol > li')){await addNotes(element);return}if(element.matches('img')&&await addWrappedImage(element))return;if(!pageBottomNotes&&columns===1&&exclusionObstacles().length&&await flowExcludedParagraph(element,{body:()=>body,getObstacles:()=>exclusionObstacles(true),newPage,check}))return;const hadContent=!!body.childNodes.length;body.append(element);wrapTablesAroundImages(body);if(!overflow())return;
  if(element.matches('table')&&element.querySelectorAll('tr').length>1){element.remove();await addTable(element);return}
  if(element.matches('h1,h2,h3,h4,h5,h6')&&hadContent){element.remove();contentPage(carry);body.append(element);if(!overflow())return}
  if(element.getAttribute('data-keep-together')==='true'){if(hadContent){element.remove();contentPage(carry);body.append(element)}if(overflow())shrink(element);return}
  if(element.textContent.length>1&&!element.matches('table,figure,[data-forge-design]')&&!element.querySelector('img,svg,table,[data-forge-design]')){
   element.remove();let low=1,high=element.textContent.length-1,best=0;
   while(low<=high){check();const n=Math.floor((low+high)/2),parts=splitFlowBlock(element,n);if(!parts)break;body.append(parts[0]);const fits=!overflow();parts[0].remove();if(fits){best=n;low=n+1}else high=n-1}
   if(best){let cut=best;const before=element.textContent.slice(0,best),space=before.lastIndexOf(' ');if(space>best*.65)cut=space+1;
    // Measure the complete paragraph at the current width before choosing a
    // line boundary. Lists/columns/nested layouts retain their existing path.
    if(element.getAttribute('data-widow-control')!=='false'&&listFlowLeaf(element)&&columns===1&&!element.querySelector('br')){body.append(element);const measured=textCoordinates(listFlowLeaf(element));if(measured){const balanced=balanceLineBreak(0,measured.length-1,best,measured.coords);if(balanced===0&&!hadContent)warnings.push('A paragraph could not keep two lines on each side of a page break. Review it before printing.');else cut=balanced}element.remove()}
    const parts=cut?splitFlowBlock(element,cut):null;if(parts&&parts[0].textContent&&parts[1].textContent){body.append(parts[0]);parts[1].classList.add('preview-continuation');if(parts[1].matches('ol,ul'))parts[1].querySelector('li')?.style.setProperty('list-style','none');newPage(true);await add(parts[1]);return}}
   if(hadContent){const carried=contentPage(carry);await add(element,!carried);return}body.append(element);shrink(element);return;
  }
  if(hadContent){element.remove();const carried=contentPage(carry);body.append(element);if(carried&&overflow()){element.remove();contentPage(false);body.append(element)}}if(overflow())shrink(element)
 }
 async function addNotes(section){
  while(floatContinuations.length){check();newPage(true)}
  const notes=[...section.querySelectorAll(':scope > ol > li')],heading=section.querySelector(':scope > h2');let fragment,list,count=0;
  function begin(index){fragment=section.cloneNode(false);if(heading)fragment.append(heading.cloneNode(true));list=document.createElement('ol');list.start=index+1;fragment.append(list);body.append(fragment);wrapTablesAroundImages(body);count=0}
  begin(0);
  for(const [i,note]of notes.entries()){
   check();const clone=note.cloneNode(true);list.append(clone);
   if(overflow()){
    clone.remove();const carried=!count?(fragment.remove(),contentPage()):(newPage(true),false);begin(i);list.append(clone);if(carried&&overflow()){fragment.remove();contentPage(false);begin(i);list.append(clone)}
    if(overflow()){shrink(fragment);warnings.push('An oversized note was scaled to fit a page.');if(i<notes.length-1){newPage(true);begin(i+1)}continue}
   }
   count++;
  }
 }
 async function addTable(table){
  const rows=[...table.querySelectorAll(':scope > tbody > tr,:scope > thead > tr,:scope > tr')];
  const groups=rowSpanGroups(rows.map(row=>[...row.children].map(cell=>cell.getAttribute('rowspan')))).map(group=>rows.slice(group.from,group.to));
  const headers=groups[0]?.every(row=>[...row.children].every(cell=>cell.tagName==='TH'))?groups.shift():[];
  let fragment,tbody,groupsHere=0;
  function begin(){fragment=table.cloneNode(false);if(exclusionMargins.has(table))fragment.style.marginTop=exclusionMargins.get(table);fragment.style.width='100%';const cols=table.querySelector(':scope > colgroup');if(cols)fragment.append(cols.cloneNode(true));if(headers.length){const thead=document.createElement('thead');headers.forEach(row=>thead.append(row.cloneNode(true)));fragment.append(thead)}tbody=document.createElement('tbody');fragment.append(tbody);body.append(fragment);wrapTablesAroundImages(body);groupsHere=0}
  begin();for(const group of groups){check();const clones=group.map(row=>row.cloneNode(true));tbody.append(...clones);
   if(overflow()){clones.forEach(row=>row.remove());const carried=!groupsHere?(fragment.remove(),contentPage()):(newPage(true),false);begin();tbody.append(...clones);if(carried&&overflow()){fragment.remove();contentPage(false);begin();tbody.append(...clones)}
    if(overflow()){shrink(fragment);warnings.push('A table row group is taller than the printable area.');if(group!==groups.at(-1)){newPage(true);begin()}}
   }
   groupsHere++;if(++steps%20===0)await new Promise(resolve=>setTimeout(resolve,0));
  }
  if(!groups.length&&overflow())shrink(fragment);
 }

 // A continuous multicolumn group can contain ordinary objects. Limit its
 // height to the remaining body and split before overflow columns are created.
 async function addObjectColumns(section,count){
  const units=[...section.children].flatMap(input=>input.matches('ol,ul')?listFlowUnits(input):[input.cloneNode(true)]);
  let group,here=0;
  const keeps=element=>element?.matches('h1,h2,h3,h4,h5,h6,[data-keep-next="true"]');
  function begin(){if(!page)newPage();group=document.createElement('div');group.className='preview-continuous-columns preview-object-columns';group.style.cssText='column-count:'+count+';column-gap:24px;column-fill:balance;display:flow-root;clear:both;min-height:0';body.append(group);here=0}
  function fits(){syncNotes();const top=group.getBoundingClientRect().top-body.getBoundingClientRect().top,remaining=body.clientHeight-top;group.style.maxHeight=Math.max(0,remaining)+'px';return remaining>0&&!overflow()&&group.scrollWidth<=group.clientWidth+2}
  function next(carry=true){
   const retained=[];if(carry)while(keeps(group.lastElementChild)){retained.unshift(group.lastElementChild);group.lastElementChild.remove();here--}
   if(!here)group.remove();if(!here&&carry)contentPage();else newPage(true);begin();group.append(...retained);here=retained.length;
  }
  begin();
  for(const input of units){
   let element=clean(input),moved=false;check();if(++blockCount>10000)throw Error('Preview is limited to 10,000 document blocks.');
   if(element.matches('[data-page-break],.page-break')){if(here||body.childNodes.length>1)next(false);continue}
   if(element.getAttribute('data-break-before')==='true'){if(here||body.childNodes.length>1)next(false);element.removeAttribute('data-break-before');element.style.removeProperty('break-before')}
   while(true){
    check();group.append(element);if(fits()){here++;break}element.remove();
    const text=element.textContent,splittable=text.length>1&&!element.matches('table,figure,[data-forge-design]')&&!element.querySelector('img,svg,table,[data-forge-design]')&&element.getAttribute('data-keep-together')!=='true';
    if(splittable){
     let low=1,high=text.length-1,best=0;
     while(low<=high){check();const cut=Math.floor((low+high)/2),parts=splitFlowBlock(element,cut);if(!parts)break;group.append(parts[0]);const fit=fits();parts[0].remove();if(fit){best=cut;low=cut+1}else high=cut-1}
     if(best){
      let cut=best;const boundary=text.slice(0,best).lastIndexOf(' ');if(boundary>best*.65)cut=boundary+1;
      const paragraph=element.matches('p,h1,h2,h3,h4,h5,h6')?element:listFlowLeaf(element);
      if(paragraph&&paragraph.getAttribute('data-widow-control')!=='false'&&!paragraph.querySelector('br')){group.append(element);fits();const measured=textCoordinates(paragraph,{columnRoot:group});if(measured)cut=balanceLineBreak(0,measured.length-1,best,measured.coords);element.remove()}
      const parts=cut?splitFlowBlock(element,cut):null;
      if(parts?.[0].textContent&&parts[1].textContent){group.append(parts[0]);if(fits()){here++;element=parts[1];element.classList.add('preview-continuation');if(element.matches('ol,ul'))element.querySelector('li')?.style.setProperty('list-style','none');next(false);moved=true;continue}parts[0].remove()}
     }
    }
    if(here||(!moved&&body.childNodes.length>1)){
     if(moved&&here&&[...group.children].every(keeps))throw Error('A keep-with-next group is taller than the printable columns. Shorten it or change its keep settings.');
     next();moved=true;continue;
    }
    if(element.getAttribute('data-keep-together')==='true'&&element.matches('p,h1,h2,h3,h4,h5,h6'))throw Error('A paragraph marked Keep together is taller than a printable column. Shorten it or change its keep settings.');
    group.append(element);const rect=element.getBoundingClientRect(),width=(body.clientWidth-24*(count-1))/count,height=parseFloat(group.style.maxHeight)||body.clientHeight,scale=Math.min(1,width/Math.max(1,rect.width),height/Math.max(1,rect.height));
    if(scale>=.999)throw Error('An object cannot fit the column layout. Resize it or change the section.');
    const wrapper=document.createElement('div');wrapper.className='preview-scaled-block';wrapper.style.cssText='position:relative;break-inside:avoid;height:'+rect.height*scale+'px;width:100%;clear:both';element.replaceWith(wrapper);wrapper.append(element);element.style.cssText+=';position:absolute;top:0;left:0;transform-origin:top left;width:'+rect.width+'px;transform:scale('+scale+')';warnings.push('An oversized object in columns was scaled to fit. Review it before printing.');if(!fits())throw Error('An object cannot fit the column layout. Resize it or change the section.');here++;break;
   }
   if(blockCount%10===0)await new Promise(resolve=>setTimeout(resolve,0));
  }
  if(!here)group.remove();
 }

 function sectionContentInvalid(input){const content=input.querySelector('[data-forge-section-content],.forge-section-content')||input;return !!content.querySelector('section,table,img,svg,[data-forge-design],[data-forge-footnote],pre,blockquote,[data-page-break]')}
 function directRestartSection(input){let parent=input.parentElement,depth=0;while(parent!==article){if(++depth>100)return false;if(parent?.matches('[data-forge-section-content],.forge-section-content')&&parent.parentElement?.matches('[data-forge-section]'))parent=parent.parentElement.parentElement;else if(parent?.matches('[data-forge-section]'))parent=parent.parentElement;else return false}return true}
 function validateRestartBoundary(input,attrs){if(attrs.pageStart!==undefined&&(!directRestartSection(input)||!attrs.pageBreak))throw Error('Page-number restarts need a top-level section or direct nested section starting on a new page.');}
 let restartSections=0;for(const input of article.querySelectorAll('[data-forge-section]')){if(++restartSections>10000)throw Error('Preview is limited to 10,000 document blocks.');let attrs;try{attrs=sectionAttrs(JSON.parse(decodeURIComponent(input.getAttribute('data-forge-section'))))}catch{attrs=sectionAttrs()}validateRestartBoundary(input,attrs)}
 let blockCount=0;
 async function blocks(nodes){for(const input of nodes){if(input.nodeType!==1)continue;check();if(++blockCount>10000)throw Error('Preview is limited to 10,000 document blocks.');if(input.matches('[data-page-break],.page-break')){if(page&&body.childNodes.length)newPage(true);continue}
   if(input.matches('[data-forge-section]')){const previous={layout,columns,columnFlow};let attrs={};try{attrs=sectionAttrs(JSON.parse(decodeURIComponent(input.getAttribute('data-forge-section'))))}catch{attrs=sectionAttrs()}validateRestartBoundary(input,attrs);const sequential=attrs.columnFlow==='sequential';if(sequential&&(input.parentElement!==article||!attrs.pageBreak&&pages.length>0))throw Error('Sequential columns need a top-level page boundary.');if(sequential&&sectionContentInvalid(input))throw Error('Sequential columns currently support text, headings and lists without nested sections, tables, pictures or notes.');const nextLayout=normalizeLayout({...layout,orientation:attrs.orientation,...sectionGeometry(attrs,layout),...sectionNumbering(attrs,layout),...sectionFurniture(attrs,layout)}),sectionContent=input.querySelector('[data-forge-section-content],.forge-section-content')||input,compatible=columns===1&&nextLayout.size===layout.size&&nextLayout.margin===layout.margin&&nextLayout.orientation===layout.orientation&&nextLayout.header===layout.header&&nextLayout.footer===layout.footer&&nextLayout.pageNumbers===layout.pageNumbers&&(nextLayout.pageNumberStyle||'decimal')===(layout.pageNumberStyle||'decimal');
    if(!sequential&&!attrs.pageBreak&&compatible&&attrs.columns>1&&!sectionContent.querySelector('[data-forge-section]')){await addObjectColumns(sectionContent,attrs.columns);continue}
    const complexColumns=attrs.columns>1&&sectionContent.querySelector('table,img,svg,[data-forge-design],[data-forge-section],[data-page-break],[data-break-before="true"],[data-keep-together="true"],[data-keep-next="true"]');
    const complexBreaks=sectionContent.querySelector('[data-forge-section],[data-page-break],[data-break-before="true"],[data-keep-together="true"],[data-keep-next="true"]');if(!sequential&&!attrs.pageBreak&&compatible&&complexColumns&&!complexBreaks){await addObjectColumns(sectionContent,attrs.columns);continue}
    if(!sequential&&!attrs.pageBreak&&compatible&&!complexColumns){if(attrs.columns===1){await blocks([...sectionContent.children])}else{const group=document.createElement('div');group.className='preview-continuous-columns';group.style.columnCount=String(attrs.columns);group.style.columnGap='24px';group.style.columnFill='balance';group.style.display='flow-root';group.style.clear='both';blockCount+=sectionContent.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li').length;if(blockCount>10000)throw Error('Preview is limited to 10,000 document blocks.');for(const child of [...sectionContent.children])group.append(child.cloneNode(true));await add(clean(group))}continue}
    const groupedColumns=!sequential&&attrs.columns>1&&!sectionContent.querySelector('[data-forge-section]');if(attrs.pageStart!==undefined)nextPageNumber=attrs.pageStart;layout=nextLayout;columns=groupedColumns?1:attrs.columns;columnFlow=sequential?'auto':'balance';if(!sequential&&!attrs.pageBreak&&pages.length)warnings.push(complexColumns?'A continuous section with objects, nested sections or explicit paragraph pagination starts on a new page in this preview.':'A continuous section that changes page geometry or headers/footers starts on a new page in this preview.');if(page&&body.childNodes.length)newPage(true);else if(page){page.parentElement.remove();pages.pop();if(attrs.pageStart===undefined)nextPageNumber--;page=null;body=null}if(groupedColumns)await addObjectColumns(sectionContent,attrs.columns);else await blocks([...sectionContent.children]);layout=previous.layout;columns=previous.columns;columnFlow=previous.columnFlow;
    // Flat native runs may restore one column continuously after a paged
    // multicolumn run. Keep its current sheet when the physical design still
    // matches; nested scopes and geometry changes retain their page boundary.
    if(!(groupedColumns&&compatible&&input.parentElement===article&&input.nextElementSibling?.matches('[data-forge-section]'))){page=null;body=null}continue}
   if(!page)newPage();const element=clean(input.cloneNode(true));if(element.matches('ol,ul')){for(const unit of listFlowUnits(element))await add(unit)}else await add(element);
   if(blockCount%10===0){onProgress(pages.length);await new Promise(resolve=>setTimeout(resolve,0))}
  }}
 // Image dimensions must be known before measuring page breaks.
 const images=[...article.querySelectorAll('img')];await Promise.all(images.map(image=>{image.loading='eager';return image.decode?.().catch(()=>{warnings.push('An image could not be decoded.')})}));for(const image of images)if(image.naturalWidth&&image.naturalHeight)imageDimensions.set(image.getAttribute('src'),{width:image.naturalWidth,height:image.naturalHeight});await document.fonts?.ready;await blocks([...article.children]);if(!pages.length)newPage();while(floatContinuations.length){check();newPage(true)}

 for(const {image,id,exclusionPage}of pageImages){check();const markers=[...root.querySelectorAll('[data-preview-page-image="'+id+'"]')],target=exclusionPage||markers[0]?.closest('.preview-page');for(const marker of markers)marker.remove();if(!target)continue;try{await image.decode?.()}catch{}const geometry=pageInfo.get(target).geometry,fit=fitPageImage(placementFromElement(image),{width:geometry.width/MM,height:geometry.height/MM},image.naturalWidth/image.naturalHeight);image.classList.add('preview-page-image');for(const [key,value]of Object.entries({left:fit.x,top:fit.y,width:fit.width,height:fit.height}))image.style.setProperty('--page-image-'+key,value*MM+'px');target.append(image)}

 if(pageBottomNotes){const last=pages.at(-1);syncNotes(last,last.querySelector('.preview-body'));while(pageInfo.get(pages.at(-1)).outgoing.length){const info=pageInfo.get(pages.at(-1));layout=info.layout;columns=info.columns;newPage(true);syncNotes()}const anchors=new Set();for(const p of pages){const info=pageInfo.get(p);for(const item of info.area?.querySelectorAll('li')||[]){if(!anchors.has(item.dataset.noteNumber)){item.dataset.sourceId='sf-note-'+item.dataset.noteNumber;anchors.add(item.dataset.noteNumber)}}}}

 for(const p of pages)for(const furniture of p.querySelectorAll('.preview-header,.preview-footer'))if(furniture.scrollHeight>furniture.clientHeight+2)warnings.push('A header or footer is too long for the chosen margins. Shorten it or increase page margins.');return {pages:pages.length,warnings:[...new Set(warnings)]}}finally{source.remove()}
}
export function fitPreview(root,zoom='fit'){const available=Math.max(180,root.parentElement.clientWidth-32);for(const sheet of root.querySelectorAll('.preview-sheet')){const page=sheet.firstElementChild,w=parseFloat(page.style.width),h=parseFloat(page.style.height),scale=zoom==='fit'?Math.min(1,available/w):Number(zoom)/100;sheet.style.width=w*scale+'px';sheet.style.height=h*scale+'px';page.style.transform='scale('+scale+')'}}
export function printPreview(root){document.getElementById('printPages')?.remove();const target=root.cloneNode(true);target.id='printPages';document.body.append(target);document.body.classList.add('printing-pages');const cleanup=()=>{document.body.classList.remove('printing-pages');target.remove()};window.addEventListener('afterprint',cleanup,{once:true});window.print();return cleanup}
