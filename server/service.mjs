import {inlineAccess} from './inline.mjs';
import {admission} from './admission.mjs';
import {passkeyService} from './passkeys.mjs';
import {handleNotices,isNoticeAction} from './notices.mjs';
import {format,isStudioId,resourcesId} from './workspace.mjs';
import {parseSave} from './validate-save.mjs';
import {TOTP,Secret} from 'otpauth';
import {scryptSync,timingSafeEqual} from 'node:crypto';
import {blank,check,hash,token} from './store.mjs';
const derive=(password,salt)=>scryptSync(password,salt,32,{N:65536,maxmem:128*1024*1024});
function verify(secret,code,step){
 if(!secret||typeof code!=='string'||!/^\d{6}$/.test(code))return null;
 const now=Date.now();
 const delta=new TOTP({secret}).validate({token:code,timestamp:now,window:1});
 const next=Math.floor(now/30000)+delta;
 return delta!==null&&next>(step??-1)?next:null;
}
export function service(store,{revision,limits,client}={}){
 const {get,run,transaction,space,all}=store;
 const sessions=new Map(),pending=new Map(),attempts=admission(limits);
 const inline=inlineAccess(client,sessions,(name,id)=>isStudioId(id)&&id!==resourcesId&&
  get('SELECT 1 FROM accounts WHERE name=? AND granted=1',name)&&
  get('SELECT 1 FROM docs WHERE id=? AND owner IS NULL',id));
 const startedAt=Date.now();
 const build=/^[a-f0-9]{40}$/.test(revision)?revision:null;
 const account=name=>get('SELECT * FROM accounts WHERE name=?',name);
 const access=name=>get('SELECT state FROM account_access WHERE name=?',name)?.state;
 const passkeys=passkeyService(store,{sessions,access,revoke,pending});
 function revoke(name,afterCommit=finish=>finish()){
  for(const [id,s] of sessions)if(s.name===name){
   run('UPDATE docs SET expires=0 WHERE holder=?',hash(id));
  }
  afterCommit(()=>{
   passkeys.clear(name);
   for(const [id,s] of sessions)if(s.name===name)sessions.delete(id);
   for(const [id,s] of pending)if(s.name===name)pending.delete(id);
  });
 }
 function handle(action,input,cookie,afterCommit,peer){
  const now=Date.now();
  function note(kind){
   // The admin change and its fixed event type share the same commit.
   run('INSERT INTO admin_activity(kind,at) VALUES(?,?)',kind,now);
   run('DELETE FROM admin_activity WHERE id <= (SELECT id FROM admin_activity ORDER BY id DESC LIMIT 1 OFFSET 50)');
  }
  for(const map of [sessions,pending])for(const [k,v] of map)if(v.until<=now)map.delete(k);
  const delegated=inline(action,input,cookie,now);
  if(delegated)return delegated;
  if(action==='disconnect'){
   check(cookie?.startsWith('inline:'));
   run('UPDATE docs SET expires=0 WHERE holder=?',hash(cookie));
   afterCommit(()=>sessions.delete(cookie));
   return {};
  }
  const {name,password,code}=input;
  if(action==='cancelAuth'){
   passkeys.cancel(cookie);
   pending.delete(cookie);
   return {};
  }
  function authenticate(user,method='either'){
   check(['either','primary','second'].includes(method));
   const first=method==='second'?null:verify(user.secret,code,user.step);
   const second=method==='primary'?null:verify(user.second,code,user.secondStep);
   if(first===null&&second===null){
    if(action==='verifyLogin'){
     check(pending.has(cookie),401,'Too many attempts. Sign in again.');
     check(false,403,'Check your authenticator code and try again.');
    }
    check(false);
   }
   run('UPDATE accounts SET step=?,secondStep=? WHERE name=?',first??user.step,second??user.secondStep,user.name);
   const id=token();
   afterCommit(()=>{
    pending.delete(cookie);
    sessions.set(id,{name:user.name,verifiedAt:now,until:now+3600000});
    attempts.success(user.name);
   });
   return {cookie:id};
  }
  if(action==='verifyLogin'){
   const challenge=pending.get(cookie);
   check(challenge?.kind==='signin'&&challenge.id===input.challenge,401,'Sign in again to request a new verification.');
   if(++challenge.tries>=5)pending.delete(cookie);
   const user=account(challenge.name);
   check(user&&user.password===challenge.password&&user.secret===challenge.version&&access(user.name)!=='suspended');
   return authenticate(user,input.method);
  }
  const flow=action==='beginLogin'?'login':action;
  if(['login','resetPassword','setup','recover','confirm','secondConfirm'].includes(flow)){
   attempts.source(flow,peer,now);
   if(!['confirm','secondConfirm'].includes(flow))check(typeof name==='string'&&name.length<=32);
  }
  function enroll(user,kind){
   const id=token(),secret=new Secret({size:20}).base32;
   const codes=kind==='second'?[]:Array.from({length:8},()=>token().slice(0,22));
   pending.set(id,{name:user.name,kind,secret,codes,until:now+600000,version:user.secret,invite:user.invite,parent:cookie});
   return {cookie:id,secret,codes};
  }
  if(action==='resetPassword'){
   check(typeof password==='string'&&password.length>=14&&password.length<=256,400,'Use 14 to 256 characters for your new password.');
   const user=account(name);
   attempts.account(flow,name,!!user,now);
   const salt=token();
   const replacement=derive(password,salt).toString('hex');
   const first=verify(user?.secret,code,user?.step);
   const second=verify(user?.second,code,user?.secondStep);
   const saved=typeof input.savedCode==='string'?hash(input.savedCode):null;
   const codes=JSON.parse(user?.codes||'[]');
   check(user?.secret&&access(name)!=='suspended'&&codes.includes(saved)&&(first!==null||second!==null),
    403,'Check the account and both codes. Use a fresh authenticator code.');
   run('UPDATE accounts SET salt=?,password=?,step=?,secondStep=?,codes=?,notice=? WHERE name=?',
    salt,replacement,first??user.step,second??user.secondStep,JSON.stringify(codes.filter(value=>value!==saved)),
    'Password reset. All previous sessions ended and one recovery code was used.',name);
   run('DELETE FROM passkeys WHERE name=?',name);
   revoke(name,afterCommit);
   note('passwordReset');
   return {cookie:''};
  }
  if(['setup','recover','login','beginLogin'].includes(action)){
   const keySetup=action==='setup'&&input.keySetup===true;
   check(keySetup?passkeys.enabled&&password===undefined:typeof password==='string'&&password.length<=256);
   const user=account(name);
   if(action==='setup'){
    check(typeof input.invite==='string');
    check(user?.invite&&user.until>now&&hash(input.invite)===user.invite);
    attempts.account(flow,name,true,now);
    if(keySetup){
     const setup=enroll(user,'setup');
     pending.get(setup.cookie).keySetup=true;
     return setup;
    }
    check(password.length>=14,400,'Use at least 14 characters');
    const setup=enroll(user,'setup'),entry=pending.get(setup.cookie);
    entry.salt=token();entry.password=derive(password,entry.salt).toString('hex');
    return setup;
   }
   attempts.account(flow,name,!!user,now);
   const proof=derive(password,user?.salt||'invalid-account');
   check(user?.password&&timingSafeEqual(proof,Buffer.from(user.password,'hex')));
   check(access(name)!=='suspended',403,'Account suspended. Contact the steward.');
   if(action==='recover'){
    const codes=JSON.parse(user.codes);
    check(typeof code==='string'&&codes.includes(hash(code)));
    run("UPDATE accounts SET codes=?,notice='Recovery started. Previous sessions were revoked.' WHERE name=?",JSON.stringify(codes.filter(v=>v!==hash(code))),name);
    run('DELETE FROM passkeys WHERE name=?',name);
    revoke(name);
    return enroll(user,'recover');
   }
   if(action==='beginLogin'){
    const id=token(),challenge=token();
    afterCommit(()=>{
     pending.delete(cookie);
     pending.set(id,{kind:'signin',name,id:challenge,version:user.secret,password:user.password,tries:0,until:now+180000});
    });
    return {cookie:id,challenge,second:Boolean(user.second)};
   }
   return authenticate(user);
  }
  if(action==='confirm'||action==='secondConfirm'){
   const p=pending.get(cookie);
   check(p&&(action==='secondConfirm'?p.kind==='second':['setup','recover'].includes(p.kind)));
   p.tries=(p.tries||0)+1;
   check(p.tries<=10,429,'Wait before trying again');
   const user=account(p.name),step=verify(p.secret,code);
   check(user.secret===p.version&&user.invite===p.invite&&step!==null&&access(p.name)!=='suspended');
   if(p.kind==='second'){
    const parent=sessions.get(p.parent);
    check(parent?.name===p.name&&parent.verifiedAt+300000>now,403,'Sign in again to add an authenticator.');
    run("UPDATE accounts SET second=?,secondStep=?,notice='Second authenticator enrolled.' WHERE name=?",p.secret,step,p.name);
   }else{
    check(p.codes.includes(input.savedCode),400,'Confirm a saved backup code');
    if(p.kind==='setup'){
     check(user.until>now);
     if(p.keySetup){
      check(p.credential,400,'Create your passkey before confirming setup.');
      passkeys.save(p.name,p.credential);
     }
     run('UPDATE accounts SET salt=?,password=?,draftKey=?,invite=NULL WHERE name=?',p.salt??null,p.password??null,token(),p.name);
     run('INSERT INTO docs(id,owner,rev,body) VALUES(?,?,0,?)','private-'+p.name,p.name,blank);
    }
    if(p.kind==='recover')run('DELETE FROM passkeys WHERE name=?',p.name);
    run('UPDATE accounts SET secret=?,step=?,codes=?,second=NULL,secondStep=NULL,notice=? WHERE name=?',
     p.secret,step,JSON.stringify(p.codes.filter(c=>c!==input.savedCode).map(hash)),p.kind==='recover'?'MFA reset. Previous authenticators and codes revoked.':null,p.name);
   }
   revoke(p.name);return {cookie:''};
  }
  const session=sessions.get(cookie);
  check(session,401,'Sign in again');
  const u=account(session.name);
  check(u&&access(u.name)!=='suspended',401,'Sign in again');
  if(action==='addFallback'){
   check(!u.password&&session.verifiedAt+300000>now,403,'Sign in again with your passkey to add a fallback password.');
   check(typeof password==='string'&&password.length>=14&&password.length<=256,400,'Use 14 to 256 characters.');
   const salt=token();
   run("UPDATE accounts SET salt=?,password=?,notice='Fallback password added.' WHERE name=?",salt,derive(password,salt).toString('hex'),u.name);
   return {};
  }
  if(action==='serverDiagnostics'){
   check(u.steward);
   return {revision:build,startedAt,activity:all('SELECT kind,at FROM admin_activity ORDER BY id DESC LIMIT 50')};
  }
  if(isNoticeAction(action)){
   const result=handleNotices(store,action,input,u,now);
   if(action==='noticeSave')note(input.id===undefined?'noticeCreated':'noticeUpdated');
   if(action==='noticeWithdraw')note('noticeWithdrawn');
   return result;
  }
  if(action==='second'){
   check(session.verifiedAt+300000>now,403,'Sign in again to add an authenticator.');
   return enroll(u,'second');
  }
  if(action==='logout'){
   for(const [key,s] of sessions)if(s.parent===cookie){
    run('UPDATE docs SET expires=0 WHERE holder=?',hash(key));
    sessions.delete(key);
   }
   sessions.delete(cookie);
   run('UPDATE docs SET expires=0 WHERE holder=?',hash(cookie));return {cookie:''};
  }
  const free=space(),settings=get('SELECT * FROM settings');
  const status={paused:free<=5,warning:Boolean(u.steward&&free<=10),allowExport:!!settings.allowExport};
  if(action==='saveReady'){
   check(!status.paused,507,'Server saves paused. Storage is low.');
   check(get('SELECT 1 FROM docs WHERE holder=? AND expires>? AND (owner=? OR (owner IS NULL AND ?=1))',
    hash(cookie),now,u.name,u.granted),423,'Lease lost. Reopen to check the current revision.');
   return {name:u.name};
  }
  if(action==='home')return {...status,name:u.name,steward:!!u.steward,shared:!!u.granted,notice:u.notice};
  if(action==='storageStatus'||action==='checkBackup'){
   check(u.steward);
   return {capacity:store.capacity(),paused:status.paused,warning:status.warning,backup:store.backup()};
  }
  if(action==='people'){
   check(u.steward);
   const people=all(`SELECT accounts.name,steward,granted AS studio,
    CASE WHEN secret IS NOT NULL THEN 'enrolled'
    WHEN invite IS NOT NULL AND until>? THEN 'invited'
    WHEN invite IS NOT NULL THEN 'expired'
    WHEN state='invitationRevoked' THEN 'revoked'
    ELSE 'notEnrolled' END AS enrollment
    ,coalesce(state='suspended',0) AS suspended
    FROM accounts LEFT JOIN account_access USING(name) ORDER BY steward DESC,accounts.name`,now);
   return {...status,people:people.map(({name,steward,studio,enrollment,suspended})=>
    ({name,steward:!!steward,studio:!!studio,enrollment,suspended:!!suspended}))};
  }
  if(['invite','grant','policy','revokeInvitation','setWriterSuspended'].includes(action)){
   check(u.steward);
   if(action==='policy'){
    check(typeof input.allow==='boolean');
    if(status.allowExport!==input.allow){
     run('UPDATE settings SET allowExport=?',Number(input.allow));
     note(input.allow?'exportsEnabled':'exportsDisabled');
    }
    return {};
   }
   check(typeof name==='string'&&/^[a-z][a-z0-9_-]{1,31}$/.test(name)&&name!=='steward');
   const writer=account(name),state=access(name);
   if(action==='invite'){
    check(!writer||(!writer.steward&&!writer.password&&!writer.secret&&state==='invitationRevoked'),409,'Name already taken');
    const {studio=true}=input;
    check(typeof studio==='boolean',400,'Choose whether to grant Studio access.');
    check(!writer||input.studio===undefined,409,'Use Issue new invitation to keep this writer’s existing Studio access.');
    const invite=token();
    if(writer){
     run('UPDATE accounts SET invite=?,until=? WHERE name=?',hash(invite),now+86400000,name);
     run('DELETE FROM account_access WHERE name=?',name);
    }else run('INSERT INTO accounts(name,steward,granted,invite,until) VALUES(?,0,?,?,?)',name,Number(studio),hash(invite),now+86400000);
    note('invitationCreated');
    return {invite};
   }
   check(writer&&!writer.steward);
   if(action==='revokeInvitation'){
    check(writer.invite&&!writer.password&&!writer.secret,409,'This invitation is no longer unused. Refresh people.');
    run('UPDATE accounts SET invite=NULL,until=NULL WHERE name=?',name);
    run("INSERT INTO account_access(name,state) VALUES(?,'invitationRevoked')",name);
    revoke(name,afterCommit);
    note('invitationRevoked');
    return {};
   }
   if(action==='setWriterSuspended'){
    check(typeof input.suspended==='boolean',400,'Choose whether the writer can sign in.');
    check(writer.secret,409,'Only enrolled writers can be suspended.');
    if(input.suspended===(state==='suspended'))return {};
    if(input.suspended){
     run("INSERT INTO account_access(name,state) VALUES(?,'suspended')",name);
     revoke(name,afterCommit);
    }else run('DELETE FROM account_access WHERE name=?',name);
    note(input.suspended?'writerSuspended':'writerReactivated');
    return {};
   }
   check(typeof input.allow==='boolean');
   if(Boolean(writer.granted)!==input.allow){
    run('UPDATE accounts SET granted=? WHERE name=?',Number(input.allow),name);
    if(!input.allow)revoke(name,afterCommit);
    note(input.allow?'studioGranted':'studioRemoved');
   }
   return {};
  }
  if(action==='studioList'||action==='studioCreate'){
   check(u.granted);
   if(action==='studioList'){
    return {documents:all(`SELECT id,json_extract(body,'$.state.docs[0].title') AS title
      FROM docs WHERE owner IS NULL AND id LIKE 'studio-%' ORDER BY title,id`)};
   }
   check(!status.paused,507,'Server saves paused. Storage is low.');
   const title=typeof input.title==='string'&&input.title.trim().slice(0,160);
   check(title,400,'Enter a document title.');
   check(get("SELECT count(*) AS count FROM docs WHERE owner IS NULL AND id LIKE 'studio-%' AND id<>?",resourcesId).count<200,409,'Studio holds up to 200 documents.');
   const id='studio-'+token();
   const doc={id,title,content:JSON.parse(blank),layout:{font:'Arial'},history:[],updated:now};
   const body=JSON.stringify({format,state:{id,active:id,docs:[doc],trash:[],snippets:[],templates:[]},pdfs:[],ocr:null});
   run('INSERT INTO docs(id,rev,body) VALUES(?,0,?)',id,body);
   return {id};
  }
  const {id,lease,base,body,receipt,version}=input;
  const studio=isStudioId(id);
  check(studio?u.granted:id==='private-'+u.name);
  const doc=get('SELECT * FROM docs WHERE id=?',id);
  check(doc&&(studio?doc.owner===null:doc.owner===u.name),404,'Missing document');
  // A lease can only be renewed or released by its authenticated owner.
  const leaseUntil=Math.min(now+90000,session.until);
  const held=doc.expires>now,ours=held&&doc.holder===hash(cookie)&&lease===doc.lease;
  if(action==='open'){
   check(name===u.name);
   check(!held||ours,423,'Already open. Retry after the other writer closes or the lease expires.');
   const key=ours?lease:token();
   run('UPDATE docs SET lease=?,holder=?,expires=? WHERE id=?',key,hash(cookie),leaseUntil,id);
   return {...status,lease:key,base:doc.rev,body:doc.body,receipt:doc.receipt,key:u.draftKey,installation:settings.id};
  }
  check(ours,423,'Lease lost. Reopen to check the current revision.');
  if(action==='close'){run('UPDATE docs SET expires=0 WHERE id=?',id);return {}}
  check(base===doc.rev&&version===doc.receipt,409,'Revision changed. Your draft was not applied.');
  if(action==='clearPrivate'){
   check(!studio&&!cookie.startsWith('inline:')&&session.verifiedAt+300000>now,
     403,'Sign in again directly on Server before clearing a private library.');
   check(input.confirmation==='CLEAR '+u.name,400,'Confirm the account name.');
   check(!status.paused,507,'Server saves paused. Storage is low.');
   // Invalidate this lease and advance the revision so even an offline
   // draft with an uncertain previous save cannot replay into the reset.
   run('UPDATE docs SET body=?,receipt=?,rev=rev+1,lease=NULL,holder=NULL,expires=NULL WHERE id=? AND owner=?',
     blank,token(),id,u.name);
   return {base:doc.rev+1};
  }
  if(action==='authorizeExport'){check(settings.allowExport,403,'Exports are disabled by the steward.');return {}}
  if(action==='export'){check(settings.allowExport);return {body:doc.body}}
  check(action==='renew'||action==='save',404);
  if(action==='save'){
   check(!status.paused,507,'Server saves paused. Storage is low.');
   check(typeof body==='string'&&body.length<=180000000&&typeof receipt==='string'&&receipt.length<=128,400,'Invalid document');
   const tree=parseSave(body,id);
   if(studio){
    check(tree?.format===format,400,'Invalid Studio document.');
    const previous=JSON.parse(doc.body).state;
    check(tree.state.id===previous.id&&tree.state.active===previous.active&&
     tree.state.docs.length===1&&tree.state.docs[0].id===previous.active&&
     (id===resourcesId?JSON.stringify(tree.state.trash)===JSON.stringify(previous.trash):tree.state.trash.length===0),
     400,'A Studio save must contain only the open document.');
   }
   run('UPDATE docs SET body=?,receipt=?,rev=rev+1 WHERE id=?',body,receipt,id);
  }
  run('UPDATE docs SET expires=? WHERE id=?',leaseUntil,id);
  return {...status,base:doc.rev+Number(action==='save')};
 }
 return (action,input,cookie,peer,prepare)=>{
  if(cookie?.startsWith('inline:'))check(!action.startsWith('passkey'));
  if(action.startsWith('passkey'))return passkeys.call(action,input,cookie,peer);
  let finish;
  const result=transaction(()=>{
   const result=handle(action,input,cookie,task=>{finish=task},peer);
   if(prepare&&(action==='open'||action==='export'))prepare(sessions.get(cookie).name,result);
   return result;
  });
  finish?.();
  if(action==='checkBackup'){
   // No SQLite transaction or lease held during file I/O. Repeat the
   // session and role check before disclosing the outcome.
   return store.checkBackup().then(outcome=>{
    const current=transaction(()=>handle('storageStatus',{},cookie));
    return {...current,outcome:current.backup==='present'?outcome:'changed',checkedAt:Date.now()};
   });
  }
  return result;
 };
}
