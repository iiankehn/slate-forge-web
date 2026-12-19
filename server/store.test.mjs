import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,renameSync,appendFileSync,rmSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {DatabaseSync} from 'node:sqlite';
import {TOTP} from 'otpauth';
import {config,connect,initialize,snapshot,blank,token} from './store.mjs';
import {service} from './service.mjs';

test('invitation, exclusive reads, low storage, reconnect, MFA replacement and portable restore',t=>{
 const dir=mkdtempSync(join(tmpdir(),'forge-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 t.mock.timers.enable({apis:['Date'],now:Date.now()});
 const c=config({DATA:dir,ORIGIN:'https://forge.example',INSTALLATION:token()});
 assert.throws(()=>connect(c));
 const seed=initialize(c);
 assert.throws(()=>initialize(c));
 assert.throws(()=>connect({...c,id:token()}));
 const store=connect(c);
 let free=80;
 const call=service({...store,space:()=>free});
 const tick=()=>t.mock.timers.tick(31000);
 const otp=secret=>new TOTP({secret}).generate();
 const password=token();
 function enroll(name,invite){
  const setup=call('setup',{name,invite,password});
  assert.throws(()=>call('home',{},setup.cookie));
  const confirm={savedCode:setup.codes[0],code:otp(setup.secret)};
  call('confirm',confirm,setup.cookie);
  assert.throws(()=>call('login',{name,password,code:confirm.code}));
  tick();
  const login=call('login',{name,password,code:otp(setup.secret)});
  return {...setup,name,cookie:login.cookie};
 }
 const admin=enroll('steward',seed);
 const invite=name=>call('invite',{name},admin.cookie).invite;
 const a=enroll('alice',invite('alice')),b=enroll('blair',invite('blair'));
 assert.throws(()=>call('studioList',{},admin.cookie),{status:403});
 const id=call('studioCreate',{title:'X'},a.cookie).id;
 const other=call('studioCreate',{title:'Y'},b.cookie).id;
 assert.deepEqual(call('studioList',{},b.cookie).documents.map(row=>({...row})),[{id,title:'X'},{id:other,title:'Y'}]);
 const open=(user,target=id)=>call('open',{name:user.name,id:target},user.cookie);
 assert.throws(()=>open(admin));
 assert.throws(()=>call('open',{name:'steward',id:'private-alice'},admin.cookie));
 assert.throws(()=>call('invite',{name:'test'},a.cookie));
 const x=open(a),y=open(b,other),ref={id,lease:x.lease,base:x.base,version:null};
 assert.throws(()=>open(b),{status:423});
 assert.throws(()=>call('export',ref,b.cookie));
 const withText=(initial,text)=>{
  const tree=JSON.parse(initial.body);
  tree.state.docs[0].content={type:'doc',content:[{type:'paragraph',content:[{type:'text',text}]}]};
  return JSON.stringify(tree);
 };
 const body=withText(x,'First revision'),bodyY=withText(y,'Other document');
 const refY={id:other,lease:y.lease,base:0,version:null},receiptY=token();
 assert.throws(()=>call('save',{...refY,body,receipt:receiptY},b.cookie),{status:400});
 assert.equal(call('save',{...refY,body:bodyY,receipt:receiptY},b.cookie).base,1);
 assert.equal(call('open',{name:b.name,id:other,lease:y.lease},b.cookie).lease,y.lease);
 const receipt=token();
 const save=()=>call('save',{...ref,body,receipt},a.cookie);
 free=10;assert.equal(call('home',{},admin.cookie).warning,true);
 assert.equal(call('home',{},a.cookie).warning,false);
 free=5;assert.throws(save,{status:507});
 free=6;assert.equal(save().base,1);assert.throws(save,{status:409});
 call('policy',{allow:false},admin.cookie);
 assert.throws(()=>call("authorizeExport",{...ref,base:1,version:receipt},a.cookie),{status:403});
 assert.throws(()=>call('export',{...ref,base:1,version:receipt},a.cookie));
 t.mock.timers.tick(91000);
 const next=open(b);assert.equal(next.body,body);
 assert.throws(save,{status:423});
 assert.throws(()=>call('save',{id,lease:next.lease,base:0,version:null,body,receipt:token()},b.cookie),{status:409});
 assert.equal(open(a,other).body,bodyY);
 call('grant',{name:b.name,allow:false},admin.cookie);
 assert.throws(()=>open(b));
 assert.throws(()=>call('studioList',{},b.cookie),{status:401});
 assert.throws(()=>call('authorizeExport',{id,lease:next.lease,base:1,version:receipt},b.cookie),{status:401});
 assert.equal(open(a).body,body);
 const reset=call('recover',{name:a.name,password,code:a.codes[1]});
 assert.throws(()=>call('recover',{name:a.name,password,code:a.codes[1]}));
 assert.throws(()=>open(a));
 assert.throws(()=>call('home',{},reset.cookie));
 call('confirm',{code:otp(reset.secret),savedCode:reset.codes[0]},reset.cookie);tick();
 const login=call('login',{name:a.name,password,code:otp(reset.secret)});
 const second=call('second',{},login.cookie);
 call('secondConfirm',{code:otp(second.secret)},second.cookie);tick();
 const active=call('login',{name:a.name,password,code:otp(second.secret)});
 assert.match(call('home',{},active.cookie).notice,/Second/);
 const rows=()=>store.db.prepare('SELECT * FROM accounts ORDER BY name').all();
 const accounts=rows();
 const moved=c.path+'.moved';
 renameSync(c.path,moved);
 assert.throws(()=>call('home',{},active.cookie));
 renameSync(moved,c.path);
 store.db.close();
 const backup=join(dir,'backup'),fresh={...c,path:join(dir,'fresh')};
 snapshot(c,backup);snapshot(fresh,backup,true);
 assert.throws(()=>snapshot(fresh,backup,true));
 const restored=connect(fresh);
 assert.deepEqual(restored.db.prepare('SELECT * FROM accounts ORDER BY name').all(),accounts);
 assert.equal(restored.get("SELECT body FROM docs WHERE id=?",id).body,body);
 assert.equal(restored.get("SELECT rev FROM docs WHERE id=?",id).rev,1);
 assert.equal(restored.get('SELECT body FROM docs WHERE id=?',other).body,bodyY);
 assert.equal(restored.get("SELECT body FROM docs WHERE owner='alice'").body,blank);
 assert.throws(()=>service(restored)('home',{},active.cookie));
 restored.db.close();
 appendFileSync(backup+'.sha256','bad');
 assert.throws(()=>snapshot({...c,path:join(dir,'another')},backup,true));
});

test('legacy writing record opens without mutation and round-trips library tools',async()=>{
 const {library,validate}=await import('./workspace.mjs');
 const content={type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'Letter'}]}]};
 const body=JSON.stringify(content),libraryA=await library(body);
 const deps={
  fresh:()=>({id:'test',docs:[],templates:[],snippets:[],trash:[]}),
  blank:(_,content)=>({id:'one',title:'Letter',content,history:[],layout:{}}),
  cleanJSON:structuredClone,normalizeLayout:structuredClone,
  schema:{nodeFromJSON:doc=>({check:()=>assert.deepEqual(doc,content)})}
 };
 const state=libraryA.restore(deps);
 state.templates.push({title:'Sample',content,layout:{}});
 state.docs[0].history.push({content,layout:{}});
 const pdf={id:'form',name:'form.pdf',bytes:Uint8Array.of(0,45,255),state:{edits:[1]}};
 assert.equal(await libraryA.toolStore.put(pdf),1);
 await assert.rejects(libraryA.toolStore.put(pdf),/revision/);
 await libraryA.ocrDraftStore.put(state.id,'Correction');
 const saved=await libraryA.pack(state);
 const libraryB=await library(saved);
 assert.deepEqual(libraryB.restore(deps),state);
 assert.equal(await libraryB.ocrDraftStore.get(state.id),'Correction');
 const [form]=await libraryB.toolStore.list(state.id);
 assert.deepEqual(form.bytes,pdf.bytes);
 assert.deepEqual(form.state,pdf.state);
 assert.equal(form.revision,1);
 assert.throws(()=>validate({...JSON.parse(saved),pdfs:[{...pdf,bytes:'!!!!'}]}));
 assert.throws(()=>validate({...JSON.parse(saved),state:{...state,active:'deleted'}}));
 assert.deepEqual((await library(body)).restore(deps).templates,[]);
});

