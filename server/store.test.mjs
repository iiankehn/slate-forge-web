import {compareBackup} from './backup-check.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,renameSync,appendFileSync,rmSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {DatabaseSync} from 'node:sqlite';
import {TOTP} from 'otpauth';
import {config,connect,initialize,snapshot,blank,token,backupPresence} from './store.mjs';
import {service} from './service.mjs';

test('invitation, exclusive reads, low storage, reconnect, MFA replacement and portable restore',async t=>{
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
 const revision='a'.repeat(40),startedAt=Date.now();
 const call=service({...store,space:()=>free,checkBackup:async()=>'match'},{revision});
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
 const diagnostics=()=>call('serverDiagnostics',{},admin.cookie);
 assert.deepEqual(diagnostics(),{revision,startedAt,activity:[]});
 assert.throws(()=>call('serverDiagnostics',{},null),{status:401});
 const invite=name=>call('invite',{name},admin.cookie).invite;
 const aliceInvite=invite('alice'),blairInvite=invite('blair');
 const people=()=>call('people',{},admin.cookie).people;
 assert.deepEqual(people().find(row=>row.name==='alice'),{name:'alice',steward:false,studio:true,enrollment:'invited',suspended:false});
 const a=enroll('alice',aliceInvite),b=enroll('blair',blairInvite);
 assert.equal(people().find(row=>row.name==='alice').enrollment,'enrolled');
 assert.throws(()=>call('people',{},a.cookie),{status:403});
 assert.throws(()=>call('noticeFeed',{},null),{status:401});
 assert.throws(()=>call('noticeList',{},a.cookie),{status:403});
 assert.throws(()=>call('noticeSave',{},a.cookie),{status:403});
 assert.throws(()=>call('noticeWithdraw',{},a.cookie),{status:403});
 assert.throws(()=>call('storageStatus',{},a.cookie),{status:403});
 assert.throws(()=>call('checkBackup',{},a.cookie),{status:403});
 assert.throws(()=>call('serverDiagnostics',{},a.cookie),{status:403});
 assert.throws(()=>invite('alice'),{status:409});
 call('policy',{allow:true},admin.cookie);
 assert.deepEqual(diagnostics().activity.map(({kind})=>kind),['invitationCreated','invitationCreated']);
 for(let i=0;i<52;i++)call('policy',{allow:i%2===1},admin.cookie);
 const recent=diagnostics().activity;
 assert.equal(recent.length,50);
 assert.deepEqual(recent.slice(0,2).map(event=>({...event})),[{kind:'exportsEnabled',at:Date.now()},{kind:'exportsDisabled',at:Date.now()}]);
 assert.equal(store.get('SELECT count(*) AS count FROM admin_activity').count,50);
 assert(recent.every(event=>Object.keys(event).sort().join(',')==='at,kind'));
 const notice={kind:'announcement',message:'Private fixture message',
  starts:new Date(Math.ceil(Date.now()/60000)*60000).toISOString(),
  ends:new Date(Math.ceil(Date.now()/60000)*60000+3600000).toISOString()};
 call('noticeSave',notice,admin.cookie);
 const {id:noticeId,revision:noticeRevision}=call('noticeList',{},admin.cookie).notices[0];
 call('noticeSave',{...notice,id:noticeId,revision:noticeRevision},admin.cookie);
 call('noticeWithdraw',{id:noticeId,revision:noticeRevision+1},admin.cookie);
 assert.deepEqual(diagnostics().activity.slice(0,3).map(({kind})=>kind),['noticeWithdrawn','noticeUpdated','noticeCreated']);
 assert(!JSON.stringify(diagnostics()).includes(notice.message));
 for(const [available,warning,paused] of [[11,false,false],[10,true,false],[5,true,true],[6,true,false]]){
  free=available;
  const status=call('storageStatus',{},admin.cookie);
  assert.equal(status.warning,warning);
  assert.equal(status.paused,paused);
  assert(status.capacity.availableBytes<=status.capacity.totalBytes);
  assert(!('capacity' in call('home',{},a.cookie)));
 }
 free=80;
 const backupPath=join(dir,'fixture-backup');
 assert.equal(backupPresence(join(dir,'missing-mount','forge.sqlite')),'unknown');
 assert.equal(backupPresence(backupPath),'missing');
 appendFileSync(backupPath,'synthetic database');
 assert.equal(backupPresence(backupPath),'incomplete');
 appendFileSync(backupPath+'.sha256','unverified');
 assert.equal(backupPresence(backupPath),'present');
 assert.throws(()=>call('studioList',{},admin.cookie),{status:403});
 const id=call('studioCreate',{title:'X'},a.cookie).id;
 const other=call('studioCreate',{title:'Y'},b.cookie).id;
 assert.deepEqual(call('studioList',{},b.cookie).documents.map(row=>({...row})),[{id,title:'X'},{id:other,title:'Y'}]);
 const open=(user,target=id)=>call('open',{name:user.name,id:target},user.cookie);
 assert.throws(()=>open(admin));
 assert.throws(()=>call('open',{name:'steward',id:'private-alice'},admin.cookie));
 assert.throws(()=>call('invite',{name:'test'},a.cookie));
 assert.throws(()=>call('saveReady',{},a.cookie),{status:423});
 assert.throws(()=>call('open',{name:a.name,id},a.cookie,'peer',()=>{throw Error('capacity')}),/capacity/);
 const otherReader=open(b);
 call('close',{id,lease:otherReader.lease},b.cookie);
 const x=open(a),y=open(b,other),ref={id,lease:x.lease,base:x.base,version:null};
 assert.equal(call('saveReady',{},a.cookie).name,a.name);
 assert.throws(()=>open(b),{status:423});
 assert.throws(()=>call('export',ref,b.cookie));
 const withText=(initial,text)=>{
  const tree=JSON.parse(initial.body);
  tree.state.docs[0].tags=['Manuscript','Draft'];
  tree.state.snippets=[{name:'Greeting',text:'Hello'}];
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
 assert.throws(()=>call('saveReady',{},a.cookie),{status:507});
 free=6;assert.equal(save().base,1);assert.throws(save,{status:409});
 // Every rejection must leave the previously acknowledged body and receipt
 // available to the other writer after lease expiry.
 for(const change of [
  (s,d)=>d.tags='Draft',
  (s,d)=>d.tags=['x'.repeat(31)],
  (s,d)=>d.tags=[null],
  (s,d)=>d.updated={},
  (s,d)=>s.snippets=[null],
  (s,d)=>s.snippets=[{name:'Note',text:[]}],
  (s,d,tree)=>tree.pdfs=[{id:'p',bytes:'JVBERg==',name:'A',state:{order:{}}}],
  (s,d)=>d.history={},
  (s,d)=>d.history=[{content:{type:'doc',content:[]}}],
  (s,d)=>d.content={type:'doc',content:[{type:'unknown'}]},
  (s,d)=>d.layout={orientation:'invalid'},
  (s,d)=>s.templates.push({...d,content:{type:'paragraph'}}),
  (s,d)=>s.trash.push(d)
 ]){
  const tree=JSON.parse(body);
  change(tree.state,tree.state.docs[0],tree);
  assert.throws(()=>call('save',{...ref,base:1,version:receipt,receipt:token(),body:JSON.stringify(tree)},a.cookie),{status:400});
 }
 call('policy',{allow:false},admin.cookie);
 assert.throws(()=>call("authorizeExport",{...ref,base:1,version:receipt},a.cookie),{status:403});
 assert.throws(()=>call('export',{...ref,base:1,version:receipt},a.cookie));
 t.mock.timers.tick(91000);
 const next=open(b);assert.equal(next.body,body);assert.equal(next.base,1);assert.equal(next.receipt,receipt);
 assert.throws(save,{status:423});
 assert.throws(()=>call('save',{id,lease:next.lease,base:0,version:null,body,receipt:token()},b.cookie),{status:409});
 assert.equal(open(a,other).body,bodyY);
 const beforeFailure=diagnostics().activity;
 store.db.exec(`CREATE TEMP TRIGGER reject_activity BEFORE INSERT ON admin_activity
 WHEN NEW.kind='studioRemoved' BEGIN SELECT RAISE(ABORT,'Fixture activity write rejected'); END`);
 assert.throws(()=>call('grant',{name:b.name,allow:false},admin.cookie),/Fixture activity write rejected/);
 assert.equal(call('home',{},b.cookie).shared,true);
 assert.equal(call('open',{name:b.name,id,lease:next.lease},b.cookie).lease,next.lease);
 assert.deepEqual(diagnostics().activity,beforeFailure);
 store.db.exec('DROP TRIGGER reject_activity');
 call('grant',{name:b.name,allow:false},admin.cookie);
 assert.throws(()=>call('saveReady',{},b.cookie),{status:401});
 assert.throws(()=>open(b));
 assert.throws(()=>call('studioList',{},b.cookie),{status:401});
 assert.throws(()=>call('authorizeExport',{id,lease:next.lease,base:1,version:receipt},b.cookie),{status:401});
 assert.deepEqual(people().find(row=>row.name==='blair'),{name:'blair',steward:false,studio:false,enrollment:'enrolled',suspended:false});
 const signedIn=call('login',{name:b.name,password,code:otp(b.secret)});
 assert.equal(call('home',{},signedIn.cookie).shared,false);
 assert.equal(call('open',{name:b.name,id:'private-'+b.name},signedIn.cookie).body,blank);
 assert.throws(()=>call('studioList',{},signedIn.cookie),{status:403});
 call('grant',{name:b.name,allow:true},admin.cookie);
 assert.deepEqual(diagnostics().activity.slice(0,2).map(({kind})=>kind),['studioGranted','studioRemoved']);
 assert.equal(call('studioList',{},signedIn.cookie).documents.length,2);
 const privateInvite={name:'temp-writer',studio:false};
 assert.throws(()=>call('invite',privateInvite,signedIn.cookie),{status:403});
 assert.throws(()=>call('invite',{...privateInvite,studio:'false'},admin.cookie),{status:400});
 const temporary=call('invite',privateInvite,admin.cookie).invite;
 assert.equal(people().find(row=>row.name===privateInvite.name).studio,false);
 const pending=call('setup',{name:'temp-writer',invite:temporary,password});
 assert.throws(()=>call('revokeInvitation',{name:'temp-writer'},signedIn.cookie),{status:403});
 assert.throws(()=>call('revokeInvitation',{name:'steward'},admin.cookie),{status:403});
 call('revokeInvitation',{name:'temp-writer'},admin.cookie);
 assert.equal(people().find(row=>row.name==='temp-writer').enrollment,'revoked');
 assert.throws(()=>call('confirm',{savedCode:pending.codes[0],code:otp(pending.secret)},pending.cookie),{status:403});
 assert.throws(()=>call('invite',{...privateInvite,studio:true},admin.cookie),{status:409});
 const replacement=invite('temp-writer');
 assert.notEqual(temporary,replacement);
 assert.throws(()=>call('setup',{name:'temp-writer',invite:temporary,password}),{status:403});
 const privateWriter=enroll('temp-writer',replacement);
 assert.equal(call('home',{},privateWriter.cookie).shared,false);
 assert.throws(()=>call('studioList',{},privateWriter.cookie),{status:403});
 assert.throws(()=>call('studioCreate',{title:'Shared'},privateWriter.cookie),{status:403});
 assert.throws(()=>call('open',{name:privateWriter.name,id},privateWriter.cookie),{status:403});
 assert.equal(call('open',{name:privateWriter.name,id:'private-temp-writer'},privateWriter.cookie).body,blank);
 assert.throws(()=>call('revokeInvitation',{name:'temp-writer'},admin.cookie),{status:409});
 const suspend=(name,suspended,cookie=admin.cookie)=>call('setWriterSuspended',{name,suspended},cookie);
 assert.throws(()=>suspend('alice',true,signedIn.cookie),{status:403});
 assert.throws(()=>suspend('steward',true),{status:403});
 const otherMfa=call('second',{},signedIn.cookie);
 const savedAccount=store.get("SELECT * FROM accounts WHERE name='blair'");
 suspend('blair',true);
 assert.equal(people().find(row=>row.name==='blair').suspended,true);
 assert.equal(people().find(row=>row.name==='blair').studio,true);
 assert.throws(()=>call('home',{},signedIn.cookie),{status:401});
 assert.throws(()=>call('login',{name:b.name,password,code:otp(b.secret)}),/suspended/);
 assert.throws(()=>call('recover',{name:b.name,password,code:b.codes[1]}),/suspended/);
 assert.throws(()=>call('secondConfirm',{code:otp(otherMfa.secret)},otherMfa.cookie),{status:403});
 assert.deepEqual(store.get("SELECT * FROM accounts WHERE name='blair'"),savedAccount);
 suspend('blair',false);
 assert.throws(()=>call('home',{},signedIn.cookie),{status:401});
 const reactivated=call('login',{name:b.name,password,code:otp(b.secret)});
 assert.equal(call('open',{name:b.name,id:'private-'+b.name},reactivated.cookie).body,blank);
 assert.equal(call('studioList',{},reactivated.cookie).documents.length,2);
 assert.deepEqual(diagnostics().activity.slice(0,2).map(({kind})=>kind),['writerReactivated','writerSuspended']);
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
 const pendingInvite=invite('late');
 assert.equal(people().find(row=>row.name==='late').enrollment,'invited');
 const delayed=call('checkBackup',{},admin.cookie);
 t.mock.timers.tick(86400000);
 await assert.rejects(delayed,{status:401});
 const returned=call('login',{name:admin.name,password,code:otp(admin.secret)});
 assert.equal(call('people',{},returned.cookie).people.find(row=>row.name==='late').enrollment,'expired');
 assert.throws(()=>call('setup',{name:'late',invite:pendingInvite,password}));
 const rows=()=>store.db.prepare('SELECT * FROM accounts ORDER BY name').all();
 const accounts=rows();
 const activity=call('serverDiagnostics',{},returned.cookie).activity;
 const moved=c.path+'.moved';
 renameSync(c.path,moved);
 assert.throws(()=>call('home',{},active.cookie));
 renameSync(moved,c.path);
 store.db.close();
 const backup=join(dir,'backup'),fresh={...c,path:join(dir,'fresh')};
 snapshot(c,backup);
 assert.equal(await compareBackup(backup),'match');
 snapshot(fresh,backup,true);
 assert.throws(()=>snapshot(fresh,backup,true));
 const restored=connect(fresh);
 assert.deepEqual(restored.db.prepare('SELECT * FROM accounts ORDER BY name').all(),accounts);
 assert.deepEqual(restored.all('SELECT kind,at FROM admin_activity ORDER BY id DESC'),activity);
 assert.equal(restored.get("SELECT body FROM docs WHERE id=?",id).body,body);
 assert.equal(restored.get("SELECT rev FROM docs WHERE id=?",id).rev,1);
 assert.equal(restored.get('SELECT body FROM docs WHERE id=?',other).body,bodyY);
 assert.equal(restored.get("SELECT body FROM docs WHERE owner='alice'").body,blank);
 assert.throws(()=>service(restored)('home',{},active.cookie));
 restored.db.close();
 appendFileSync(backup+'.sha256','bad');
 assert.equal(await compareBackup(backup),'invalid');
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
 assert.deepEqual(libraryB.restore(deps).templates[0].history,[]);
 const legacyState=JSON.parse(saved);
 delete legacyState.state.docs[0].history;
 assert.deepEqual((await library(JSON.stringify(legacyState))).restore(deps).docs[0].history,[]);
 state.templates[0].history=[];
 assert.deepEqual(libraryB.restore(deps),state);
 assert.equal(await libraryB.ocrDraftStore.get(state.id),'Correction');
 const [form]=await libraryB.toolStore.list(state.id);
 assert.deepEqual(form.bytes,pdf.bytes);
 assert.deepEqual(form.state,pdf.state);
 assert.equal(form.revision,1);
 form.bytes.fill(0);form.state.edits.push(2);
 const repacked=JSON.parse(await libraryB.pack(state));
 assert.deepEqual(repacked.pdfs,JSON.parse(saved).pdfs);
 for(const bytes of ["=AAA","AB=A","A==="])await assert.rejects(library(JSON.stringify({...repacked,pdfs:[{...pdf,bytes}]})),/Invalid PDF/);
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

test('checksum failures never alter the backup pair',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'forge-check-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const path=join(dir,'forge.sqlite');
 assert.equal(await compareBackup(path),'unknown');
 appendFileSync(path,'synthetic');
 appendFileSync(path+'.sha256','0'.repeat(64));
 assert.equal(await compareBackup(path),'mismatch');
 assert.equal(readFileSync(path,'utf8'),'synthetic');
 assert.equal(readFileSync(path+'.sha256','utf8'),'0'.repeat(64));
});

test('session boundaries release private and Studio leases and restrict metadata',t=>{
 const dir=mkdtempSync(join(tmpdir(),'forge-sessions-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 t.mock.timers.enable({apis:['Date'],now:Date.now()});
 const configData=config({DATA:dir,ORIGIN:'https://forge.example',INSTALLATION:token()});
 const invitation=initialize(configData);
 const store=connect(configData);
 t.after(()=>store.db.close());
 const call=service({...store,space:()=>80});
 const password=token();
 const adminActions=['people','invite','grant','policy','revokeInvitation','setWriterSuspended',
  'storageStatus','checkBackup','serverDiagnostics','noticeList','noticeSave','noticeWithdraw'];
 function requireSignIn(cookie){
  for(const action of [...adminActions,'home','noticeFeed','studioList','studioCreate','open','close',
   'save','renew','authorizeExport','export','second']){
   assert.throws(()=>call(action,{},cookie),{status:401},action);
  }
 }
 requireSignIn(undefined);
 function enroll(name,invite){
  const setup=call('setup',{name,invite,password});
  requireSignIn(setup.cookie);
  const otp=new TOTP({secret:setup.secret});
  call('confirm',{savedCode:setup.codes[0],code:otp.generate()},setup.cookie);
  return ()=>{
   t.mock.timers.tick(31000);
   return call('login',{name,password,code:otp.generate()}).cookie;
  };
 }
 const stewardSignIn=enroll('steward',invitation);
 const admin=stewardSignIn();
 const signIn=enroll('writer',call('invite',{name:'writer'},admin).invite);
 const first=signIn();
 const firstExpiry=Date.now()+3600000;
 const second=signIn();
 for(const action of adminActions)assert.throws(()=>call(action,{},first),{status:403},action);
 assert.deepEqual(Object.keys(call('home',{},first)).sort(),['allowExport','name','notice','paused','shared','steward','warning']);
 const studio=call('studioCreate',{title:'First'},first).id;
 const ids=['private-writer',studio];
 const open=(id,cookie)=>call('open',{name:'writer',id},cookie);
 assert.throws(()=>call('open',{name:'writer',id:'private-steward'},first),{status:403});
 t.mock.timers.tick(firstExpiry-Date.now()-10000);
 const references=ids.map(id=>{
  const {lease,base,receipt}=open(id,first);
  const ref={id,lease,base,version:receipt};
  call('renew',ref,first);
  assert.throws(()=>open(id,second),{status:423});
  for(const action of ['save','close','renew','export','authorizeExport']){
   assert.throws(()=>call(action,ref,second),{status:423},action);
  }
  return ref;
 });
 t.mock.timers.tick(10000);
 requireSignIn(first);
 for(const ref of references){
  const replacement=open(ref.id,second);
  assert.notEqual(replacement.lease,ref.lease);
  assert.throws(()=>call('save',ref,second),{status:423});
 }
 call('logout',{},second);
 requireSignIn(second);
 const renewed=signIn();
 for(const id of ids)assert.equal(open(id,renewed).base,0);
 const otherSession=signIn();
 const newAdmin=stewardSignIn();
 call('setWriterSuspended',{name:'writer',suspended:true},newAdmin);
 requireSignIn(renewed);
 requireSignIn(otherSession);
 call('setWriterSuspended',{name:'writer',suspended:false},newAdmin);
 const restored=signIn();
 for(const id of ids)assert.equal(open(id,restored).base,0);
 call('grant',{name:'writer',allow:false},newAdmin);
 requireSignIn(restored);
 const privateOnly=signIn();
 assert.equal(open('private-writer',privateOnly).base,0);
 assert.throws(()=>open(studio,privateOnly),{status:403});
});

test('restore and initialization reject orphan SQLite sidecars without publishing a database',t=>{
 const dir=mkdtempSync(join(tmpdir(),'forge-orphan-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const c=config({DATA:dir,ORIGIN:'https://localhost',INSTALLATION:token()});
 initialize(c);
 const backup=join(dir,'snapshot');
 snapshot(c,backup);
 for(const suffix of ['-journal','-wal','-shm']){
  const target={...c,path:join(dir,'target'+suffix+'.sqlite')};
  appendFileSync(target.path+suffix,'retained');
  assert.throws(()=>snapshot(target,backup,true),/sidecar/);
  assert.throws(()=>initialize(target),/sidecar/);
  assert.equal(readFileSync(target.path+suffix,'utf8'),'retained');
  assert.throws(()=>readFileSync(target.path),{code:'ENOENT'});
 }
});

test('SQLITE_FULL and read-only faults preserve the acknowledged manuscript and permit a safe retry',t=>{
 const dir=mkdtempSync(join(tmpdir(),'forge-full-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const c=config({DATA:dir,ORIGIN:'https://localhost',INSTALLATION:token()});
 const invite=initialize(c),store=connect(c);
 t.after(()=>store.db.close());
 const call=service({...store,space:()=>80}),name='steward',password=token();
 const setup=call('setup',{name,password,invite}),otp=new TOTP({secret:setup.secret});
 call('confirm',{savedCode:setup.codes[0],code:otp.generate({timestamp:Date.now()-30000})},setup.cookie);
 const {cookie}=call('login',{name,password,code:otp.generate()});
 const id='private-steward',{lease}=call('open',{name,id},cookie);
 const save=(base,version,receipt,text)=>call('save',{id,lease,base,version,receipt,
  body:JSON.stringify({type:'doc',content:[{type:'paragraph',content:[{type:'text',text}]}]})},cookie);
 const first=token(),next=token();
 assert.equal(save(0,null,first,'acknowledged').base,1);
 const read=()=>store.get('SELECT rev,receipt,body FROM docs WHERE id=?',id),before=read();
 const pages=store.get('PRAGMA page_count').page_count;
 store.db.exec('PRAGMA max_page_count='+pages);
 const retry=()=>save(1,first,next,'later'.repeat(20000));
 assert.throws(retry,{status:507});
 assert.deepEqual(read(),before);
 store.db.exec('PRAGMA max_page_count=10000; PRAGMA query_only=ON');
 assert.throws(retry,/readonly/i);
 assert.deepEqual(read(),before);
 store.db.exec('PRAGMA query_only=OFF');
 assert.equal(retry().base,2);
 assert.throws(retry,{status:409});
 assert.equal(read().receipt,next);
});

test('private clear requires fresh direct ownership, exact confirmation and current lease and revision',t=>{
 const dir=mkdtempSync(join(tmpdir(),'forge-clear-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 t.mock.timers.enable({apis:['Date'],now:Date.now()});
 const c=config({DATA:dir,ORIGIN:'https://forge.example',INSTALLATION:token()});
 const seed=initialize(c),store=connect(c);
 t.after(()=>store.db.close());
 let free=50;
 const call=service({...store,space:()=>free});
 function enroll(name,invite){
  const password=token(),setup=call('setup',{name,password,invite});
  const otp=new TOTP({secret:setup.secret});
  call('confirm',{savedCode:setup.codes[0],code:otp.generate()},setup.cookie);
  t.mock.timers.tick(31000);
  return call('login',{name,password,code:otp.generate()}).cookie;
 }
 const admin=enroll('steward',seed),name='writer';
 const user=enroll(name,call('invite',{name},admin).invite);
 const studio=call('studioCreate',{title:'keep'},user).id;
 const open=id=>{const {base,lease,receipt:version}=call('open',{id,name},user);return {base,lease,version,id,confirmation:'CLEAR writer'}};
 const wrong=open(studio),current=open('private-writer');
 const body=JSON.stringify({type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'My draft'}]}]});
 call('save',{...current,receipt:'saved',body},user);
 const scoped={...current,base:1,version:'saved'};
 const clear=(value,actor=user)=>call('clearPrivate',value,actor);
 const others=()=>store.all("SELECT * FROM docs WHERE id!='private-writer' ORDER BY id");
 const keep=others();
 assert.throws(()=>clear(wrong),{status:403});
 assert.throws(()=>clear(scoped,admin),{status:403});
 assert.throws(()=>clear(current),{status:409});
 assert.throws(()=>clear({...scoped,confirmation:''}),{status:400});
 free=5;assert.throws(()=>clear(scoped),{status:507});free=50;
 assert.equal(store.get("SELECT body FROM docs WHERE id='private-writer'").body,body);
 assert.equal(clear(scoped).base,2);
 assert.throws(()=>call('save',{...scoped,receipt:'stale',body},user),{status:423});
 assert.deepEqual(others(),keep);
 assert.equal(store.get("SELECT body FROM docs WHERE id='private-writer'").body,blank);
 t.mock.timers.tick(301000);
 assert.throws(()=>clear(open('private-writer')),{status:403});
});
