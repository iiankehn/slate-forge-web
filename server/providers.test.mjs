import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {TOTP} from 'otpauth';
import {generateKeyPair} from 'jose';
import {config,connect,initialize,token,snapshot} from './store.mjs';
import {fixture} from './provider-fixture.mjs';
import {service} from './service.mjs';

test('linked providers verify claims, ownership, single use, recovery and offline restore',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'forge-links-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const c=config({DATA:dir,ORIGIN:'https://forge.test:8443',INSTALLATION:token()});
 const invite=initialize(c),store=connect(c);
 const {config:providers,request,faults}=await fixture(c.origin);
 const source={...store,space:()=>80};
 assert.deepEqual(await service(source)('providerOptions',{}),{ids:[]});
 const call=service(source,{providers,request});
 function enroll(name,invite){
  const password=token(),setup=call('setup',{name,password,invite});
  const otp=new TOTP({secret:setup.secret});
  call('confirm',{code:otp.generate({timestamp:Date.now()-30000}),savedCode:setup.codes[0]},setup.cookie);
  const {cookie}=call('login',{name,password,code:otp.generate()});
  return {name,password,cookie,setup,otp};
 }
 const admin=enroll('steward',invite);
 const writer=enroll('writer',call('invite',{name:'writer'},admin.cookie).invite);
 const {cookie}=writer;
 async function start(id,session){
  const {url,binding}=await call('providerStart',{id,link:!!session},session);
  const p=new URL(url).searchParams;
  assert.equal(p.get('redirect_uri'),c.origin+'/signin/'+id);
  return {id,state:p.get('state'),binding,code:p.get('nonce')+'.'+p.get('code_challenge')};
 }
 const finish=(data,session)=>call('providerFinish',data,session);
 const denied=promise=>assert.rejects(promise,{status:403});
 await assert.rejects(call('providerStart',{id:'apple',link:true}),{status:401});
 faults.discovery={token_endpoint:'https://invalid.example'};
 await denied(start('google'));
 delete faults.discovery;
 for(const id of ['apple','google']){
  await denied(finish(await start(id)));
  const data=await start(id,cookie);
  await denied(finish({...data,binding:'wrong'},cookie));
  await denied(finish({...data,state:'wrong'},cookie));
  await denied(finish(data,admin.cookie));
  assert.deepEqual(await finish(data,cookie),{linked:true});
  await denied(finish(data,cookie));
  await denied(finish(await start(id,admin.cookie),admin.cookie));
  await denied(call('providerRemove',{id},admin.cookie));
  for(const claims of [{iss:'https://invalid.example'},{nonce:'wrong'},{exp:1},{aud:'other'},{azp:'wrong'},{sub:'other'}]){
   faults.claims=claims;
   await denied(finish(await start(id)));
  }
  delete faults.claims;
  faults.key=(await generateKeyPair('RS256')).privateKey;
  await denied(finish(await start(id)));
  delete faults.key;
  const login=await start(id);
  const pending=await finish(login);
  assert.throws(()=>call('home',{},pending.cookie),{status:401});
  await denied(finish(login));
 }
 assert.deepEqual((await call('providerList',{},admin.cookie)).linked,[]);
 assert.equal(store.get('SELECT count(*) n FROM identities').n,2);
 call('setWriterSuspended',{name:'writer',suspended:true},admin.cookie);
 await denied(finish(await start('google')));
 call('setWriterSuspended',{name:'writer',suspended:false},admin.cookie);
 store.db.close();
 const backup=join(dir,'backup'),copy={...c,path:join(dir,'copy')};
 snapshot(c,backup);snapshot(copy,backup,true);
 const restored=connect(copy,false,{requireCurrent:true});
 t.after(()=>restored.db.close());
 const retry=service({...restored,space:()=>80},{providers,request});
 const {url,binding}=await retry('providerStart',{id:'apple'});
 const p=new URL(url).searchParams;
 const mfa=await retry('providerFinish',{id:'apple',binding,state:p.get('state'),code:p.get('nonce')});
 const active=retry('verifyLogin',{challenge:mfa.challenge,code:writer.otp.generate({timestamp:Date.now()+30000})},mfa.cookie);
 assert.equal(retry('home',{},active.cookie).name,'writer');
 await retry('providerRemove',{id:'apple'},active.cookie);
 assert.throws(()=>retry('home',{},active.cookie),{status:401});
 retry('recover',{name:'writer',password:writer.password,code:writer.setup.codes[1]});
 assert.equal(restored.get('SELECT count(*) n FROM identities').n,0);
});
