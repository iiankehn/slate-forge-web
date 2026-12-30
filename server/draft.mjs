const enc=new TextEncoder();
export async function drafts({installation,key},name,id){
 const slot=JSON.stringify([installation,name,id]);
 const cryptoKey=await crypto.subtle.importKey('jwk',{kty:'oct',k:key},{name:'AES-GCM'},false,['encrypt','decrypt']);
 const db=await new Promise((resolve,reject)=>{
  const req=indexedDB.open('forge-server-drafts',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('drafts');
  req.onsuccess=()=>resolve(req.result);
  req.onerror=req.onblocked=()=>reject(Error('Private draft storage unavailable'));
 });
 // Each encrypted write already has a fresh random IV. Compare that
 // generation inside the same transaction as the write or deletion.
 let observed;
 const access=(method,value)=>new Promise((resolve,reject)=>{
  const tx=db.transaction('drafts','readwrite',{durability:'strict'}),store=tx.objectStore('drafts');
  const expected=observed;
  const reading=method==='get';
  const req=reading||expected?store.get(slot):store.getKey(slot);
  let conflict=false;
  if(!reading)req.onsuccess=()=>{
   if(expected?!(req.result?.iv instanceof Uint8Array&&req.result.iv.length===expected.length&&
      expected.every((byte,i)=>req.result.iv[i]===byte)):req.result!==undefined){
    conflict=true;tx.abort();return;
   }
   if(method==='put')store.put(value,slot);
   else if(expected)store.delete(slot);
  };
  tx.oncomplete=()=>{
   if(!reading)observed=value?.iv;
   resolve(reading?req.result:undefined);
  };
  tx.onabort=()=>reject(Error(conflict?'Private draft changed. Reopen to check the current copy.':'Private draft storage failed'));
 });
 const params=iv=>({name:'AES-GCM',iv,additionalData:enc.encode(slot)});
 return {
  async read(){
   const item=await access('get');
   const snapshot=item?JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt(params(item.iv),cryptoKey,item.data))):undefined;
   observed=item?.iv;
   return snapshot;
  },
  async write(snapshot){
   const iv=crypto.getRandomValues(new Uint8Array(12));
   const data=await crypto.subtle.encrypt(params(iv),cryptoKey,enc.encode(JSON.stringify(snapshot)));
   await access('put',{iv,data});
  },
  clear:()=>access('delete')
 };
}
