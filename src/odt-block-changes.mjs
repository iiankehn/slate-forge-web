import {collectOdtChangeMarkers} from './odt-change-markers.mjs';
import {reviewAttrs} from './review.mjs';
const TEXT='urn:oasis:names:tc:opendocument:xmlns:text:1.0',OFFICE='urn:oasis:names:tc:opendocument:xmlns:office:1.0';
const fail=message=>{throw Error(message||'Decide unsupported structural revisions before ODT export, or use DOCX/HTML to retain them.')};
const paragraph=node=>['paragraph','heading'].includes(node?.type);
const container=node=>['bulletList','orderedList','table'].includes(node?.type);
const structureTypes=new Set(['paragraph','heading','text','hardBreak','commentAnchor','bulletList','orderedList','listItem','table','tableRow','tableCell','tableHeader']);
const info=(a,esc)=>'<office:change-info><dc:creator>'+esc(a.author)+'</dc:creator><dc:date>'+esc(a.date)+'</dc:date>'+(a.body?'<text:p>'+esc(a.body)+'</text:p>':'')+'</office:change-info>';
const insert=(xml,value,edge)=>{if(edge==='outside')return value+xml;if(!/^<text:(?:p|h)\b/.test(xml))fail('An ODT structural change needs an unchanged paragraph anchor.');return edge==='before'?xml.replace(/^(<text:(?:p|h)\b[^>]*>)/,'$1'+value):xml.replace(/(<\/text:(?:p|h)>)$/,value+'$1')};
const emptyLike=xml=>xml.match(/^<text:(p|h)\b[^>]*>/)[0]+'</text:'+xml.match(/^<text:(p|h)\b/)[1]+'>';

// Writer canonicalizes columns with no visible cell boundary in any row.
function stableTable(node){
 const rows=node.content||[],grid=rows.map(()=>[]),edges=new Set([0]);let cells=0,width=0;
 for(let y=0;y<rows.length;y++){let x=0;for(const cell of rows[y].content||[]){while(grid[y][x])x++;const w=Number(cell.attrs?.colspan||1),h=Number(cell.attrs?.rowspan||1);if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||w>100||h<1||h>rows.length-y)fail('Invalid merged table in an ODT revision.');edges.add(x);edges.add(x+w);for(let dy=0;dy<h;dy++)for(let dx=0;dx<w;dx++){if(++cells>10000||grid[y+dy][x+dx])fail('Invalid or oversized merged table in an ODT revision.');grid[y+dy][x+dx]=true}x+=w}width=Math.max(width,grid[y].length)}
 if(!width||grid.some(row=>row.length!==width||Array.from({length:width},(_,x)=>!row[x]).some(Boolean)))fail('An ODT table revision requires a complete rectangular cell grid.');
 for(let x=1;x<width;x++)if(!edges.has(x))fail('Writer collapses a table column hidden inside merged cells in every row. Split a cell in that column before ODT export, or use DOCX/HTML.');
}

