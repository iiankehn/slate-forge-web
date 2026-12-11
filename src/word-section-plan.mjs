import {normalizeLayout} from './document-model.mjs';
import {sectionAttrs,sectionGeometry,sectionFurniture,sectionNumbering,importedFurniture} from './sections.mjs';
// Word sections are flat. Expand direct page-boundary child scopes into native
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
  if(depth>1){if(attrs.pageNumberStyle!==undefined)throw Error('Word cannot preserve nested page-number styles. Use ODT or editable HTML.');if(attrs.pageStart!==undefined)throw Error('Word cannot preserve nested page-number restarts. Use a top-level section.');if(typeof attrs.pageNumbers==='boolean')throw Error('Word cannot preserve nested section page-number visibility. Use ODT or editable HTML.');if(attrs.blankHeader||attrs.blankFooter)throw Error('Word cannot preserve nested sections that clear header or footer text. Use ODT or editable HTML.');if(!attrs.pageBreak)throw Error('Nested Word sections must start on a new page.');}
  if(!Array.isArray(nodes)||!nodes.length)throw Error('Nested Word page sections need content.');
  const effective={...parent,...sectionGeometry(attrs,parent),...sectionFurniture(attrs,parent),...sectionNumbering(attrs,parent),orientation:attrs.orientation,columns:attrs.columns};
  const start=runs.length;let buffer=[],first=true;
  function flush(){if(!buffer.length)return;if(runs.length>=100)throw Error('Word supports up to 100 expanded page sections.');runs.push({nodes:buffer,attrs:sectionAttrs({...effective,...importedFurniture(effective,layout),pageBreak:first?attrs.pageBreak:true,pageNumberStyle:effective.pageNumberStyle||'decimal'})});buffer=[];first=false}
  for(const node of nodes||[]){if(node.type==='columnSection'){flush();scope(node.content,node.attrs||{},effective,depth+1);first=false}else{if(hasSection(node))throw Error('Nested Word page sections must be direct children of a page section, outside tables, lists and quotations.');buffer.push(node)}}flush();
  if(attrs.pageStart!==undefined&&runs.length>start)runs[start].attrs.pageStart=attrs.pageStart;
 }
 let buffer=[];function plain(){if(buffer.length){scope(buffer,{columns:1,orientation:layout.orientation},base,0);buffer=[]}}
 for(const node of doc.content||[]){if(node.type==='columnSection'){plain();scope(node.content,node.attrs||{},base,1)}else buffer.push(node)}plain();
 return runs;
}
