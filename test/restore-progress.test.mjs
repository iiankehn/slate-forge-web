import test from 'node:test';
import assert from 'node:assert/strict';
import {beginRestore,clearRestore,interruptedRestore} from '../src/restore-progress.mjs';

test('interruption progress is scoped to its workspace and cleared on acknowledgment',()=>{
 const items=new Map();
 const storage={getItem:k=>items.get(k),setItem:(k,v)=>items.set(k,v),removeItem:k=>items.delete(k)};
 const progress=beginRestore(storage,'one');
 assert.match(interruptedRestore(storage,'one'),/first write/);
 assert.equal(interruptedRestore(storage,'two'),null);
 assert.throws(()=>beginRestore(storage,'one'),/previous restore/);
 const other=beginRestore(storage,'two');
 progress.savedPDFs();
 assert.match(interruptedRestore(storage,'one'),/PDF batch was saved/);
 progress.savedDocuments();
 assert.match(interruptedRestore(storage,'one'),/OCR draft was not confirmed/);
 assert.deepEqual([...items.values()],['text','pending']);
 other.finish();
 assert.equal(interruptedRestore(storage,'two'),null);
 clearRestore(storage,'one');
 assert.equal(items.size,0);
});

test('a lost or changed marker cannot acknowledge a successful restore',()=>{
 const items=new Map();
 const storage={getItem:k=>items.get(k),setItem:(k,v)=>items.set(k,v),removeItem:k=>items.delete(k)};
 const first=beginRestore(storage,'one');
 first.savedPDFs();
 clearRestore(storage,'one');
 assert.throws(()=>first.finish(),/progress changed/);
 const second=beginRestore(storage,'one');
 assert.throws(()=>first.savedDocuments(),/progress changed/);
 assert.match(interruptedRestore(storage,'one'),/first write/);
 second.finish();
});
