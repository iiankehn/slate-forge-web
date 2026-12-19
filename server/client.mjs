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

for(const id of ['privateDoc','shared'])bind(id,async()=>{
 sessionStorage.setItem('forge-member',profile.name);
 location.assign('/editor/#'+id);
});
home().then(()=>{
 const reason=sessionStorage.getItem('forge-message');
 if(reason)message(reason);
 sessionStorage.removeItem('forge-message');
}).catch(e=>{page('auth');if(e.status!==401)message(e.message)});
