import {isIP} from 'node:net';
import {generateAuthenticationOptions,generateRegistrationOptions,
 verifyAuthenticationResponse,verifyRegistrationResponse} from '@simplewebauthn/server';
import {token,check} from './store.mjs';

export function relyingParty(origin){
 const host=new URL(origin).hostname;
 return !isIP(host)&&!host.startsWith('[')&&!host.endsWith('.')&&
  (host==='localhost'||host.includes('.'))&&/^[a-z0-9.-]+$/.test(host)?host:null;
}
const supportedAlgorithmIDs=[-7,-257,-8]; // ES256, RS256, EdDSA
const lifetime=120000, recent=300000;
const failure='Passkey verification failed. Try again or use your password and authenticator.';
const denied=()=>check(false,403,failure);
export function passkeyService(store,{sessions,access,revoke,pending}){
 const {transaction,get,run,all}=store;
 const origin=get('SELECT origin FROM settings').origin,rpID=relyingParty(origin);
 const requests=new Map();
 // Use the socket or authenticated edge peer. Edges also limit client
 // addresses before proxying. Registration uses a separate authenticated pool.
 const buckets=new Map();
 let windowEnd=0,starts=0,registrations=0;
 function clear(name){
  for(const [key,value] of requests)if(value.name===name)requests.delete(key);
 }
 function owner(cookie,manage=true){
  const session=sessions.get(cookie),now=Date.now();
  check(session&&session.until>now&&access(session.name)!=='suspended',401,'Sign in again.');
  if(manage)check(session.verifiedAt+recent>now,403,'Sign out and sign in again to manage passkeys.');
  return session;
 }
 // Invitation cookies can stage one public key, never manage an account.
 function registrationOwner(cookie){
  const p=pending.get(cookie);
  if(!p?.keySetup)return owner(cookie);
  const u=get('SELECT invite,until FROM accounts WHERE name=?',p.name);
  check(p.kind==='setup'&&!p.credential&&p.until>Date.now()&&u?.invite===p.invite&&u.until>Date.now(),403,'Restart account setup.');
  return p;
 }
 function save(name,key){
  const {id,handle,label,publicKey,counter}=key;
  check(!get('SELECT 1 FROM passkeys WHERE id=?',id),409,'Passkey already registered.');
  run('INSERT INTO passkeys(id,ref,name,handle,label,publicKey,counter,created) VALUES(?,?,?,?,?,?,?,?)',
   id,token(),name,handle,label,publicKey,counter,Date.now());
 }
 const list=name=>all('SELECT id,ref,label,handle FROM passkeys WHERE name=? ORDER BY created',name);
 function available(req,key){
  if(!req||requests.get(key)!==req||req.until<=Date.now())denied();
 }
 async function begin(register,cookie,input,peer){
  const now=Date.now();
  if(now>=windowEnd){windowEnd=now+60000;starts=registrations=0;buckets.clear()}
  const slow='Too many passkey requests. Wait a minute and try again.';
  if(register){
   transaction(()=>registrationOwner(cookie));
   check(++registrations<=120,429,slow);
  }else{
   const count=buckets.get(peer)||0;
   check(count<(peer?.startsWith('edge:')?120:60)&&starts<600,429,slow);
   buckets.set(peer,count+1);
   starts++;
  }
  const key=register?cookie:token();
  let options,label;
  if(register){
   const name=transaction(()=>registrationOwner(cookie).name);
   label=typeof input.label==='string'?input.label.trim():'';
   check(label&&label.length<=60,400,'Name this passkey using up to 60 characters.');
   const keys=list(name);
   check(!keys.some(k=>k.label===label),409,'Choose a different passkey name.');
   check(keys.length<10,409,'Remove a passkey before adding another.');
   options=await generateRegistrationOptions({rpName:'Slate Forge Server',rpID,userName:name,
    userID:Buffer.from(keys[0]?.handle??token(),'base64url'),timeout:lifetime,
    supportedAlgorithmIDs,attestationType:'none',authenticatorSelection:{residentKey:'required',userVerification:'required'},
    excludeCredentials:keys.map(({id})=>({id}))});
   transaction(()=>check(registrationOwner(cookie).name===name));
   requests.set(key,{register,name,label,handle:options.user.id,challenge:options.challenge,until:now+lifetime});
   return {options};
  }
  check(!(sessions.get(cookie)?.until>now),409,'Sign out before switching accounts.');
  options=await generateAuthenticationOptions({rpID,userVerification:'required',timeout:lifetime});
  requests.delete(cookie);
  requests.set(key,{register,challenge:options.challenge,until:now+lifetime});
  return {options,cookie:key};
 }
 async function finish(register,cookie,response){
  const req=requests.get(cookie);
  available(req,cookie);
  if(req.register!==register||req.used)denied();
  req.used=true;
  try{
   const expected={expectedRPID:rpID,expectedOrigin:origin,expectedChallenge:req.challenge,
    requireUserVerification:true,response};
   // Never hold a SQLite transaction across asynchronous verification.
   if(register){
    transaction(()=>check(registrationOwner(cookie).name===req.name));
    const result=await verifyRegistrationResponse({...expected,supportedAlgorithmIDs}).catch(denied);
    if(!result.verified)denied();
    const {id,publicKey,counter}=result.registrationInfo.credential;
    return transaction(()=>{
     available(req,cookie);
     check(registrationOwner(cookie).name===req.name);
     const keys=list(req.name);
     check(!keys.some(k=>k.label===req.label)&&keys.length<10&&(!keys.length||keys[0].handle===req.handle),409,'Refresh your passkeys and try again.');
     const credential={id,publicKey,counter,handle:req.handle,label:req.label};
     const entry=registrationOwner(cookie);
     if(entry.keySetup){
      entry.credential=credential;
      return {};
     }
     save(req.name,credential);
     run("UPDATE accounts SET notice='A passkey was added.' WHERE name=?",req.name);
     return {};
    });
   }
   if(typeof response?.id!=='string')denied();
   const key=transaction(()=>get('SELECT * FROM passkeys WHERE id=?',response.id));
   if(!key||key.handle!==response.response?.userHandle||access(key.name)==='suspended')denied();
   req.name=key.name;
   const result=await verifyAuthenticationResponse({...expected,credential:{
    id:key.id,publicKey:key.publicKey,counter:key.counter}}).catch(denied);
   if(!result.verified)denied();
   transaction(()=>{
    available(req,cookie);
    if(access(key.name)==='suspended'||!get('SELECT 1 FROM accounts WHERE name=? AND secret IS NOT NULL',key.name))denied();
    const updated=run('UPDATE passkeys SET counter=? WHERE ref=? AND counter=? AND name=?',
     result.authenticationInfo.newCounter,key.ref,key.counter,key.name);
    if(updated.changes!==1)denied();
   });
   const id=token(),verifiedAt=Date.now();
   sessions.set(id,{name:key.name,verifiedAt,until:verifiedAt+3600000});
   return {cookie:id};
  }finally{if(requests.get(cookie)===req)requests.delete(cookie)}
 }
 async function call(action,input,cookie,peer){
  const now=Date.now();
  for(const [id,r] of requests)if(r.until<=now)requests.delete(id);
  if(action==='passkeyList')return transaction(()=>{
   const session=owner(cookie,false);
   return {hasPassword:!!get('SELECT password FROM accounts WHERE name=?',session.name).password,enabled:!!rpID,recent:session.verifiedAt+recent>now,
    keys:list(session.name).map(({ref,label})=>({ref,label}))};
  });
  check(rpID,400,'Use your password and authenticator at this address.');
  if(action==='passkeyCreate'||action==='passkeyStart')return begin(action==='passkeyCreate',cookie,input,peer);
  if(action==='passkeyRegister'||action==='passkeyLogin')return finish(action==='passkeyRegister',cookie,input.response);
  check(action==='passkeyRemove'&&typeof input.ref==='string');
  let commit;
  transaction(()=>{
   const {name}=owner(cookie);
   check(list(name).length>1||get('SELECT password FROM accounts WHERE name=?',name).password,
    409,'Add a fallback password or another passkey before removing your last passkey.');
   check(run('DELETE FROM passkeys WHERE ref=? AND name=?',input.ref,name).changes===1);
   run("UPDATE accounts SET notice='A passkey was removed. All sessions ended.' WHERE name=?",name);
   revoke(name,fn=>{commit=fn});
  });
  commit();
  return {cookie:''};
 }
 return {call,clear,save,cancel:key=>requests.delete(key),enabled:!!rpID};
}