export function odtBlockChanges(content,esc,{boundaries}={}){
 const records=new Map(),groups=new Map(),textNodes=new WeakSet();let visited=0;
 function scan(node,parent,inside=false,depth=0){if(++visited>100000||depth>100)fail('ODT structural revisions exceed document complexity limits.');if(node.attrs?.rowChange||node.attrs?.paragraphBoundaryChange&&!boundaries?.handles(node))fail('Decide table-row and paragraph-boundary revisions before ODT export, or use DOCX/HTML to retain them.');
  if(node.type==='blockRevision'){
   if(inside||parent!==content||node.attrs?.operation==='move'||!node.content?.length||!node.content.every(n=>paragraph(n)||container(n)))fail();
   if(parent.content.length===1&&node.content.length===1&&!node.content[0].content?.some(n=>n.type==='hardBreak'||n.type==='text'&&n.text))fail('An empty whole-document structural suggestion requires a decision before ODT export.');
   const attrs=reviewAttrs(node.attrs);if(node.content.some(container)&&attrs.body)fail('ODT list/table changes with notes require a compatible editor.');let group=groups.get(attrs.id);if(!group){group={index:groups.size+1,attrs};groups.set(attrs.id,group)}else if(['author','date','body'].some(key=>group.attrs[key]!==attrs[key]))fail('An ODT structural revision has inconsistent author/date metadata.');
   if(records.size>=1000)fail('ODT supports up to 1,000 structural revision ranges.');records.set(node,{attrs,container:node.content.some(container),name:'ForgeBlockChange_'+group.index+'_'+(records.size+1)+'_'+attrs.kind,parts:''});inside=true;
  }else if(inside&&!structureTypes.has(node.type))fail();
  if(inside&&container(node)&&(!node.content?.length||!(node.type==='table'?node.content.every(n=>n.type==='tableRow'):node.content.every(n=>n.type==='listItem'))))fail('An ODT structural revision contains an empty or malformed list/table.');
  if(inside&&node.type==='orderedList'&&(!Number.isInteger(Number(node.attrs?.start??1))||Number(node.attrs?.start??1)<1||Number(node.attrs?.start??1)>100))fail('ODT list revisions support start values from 1 to 100.');
  if(inside&&node.type==='table')stableTable(node);
  if(inside&&node.type==='tableRow'&&!(node.content||[]).every(n=>['tableCell','tableHeader'].includes(n.type)))fail();
  if(inside&&node.type==='listItem'&&node.content?.[0]?.type!=='paragraph')fail();
  if(inside&&node.type==='text')textNodes.add(node);
  if(inside&&(node.attrs?.paragraphChange||node.marks?.some(m=>['reviewChange','formatChange'].includes(m.type))))fail('Decide nested text or formatting changes inside structural revisions before ODT export, or use HTML.');
  for(const child of node.content||[])scan(child,node,inside,depth+1);
 }scan(content,null);
 if([...records.values()].some(r=>!r.container)&&!content.content.every(node=>paragraph(node)||records.has(node)))fail('Native ODT structural revisions currently require a body of top-level paragraphs and headings. Use DOCX/HTML for lists, tables, sections or objects.');
 function render(renderNode){if(!records.size&&!boundaries?.size)return null;
  const units=[],deletions=[];
  for(const node of content.content){const record=records.get(node);if(!record){units.push({xml:renderNode(node),node});continue}if(record.attrs.kind==='delete'){record.parts=node.content.map(renderNode).join('');deletions.push({record,at:units.length});continue}record.first=units.length;for(const child of node.content)units.push({xml:renderNode(child),node:child,record});record.end=units.length}
  const insertions=[...records.values()].filter(r=>r.attrs.kind==='insert');
  if(records.size>1&&!units.some(unit=>!unit.record))fail('Whole-document replacements or independent changes need an unchanged paragraph anchor before ODT export, or use DOCX/HTML.');
  if(!units.length){if(deletions.length!==1)fail('Decide multiple whole-document deletions before ODT export, or use DOCX/HTML.');units.push({xml:'<text:p></text:p>',placeholder:true})}
  for(const record of insertions){if(record.container){if(units[record.end]?.record||units[record.end]?.node?.type!=='paragraph'||units[record.end].node.attrs?.paragraphBoundaryChange)fail('An ODT list/table insertion needs a following unchanged paragraph anchor.');record.mode='container';continue}let end=record.end;while(end<units.length&&units[end].record)end=units[end].record.end;record.mode=end<units.length?'right':record.first>0?'left':'sole';if(record.mode==='sole'&&insertions.length>1)fail('Independent insertions covering the whole document need decisions before ODT export, or use DOCX/HTML.');}
  const events=new Map();function event(at,edge,priority,xml){const key=at+':'+edge;if(!events.has(key))events.set(key,[]);events.get(key).push({priority,xml})}
  for(const record of insertions){const start='<text:change-start text:change-id="'+record.name+'"/>',end='<text:change-end text:change-id="'+record.name+'"/>';if(record.mode==='container'){event(record.first,paragraph(units[record.first].node)?'before':'outside',2,start);event(record.end,'before',0,end)}else if(record.mode==='left'){event(record.first-1,'after',2,start);event(record.end-1,'after',0,end)}else{event(record.first,'before',2,start);event(record.end<units.length?record.end:record.end-1,record.end<units.length?'before':'after',0,end)}}
  for(const {record,at}of deletions){let index,edge;if(record.container){if(deletions.some(other=>other.record!==record&&other.at===at))fail('An ODT list/table deletion needs a separate paragraph anchor between independent changes.');const a=units[at-1],b=units[at];if(!a||!b||a.record||b.record||a.node?.type!=='paragraph'||b.node?.type!=='paragraph'||a.node.attrs?.paragraphBoundaryChange||b.node.attrs?.paragraphBoundaryChange||emptyLike(a.xml)!==emptyLike(b.xml))fail('An ODT list/table deletion needs matching unchanged paragraphs before and after the change.');record.parts=emptyLike(a.xml)+record.parts+emptyLike(b.xml);event(at-1,'after',1,'<text:change text:change-id="'+record.name+'"/>');continue}if(units[0].placeholder){index=0;edge='before'}else if(at>0&&units[at-1].record?.mode!=='right'&&(!units[at-1].xml.includes('<office:annotation')||units[at-1].node.content?.some(n=>n.type==='hardBreak'||n.type==='text'&&n.text))){index=at-1;edge='after';record.parts=emptyLike(units[index].xml)+record.parts}else if(at<units.length&&units[at].record?.mode!=='left'){index=at;edge='before';if(emptyLike(record.parts)!==emptyLike(units[index].xml))fail('A leading paragraph deletion needs a compatible paragraph anchor to retain its formatting in ODT. Use DOCX/HTML or decide the change.');record.parts+=emptyLike(units[index].xml)}else fail('An ODT paragraph deletion has no safe unchanged anchor. Use DOCX/HTML or decide the change.');event(index,edge,1,'<text:change text:change-id="'+record.name+'"/>')}
  const values=units.map((unit,i)=>{let xml=unit.xml;for(const edge of ['before','after','outside']){const values=events.get(i+':'+edge);if(values)xml=insert(xml,values.sort((a,b)=>a.priority-b.priority).map(e=>e.xml).join(''),edge)}return xml});return boundaries?.finish(units,values)??values.join('');
 }
 function xml(){return [...records.values()].map(r=>{const kind=r.attrs.kind==='delete'?'deletion':'insertion';return '<text:changed-region xml:id="'+r.name+'" text:id="'+r.name+'"><text:'+kind+'>'+info(r.attrs,esc)+(kind==='deletion'?r.parts:'')+'</text:'+kind+'></text:changed-region>'}).join('')}
 return {size:records.size,preservesText:node=>textNodes.has(node),handles:node=>records.has(node),render,xml};
}

