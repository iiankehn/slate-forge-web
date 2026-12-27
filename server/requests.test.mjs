import {PassThrough} from 'node:stream';
import test from 'node:test';
import assert from 'node:assert/strict';
import {bodyReader} from './requests.mjs';

function request(length='10'){
 const req=new PassThrough();
 req.headers={'content-length':length};
 req.complete=true;
 return req;
}
test('bounded uploads keep small requests available and release slots after disconnect, failure and timeout',async()=>{
 const read=bodyReader({max:12,budget:14,slots:2,deadline:120});
 const first=request(),pending=read(first,'writer');
 await assert.rejects(read(request('2'),'writer'),{status:429});
 await assert.rejects(read(request(),'second'),{status:429});
 await assert.rejects(read(request('13'),'third'),{status:413});
 const send=(name)=>read(request('2').end('{}'),name);
 assert.deepEqual(await send('second'),{});
 assert.deepEqual(await send(),{});
 first.destroy(Error('disconnected'));
 await assert.rejects(pending,/disconnected/);
 await assert.rejects(read(request('2').end('[] '),'writer'),{status:413});
 await assert.rejects(read(request('2').end('{'),'writer'),{status:400});
 await assert.rejects(read(request('2').end('!!'),'writer'),{status:400});
 await assert.rejects(read(request(),'writer'));
 assert.deepEqual(await send('writer'),{});
 const chunked=request();
 delete chunked.headers['content-length'];
 assert.deepEqual(await read(chunked.end('{"a":"é"}'),'writer'),{a:'é'});
});

import {boundedJSON,responseBudget} from './requests.mjs';
import {EventEmitter} from 'node:events';
import {clientPeer,admission} from './admission.mjs';

test('large responses reserve UTF-8 wire bytes until finish, close, error or deadline',async()=>{
 const reserve=responseBudget({budget:48,small:12,slots:2,deadline:30});
 const response=()=>Object.assign(new EventEmitter(),{destroy(){this.destroyed=true;this.emit('close')}});
 const doc={body:'á'.repeat(13)};
 for(const event of ['finish','error','close','timeout']){
  const a=response();
  assert.deepEqual(JSON.parse(reserve(a,'a',doc)),doc);
  for(const user of ['a','b'])assert.throws(()=>reserve(response(),user,doc),{status:429});
  assert(reserve(response(),'b',{body:'x'}));
  if(event==='timeout'){
   await new Promise(resolve=>setTimeout(resolve,50));
   assert(a.destroyed);
  }else a.emit(event);
  a.emit('close');
 }
 const text='[,"'.repeat(50);
 assert.equal(boundedJSON(JSON.stringify([text]),1)[0],text);
 assert.throws(()=>boundedJSON('{"unused":[1,2,3]}',3),{status:413});
});

test('only a configured edge supplies quota peers and unrelated flows retain capacity',()=>{
 const proof='a'.repeat(64),read=()=>Buffer.from(proof);
 const req={socket:{remoteAddress:'local'},headersDistinct:{}};
 assert.equal(clientPeer(req,read),'local');
 const peer=value=>{req.headersDistinct['x-forge-edge']=[value];return clientPeer(req,read)};
 assert.throws(()=>peer('b'.repeat(64)+'/127.0.0.1'),{status:403});
 assert.throws(()=>peer(proof+'/other'),{status:403});
 assert.notEqual(peer(proof+'/127.0.0.1'),peer(proof+'/127.0.0.2'));
 const limits=admission({capacity:2,perSource:1});
 limits.source('setup','one',1);
 assert.throws(()=>limits.source('setup','one',2),{status:429});
 limits.source('setup','two',2);
 limits.source('recover','one',3);
 for(let i=0;i<10;i++)limits.account('login','actual',true,1);
 for(let i=0;i<8;i++)limits.account('login',String(i),false,2);
 assert.throws(()=>limits.account('login','actual',true,3),{status:429});
 limits.account('resetPassword','actual',true,3);
});
