import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {inlineAccess,registeredOrigin} from './inline.mjs';
import {token,hash} from './store.mjs';

const client='https://editor.test';
test('client origin requires explicit exact HTTPS',()=>{
 assert.equal(registeredOrigin(''),'');
 assert.equal(registeredOrigin(client),client);
 for(const uri of ['https://*.test','https://bad;host','http://editor.test',client+'/extra',client+'?x',client+'/',client+'#x'])assert.throws(()=>registeredOrigin(uri));
});
test('private grant binds owner, client, verifier, expiry, parent and scope',()=>{
 const sessions=new Map([['parent',{name:'sam',until:3600000}]]);
 const call=inlineAccess(client,sessions);
 const verifier=token(),challenge=createHash('sha256').update(verifier).digest('base64url');
 const approve=(extra={})=>call('inlineConsent',{name:'sam',client,challenge,...extra},'parent',0).code;
 const redeem=(code,extra={},now=1)=>call('inlineExchange',{client,verifier,code,...extra},undefined,now);
 assert.throws(()=>approve({name:'another'}));
 assert.throws(()=>approve({client:'https://another.test'}));
 assert.throws(()=>redeem(approve(),{},60000));
 const first=approve();
 assert.throws(()=>redeem(first,{verifier:token()}));
 assert.throws(()=>redeem(first));
 const code=approve(),id='inline:'+hash(redeem(code).grant);
 assert.throws(()=>redeem(code));
 assert.throws(()=>approve());
 assert.equal(call('home',{},id,2).steward,false);
 for(const action of ['invite','serverDiagnostics','studioList','open','save','authorizeExport','second','logout'])
  assert.throws(()=>call(action,{id:'private-another'},id,2));
 assert.equal(call('open',{id:'private-sam'},id,2),undefined);
 sessions.delete('parent');
 assert.throws(()=>call('home',{},id,3));
});

import {service} from './service.mjs';
import {initialize,config,connect} from './store.mjs';
import {TOTP} from 'otpauth';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

test('delegated private lease enforces read, export, revocation and expiry',t=>{
 const dir=mkdtempSync(join(tmpdir(),'forge-inline-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 t.mock.timers.enable({apis:['Date'],now:Date.now()});
 const c=config({DATA:dir,ORIGIN:'https://forge.example',INSTALLATION:token()});
 const invite=initialize(c),store=connect(c);
 t.after(()=>store.db.close());
 const call=service({...store,space:()=>80},{client});
 const name='steward',password=token(),setup=call('setup',{name,password,invite});
 const otp=new TOTP({secret:setup.secret});
 call('confirm',{savedCode:setup.codes[0],code:otp.generate()},setup.cookie);
 t.mock.timers.tick(31000);
 const pending=call('beginLogin',{name,password});
 const owner=call('verifyLogin',{challenge:pending.challenge,code:otp.generate()},pending.cookie).cookie;
 function grant(){
  const verifier=token(),challenge=createHash('sha256').update(verifier).digest('base64url');
  const {code}=call('inlineConsent',{name,challenge,client},owner);
  return 'inline:'+hash(call('inlineExchange',{client,code,verifier}).grant);
 }
 const id='private-'+name,first=grant();
 assert.equal(call('home',{},first).steward,false);
 assert.throws(()=>call('serverDiagnostics',{},first),{status:403});
 const {base,lease,receipt:version}=call('open',{id,name},first);
 assert.throws(()=>call('open',{id,name},owner),{status:423});
 store.run('UPDATE settings SET allowExport=0');
 assert.throws(()=>call('authorizeExport',{id,lease,base,version},first),{status:403});
 call('disconnect',{},first);
 assert.throws(()=>call('home',{},first),{status:401});
 const second=grant();
 call('open',{id,name},second);
 t.mock.timers.tick(1800001);
 assert.throws(()=>call('home',{},second),{status:401});
 const last=grant();
 call('logout',{},owner);
 assert.throws(()=>call('home',{},last),{status:401});
});