const isParagraph=n=>n?.namespaceURI===TEXT&&['p','h'].includes(n.localName);
const inlineNames=new Set(['span','a','s','tab','line-break','bookmark','bookmark-start','bookmark-end','reference-mark','reference-mark-start','reference-mark-end']);
const markers=new Set(['change','change-start','change-end']);
// Only complete paragraph boundaries can be mapped to whole-block decisions.
// Leave ambiguous partial ranges to the inline reader's explicit refusal.
export function prepareOdtBlockChanges(root,records,styles,esc,bounded){
 const order=collectOdtChangeMarkers(root,records),{byKey,starts,ends}=order;let visited=order.visited;
 function host(marker){let p=marker.parentElement;while(p&&p!==root&&!isParagraph(p))p=p.parentElement;return isParagraph(p)&&p.parentElement===root?p:null}
 function edge(marker,p,side){let found=false,ink=false;function walk(n){if(++visited>100000)throw Error('ODT structural revisions exceed complexity limits.');if(n===marker){found=true;return}if(n.nodeType===3){if(n.nodeValue.length&&(side==='before'?!found:found))ink=true;return}if(n.nodeType!==1)return;if(n.namespaceURI===OFFICE&&['annotation','annotation-end'].includes(n.localName)||n.namespaceURI===TEXT&&(markers.has(n.localName)||/^(?:bookmark|reference-mark)(?:-start|-end)?$/.test(n.localName)))return;if(n!==p&&!(n.namespaceURI===TEXT&&['span','a'].includes(n.localName))&&(side==='before'?!found:found))ink=true;for(const child of n.childNodes)walk(child)}walk(p);return found&&!ink}
 function safe(p,allowMarkers=true){function walk(n,depth=0){if(++visited>100000||depth>100)throw Error('ODT structural revisions exceed complexity limits.');if(n.nodeType===3)return;if(n.nodeType!==1)return;if(n.namespaceURI===OFFICE&&['annotation','annotation-end'].includes(n.localName))return;if(n.namespaceURI!==TEXT||n!==p&&isParagraph(n)||!(isParagraph(n)||inlineNames.has(n.localName)||allowMarkers&&markers.has(n.localName)))throw Error('An ODT structural revision contains unsupported objects, fields or nested changes.');for(const child of n.childNodes)walk(child,depth+1)}walk(p)}
 function empty(p){function noInk(n){if(++visited>100000)throw Error('ODT structural revisions exceed complexity limits.');if(n.nodeType===3)return !n.nodeValue;if(n.nodeType!==1)return true;if(n.namespaceURI===TEXT&&(markers.has(n.localName)||/^(?:bookmark|reference-mark)(?:-start|-end)?$/.test(n.localName)))return true;return (isParagraph(n)||n.namespaceURI===TEXT&&['span','a'].includes(n.localName))&&[...n.childNodes].every(noInk)}return noInk(p)}
 function sameParagraph(a,b){const props=n=>JSON.stringify(Object.entries(styles.resolve('paragraph',n.getAttributeNS(TEXT,'style-name'))).sort(([a],[b])=>a.localeCompare(b)));return a.localName===b.localName&&(a.localName!=='h'||a.getAttributeNS(TEXT,'outline-level')===b.getAttributeNS(TEXT,'outline-level'))&&props(a)===props(b)}
 const before=new Map(),after=new Map(),drop=new Set(),plans=[];const add=(map,node,value)=>map.set(node,(map.get(node)||'')+value);
 const body=[...root.children].filter(n=>isParagraph(n)||!(n.namespaceURI===TEXT&&['tracked-changes','sequence-decls','variable-decls','user-field-decls','dde-connection-decls'].includes(n.localName)));
 const opening=r=>bounded('<div data-forge-block-change="'+r.encoded+'">'),closing=()=>bounded('</div>');
 function stored(p,depth=0,props={}){if(++visited>100000||depth>100)throw Error('ODT deleted paragraphs exceed complexity limits.');if(p.nodeType===3)return styles.inline(esc(p.nodeValue),props);if(p.nodeType!==1)return '';if(p.namespaceURI===OFFICE){styles.warnings.add('Comments inside deleted ODT text were omitted.');return ''}
  const name=p.localName,paragraph=isParagraph(p),styleName=p.getAttributeNS(TEXT,'style-name'),style=paragraph?styles.combine(styles.resolve('text',''),styles.resolve('paragraph',styleName)):name==='span'&&styleName?styles.combine(props,styles.resolve('text',styleName)):props,children=()=>[...p.childNodes].map(n=>stored(n,depth+1,style)).join('');
  if(name==='s'){const count=Number(p.getAttributeNS(TEXT,'c')||1);if(!Number.isInteger(count)||count<1||count>1000)throw Error('ODT deleted whitespace exceeds safety limits.');return styles.inline(' '.repeat(count),props)}if(name==='tab')return '\t';if(name==='line-break')return '<br>';if(name==='a'){const href=p.getAttributeNS('http://www.w3.org/1999/xlink','href')||'';return /^(https?:|mailto:)/i.test(href)?'<a href="'+esc(href)+'">'+children()+'</a>':children()}if(paragraph){const tag=name==='h'?'h'+Math.min(6,Math.max(1,Number(p.getAttributeNS(TEXT,'outline-level'))||1)):'p';return '<'+tag+styles.paragraphAttrs(style)+'>'+children()+'</'+tag+'>'}return children();
 }
 for(const [key,record]of records){const list=byKey.get(key)||[];if(record.kind==='insert'&&list.length===2&&list[0].localName==='change-start'&&list[1].localName==='change-end'){
   const [start,end]=list,p=host(start),q=host(end);if(!p||!q||ends.get(key)!==starts.get(key)+1)continue;const i=body.indexOf(p),j=body.indexOf(q);let members;
   if(p!==q&&edge(start,p,'before')&&edge(end,q,'before'))members=body.slice(i,j);
   else if(p!==q&&edge(start,p,'after')&&edge(end,q,'after'))members=body.slice(i+1,j+1);
   else if(i===0&&j===body.length-1&&(p!==q||key.startsWith('ForgeBlockChange_'))&&edge(start,p,'before')&&edge(end,q,'after'))members=body.slice(i,j+1);
   if(!members?.length||!members.every(isParagraph))continue;for(const node of members)safe(node);plans.push({key,list});add(before,members[0],opening(record));add(after,members.at(-1),closing());
  }else if(record.kind==='delete'&&list.length===1&&list[0].localName==='change'){
   const marker=list[0],p=host(marker);if(!p)continue;const paragraphs=[...record.node.children].filter(n=>!(n.namespaceURI===OFFICE&&n.localName==='change-info'));if(!paragraphs.length||!paragraphs.every(isParagraph))continue;let members,side;
   const right=paragraphs.length>1&&edge(marker,p,'before')&&empty(paragraphs.at(-1)),left=paragraphs.length>1&&edge(marker,p,'after')&&empty(paragraphs[0]);
   if(left&&right&&sameParagraph(p,paragraphs[0])&&sameParagraph(p,paragraphs.at(-1))&&p.getElementsByTagNameNS(OFFICE,'annotation').length)continue;
   if(left&&(!right||sameParagraph(p,paragraphs[0])&&!sameParagraph(p,paragraphs.at(-1)))){members=paragraphs.slice(1);side='after'}else if(right){members=paragraphs.slice(0,-1);side='before'}else if((paragraphs.length>1||key.startsWith('ForgeBlockChange_'))&&body.length===1&&empty(p)){members=paragraphs;side='before';drop.add(p)}
   if(!members?.length)continue;for(const node of paragraphs)safe(node,false);plans.push({key,list});add(side==='before'?before:after,p,opening(record)+bounded(members.map(n=>stored(n)).join(''))+closing());
  }
 }
 // Consume only after all supported ranges have passed validation. Remaining
 // records are still checked by the inline reader before a document is returned.
 for(const {key,list}of plans){records.delete(key);for(const marker of list)marker.remove()}
 const render=(node,value)=>(before.get(node)||'')+(drop.has(node)?'':value)+(after.get(node)||'');render.count=plans.length;return render;
}

