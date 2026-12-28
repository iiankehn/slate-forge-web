import {browserSupportsWebAuthn,startRegistration,startAuthentication} from '@simplewebauthn/browser';
import {api} from './api.mjs';
const $=id=>document.getElementById(id);
const message=text=>$('status').textContent=text;

function page(id){
 const heading=$(id).querySelector('h1');
 heading.tabIndex=-1;
 for(const section of document.querySelectorAll('section'))section.hidden=section.id!==id;
 message('');
 heading.focus();
}
function bind(id,fn,form=false){
 const el=$(id);
 el[form?'onsubmit':'onclick']=async event=>{
  event.preventDefault();
  const button=event.submitter||el;
  if(button.disabled||el.closest("section").inert)return;
  const section=el.closest("section");
  section.inert=true;
  button.disabled=true;
  try{await fn(form?Object.fromEntries(new FormData(el)):null,button.value)}
  catch(e){message(e.message)}
  finally{
   button.disabled=false;
   section.inert=false;
   if(!section.hidden){
    if($('status').textContent){
     $('status').tabIndex=-1;
     $('status').focus();
    }else section.querySelector('h1').focus();
   }
  }
 };
}
function enroll(data){
 page('setup');
 $('secret').textContent=data.secret;
 $('codes').textContent=data.codes.join('\n');
 $('recovery').hidden=!data.codes.length;
}
const host=location.hostname;
const named=host==='localhost'||(host.includes('.')&&!host.endsWith('.')&&!/^[0-9.]+$/.test(host));
const supported=named&&isSecureContext&&browserSupportsWebAuthn();
const fallback=(named?'Passkeys are unavailable in this browser.':'Passkeys need a supported HTTPS hostname.')+
 ' Use a password and authenticator. Without a password, use your authenticator and a recovery code to set one.';

