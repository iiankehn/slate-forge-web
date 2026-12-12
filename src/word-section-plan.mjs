import {continuousWordContent} from './continuous-word-content.mjs';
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
   if(!continuousWordContent(nodes,attrs.columns))throw Error('Continuous columns support automatic cell widths, valid vertical cell merges and full-width headings across two or three table cells, each followed by a data row, and a single two-cell span in a three-cell grid, on either side in the first row or on the left in a later row, with a data row below, direct paragraph keep and page-break settings, plain footnotes outside tables, and rectangular inline PNG/JPEG pictures at 15–99% column width with left, center or right alignment, or at full column width with left alignment. Other horizontal merges, custom cell widths, embedded tables or pictures, floating or shaped pictures, inner scopes and review history require another representation.');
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
