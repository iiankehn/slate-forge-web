import {getSchema} from '@tiptap/core';
import {extensions} from './extensions.mjs';
import {format,validate,resourcesId} from './workspace.mjs';
import {normalizeLayout} from '../src/document-model.mjs';
import {safeLink,safeImage} from '../src/file-safety.mjs';
import {normalizeScene} from '../src/design-model.mjs';
import {check} from './store.mjs';

const schema=getSchema(extensions);
function requireValid(ok){if(!ok)throw Error('Invalid record')}
function structure(node,depth=0){
 requireValid(depth<=100&&typeof node?.type==='string');
 if(node.attrs!==undefined)requireValid(node.attrs&&typeof node.attrs==='object'&&!Array.isArray(node.attrs));
 if(node.type==='image')requireValid(safeImage(node.attrs?.src));
 if(node.type==='link')requireValid(safeLink(node.attrs?.href));
 if(node.type==='designCanvas')normalizeScene(node.attrs?.scene);
 for(const field of ['marks','content']){
  if(node[field]===undefined)continue;
  requireValid(Array.isArray(node[field]));
  for(const child of node[field])structure(child,depth+1);
 }
}
function document(content){
 requireValid(content?.type==='doc');
 structure(content);
 schema.nodeFromJSON(content).check();
}
function record(item){
 document(item.content);
 if(item.layout===undefined)return;
 const layout=item.layout;
 requireValid(layout&&typeof layout==='object'&&!Array.isArray(layout));
 const normalized=normalizeLayout(layout);
 for(const [field,value] of Object.entries(layout)){
  requireValid(value===null||['number','boolean','string'].includes(typeof value));
  if(field==='line'||field==='margin')requireValid(String(normalized[field])===String(value));
  else if(Object.hasOwn(normalized,field))requireValid(normalized[field]===value);
  else if(field==='pageNumberStyle')requireValid(value==='decimal');
  else if(field==='hideFirstPageNumber')requireValid(value===false);
 }
}
function unique(items,optional=false){
 const seen=new Set();
 for(const {id} of items){
  if(optional&&id===undefined)continue;
  requireValid(typeof id==='string'&&id.trim()&&!seen.has(id));
  seen.add(id);
 }
}
export function parseSave(body,id){
 try{
  const tree=JSON.parse(body);
  if(tree.format!==format){document(tree);return tree}
  validate(tree);
  const {state,pdfs}=tree;
  requireValid(typeof state.id==='string'&&state.id.trim());
  const documents=[...state.docs,...state.trash];
  unique(documents);
  unique(state.templates,true);
  unique(pdfs);
  // The legacy Studio resource row carries immutable deleted records. The
  // service compares that archive to its previous value on every write.
  for(const item of [...(id===resourcesId?state.docs:documents),...state.templates]){
   record(item);
   if(item.history===undefined)continue;
   requireValid(Array.isArray(item.history));
   for(const earlier of item.history)record(earlier);
  }
  for(const pdf of pdfs)requireValid(/^[A-Za-z0-9+/]*={0,2}$/.test(pdf.bytes));
  return tree;
 }catch{check(false,400,'Invalid document or workspace. The server revision is unchanged.')}
}
