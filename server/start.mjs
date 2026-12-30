import {authorize,embedded,notify,confirmDraft} from './connect.mjs';
// The shared app is loaded only after a successful authenticated open.
import {api,disconnect} from './api.mjs';
import {connectNoticeFeed} from './notice-ui.mjs';
import {serverManagement} from './management.mjs';
import {drafts} from './draft.mjs';
import {library,isStudioId,resourcesId} from './workspace.mjs';

function leave(reason,view='account'){
 if(embedded){
  document.body.inert=true;
  disconnect().then(()=>notify('forge-ended',reason),()=>notify('forge-ended',reason||'Revocation unconfirmed. Sign out on Server.'));
  return;
 }
 if(reason)sessionStorage.setItem('forge-message',reason);
 location.replace('/?view='+view);
}

async function enter(){
 if(embedded)await authorize();
 const profile=await api('home');
 if(location.hash==='#manage'){
  if(!profile.steward)return leave('Server management is available to stewards.');
  globalThis.forgeWorkspace={steward:true,adminOnly:true,mountManagement:serverManagement(profile)};
  await import('./manage-frame.js');
  return;
 }
 if(!embedded&&profile.name!==sessionStorage.getItem('forge-member'))return leave('Select a library after signing in.');
 const route=embedded?(profile.document??'privateDoc'):location.hash.slice(1);
 const shared=isStudioId(route);
 if(!shared&&location.hash!=='#privateDoc')return leave();
 const id=shared?route:'private-'+profile.name;
 const key='forge-lease-'+id;
 const slot=sessionStorage.getItem(key);
 if(!navigator.locks)throw Error('This browser cannot safely lock a draft.');
 await navigator.locks.request('forge-writer-'+id,{ifAvailable:true},async lock=>{
  if(!lock)throw Error('Already open in another tab.');
  let lease=slot,base,version;
  const request=(action,data={})=>api(action,{id,lease,base,version,...data});
  const open=()=>request('open',{name:profile.name});
  const initial=await open();
  lease=initial.lease;base=initial.base;version=initial.receipt;
  sessionStorage.setItem(key,lease);
  try{
   const storage=await drafts(initial,profile.name,id);
   let draft=await storage.read();
   if(draft&&draft.receipt===version&&draft.body===initial.body){await storage.clear().catch(()=>{});draft=null}
   if(draft&&(draft.base!==base||draft.version!==version)){
    if(!draft.inFlight||draft.inFlight!==version||draft.base+1!==base)
     throw Error('A later revision exists. Your encrypted draft remains separate and was not uploaded.');
   }
   if(embedded&&shared&&draft){
    const prompt=document.createElement('dialog');
    prompt.innerHTML='<h2>Recover Studio draft?</h2><p>This account has an encrypted draft for this document. Restore it and sync to Studio?</p><form method="dialog"><button value="cancel">Keep draft and disconnect</button><button value="sync">Restore and sync</button></form>';
    document.body.append(prompt);
    prompt.showModal();
    await new Promise(resolve=>prompt.onclose=resolve);
    prompt.remove();
    if(prompt.returnValue!=='sync')throw Error('Draft preserved. No changes synced.');
    await request('renew');
   }
   const model=await library(draft?.body??initial.body);
   let hooks,closing=false,durable=!!draft,blocked=false;
   const button=document.getElementById('connectionStatus');
   const caption=route===resourcesId?'Studio resources':shared?'Studio document':'My private library';
   const closeLabel=shared?'Close document':'Close library';
   const notice=document.getElementById('storageWarning');
   const status=document.getElementById('saveState');
   const fail=error=>error.status?error.message:'Connection interrupted. Retry after reconnecting.';
   let offline='',paused=initial.paused,uncertain=draft?.inFlight;
   let writeGeneration=0,checkingLease=false,draftChange;
   const hasCurrentDraft=()=>durable&&draft&&draftChange===hooks?.change()&&!hooks?.unstaged();
   function warning(error){
    offline=fail(error);
    if(error.status===507)paused=true;
    if([401,403,409,423].includes(error.status))blocked=true;
    hooks?.status();
    if(notice){notice.hidden=false;notice.querySelector('span').textContent=offline}
   }
   const host={
    ...model,embedded,
    shared,
    studioAccess:profile.shared,
    steward:profile.steward,
    mountManagement:profile.steward?serverManagement(profile):null,
    get pending(){return !!draft},
    get storagePaused(){return paused},
    label({failed,pending}){
     if(hasCurrentDraft()&&offline&&failed)return 'Private draft saved · sync pending';
     if(failed)return 'Save problem';
     if(paused)return 'Server saves paused · low storage';
     if(pending)return 'Saving to server…';
     return offline?'Check server connection':'Saved on server · revision '+base;
    },
    bind(value){
     hooks=value;
     button.textContent=closeLabel;
     button.title=caption+' · '+profile.name;
     button.setAttribute('aria-label',closeLabel);
     button.onclick=()=>host.close();
     status.title=button.title;
     document.title=caption+' · Slate Forge Server';
    },
    settings(body,category){
     body.replaceChildren();
     const info=document.createElement('p');
     info.textContent=caption+' · '+profile.name+'. Changes sync to Forge Server. Encrypted drafts are kept in this browser until saved. Reopen the same document or library after signing in to recover a draft. Offline launch is unavailable.';
     const close=document.createElement('button');
     close.textContent=closeLabel;close.onclick=()=>host.close();
     body.append(info,close);
     if(shared||embedded||category!=='deviceStorage')return;
     const details=document.createElement('details');
     details.innerHTML=`<summary>Clear my data</summary>
      <p>Remove all documents, history, trash, templates, snippets, PDFs and scans in your private Server library and its draft here. Your account, settings, Studio documents, other accounts and independent backups stay intact. Other devices can retain separate drafts. This cannot be undone.</p>
      <label><span></span><input autocomplete="off"></label>
      <button class="danger" type="button">Clear private Server library</button>
      <p role="status"></p>`;
     const phrase='CLEAR '+profile.name;
     details.querySelector('span').textContent='Type '+phrase+' to confirm';
     const report=details.querySelector('[role=status]');
     const input=details.querySelector('input');
     details.querySelector('button').onclick=async()=>{
      if(closing||!hooks)return;
      if(input.value!==phrase){report.textContent='Type the confirmation exactly.';input.focus();return}
      if(hooks.pending()||hooks.unstaged()||draft||offline||blocked||paused||uncertain){
       report.textContent='Resolve pending saves and reconnect first.';return;
      }
      closing=true;
      const home=document.getElementById('workspaceHome'),hold=e=>e.preventDefault();
      home.addEventListener('cancel',hold);home.inert=true;
      // Only an empty slot or a previously acknowledged generation may
      // remain here. Fail before the remote reset if that cannot be verified.
      try{await storage.clear()}catch{
       closing=false;home.inert=false;home.removeEventListener('cancel',hold);
       report.textContent='Private library kept. Browser draft cleanup could not be confirmed. Reopen to check for changes before retrying.';
       return;
      }
      try{
       await request('clearPrivate',{confirmation:input.value});
      }catch(error){
       if(!error.status||error.status>=500&&error.status!==507){
        host.canLeave=true;leave('Clear was not confirmed. Reopen your private library to check its state.');return;
       }
       closing=false;home.inert=false;home.removeEventListener('cancel',hold);
       report.textContent=fail(error);return;
      }
      host.canLeave=true;
      sessionStorage.removeItem(key);
      leave('Private Server library cleared.');
     };
     body.append(details);
    },
    async authorizeExport(){
     await request('authorizeExport');
    },
    async put(snapshot,_revision,{stageDraft=true}={}){
     // DeviceWriter already captured a structured clone and serializes writes.
     writeGeneration++;durable=false;
     const body=await model.pack(snapshot);
     const sent={body,base,version,receipt:crypto.randomUUID(),inFlight:uncertain};
     // An explicit template save must never replay a rejected edit after
     // the writer cancels it. Keep the editable template in the open editor.
     if(stageDraft){
      await storage.write(sent);
      draft=sent;durable=true;draftChange=snapshot.modifiedAt;
     }
     try{
      if(blocked)throw Object.assign(Error('Reopen the library to revalidate access.'),{status:423});
      if(uncertain){
       // A lost response may mean the previous save committed. Only
       // accept that specific receipt under the same unexpired lease.
       try{await request('renew')}catch(error){
        if(error.status!==409)throw error;
        await request('renew',{base:base+1,version:uncertain});
        base++;version=uncertain;
       }
       sent.base=base;sent.version=version;delete sent.inFlight;
       if(stageDraft)await storage.write(sent);
      }
      uncertain=sent.receipt;
      const result=await request('save',{body,receipt:sent.receipt});
      paused=!!result.paused;uncertain=null;base=result.base;version=sent.receipt;offline='';draft=null;
      // Cleanup failure cannot undo an acknowledged server save. On reopen,
      // the identical receipt and body also allow this draft to be discarded.
      await storage.clear().catch(()=>{});
      return base;
     }catch(error){
      warning(error);
      throw Object.assign(Error((hasCurrentDraft()?'Private draft saved. ':'')+offline),{status:error.status});
     }
    },
    async close(view=shared?'studio':'account'){
     if(closing||!hooks)return;
     closing=true;
     document.body.inert=true;
     try{
      await hooks.flush();
      if(hooks.pending()||hooks.unstaged()||draft)throw Error('Wait for pending edits to finish before closing.');
     }catch(error){
      if(!hasCurrentDraft()||!(embedded?await confirmDraft():confirm('The server has not confirmed the save. Leave the encrypted draft on this browser and close?'))){
       document.body.inert=false;closing=false;warning(error);return;
      }
     }
     host.canLeave=true;
     try{await request('close');sessionStorage.removeItem(key)}catch{}
     leave(undefined,view);
    }
   };
   async function heartbeat(){
    if(!hooks||closing||blocked||checkingLease)return;
    checkingLease=true;
    const observedWrite=writeGeneration;
    try{
     if(draft||hooks.pending()){await hooks.flush();if(draft)return}
     else{
      const result=await request('renew');
      if(observedWrite!==writeGeneration||closing||blocked)return;
      paused=!!result.paused;
     }
     if(!closing){offline='';hooks.status()}
    }catch(error){
     // A lease check sent before this tab's own save can report a stale
     // base. Only a check of the current generation may block this editor.
     if(observedWrite===writeGeneration&&!closing)warning(error);
    }finally{checkingLease=false}
   }
   if(embedded){
    addEventListener('message',e=>{
     if(e.source===parent&&e.data?.type==='forge-disconnect')host.close();
    });

   }
   globalThis.forgeWorkspace=host;
   await import('./app.js');
   if(embedded)notify('forge-connected',profile.name);
   const stopNotices=connectNoticeFeed();
   const timer=setInterval(heartbeat,25000);
   addEventListener('online',heartbeat);
   addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
   await new Promise(resolve=>addEventListener('pagehide',resolve,{once:true}));
   clearInterval(timer);
   stopNotices();
  }catch(error){
   await request('close').catch(()=>{});
   throw error;
  }
 });
}
document.getElementById('retryServer')?.addEventListener('click',()=>location.reload());
enter().catch(error=>leave(error.message,isStudioId(location.hash.slice(1))?'studio':'account'));