// A list-only replacement has no paragraph anchors for whole-container history.
// When a single item's plain text is the only difference, keep one native list
// and let the ordinary inline revision writer own both ranges and their metadata.
export function projectOdtListReplacement(doc){
 const blocks=doc.content||[];
 if(blocks.length!==2&&blocks.length!==3)return doc;
 const [removed,added,tail]=blocks;
 if(removed?.type!=='blockRevision'||added?.type!=='blockRevision'||
    removed.attrs?.kind!=='delete'||added.attrs?.kind!=='insert'||
    !removed.attrs.id||removed.attrs.id!==added.attrs.id||
    (tail&&(tail.type!=='paragraph'||tail.content?.length||tail.attrs?.paragraphBoundaryChange||tail.attrs?.paragraphChange)))return doc;
 if([removed,added].some(n=>n.content?.length!==1||n.content[0].type!=='bulletList'||
    n.attrs.operation==='move'||n.attrs.body||n.attrs.resolved))return doc;
 const before=removed.content[0],after=added.content[0];
 if(!before.content?.length||before.content.length!==after.content?.length||
    before.content.length<3||before.content.length>10000)return doc;
 const sameAttrs=(a,b)=>JSON.stringify(a.attrs||{})===JSON.stringify(b.attrs||{});
 if(!sameAttrs(before,after))return doc;
 let replacement;
 for(const [i,item] of before.content.entries()){
  const next=after.content[i],oldText=plainOdtText(item),newText=plainOdtText(next);
  if(item.type!=='listItem'||next.type!=='listItem'||!oldText||!newText||!sameAttrs(item,next)||!sameAttrs(item.content[0],next.content[0]))return doc;
  if(oldText.text===newText.text)continue;
  if(replacement||i===0||i===before.content.length-1)return doc;
  const p=odtReplacementParagraph(removed,added,item.content[0],oldText,newText);
  replacement={index:i,item:{...item,content:[p]}};
 }
 if(!replacement)return doc;
 const items=before.content.slice();
 items[replacement.index]=replacement.item;
 return {...doc,content:[{...before,content:items},...blocks.slice(2)]};
}