$('keyFallback').hidden=supported;
$('keyFallback').textContent=fallback;
const recoveryHelp='Recovery requires a saved code. If you lost both your password and your authenticators, a saved code alone cannot restore access.';
const modes={
 primary:['Sign in','','Use your device PIN or biometrics to sign in.'],
 keySetup:['Set up account','Create passkey','Use your invitation to create a passkey. Then enroll an authenticator and save your recovery codes.'],
 beginLogin:['Sign in','Continue',''],
 setup:['Set up account','Set up MFA','Enter your invitation and choose a password of at least 14 characters.'],
 recover:['Replace your authenticator','Replace authenticator',
  'Use your password and one unused recovery code. Continuing spends the code, removes all passkeys and ends all sessions. Finish enrollment to replace your authenticators. '+recoveryHelp],
 resetPassword:['Recover account','Reset password',
  'If you have a password, you can sign in with it instead. To create or reset one, use at least 14 characters. You need a current authenticator code and an unused recovery code. Resetting removes all passkeys and ends all sessions. '+recoveryHelp]
};
let mode='beginLogin',challenge;
function showAuth(next=supported?'primary':'beginLogin'){
 mode=next;
 challenge=undefined;
 for(const form of ['signin','verify','challenge'])$(form).reset();
 $('secret').textContent=$('codes').textContent='';
 const [title,action,help]=modes[mode];
 $('authTitle').textContent=title;
 $('continue').textContent=action;
 $('instructions').textContent=help;
 $('instructions').hidden=!help;
 const fresh=mode==='setup'||mode==='resetPassword';
 const password=$('signin').elements.password;
 password.disabled=mode==='keySetup';
 password.closest('label').hidden=password.disabled;
 password.autocomplete=fresh?'new-password':'current-password';
 password.minLength=fresh?14:1;
 $('passwordLabel').textContent=fresh?'New password':'Password';
 for(const [field,visible] of [['inviteField',mode==='setup'||mode==='keySetup'],['resetCode',mode==='resetPassword'],
  ['savedField',mode==='recover'||mode==='resetPassword']]){
  $(field).hidden=!visible;
  const input=$(field).querySelector('input');
  input.disabled=!visible;
  input.required=visible;
 }
 const primary=mode==='primary';
 $('signin').hidden=primary;
 $('usePasskey').hidden=!primary;
 $('usePassword').hidden=!primary;
 $('setupPassword').hidden=mode!=='keySetup';
 $('authLinks').hidden=!primary&&mode!=='beginLogin';
 $('back').hidden=primary||(!supported&&mode==='beginLogin');
 $('forgot').textContent=primary?'Lost your passkey?':'Forgot password?';
 page('auth');
}
async function cancel(next){
 try{await api('cancelAuth')}finally{showAuth(next)}
}
async function useKey(register,label){
 const {options}=await api(register?'passkeyCreate':'passkeyStart',{label});
 let response;
 try{
  response=await (register?startRegistration:startAuthentication)({optionsJSON:options});
 }catch{
  throw Error('Passkey canceled or unavailable. Try again or use your password and authenticator.');
 }
 await api(register?'passkeyRegister':'passkeyLogin',{response});
}
bind('usePasskey',async()=>{
 await useKey(false);
 $('signin').reset();
 await loadProfile();
 openEditor('privateDoc');
});
bind('newKey',async({label})=>{
 await useKey(true,label);
 await home();
 message('Passkey added. Keep your authenticator and recovery codes.');
},true);
bind('removeKey',async(_,ref)=>{
 if(!confirm('Remove this passkey from Forge and sign out all sessions? The copy on your device will no longer work here.'))return;
 await api('passkeyRemove',{ref});
 location.replace('/');
},true);
bind('fallbackForm',async data=>{
 await api('addFallback',data);
 await home();
 message('Fallback password added. Verify it with your authenticator before changing the server address.');
},true);
async function displayKeys(){
 $('fallbackForm').reset();
 $('fallbackForm').hidden=true;
 $('newKey').hidden=true;
 $('newKey').reset();
 $('keyList').replaceChildren();
 $('keyHelp').textContent='';
 const {enabled,recent,keys,hasPassword}=await api('passkeyList');
 $('fallbackForm').hidden=hasPassword||!recent;
 $('newKey').hidden=!enabled||!supported||!recent;
 $('keyHelp').textContent=!recent?'Sign out and sign in again to manage passkeys.':!enabled||!supported?fallback:
  'Use a device PIN or biometric instead of your password and code. Keep your authenticator for recovery.';
 for(const {ref,label} of keys){
  const item=document.createElement('li'),button=document.createElement('button');
  button.value=ref;
  button.textContent='Remove '+label;
  button.disabled=!recent;
  item.append(button);
  $('keyList').append(item);
 }
}
bind('create',()=>showAuth(supported?'keySetup':'setup'));
bind('setupPassword',()=>showAuth('setup'));
bind('usePassword',()=>showAuth('beginLogin'));
bind('forgot',()=>showAuth('resetPassword'));
bind('lost',()=>showAuth('recover'));
bind('back',()=>showAuth());
bind('retryLogin',()=>cancel());
bind('lostMfa',()=>cancel('recover'));
bind('cancelSetup',()=>cancel());
bind('signin',async data=>{
 if(mode==='recover')data.code=data.savedCode;
 if(mode==='keySetup'){
  const setup=await api('setup',{...data,keySetup:true});
  try{await useKey(true,'First passkey')}
  catch(error){await api('cancelAuth');throw error}
  $('signin').reset();
  return enroll(setup);
 }
 const result=await api(mode,data);
 $('signin').reset();
 if(mode==='beginLogin'){
  challenge=result.challenge;
  $('methods').hidden=!result.second;
  page('mfa');
  $('challenge').elements.code.focus();
 }else if(mode==='resetPassword'){
  showAuth('beginLogin');
  message('Password reset. Sign in with your new password and the next authenticator code.');
 }else enroll(result);
},true);
bind('challenge',async data=>{
 try{await api('verifyLogin',{challenge,...data})}
 catch(error){
  $('challenge').elements.code.value='';
  if(error.status===401)showAuth();
  throw error;
 }
 challenge=undefined;
 $('challenge').reset();
 await loadProfile();
 openEditor('privateDoc');
},true);
bind('verify',async data=>{
 await api($('recovery').hidden?'secondConfirm':'confirm',data);
 const keySetup=mode==='keySetup';
 showAuth(keySetup?'primary':'beginLogin');
 message(keySetup?'Account ready. Sign in with your new passkey.':'MFA enrolled. Sign in with the next code.');
},true);
let profile;
function status(data){
 message(data.paused?'Server saves paused. Storage is low.':data.warning?'Studio storage has 10% or less free.':'');

}
async function loadProfile(){profile=await api('home')}
async function home(){
 await loadProfile();
 page('home');status(profile);
 $('who').textContent=profile.name;
 $('notice').textContent=profile.notice;
 $('shared').hidden=!profile.shared;
 $('manage').hidden=!profile.steward;
 await displayKeys();
}
bind('second',async()=>enroll(await api('second')));
bind('logout',async()=>{await api('logout');location.reload()});
function manage(){
 if(!profile.steward){message('Server management is available to stewards.');return}
 location.assign('/editor/#manage');
}
bind('manage',manage);

