import {api} from './api.mjs';
const $=id=>document.getElementById(id);
const message=text=>$('status').textContent=text;

function page(id){
 for(const section of document.querySelectorAll('section'))section.hidden=section.id!==id;
 message('');
}
function bind(id,fn,form=false){
 const el=$(id);
 el[form?'onsubmit':'onclick']=async event=>{
  event.preventDefault();
  const button=event.submitter||el;
  if(button.disabled)return;
  button.disabled=true;
  try{await fn(form?Object.fromEntries(new FormData(el)):null,button.value)}
  catch(e){message(e.message)}
  finally{button.disabled=false}
 };
}
function enroll(data){
 page('setup');
 $('secret').textContent=data.secret;
 $('codes').textContent=data.codes.join('\n');
 $('recovery').hidden=!data.codes.length;
}
bind('signin',async(data,action)=>{
 const result=await api(action,data);
 $('signin').reset();
 if(action==='login')await home();
 else enroll(result);
},true);
bind('verify',async data=>{
 await api($('recovery').hidden?'secondConfirm':'confirm',data);
 $('secret').textContent=$('codes').textContent='';
 $('verify').reset();page('auth');message('MFA enrolled. Sign in with the next code.');
},true);
let profile;
function status(data){
 message(data.paused?'Server saves paused. Storage is low.':data.warning?'Studio storage has 10% or less free.':'');

}
async function home(){
 profile=await api('home');
 page('home');status(profile);
 $('who').textContent=profile.name;
 $('notice').textContent=profile.notice;
 $('shared').hidden=!profile.shared;
 $('admin').hidden=!profile.steward;
 $('policy').textContent=profile.allowExport?'Disable exports':'Enable exports';
}
bind('second',async()=>enroll(await api('second')));
bind('logout',async()=>{await api('logout');location.reload()});
bind('invite',async()=>{$('invitation').textContent=(await api('invite',{name:$('writer').value})).invite});
for(const id of ['grant','remove'])bind(id,async()=>{
 await api('grant',{name:$('writer').value,allow:id==='grant'});message('Access updated.');
});
bind('policy',async()=>{await api('policy',{allow:!profile.allowExport});await home()});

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

home().then(async()=>{
 const reason=sessionStorage.getItem('forge-message');
 const back=sessionStorage.getItem('forge-return')==='studio';
 sessionStorage.removeItem('forge-message');
 sessionStorage.removeItem('forge-return');
 if(back&&profile.shared)await studio();
 if(reason)message(reason);
}).catch(e=>{if(e.status===401)page('auth');else message(e.message)});
