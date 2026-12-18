import {Editor,generateHTML} from '@tiptap/core';
import {extensions} from './extensions.mjs';
import {exportHTMLDocument} from '../src/html-documents.mjs';
import {drafts} from './draft.mjs';
const $=id=>document.getElementById(id);
const message=text=>$('status').textContent=text;
const progress=text=>$('progress').textContent=text;
function page(id){
 for(const section of document.querySelectorAll('section'))section.hidden=section.id!==id;
 message('');
}
async function api(action,input={}){
 const res=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input),signal:AbortSignal.timeout(12000)});
 const data=await res.json();
 if(!res.ok)throw Object.assign(Error(data.error),{status:res.status});
 return data;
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
let profile,opening=false;
function status(data){
 message(data.paused?'Server saves paused. Storage is low.':data.warning?'Studio storage has 10% or less free.':'');
 $('download').hidden=!data.allowExport;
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
 if(opening)return;
 opening=true;
 try{await open(id==='shared'?id:'private-'+profile.name)}
 finally{opening=false}
});
async function open(id){
 const slot='forge-lease-'+id;
 let lease=sessionStorage.getItem(slot);
 const initial=await api('open',{id,lease,name:profile.name});
 lease=initial.lease;
 sessionStorage.setItem(slot,lease);
 const request=(action,extra={})=>api(action,{id,lease,base,version,...extra});
 let base=initial.base,version=initial.receipt;
 try{
  await navigator.locks.request('writer-'+id,{ifAvailable:true},async lock=>{
   if(!lock)throw Error('Already open in another tab');
   const storage=await drafts(initial,profile.name,id);
   let draft=await storage.read();
   if(draft&&initial.receipt===draft.receipt&&initial.body===draft.body){await storage.clear();draft=null}
   if(draft&&(draft.base!==base||draft.version!==version)){
    if(draft.inFlight&&draft.inFlight===initial.receipt&&base===draft.base+1){draft.base=base;draft.version=version}
    else throw Error('A later revision exists. Your draft remains separate and was not uploaded.');
   }
   page('writing');status(initial);
   $('title').textContent=id==='shared'?'Studio · Shared document':'My private document';
   let writes=Promise.resolve(),durable=true,busy=false,closing=false,timer,inFlight=null;
   function persist(snapshot){
    durable=false;
    writes=writes.then(async()=>{
     try{
      await storage.write(snapshot);
      if(snapshot===draft){durable=true;progress('Private draft saved in this browser. Server sync pending.')}
     }catch{progress('Draft save failed. Keep this tab open and retry.')}
    });
   }
   const editor=new Editor({element:$('editor'),extensions,content:JSON.parse(draft?.body??initial.body),enableContentCheck:true,
    editorProps:{attributes:{role:'textbox','aria-label':'Document content','aria-multiline':'true'}},
    onUpdate:({editor})=>{
     draft={body:JSON.stringify(editor.getJSON()),base,version,receipt:crypto.randomUUID(),inFlight};
     persist(draft);clearTimeout(timer);timer=setTimeout(sync,1200);
    }});
   progress(draft?'Private draft restored. Checking the server…':'Server revision '+base);
   $('toolbar').replaceChildren();
   for(const [label,command] of Object.entries({Bold:'toggleBold',Italic:'toggleItalic',Underline:'toggleUnderline','Bullet list':'toggleBulletList',Undo:'undo',Redo:'redo'})){
    const button=document.createElement('button');button.textContent=label;
    button.onclick=()=>editor.chain().focus()[command]().run();$('toolbar').append(button);
   }
   async function sync(){
    if(busy||closing)return;
    busy=true;
    try{
     if(!durable&&draft)persist(draft);
     await writes;
     if(!durable)return;
     const sent=draft;
     inFlight=sent?.receipt;
     const result=await request(sent?'save':'renew',sent?{body:sent.body,receipt:sent.receipt}:{});
     status(result);
     if(sent){
      base=result.base;version=sent.receipt;
      if(sent===draft){
       draft=null;
       writes=writes.then(storage.clear).catch(()=>message('Saved on server. Could not remove the old local draft.'));
       await writes;
       if(!draft)progress('Saved on server · revision '+base);
      }else{draft={...draft,base,version,inFlight:null};persist(draft)}
     }
    }catch(e){
     message(e.status?e.message+' Reopen to revalidate if needed.':'Connection interrupted. Retrying when available.');
    }finally{inFlight=null;busy=false}
   }
   bind('sync',sync);
   bind('download',async()=>{
    const {body}=await request('export');
    const html=exportHTMLDocument(generateHTML(JSON.parse(body),extensions),$('title').textContent,{});
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([html],{type:'text/html'}));a.download=id+'.html';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
   });
   const interval=setInterval(sync,25000);
   window.addEventListener('online',sync);
   const warn=e=>{if(!durable){e.preventDefault();e.returnValue=true}};
   window.addEventListener('beforeunload',warn);
   if(draft)void sync();
   await new Promise(resolve=>bind('closeDoc',async()=>{
    if(busy||!durable){message('Wait for the save or retry before closing.');return}
    closing=true;clearTimeout(timer);clearInterval(interval);
    window.removeEventListener('online',sync);window.removeEventListener('beforeunload',warn);
    editor.destroy();
    try{await request('close');sessionStorage.removeItem(slot)}catch{}
    resolve();location.reload();
   }));
  });
 }catch(e){
  if(e.message!=='Already open in another tab')await request('close').catch(()=>{});
  throw e;
 }
}
home().catch(e=>{page('auth');if(e.status!==401)message(e.message)});