function openEditor(id){
 if(location.search==='?view=connect')return consent();
 sessionStorage.setItem('forge-member',profile.name);
 location.assign('/editor/#'+id);
}
async function studio(){
 const {documents}=await api('studioList');
 page('studio');
 const list=$('studioDocs');
 list.replaceChildren();
 for(const {id,title} of documents){
  const item=document.createElement('li');
  const button=document.createElement('button');
  button.type='button';
  button.textContent=title||'Untitled document';
  button.onclick=()=>openEditor(id);
  item.append(button);list.append(item);
 }
 if(!documents.length)message('Studio has no documents yet.');
}
bind('privateDoc',()=>openEditor('privateDoc'));
bind('shared',studio);
bind('studioBack',home);
bind('studioRefresh',studio);
bind('studioCreate',async({title})=>openEditor((await api('studioCreate',{title})).id),true);

loadProfile().then(async()=>{
 const reason=sessionStorage.getItem('forge-message');
 sessionStorage.removeItem('forge-message');
 const view=new URLSearchParams(location.search).get('view');
 if(view==='studio'&&profile.shared)await studio();
 else if(view==='manage'){await home();manage();}
 else if(view==='account'||view==='studio'||reason)await home();
 else return openEditor('privateDoc');
 if(reason)message(reason);
}).catch(e=>{showAuth();if(e.status!==401)message(e.message)});

function consent(){
 const target=window.opener;
 if(!target){message('Start the connection from Forge Web.');return}
 const section=document.createElement('section');
 section.id='consent';
 section.innerHTML='<h1>Connect Forge Web</h1><p></p><label hidden>Open in Web<select id="destination"><option value="">My private library</option></select></label><button id="approve">Connect private library</button><button id="switchAccount">Sign out</button><button id="deny">Cancel</button>';
 document.querySelector('main').append(section);
 page('consent');
 $('approve').disabled=true;
 $('deny').onclick=()=>window.close();
 bind('switchAccount',async()=>{await api('logout');location.reload()});
 async function receive(e){
  if(e.origin!==location.origin||e.source!==target||e.data?.type!=='challenge')return;
  removeEventListener('message',receive);
  const {client,state,challenge}=e.data;
  section.querySelector('p').textContent='Allow '+client+' to display and edit the private library of '+profile.name+' for up to 30 minutes? Disconnecting leaves Server signed in.';
  const select=$('destination');
  if(profile.shared){
   try{
    const {documents}=await api('studioList');
    for(const {id,title} of documents){
     if(id!=='studio-resources')select.add(new Option('Studio · '+(title||'Untitled document'),id));
    }
    select.parentElement.hidden=false;
    select.onchange=()=>{
     $('approve').textContent=select.value?'Connect Studio document':'Connect private library';
     section.querySelector('p').textContent='Allow '+client+' to display and edit '+(select.value?'only the selected Studio document':'the private library')+' as '+profile.name+' for up to 30 minutes? Disconnecting leaves Server signed in.';
    };
   }catch{message('Studio list unavailable. Reconnect to refresh access.')}
  }
  $('approve').disabled=false;
  bind('approve',async()=>{
   const {code}=await api('inlineConsent',{client,challenge,name:profile.name,document:select.value||null});
   target.postMessage({type:'approved',code,state},location.origin);
  });
 }
 addEventListener('message',receive);
 target.postMessage({type:'request'},location.origin);
}
