import test from 'node:test';
import assert from 'node:assert/strict';
import {IDBFactory} from 'fake-indexeddb';
import {recoveryStore,createRecoveryCode,sealWorkspace,openWorkspace} from '../src/recovery.mjs';

test('removing encrypted recovery requires its code, preserves other copies and blocks stale writes',async()=>{
 const store=recoveryStore(new IDBFactory()),code=createRecoveryCode(),other=createRecoveryCode();
 const copy=await sealWorkspace({id:'mine'},code),keep=await sealWorkspace({id:'another'},other);
 await store.put(copy,0);
 await store.put(keep,0);
 const wrong=code.slice(0,-1)+(code.endsWith('a')?'b':'a');
 await assert.rejects(store.remove(wrong),/could not unlock/);
 assert.equal((await openWorkspace(await store.get(copy.id),code)).id,'mine');
 await store.remove(code);
 const marker=await store.get(copy.id);
 assert.equal(marker.data,undefined);
 assert.equal(marker.iv,undefined);
 await assert.rejects(store.put(copy,1),/changed/);
 await assert.rejects(store.put(copy,marker.revision),/changed/);
 assert.equal((await openWorkspace(await store.get(keep.id),other)).id,'another');
});

test('a revision acknowledged while proving ownership is preserved',async()=>{
 const store=recoveryStore(new IDBFactory()),code=createRecoveryCode();
 const prior=await sealWorkspace({id:'prior'},code),later=await sealWorkspace({id:'later'},code);
 await store.put(prior,0);
 const read=store.get;
 store.get=async id=>{
  const record=await read(id);
  await store.put(later,record.revision);
  return record;
 };
 await assert.rejects(store.remove(code),/changed/);
 assert.equal((await openWorkspace(await read(prior.id),code)).id,'later');
});