function plainOdtText(container){
 if(container.content?.length!==1)return null;
 const paragraph=container.content[0],text=paragraph.content?.[0];
 if(paragraph.type!=='paragraph'||paragraph.content?.length!==1||text.type!=='text'||
    text.marks?.length||!text.text||text.text.trim()!==text.text||/[^\S ]| {2}/.test(text.text))return null;
 if([container,paragraph,text].some(n=>n.attrs?.paragraphChange||n.attrs?.paragraphBoundaryChange||n.attrs?.rowChange))return null;
 return text;
}

function odtReplacementParagraph(removed,added,paragraph,oldText,newText){
 const marked=(text,revision)=>({...text,marks:[{type:'reviewChange',attrs:revision.attrs}]});
 return {...paragraph,content:[marked(oldText,removed),marked(newText,added)]};
}

// Keep the table and its neighboring cells in place. Only the paired plain
// paragraphs in one ordinary cell become native inline suggestions.
export function projectOdtCellReplacement(doc){
 const [table,tail]=doc.content||[];
 if(table?.type!=='table'||doc.content.length>2||
    (tail&&(tail.type!=='paragraph'||tail.content?.length||tail.attrs?.paragraphChange||tail.attrs?.paragraphBoundaryChange)))return doc;
 const rows=table.content||[],width=rows[0]?.content?.length;
 if(!width||width>100||width*rows.length<2||width*rows.length>10000)return doc;
 let changed=false;
 const output=[];
 for(const row of rows){
  if(row.type!=='tableRow'||row.attrs?.rowChange||row.content?.length!==width)return doc;
  const cells=[];
  for(const cell of row.content){
   const attrs=cell.attrs||{};
   if(cell.type!=='tableCell'||(attrs.colspan??1)!==1||(attrs.rowspan??1)!==1||
      attrs.colwidth?.length||attrs.rowChange)return doc;
   if(plainOdtText(cell)){cells.push(cell);continue}
   if(changed||cell.content?.length!==2)return doc;
   const [removed,added]=cell.content;
   if(removed.type!=='blockRevision'||added.type!=='blockRevision'||
      removed.attrs?.kind!=='delete'||added.attrs?.kind!=='insert'||
      !removed.attrs.id||removed.attrs.id!==added.attrs.id||
      [removed,added].some(n=>n.attrs.operation==='move'||n.attrs.body||n.attrs.resolved))return doc;
   const oldText=plainOdtText(removed),newText=plainOdtText(added);
   if(!oldText||!newText||oldText.text===newText.text||
      JSON.stringify(removed.content[0].attrs||{})!==JSON.stringify(added.content[0].attrs||{}))return doc;
   const paragraph=odtReplacementParagraph(removed,added,removed.content[0],oldText,newText);
   cells.push({...cell,content:[paragraph]});
   changed=true;
  }
  output.push({...row,content:cells});
 }
 return changed?{...doc,content:[{...table,content:output},...doc.content.slice(1)]}:doc;
}
