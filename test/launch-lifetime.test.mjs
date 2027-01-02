import test from 'node:test';
import assert from 'node:assert/strict';
import {consumeLaunchFiles} from '../src/pwa-actions.mjs';

test('late OS picker errors stay in their original workspace and the next launch still works',async()=>{
 let current=true,reads=0;
 const received=[],errors=[];
 const open=files=>consumeLaunchFiles({files},f=>received.push(f.name),e=>errors.push(e),()=>current);
 const next={getFile:async()=>{reads++;return new File(['new'],'New.txt')}};
 const pending=Promise.withResolvers();
 const old=open([{getFile:()=>pending.promise},next]);
 current=false;
 pending.reject(new Error('Previous file is unavailable'));
 await old;
 assert.deepEqual(errors,[]);
 assert.equal(reads,0);
 current=true;
 await open([next]);
 assert.deepEqual(received,['New.txt']);
});

test('an expired launch reports neither validation nor deferred importer errors',async()=>{
 let active=false;
 const errors=[];
 const open=(files,accept)=>consumeLaunchFiles({files},accept,e=>errors.push(e),()=>active);
 await open(Array(11).fill({}));
 active=true;
 await open([{getFile:async()=>new File(['fixture'],'Example.pdf')}],async()=>{
  active=false;
  throw Error('Previous import stopped');
 });
 assert.deepEqual(errors,[]);
});
