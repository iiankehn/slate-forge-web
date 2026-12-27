import {boundedJSON} from './requests.mjs';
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
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const string=(value,max)=>typeof value==='string'&&value.length<=max;
function pdfRecord(pdf){
 requireValid(/^[A-Za-z0-9+/]*={0,2}$/.test(pdf.bytes));
 if(pdf.revision!==undefined)requireValid(Number.isSafeInteger(pdf.revision)&&pdf.revision>=0);
 if(pdf.updated!==undefined)requireValid(Number.isFinite(pdf.updated));
 const state=pdf.state;
 if(state==null)return;
 requireValid(object(state));
 for(const key of ['annotations','widgetRects','textEdits']){
  if(state[key]!==undefined)requireValid(Array.isArray(state[key])&&state[key].every(object));
 }
 for(const key of ['values','xfaValues'])if(state[key]!==undefined)requireValid(object(state[key]));
 if(state.order!==undefined)requireValid(Array.isArray(state.order)&&state.order.length<=250&&
  new Set(state.order).size===state.order.length&&state.order.every(i=>Number.isInteger(i)&&i>=0&&i<state.order.length));
 if(state.rotations!==undefined)requireValid(Array.isArray(state.rotations)&&state.rotations.length<=250&&
  state.rotations.every(angle=>[0,90,180,270].includes(angle)));
}
function record(item){
 requireValid(object(item));
 if(item.title!==undefined)requireValid(typeof item.title==='string');
 if(item.tags!==undefined)requireValid(Array.isArray(item.tags)&&item.tags.length<=10&&item.tags.every(tag=>string(tag,30)));
 for(const key of ['updated','at','wordGoal','deletedAt'])if(item[key]!==undefined)requireValid(Number.isFinite(item[key]));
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
  const tree=boundedJSON(body);
  if(tree.format!==format){document(tree);return tree}
  validate(tree);
  const {state,pdfs}=tree;
  requireValid(typeof state.id==='string'&&state.id.trim());
  requireValid(state.templates.length<=20&&state.snippets.length<=30);
  for(const snippet of state.snippets)requireValid(object(snippet)&&string(snippet.name,80)&&string(snippet.text,10000));
  const documents=[...state.docs,...state.trash];
  unique(documents);
  unique(state.templates,true);
  unique(pdfs);
  // The legacy Studio resource row carries immutable deleted records. The
  // service compares that archive to its previous value on every write.
  for(const item of [...(id===resourcesId?state.docs:documents),...state.templates]){
   record(item);
   if(item.history==null)continue;
   requireValid(Array.isArray(item.history));
   for(const earlier of item.history)record(earlier);
  }
  for(const pdf of pdfs)pdfRecord(pdf);
  return tree;
 }catch{check(false,400,'Invalid document or workspace. The server revision is unchanged.')}
}

// Offline only. Never log titles, identifiers, workspace data or credentials.
export function inventory(store){
 let bad=0,total=0;
 for(const {id,body} of store.db.prepare('SELECT id,body FROM docs').iterate()){
  total++;
  try{
   const tree=parseSave(body,id);
   if(id.startsWith('studio-'))requireValid(tree.format===format&&tree.state.docs.length===1);
  }catch{bad++}
 }
 check(!bad,409,'Offline validation failed for '+bad+' of '+total+' records. Preserve the original and backup. Do not promote.');
 return total;
}
