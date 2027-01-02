import {test} from 'node:test';
import assert from 'node:assert/strict';
import {saveExportCopy,exportDelivery} from '../src/export-picker.mjs';
for(const stage of ['picker','permission','write','revocation','success']){
 test('Save a copy checks destination lifetime and permissions at '+stage,async()=>{
  const events=[];
  let active=true,checks=0;
  const file=new Blob(['synthetic export']);
  const options={
   file,current:()=>active,
   async authorize(){
    if(stage==='permission'||stage==='revocation'&&checks)throw Error('Export disabled');
    checks++;
   },
   async picker(){
    if(stage==='picker')active=false;
    return {async createWritable(){
     events.push('open');
     return {
      async write(data){assert.equal(data,file);events.push('write');if(stage==='write')active=false},
      async close(){events.push('close')},async abort(){events.push('abort')}
     };
    }};
   }
  };
  if(stage==='success'){
   assert(await saveExportCopy(options));
   assert.deepEqual(events,['open','write','close']);
  }else{
   await assert.rejects(saveExportCopy(options),/no longer current|Export disabled/);
   assert.deepEqual(events,['picker','permission'].includes(stage)?[]:['open','write','abort']);
  }
 });
}

for(const sharing of [false,true]){
 test((sharing?'Share':'Save')+' rechecks ownership and authorization for each prepared handoff',async()=>{
  let current=false,checks=0,calls=0,allowed=false,leave=false;
  const notices=[];
  const send=exportDelivery(()=>current,async()=>{
   checks++;
   if(!allowed)throw Error('unavailable');
   if(leave)current=false;
  },message=>notices.push(message));
  const deliver=()=>calls++;
  await send(deliver,sharing);
  assert.equal(checks,0);
  current=true;
  await send(deliver,sharing);
  assert.equal(calls,0);
  allowed=true;leave=true;
  await send(deliver,sharing);
  assert.equal(calls,0);
  current=true;leave=false;
  await send(deliver,sharing);
  assert.equal(calls,1);
  allowed=false;
  await send(deliver,sharing);
  assert.equal(calls,1);
  assert.equal(checks,4);
  assert.equal(notices.length,4);
 });
}
test('local sharing begins synchronously and cancellation stays quiet',async()=>{
 const notices=[];
 const send=exportDelivery(()=>true,null,message=>notices.push(message));
 let started=false;
 const done=send(()=>{started=true;throw new DOMException('Canceled','AbortError')},true);
 assert(started);
 await done;
 assert.deepEqual(notices,[]);
});
