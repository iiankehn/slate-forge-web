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
 let expected='pending';
 function advance(next){
  if(storage.getItem(name)!==expected)throw Error('Restore progress changed. Check the workspace before retrying.');
  if(next)storage.setItem(name,next);
  else clearRestore(storage,id);
  expected=next;
 }
 return {
  savedPDFs(){advance('pdf')},
  savedDocuments(){advance('text')},
  finish(){advance(null)}
 };
}

// Serialize writers and interruption acknowledgment across same-origin tabs.
// Older browsers retain the existing marker and revision checks.
export function withRestoreLock(locks,id,run,busy){
 if(!locks)return run();
 return locks.request(key(id),{ifAvailable:true},lock=>lock?run():busy());
}
