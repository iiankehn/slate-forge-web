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
 if(action==='login'){await loadProfile();openEditor('privateDoc');}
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
async function loadProfile(){profile=await api('home')}
async function home(){
 await loadProfile();
 page('home');status(profile);
 $('who').textContent=profile.name;
 $('notice').textContent=profile.notice;
 $('shared').hidden=!profile.shared;
 $('manage').hidden=!profile.steward;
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

loadProfile().then(async()=>{
 const reason=sessionStorage.getItem('forge-message');
 sessionStorage.removeItem('forge-message');
 const view=new URLSearchParams(location.search).get('view');
 if(view==='studio'&&profile.shared)await studio();
 else if(view==='manage'){await home();manage();}
 else if(view==='account'||view==='studio'||reason)await home();
 else return openEditor('privateDoc');
 if(reason)message(reason);
}).catch(e=>{page('auth');if(e.status!==401)message(e.message)});
