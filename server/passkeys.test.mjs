import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {DatabaseSync} from 'node:sqlite';
import {TOTP} from 'otpauth';
import {config,connect,initialize,token,snapshot} from './store.mjs';
import {service} from './service.mjs';
import {relyingParty} from './passkeys.mjs';

function fixture(t,origin='https://forge.test:8443'){
 const dir=mkdtempSync(join(tmpdir(),'forge-keys-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const c=config({DATA:dir,ORIGIN:origin,INSTALLATION:token()});
 return {c,invite:initialize(c)};
}
function enrolled(t,origin){
 const {c,invite}=fixture(t,origin);
 const store=connect(c);
 t.after(()=>store.db.close());
 const call=service({...store,space:()=>80}),name='steward',password=token();
 const setup=call('setup',{name,password,invite});
 const otp=new TOTP({secret:setup.secret});
 call('confirm',{savedCode:setup.codes[0],code:otp.generate({timestamp:Date.now()-30000})},setup.cookie);
 const {cookie}=call('login',{name,password,code:otp.generate()});
 return {c,store,call,cookie,setup,name,password};
}
test('IP origin keeps ordinary MFA and has no passkey ceremony',async t=>{
 const ip='https://192.0.2.1:8443';
 assert.equal(relyingParty(ip),null);
 assert.equal(relyingParty('https://[::1]:8443'),null);
 const {call,cookie}=enrolled(t,ip);
 assert.equal(call('home',{},cookie).name,'steward');
 assert.equal((await call('passkeyList',{},cookie)).enabled,false);
 await assert.rejects(call('passkeyStart',{}),{status:400});
 await assert.rejects(call('passkeyCreate',{label:'Phone'},cookie),{status:400});
});
test('passwordless challenges are scoped, short lived and rate limited',async t=>{
 t.mock.timers.enable({apis:['Date'],now:Date.now()});
 const {call,cookie,store,name,password,setup}=enrolled(t);
 const label='Phone';
 await assert.rejects(call('passkeyCreate',{label}),{status:401});
 const creation=await call('passkeyCreate',{label,name:'another'},cookie);
 assert.equal(creation.options.rp.id,'forge.test');
 assert.equal(creation.options.user.name,name);
 assert.equal(creation.options.authenticatorSelection.userVerification,'required');
 assert.equal(creation.options.authenticatorSelection.residentKey,'required');
 const failed=await call('passkeyStart',{});
 await assert.rejects(call('passkeyLogin',{response:{id:'unknown'}},failed.cookie),{status:403});
 await assert.rejects(call('passkeyLogin',{},failed.cookie),{status:403});
 const start=await call('passkeyStart',{});
 assert.equal(start.options.userVerification,'required');
 assert.equal(start.options.rpId,'forge.test');
 assert.throws(()=>call('home',{},start.cookie),{status:401});
 await assert.rejects(call('passkeyRegister',{},start.cookie),{status:403});
 await assert.rejects(call('passkeyLogin',{},cookie),{status:403});
 t.mock.timers.tick(120001);
 await assert.rejects(call('passkeyLogin',{},start.cookie),{status:403});
 await assert.rejects(call('passkeyRegister',{},cookie),{status:403});
 for(let i=0;i<60;i++)await call('passkeyStart',{});
 await assert.rejects(call('passkeyStart',{}),{status:429});
 t.mock.timers.tick(180000);
 await assert.rejects(call('passkeyCreate',{label},cookie),{status:403});
 const ref=token();
 store.run('INSERT INTO passkeys VALUES(?,?,?,?,?,?,0,?)',token(),ref,name,token(),label,new Uint8Array([1]),Date.now());
 await assert.rejects(call('passkeyRemove',{ref},cookie),{status:403});
 assert.equal((await call('passkeyList',{},cookie)).keys.length,1);
 call('recover',{name,password,code:setup.codes[1]});
 assert.equal(store.get('SELECT count(*) AS n FROM passkeys').n,0);
 assert.throws(()=>call('home',{},cookie),{status:401});
});
test('only a separate offline candidate gains passkeys and records survive snapshot restore',t=>{
 const {c}=fixture(t);
 const previous=new DatabaseSync(c.path);
 previous.exec('DROP TABLE passkeys');
 previous.close();
 const before=readFileSync(c.path);
 const backup=join(c.dir,'before'),candidate={...c,path:join(c.dir,'next')};
 snapshot(c,backup);
 snapshot(candidate,backup,true);
 assert.throws(()=>connect(candidate,false,{requireCurrent:true}),/offline updater/);
 const store=connect(candidate,false,{prepareCandidate:true,requireCurrent:true});
 store.run('INSERT INTO passkeys VALUES(?,?,?,?,?,?,?,?)',token(),token(),'steward',token(),'Phone',new Uint8Array([1,2]),7,Date.now());
 const record=store.get('SELECT * FROM passkeys');
 store.db.close();
 const after=join(c.dir,'after'),restored={...c,path:join(c.dir,'restored')};
 snapshot(candidate,after);
 snapshot(restored,after,true);
 const reopened=connect(restored,false,{requireCurrent:true});
 assert.deepEqual(reopened.get('SELECT * FROM passkeys'),record);
 reopened.db.close();
 assert.deepEqual(readFileSync(c.path),before);
});
test('retired links are inert and populated offline updates preserve local credentials and data',async t=>{
 const {c,store,call,cookie,name,password,setup}=enrolled(t);
 assert.equal(store.get("SELECT count(*) n FROM sqlite_schema WHERE name='identities'").n,0);
 store.db.exec('CREATE TABLE identities(provider TEXT,client TEXT,subject TEXT,name TEXT,PRIMARY KEY(provider,subject)) STRICT');
 for(const id of ['apple','google']){
  store.run('INSERT INTO identities VALUES(?,?,?,?)',id,'legacy',token(),name);
  for(const action of ['providerOptions','providerList','providerStart','providerFinish','providerRemove']){
   for(const session of [undefined,cookie])await assert.rejects(async()=>call(action,{id},session),e=>[401,403,404].includes(e.status));
  }
 }
 assert.equal(call('home',{},cookie).name,name);
 store.run('INSERT INTO passkeys VALUES(?,?,?,?,?,?,?,?)',token(),token(),name,token(),'Tablet',new Uint8Array([1]),5,Date.now());
 const records=s=>['accounts','docs','identities','passkeys','settings'].map(table=>s.all('SELECT * FROM '+table));
 const before=records(store);
 const backup=join(c.dir,'legacy'),candidate={...c,path:join(c.dir,'candidate')};
 snapshot(c,backup);
 snapshot(candidate,backup,true);
 const next=connect(candidate,false,{prepareCandidate:true,requireCurrent:true});
 try{
  assert.deepEqual(records(next),before);
  const login=service(next);
  assert.throws(()=>login('home',{},cookie),{status:401});
  const otp=new TOTP({secret:setup.secret});
  const auth=login('login',{name,password,code:otp.generate({timestamp:Date.now()+30000})});
  assert.equal(login('home',{},auth.cookie).name,name);
 }finally{next.db.close()}
});
