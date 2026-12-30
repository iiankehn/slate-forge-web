// An ended row is the decision point. Until it commits, the independent
// databases retain their records behind reversible, writer-visible holds.
// The journal never contains document bytes, scan text or recovery keys.
// A reserved non-workspace key. Existing v1 readers skip ended entries.
const journal='forge-removal-v1';
const tools=[
 ['slate-forge-pdf-drafts','drafts','key'],
 ['slate-forge-tools','items','id'],
 ['slate-forge-ocr-drafts','drafts','workspace']
];
function requireMatch(ok){if(!ok)throw Error('Workspace removal changed.')}
function mutate(db,table,key,apply){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(table,'readwrite',{durability:'strict'});
  const store=tx.objectStore(table),request=store.get(key);
  request.onsuccess=()=>{
   try{apply(store,request.result)}catch{tx.abort()}
  };
  tx.oncomplete=()=>resolve();
  tx.onabort=()=>reject(Error('Workspace change was not committed.'));
 });
}
function open(factory,[name,table,keyPath]){
 return new Promise((resolve,reject)=>{
  const req=factory.open(name,1);
  req.onupgradeneeded=()=>req.result.createObjectStore(table,{keyPath});
  req.onerror=req.onblocked=()=>reject(Error('Tool storage unavailable.'));
  req.onsuccess=()=>resolve(req.result);
 });
}
async function changeTool(factory,spec,{target,token},phase){
 const [,table,field]=spec,ocr=field==='workspace';
 const key=ocr?target:'ended:'+target;
 const db=await open(factory,spec);
 try{
  await mutate(db,table,key,(store,old)=>{
   if(phase==='hold'){
    requireMatch(!old||ocr&&!old.ended);
    store.put({[field]:key,ended:true,cleanupHold:token,previous:old});
    return;
   }
   if(phase==='cancel'){
    if(old?.cleanupHold!==token)return;
    if(old.previous===undefined)store.delete(key);
    else{
     requireMatch(ocr&&old.previous.workspace===target);
     store.put(old.previous);
    }
    return;
   }
   if(old?.ended&&old.clearedBy===token)return;
   requireMatch(old?.ended&&old.cleanupHold===token);
   if(!ocr){
    const cursor=store.openCursor();
    cursor.onsuccess=()=>{
     const row=cursor.result;
     if(!row)return;
     if(row.value.workspace===target)row.delete();
     row.continue();
    };
   }
   store.put({[field]:key,ended:true,clearedBy:token,...(ocr?{text:''}:{})});
  });
 }finally{db.close()}
}

export function removalCoordinator(factory,db,read){
 const guard=(locks,run)=>{
  if(!locks)throw Error('A secure browser with Web Locks is required to coordinate removal.');
  return locks.request(journal,run);
 };
 async function settle(entry){
  const {target,token,revision,committed}=entry;
  requireMatch(entry.ended===true&&typeof target==='string'&&target&&target!==journal&&
   typeof token==='string'&&token&&Number.isSafeInteger(revision)&&revision>=0&&typeof committed==='boolean');
  if(committed){
   const row=await read(target);
   requireMatch(row?.ended===true&&row.removal===token&&row.revision===revision+1);
  }
  for(const spec of tools)await changeTool(factory,spec,entry,committed?'finish':'cancel');
  await mutate(await db(),'workspaces',journal,(store,current)=>{
   requireMatch(current?.token===token&&current.committed===committed&&current.target===target);
   store.delete(journal);
  });
  return committed?'finished':'cancelled';
 }
 return {
  pending:()=>read(journal),
  async resume(locks){
   if(!await read(journal))return;
   return guard(locks,async()=>{
    const entry=await read(journal);
    if(entry)return settle(entry);
   });
  },
  remove(locks,target,revision,current){
   return guard(locks,async()=>{
    requireMatch(typeof target==='string'&&target&&target!==journal&&Number.isSafeInteger(revision)&&revision>=0);
    const token=crypto.randomUUID();
    const entry={id:journal,ended:true,target,token,revision,committed:false};
    const device=await db();
    await mutate(device,'workspaces',journal,(store,previous)=>{
     requireMatch(!previous&&current());
     store.add(entry);
    });
    try{
     for(const spec of tools)await changeTool(factory,spec,entry,'hold');
     await mutate(device,'workspaces',target,(store,row)=>{
      requireMatch(current()&&!row?.ended&&(!row||row.state?.id===target)&&(row?.revision??0)===revision);
      store.put({id:target,ended:true,revision:revision+1,updated:Date.now(),removal:token});
      store.put({...entry,committed:true});
     });
    }catch{
     await settle(entry);
     return 'cancelled';
    }
    try{return await settle({...entry,committed:true})}
    catch{return 'incomplete'}
   });
  }
 };
}
