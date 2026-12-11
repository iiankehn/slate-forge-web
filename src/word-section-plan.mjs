import {normalizeLayout} from './document-model.mjs';
import {sectionAttrs,sectionGeometry,sectionFurniture,sectionNumbering,importedFurniture} from './sections.mjs';
// Word sections are flat. Expand supported direct child scopes into native
// runs, restoring the effective parent for following content. Never mutate input.
export function nestedWordSectionPlan(doc,settings={}){
 let count=0,nested=false;
 function inspect(node,inside=false,depth=0){if(++count>100000||depth>100)throw Error('Word section content exceeds safety limits.');const section=node.type==='columnSection';if(section&&inside)nested=true;for(const child of node.content||[])inspect(child,inside||section,depth+1)}inspect(doc);
 if(!nested)return null;
 const layout=normalizeLayout(settings),base={...layout,columns:1,pageBreak:true},runs=[];
 function hasSection(node){return node.type==='columnSection'||(node.content||[]).some(hasSection)}
 function review(node){return node.type==='blockRevision'||node.attrs?.rowChange||node.attrs?.paragraphChange||node.attrs?.paragraphBoundaryChange||node.marks?.some(m=>['reviewChange','formatChange'].includes(m.type))||(node.content||[]).some(review)}
 if(review(doc))throw Error('Nested Word page sections with review history require ODT or editable HTML.');
 function scope(nodes,raw,parent,depth){
  if(depth>8)throw Error('Word supports up to eight nested page-section levels.');
  const attrs=sectionAttrs({...raw,orientation:raw.orientation||parent.orientation,columns:raw.columns||1});
  if(!Array.isArray(nodes)||!nodes.length)throw Error('Nested Word page sections need content.');
  const effective={...parent,...sectionGeometry(attrs,parent),...sectionFurniture(attrs,parent),...sectionNumbering(attrs,parent),orientation:attrs.orientation,columns:attrs.columns};
  if(depth>1&&!attrs.pageBreak){
   const keys=['size','margin','orientation','header','footer','pageNumbers'];
   if(parent.columns!==1||keys.some(key=>effective[key]!==parent[key])||(effective.pageNumberStyle||'decimal')!==(parent.pageNumberStyle||'decimal'))throw Error('Nested Word sections that change page design or have a multicolumn parent must start on a new page.');
   const allowed=new Set(['paragraph','heading','text','hardBreak','bulletList','orderedList','listItem','table','tableRow','tableCell','tableHeader']);
   function writing(node,inTable=false,depth=0){if(node.type==='image'){const a=node.attrs||{};return depth===0&&!inTable&&/^data:image\/(png|jpeg);base64,/i.test(a.src||'')&&a.imagePlacement!=='page'&&!['left','right'].includes(a.imageWrap)&&(a.imageShape??'rectangle')==='rectangle'&&(a.imageAlign??'left')==='left'&&Number(a.imageWidth??100)===100}if(!allowed.has(node.type)||['pageBreakBefore','keepTogether','keepWithNext'].some(key=>node.attrs?.[key]===true))return false;if(node.type==='table'&&(inTable||depth!==0))return false;if(['tableCell','tableHeader'].includes(node.type)&&((node.attrs?.colspan??1)!==1||(node.attrs?.rowspan??1)!==1||node.attrs?.colwidth))return false;return (node.content||[]).every(child=>writing(child,inTable||node.type==='table',depth+1))}
   if(!nodes.every(node=>writing(node)))throw Error('Continuous columns support text, lists, plain unmerged tables with automatic cell widths, and full-column inline PNG/JPEG pictures. Embedded tables or pictures, floating or custom-size pictures, notes, nested sections and explicit pagination need a section that starts on a new page.');
  }
  const start=runs.length;let buffer=[],nextBreak=attrs.pageBreak;
  function flush(){if(!buffer.length)return;if(runs.length>=100)throw Error('Word supports up to 100 expanded page sections.');runs.push({nodes:buffer,attrs:sectionAttrs({...effective,...importedFurniture(effective,layout),pageBreak:nextBreak,pageNumberStyle:effective.pageNumberStyle||'decimal'})});buffer=[];nextBreak=true}
  for(const node of nodes||[]){if(node.type==='columnSection'){flush();scope(node.content,node.attrs||{},effective,depth+1);nextBreak=node.attrs?.pageBreak!==false}else{if(hasSection(node))throw Error('Nested Word page sections must be direct children of a page section, outside tables, lists and quotations.');buffer.push(node)}}flush();
  if(attrs.pageStart!==undefined&&runs.length>start&&runs[start].attrs.pageStart===undefined)runs[start].attrs.pageStart=attrs.pageStart;
 }
 let buffer=[];function plain(){if(buffer.length){scope(buffer,{columns:1,orientation:layout.orientation},base,0);buffer=[]}}
 for(const node of doc.content||[]){if(node.type==='columnSection'){plain();scope(node.content,node.attrs||{},base,1)}else buffer.push(node)}plain();
 return runs;
}
