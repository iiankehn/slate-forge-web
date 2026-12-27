// This marker contains only a phase. The source archive or locked recovery
// copy stays authoritative if the tab closes between database transactions.
const key=id=>'slate-forge.restore.v1.'+id;
const messages={
 pending:'The first write was not confirmed.',
 pdf:'The PDF batch was saved. Document saving was not confirmed.',
 text:'Documents were saved. The OCR draft was not confirmed.'
};
export function interruptedRestore(storage,id){
 const phase=storage.getItem(key(id));
 return phase?messages[phase]||'The last write was not confirmed.':null;
}
export function clearRestore(storage,id){storage.removeItem(key(id))}
export function beginRestore(storage,id){
 const name=key(id);
 if(storage.getItem(name))throw Error('Check the previous restore before retrying.');
 storage.setItem(name,'pending');
 return {
  savedPDFs(){storage.setItem(name,'pdf')},
  savedDocuments(){storage.setItem(name,'text')},
  finish(){clearRestore(storage,id)}
 };
}
