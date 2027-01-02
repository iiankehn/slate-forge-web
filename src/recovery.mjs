const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const unhex=text=>Uint8Array.from(text.match(/../g),v=>parseInt(v,16));
export function createRecoveryCode(api=crypto){return `DS1-${hex(api.getRandomValues(new Uint8Array(12)))}-${hex(api.getRandomValues(new Uint8Array(32)))}`}
export function parseRecoveryCode(code){const match=/^DS1-([a-f0-9]{24})-([a-f0-9]{64})$/i.exec(String(code).trim());if(!match)throw Error('Enter the complete recovery code.');return {id:match[1].toLowerCase(),key:unhex(match[2])}}
export async function sealWorkspace(state,code,api=crypto){let {id,key}=parseRecoveryCode(code),iv=api.getRandomValues(new Uint8Array(12));let cryptoKey=await api.subtle.importKey('raw',key,'AES-GCM',false,['encrypt']);let bytes=new TextEncoder().encode(JSON.stringify(state));if(bytes.length>120000000)throw Error('Recovery is limited to 120 MB. Export a backup.');const data=await api.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode(id)},cryptoKey,bytes);return {id,iv:iv.buffer,data}}
export async function openWorkspace(record,code,api=crypto){let {id,key}=parseRecoveryCode(code);if(!record||record.removed||id!==record.id)throw Error('No recovery copy was found for this code on this browser.');let cryptoKey=await api.subtle.importKey('raw',key,'AES-GCM',false,['decrypt']);try{let bytes=await api.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(record.iv),additionalData:new TextEncoder().encode(id)},cryptoKey,record.data);return JSON.parse(new TextDecoder().decode(bytes))}catch{throw Error('The code could not unlock this recovery copy.')}}
export function recoveryStore(factory=indexedDB){let promise;function db(){return promise??=new Promise((resolve,reject)=>{let request=factory.open('document-studio-recovery',1);request.onupgradeneeded=()=>request.result.createObjectStore('workspaces',{keyPath:'id'});request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)})}
 return {
 async remove(code){
  const {id}=parseRecoveryCode(code),record=await this.get(id);
  if(!record||record.removed)throw Error('No recovery copy was found for this code on this browser.');
  await openWorkspace(record,code);
  const database=await db();
  await new Promise((resolve,reject)=>{
   const tx=database.transaction('workspaces','readwrite'),store=tx.objectStore('workspaces'),read=store.get(id);
   read.onsuccess=()=>{
    if(!read.result||read.result.removed||read.result.revision!==record.revision){tx.abort();return}
    // Tombstones also reject a suspended writer that has never saved.
    store.put({id,removed:true,revision:record.revision+1});
   };
   tx.oncomplete=resolve;
   tx.onabort=()=>reject(Error('Recovery changed or storage is unavailable. The copy was not removed.'));
  });
 },
 async get(id){let database=await db();return new Promise((resolve,reject)=>{let request=database.transaction('workspaces').objectStore('workspaces').get(id);request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)})},async put(record,expectedRevision){let database=await db();return new Promise((resolve,reject)=>{let transaction=database.transaction('workspaces','readwrite'),store=transaction.objectStore('workspaces'),request=store.get(record.id),conflict=false;request.onsuccess=()=>{if(request.result?.removed||(request.result?.revision||0)!==expectedRevision){conflict=true;transaction.abort();return}store.put({...record,revision:expectedRevision+1,updated:Date.now()})};transaction.oncomplete=()=>resolve(expectedRevision+1);transaction.onabort=()=>reject(Error(conflict?'This recovery copy changed in another tab. Reopen it before saving.':'Recovery storage could not be written.'));transaction.onerror=()=>reject(transaction.error)})}}
}
export class RecoveryWriter{constructor(code,revision,store,api=crypto,collect=null,collectOCR=null){this.collectOCR=collectOCR;this.collect=collect;this.code=code;this.revision=revision;this.store=store;this.api=api;this.tail=Promise.resolve()}
 save(state){let snapshot=structuredClone(state);const task=this.tail.catch(()=>{}).then(async()=>{if(this.collect)snapshot.__recoveryPDFs=await this.collect(snapshot.id);if(this.collectOCR)snapshot.__recoveryOCR=await this.collectOCR(snapshot.id);let record=await sealWorkspace(snapshot,this.code,this.api);this.revision=await this.store.put(record,this.revision);return record});this.tail=task;return task}
}