test('prior storage fails closed while staying available for offline backup and restore',t=>{
 const dir=mkdtempSync(join(tmpdir(),'forge-legacy-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const c=config({DATA:dir,ORIGIN:'https://forge.example',INSTALLATION:token()});
 initialize(c);
 const legacy=new DatabaseSync(c.path);
 legacy.exec('PRAGMA user_version=1');
 const metadata=JSON.stringify({format:'forge-server-workspace-v1',
  state:{templates:[{title:'Existing template',content:JSON.parse(blank)}]},
  pdfs:[{name:'Existing PDF',bytes:'JVBERg=='}]});
 legacy.prepare("INSERT INTO docs(id,rev,body) VALUES('shared',7,?)").run(metadata);
 legacy.close();
 const original=readFileSync(c.path);
 assert.throws(()=>connect(c),/requires a reviewed migration/);
 const backup=join(dir,'backup'),restored={...c,path:join(dir,'restored')};
 snapshot(c,backup);
 snapshot(restored,backup,true);
 assert.deepEqual(readFileSync(c.path),original);
 assert.throws(()=>connect(restored),/requires a reviewed migration/);
 const read=connect(restored,true);
 assert.deepEqual({...read.get("SELECT rev,body FROM docs WHERE id='shared'")},{rev:7,body:metadata});
 read.db.close();
});
