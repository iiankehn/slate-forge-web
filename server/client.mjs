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
 ' Use your password and authenticator.';
$('usePasskey').hidden=!supported;
$('keyFallback').hidden=supported;
$('keyFallback').textContent=fallback;
const recoveryHelp='Recovery requires a saved code. If you lost both your password and your authenticators, a saved code alone cannot restore access.';
const modes={
 beginLogin:['Sign in','Continue',''],
 setup:['Set up account','Set up MFA','Enter your invitation and choose a password of at least 14 characters.'],
 recover:['Replace your authenticator','Replace authenticator',
  'Use your password and one unused recovery code. Continuing spends the code, removes all passkeys and linked sign-ins and ends all sessions. Finish enrollment to replace your authenticators. '+recoveryHelp],
 resetPassword:['Forgot password','Reset password',
  'Choose a new password of at least 14 characters. You need a current authenticator code and an unused recovery code. Resetting removes all passkeys and linked sign-ins and ends all sessions. '+recoveryHelp]
};
let mode='beginLogin',challenge;
function showAuth(next='beginLogin'){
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
 password.autocomplete=fresh?'new-password':'current-password';
 password.minLength=fresh?14:1;
 $('passwordLabel').textContent=fresh?'New password':'Password';
 for(const [field,visible] of [['inviteField',mode==='setup'],['resetCode',mode==='resetPassword'],
  ['savedField',mode==='recover'||mode==='resetPassword']]){
  $(field).hidden=!visible;
  const input=$(field).querySelector('input');
  input.disabled=!visible;
  input.required=visible;
 }
 $('authLinks').hidden=mode!=='beginLogin';
 $('back').hidden=mode==='beginLogin';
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
 message('Passkey added. Keep your password, authenticator and recovery codes.');
},true);
bind('removeKey',async(_,ref)=>{
 if(!confirm('Remove this passkey from Forge and sign out all sessions? The copy on your device will no longer work here.'))return;
 await api('passkeyRemove',{ref});
 location.replace('/');
},true);
async function displayKeys(){
 $('newKey').hidden=true;
 $('newKey').reset();
 $('keyList').replaceChildren();
 $('keyHelp').textContent='';
 const {enabled,recent,keys}=await api('passkeyList');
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
function verifyStep(result){
  challenge=result.challenge;
  $('methods').hidden=!result.second;
  page('mfa');
  $('challenge').elements.code.focus();
}
const transactionKey='forge-provider-binding';
const brands={apple:'Apple',google:'Google'};
function providerButtons(container,ids,linked=[]){
 const account=container==='linkedAccounts';
 $(container).replaceChildren();
 for(const id of new Set([...ids,...linked])){
  const button=document.createElement('button'),remove=linked.includes(id);
  button.id=container+id;
  button.textContent=(remove?'Unlink ':account?'Link ':'Sign in with ')+brands[id];
  $(container).append(button);
  bind(button.id,async()=>{
   if(remove){
    if(!confirm('Unlink '+brands[id]+' and end all Forge sessions for this account?'))return;
    await api('providerRemove',{id});
    location.replace('/');
    return;
   }
   const {url,binding}=await api('providerStart',{id,link:account});
   sessionStorage.setItem(transactionKey,binding);
   location.assign(url);
  });
 }
}
async function showProviders(){
 const target=$('providerHelp');
 $('linkedAccounts').replaceChildren();
 try{
  const {ids,linked}=await api('providerList');
  providerButtons('linkedAccounts',ids,linked);
  target.textContent=ids.length?'Only link accounts you own. You still need your Forge authenticator.':
   'External sign-in is off. It requires a registered HTTPS hostname and provider credentials configured by the server operator.';
 }catch(error){target.textContent=error.message}
}
async function callback(){
 const id=location.pathname.split('/').at(-1),params=new URLSearchParams(location.search);
 history.replaceState(null,'','/');
 const binding=sessionStorage.getItem(transactionKey);
 sessionStorage.removeItem(transactionKey);
 const unique=key=>params.getAll(key).length===1?params.get(key):null;
 try{
  if(!binding||params.has('error')||!unique('code')||!unique('state'))throw Error();
  const result=await api('providerFinish',{id,binding,state:unique('state'),code:unique('code')});
  if(!result.linked)return verifyStep(result);
  await home();
  message(brands[id]+' linked. Use your Forge authenticator when signing in.');
 }catch{
  try{await home()}catch{showAuth()}
  message('Linked sign-in canceled or unavailable. Check your linked accounts or use a local sign-in method.');
 }
}
bind('create',()=>showAuth('setup'));
bind('forgot',()=>showAuth('resetPassword'));
bind('lost',()=>showAuth('recover'));
bind('back',()=>showAuth());
bind('retryLogin',()=>cancel());
bind('lostMfa',()=>cancel('recover'));
bind('cancelSetup',()=>cancel());
bind('signin',async data=>{
 if(mode==='recover')data.code=data.savedCode;
 const result=await api(mode,data);
 $('signin').reset();
 if(mode==='beginLogin'){
  verifyStep(result);
 }else if(mode==='resetPassword'){
  showAuth();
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
 showAuth();
 message('MFA enrolled. Sign in with the next code.');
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
 await Promise.all([displayKeys(),showProviders()]);
}
bind('second',async()=>enroll(await api('second')));
bind('logout',async()=>{await api('logout');location.reload()});
function manage(){
 if(!profile.steward){message('Server management is available to stewards.');return}
 location.assign('/editor/#manage');
}
bind('manage',manage);

function openEditor(id){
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

api('providerOptions').then(({ids})=>providerButtons('externalSignIn',ids)).catch(()=>{});
if(location.pathname.startsWith('/signin/'))callback();
else loadProfile().then(async()=>{
 const reason=sessionStorage.getItem('forge-message');
 sessionStorage.removeItem('forge-message');
 const view=new URLSearchParams(location.search).get('view');
 if(view==='studio'&&profile.shared)await studio();
 else if(view==='manage'){await home();manage();}
 else if(view==='account'||view==='studio'||reason)await home();
 else return openEditor('privateDoc');
 if(reason)message(reason);
}).catch(e=>{showAuth();if(e.status!==401)message(e.message)});
