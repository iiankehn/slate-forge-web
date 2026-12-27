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
