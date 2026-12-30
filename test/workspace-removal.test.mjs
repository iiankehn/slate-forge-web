import test from 'node:test';
import assert from 'node:assert/strict';
import {IDBFactory,IDBObjectStore} from 'fake-indexeddb';
import {deviceStore} from '../src/device-storage.mjs';
import {toolStore} from '../src/tool-storage.mjs';
import {pdfDraftStore} from '../src/pdf-drafts.mjs';
import {ocrDraftStore} from '../src/ocr-drafts.mjs';
import {createRecoveryCode,sealWorkspace,openWorkspace,recoveryStore} from '../src/recovery.mjs';

const locks={request:(_,run)=>run()};
const active=()=>true;
async function seed(){
 const factory=new IDBFactory(),device=deviceStore(factory),pdf=toolStore(factory);
 const ocr=ocrDraftStore(factory),draft=pdfDraftStore(factory);
 for(const id of ['first','second']){
  await device.put({id,docs:[{title:id}]},0);
  const file={workspace:id,id:'pdf-'+id,bytes:new Uint8Array([1,2]),name:'fixture',state:{text:id}};
  await pdf.put(file);
  await draft.stage(file);
  await ocr.put(id,'scan '+id);
 }
 return {factory,device,pdf,draft,ocr};
}
async function kept({device,pdf,draft,ocr},id){
 assert.equal((await device.get(id)).state.docs[0].title,id);
 assert.equal((await pdf.list(id)).length,1);
 assert.equal((await draft.list(id)).length,1);
 assert.equal(await ocr.get(id),'scan '+id);
}
function abortWrites(t,condition){
 const proto=IDBObjectStore.prototype,put=proto.put;
 const undo=()=>{proto.put=put};
 t.after(undo);
 proto.put=function(row,...rest){
  if(condition(this.transaction.db.name,row)){
   this.transaction.abort();
   return;
  }
  return put.call(this,row,...rest);
 };
 return undo;
}

test('interruption before the decision restores all holds without deleting documents',async t=>{
 const f=await seed();
 // Fail the device decision and interrupt the compensating OCR write.
 const resume=abortWrites(t,(name,row)=>!!row.removal||name==='slate-forge-ocr-drafts'&&!row.ended);
 await assert.rejects(f.device.removal.remove(locks,'first',1,active));
 assert.equal((await f.device.get('first')).revision,1);
 assert.equal(await f.ocr.get('first'),null);
 resume();
 const reopened=deviceStore(f.factory);
 assert.equal(await reopened.removal.resume(locks),'cancelled');
 await kept(f,'first');await kept(f,'second');
 await f.ocr.put('first','later scan');
 assert.equal(await reopened.removal.resume(locks),undefined);
 assert.equal(await f.ocr.get('first'),'later scan');
});

for(const database of ['slate-forge-pdf-drafts','slate-forge-tools','slate-forge-ocr-drafts']){
 test('restart after a committed deletion interrupted in '+database,async t=>{
  const f=await seed(),recovery=recoveryStore(f.factory),code=createRecoveryCode();
  const copy=await sealWorkspace({id:'first',docs:[{title:'separate'}]},code);
  await recovery.put(copy,0);
  const original=await recovery.get(copy.id);
  const resume=abortWrites(t,(name,row)=>name===database&&!!row.clearedBy);
  assert.equal(await f.device.removal.remove(locks,'first',1,active),'incomplete');
  assert((await f.device.get('first')).ended);
  await assert.rejects(f.device.put({id:'first',docs:[]},1));
  await assert.rejects(f.ocr.put('first','late'));
  await assert.rejects(f.pdf.put({workspace:'first',id:'late'}));
  await assert.rejects(f.draft.stage({workspace:'first',id:'late'}));
  await assert.rejects(f.device.removal.remove(locks,'second',1,active));
  await kept(f,'second');
  resume();
  const reopened=deviceStore(f.factory);
  assert.equal(await reopened.removal.resume(locks),'finished');
  assert.equal(await reopened.removal.resume(locks),undefined);
  assert.deepEqual(await f.pdf.list('first'),[]);
  assert.deepEqual(await f.draft.list('first'),[]);
  assert.equal(await f.ocr.get('first'),null);
  assert.equal((await reopened.get('first')).revision,2);
  await kept(f,'second');
  assert.deepEqual(await recovery.get(copy.id),original);
  assert.equal((await openWorkspace(original,code)).docs[0].title,'separate');
 });
}
test('a mismatching decision cannot clear an independent store',async t=>{
 const f=await seed();
 const resume=abortWrites(t,(name,row)=>!!row.clearedBy);
 assert.equal(await f.device.removal.remove(locks,'first',1,active),'incomplete');
 resume();
 const req=f.factory.open('document-studio-device');
 await new Promise((resolve,reject)=>{
  req.onsuccess=()=>{
   const tx=req.result.transaction('workspaces','readwrite');
   tx.objectStore('workspaces').put({id:'first',revision:3,state:{id:'first',docs:[{title:'first'}]}});
   tx.oncomplete=resolve;tx.onabort=reject;
  };
 });
 await assert.rejects(f.device.removal.resume(locks));
 assert.equal((await f.pdf.list('first')).length,1);
 assert.equal((await f.draft.list('first')).length,1);
 assert.equal((await f.device.get('first')).revision,3);
 await kept(f,'second');
});
