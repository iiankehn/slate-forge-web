import assert from 'node:assert/strict';
import test from 'node:test';
import {IDBFactory} from 'fake-indexeddb';
import {randomBytes} from 'node:crypto';
import {drafts} from './draft.mjs';

test('draft cleanup is scoped to the observed ciphertext, installation, member and document',async t=>{
 const previous=globalThis.indexedDB;
 globalThis.indexedDB=new IDBFactory();
 t.after(()=>{globalThis.indexedDB=previous});
 const key=randomBytes(32).toString('base64url');
 const open=(installation='one',name='writer',id='private-writer')=>drafts({installation,key},name,id);
 const old=await open(),empty=await open(),current=await open();
 const others=await Promise.all([open('two'),open('one','second','private-second'),open('one','writer','studio-test')]);
 for(const slot of others)await slot.write({body:'separate'});
 assert.equal(await empty.read(),undefined);
 await old.write({body:'previous',base:0});
 await current.read();
 await current.write({body:'new work',base:1});
 await assert.rejects(empty.clear(),/changed/);
 await assert.rejects(old.clear(),/changed/);
 await assert.rejects(old.write({body:'stale edit'}),/changed/);
 assert.deepEqual(await current.read(),{body:'new work',base:1});
 await current.clear();
 await current.clear();
 assert.equal(await current.read(),undefined);
 for(const slot of others)assert.deepEqual(await slot.read(),{body:'separate'});
});
