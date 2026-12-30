import {test} from 'node:test';
import assert from 'node:assert/strict';
import {saveExportCopy} from '../src/export-picker.mjs';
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
