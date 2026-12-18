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
 const access=(method,value)=>new Promise((resolve,reject)=>{
  const tx=db.transaction('drafts','readwrite',{durability:'strict'}),store=tx.objectStore('drafts');
  const req=method==='put'?store.put(value,slot):store[method](slot);
  tx.oncomplete=()=>resolve(req.result);
  tx.onabort=()=>reject(Error('Private draft storage failed'));
 });
 const params=iv=>({name:'AES-GCM',iv,additionalData:enc.encode(slot)});
 return {
  async read(){
   const item=await access('get');
   if(item)return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt(params(item.iv),cryptoKey,item.data)));
  },
  async write(snapshot){
   const iv=crypto.getRandomValues(new Uint8Array(12));
   const data=await crypto.subtle.encrypt(params(iv),cryptoKey,enc.encode(JSON.stringify(snapshot)));
   await access('put',{iv,data});
  },
  clear:()=>access('delete')
 };
}
