import {api} from './api.mjs';
import {mountNoticeManager} from './notice-ui.mjs';
import {mountServerDiagnostics} from './diagnostics-ui.mjs';

const enrollmentLabels={enrolled:'Enrolled',invited:'Invitation pending',expired:'Invitation expired',revoked:'Invitation revoked',notEnrolled:'Not enrolled'};

const backupLabels={
 present:'Backup and checksum files are present. Their integrity and restorability have not been checked here.',
 incomplete:'Backup set incomplete. A database or checksum file is missing.',
 missing:'No backup set found in the configured backup folder.',
 unknown:'Backup status unavailable.'
};
const outcomes={
 match:'The backup matches its saved SHA-256 checksum. Restore and installation identity remain untested.',
 mismatch:'Checksum mismatch. Keep the last good copy and investigate before restoring.',
 invalid:'Invalid backup or checksum file. Check the backup set before restoring.',
 changed:'Backup files changed while checking. Refresh and try again.',
 timeout:'The check took too long. Use the offline recovery check.',
 unknown:'Unable to check this backup. Check the files and try again.'
};
const gib=bytes=>(bytes/1073741824).toLocaleString(undefined,{maximumFractionDigits:2})+' GiB';

// Keep a newly issued invitation in memory while navigating Backstage.
export function serverManagement(profile){
 let storage=null,storageBusy=false,storageFailed=false,roster=null,invitation='',invited='',message='',busy=false,view,confirmation;
 function syncStorage(){
  if(!view)return;
  view.storageRefresh.disabled=storageBusy;
  view.checkBackup.disabled=storageBusy||storage?.backup!=='present';
  if(storage){
   const {availableBytes,totalBytes}=storage.capacity;
   view.capacity.textContent=gib(availableBytes)+' available of '+gib(totalBytes)+' · '+(100*availableBytes/totalBytes).toFixed(1)+'% free';
   view.storageState.textContent=storage.paused?'Server saves paused.':storage.warning?'Low storage. Server saves are available.':'Server saves are available.';
   view.backup.textContent=storage.outcome?
    (outcomes[storage.outcome]||outcomes.unknown)+' Checked '+new Date(storage.checkedAt).toLocaleString()+'.':
    backupLabels[storage.backup]||backupLabels.unknown;
  }else{
   view.capacity.textContent=storageBusy?'Checking storage…':'Storage reading unavailable.';
   view.storageState.textContent=storageFailed?'Try refreshing storage status.':'';
   view.backup.textContent=backupLabels.unknown;
  }
 }
 async function refreshStorage(check=false){
  if(storageBusy)return;
  storage=null;storageBusy=true;storageFailed=false;syncStorage();
  if(check&&view)view.backup.textContent='Checking backup checksum…';
  try{storage=await api(check?'checkBackup':'storageStatus')}
  catch(error){
   storageFailed=true;
   if(error.status===401||error.status===403){setError(error);sync()}
  }finally{storageBusy=false;syncStorage()}
 }
 function clearInvitation(){invitation='';invited=''}
 function setError(error){
  if(error.status===401||error.status===403){profile={...profile,steward:false};roster=null;clearInvitation()}
  message=error.message;
 }
 async function readPeople(){
  roster=await api('people');
  if(invited&&!roster.people.some(person=>person.name===invited&&person.enrollment==='invited'))clearInvitation();
 }
 function sync(){
  if(!view)return;
  view.controls.hidden=!profile.steward;
  view.notice.textContent=roster?.warning?'Storage has 10% or less free.':'';
  view.status.textContent=message;
  view.policy.textContent=roster?.allowExport?'Disable exports':'Enable exports';
  view.invite.hidden=!invitation;
  view.label.textContent=invited?'Invitation for '+invited:'';
  view.code.textContent=invitation;
  view.confirm.hidden=!confirmation;
  view.confirmText.textContent=confirmation?.description??'';
  view.confirmButton.textContent=confirmation?.label??'';
  view.list.replaceChildren();
  for(const person of roster?.people??[]){
   const row=document.createElement('li');
   const name=document.createElement('strong');name.textContent=person.name;
   const detail=document.createElement('p');
   detail.textContent=`${person.steward?'Steward':'Writer'} · ${enrollmentLabels[person.enrollment]}${person.suspended?' · Sign-in suspended':''} · Studio access: ${person.studio?'Granted':'No access'}`;
   row.append(name,detail);
   if(!person.steward){
    const actions=document.createElement('div');actions.className='home-actions';
    function add(label,action,values={},confirm){
     const button=document.createElement('button');
     button.type='button';button.dataset.person=person.name;button.dataset.action=action;
     button.textContent=label;
     button.setAttribute('aria-label',label+' for '+person.name);
     const request={name:person.name,...values};
     button.onclick=()=>{
      if(confirm){confirmation={action,request,...confirm};sync();view.cancel.focus()}
      else void perform(action,request);
     };
     actions.append(button);
    }
    if(person.enrollment==='enrolled'){
     if(person.suspended)add('Reactivate writer','setWriterSuspended',{suspended:false});
     else add('Suspend writer','setWriterSuspended',{suspended:true},{
      label:'Confirm writer suspension',
      description:`Suspend sign-in for ${person.name}? Their open sessions will end. Their documents, MFA and Studio grant will be kept. Unsynced drafts stay in their browser.`
     });
    }
    if(['invited','expired'].includes(person.enrollment))add('Revoke invitation','revokeInvitation',{},{
     label:'Confirm invitation revocation',
     description:`Revoke the unused invitation for ${person.name}? The invitation code will stop working.`
    });
    if(person.enrollment==='revoked')add('Issue new invitation','invite');
    add(person.studio?'Remove Studio access':'Grant Studio access','grant',{allow:!person.studio},person.studio?{
     label:'Confirm removal of Studio access',
     description:`Remove Studio access for ${person.name}? They’ll be signed out of Forge Server and their open Studio sessions will end. Their account, saved work and private library will be kept. Unsynced drafts stay in their browser.`
    }:null);
    row.append(actions);
   }
   view.list.append(row);
  }
  for(const button of view.controls.querySelectorAll('button'))if(!button.closest('[data-server-notices]'))button.disabled=busy;
  view.policy.disabled=busy||!roster;
  view.storageRefresh.disabled=storageBusy;
  view.checkBackup.disabled=storageBusy||storage?.backup!=='present';
 }
 function focusPerson(name,action){
  const choices=[...view?.list.querySelectorAll('button')??[]].filter(choice=>choice.dataset.person===name);
  (choices.find(choice=>choice.dataset.action===action)??choices[0])?.focus();
 }
 async function refresh(){
  if(busy)return;
  busy=true;message='';sync();
  try{await readPeople()}catch(error){setError(error)}
  finally{busy=false;sync()}
 }
 async function perform(action,values){
  if(busy)return;
  busy=true;message='';confirmation=undefined;sync();
  try{
   const result=await api(action,values);
   if(action==='invite'){
    invitation=result.invite;invited=values.name;
    message='Invitation created. Share it privately with this writer.';
   }else if(action==='grant'){
    message=values.allow?'Studio access granted.':'Studio access removed.';
   }else if(action==='revokeInvitation'){
    if(invited===values.name)clearInvitation();
    message='Invitation revoked.';
   }
   else if(action==='setWriterSuspended')message=values.suspended?'Writer suspended.':'Writer reactivated.';
   else message=values.allow?'Exports enabled.':'Exports disabled.';
   try{await readPeople()}catch(error){
    if(error.status===401||error.status===403)setError(error);
    else{roster=null;message+=' Select Refresh people to reload current permissions.'}
   }
  }catch(error){setError(error)}
  finally{busy=false;sync();focusPerson(values.name,action)}
 }
 return function mount(content){
  content.innerHTML=`<p role="status" data-server-feedback></p><p data-server-notice></p>
  <div data-server-controls>
   <section class="home-action-section" aria-labelledby="serverPeopleHeading">
    <h2 id="serverPeopleHeading">People and permissions</h2>
    <p>Account enrollment and access to shared Studio documents are separate settings.</p>
    <div class="home-actions"><button type="button" data-server-refresh>Refresh people</button></div>
    <ul data-server-people aria-label="People on this server"></ul>
    <div data-server-confirm hidden>
     <p id="serverConfirmText"></p>
     <div class="home-actions">
      <button type="button" data-server-cancel>Cancel</button>
      <button type="button" data-server-remove aria-describedby="serverConfirmText"></button>
     </div>
    </div>
   </section>
   <section class="home-action-section" aria-labelledby="serverInviteHeading">
    <h2 id="serverInviteHeading">Invite a writer</h2>
    <p>Invitations expire in 24 hours. Each writer gets a private library.</p>
    <form id="serverWriterForm">
     <label for="writer">Writer account</label>
     <input id="writer" name="writer" required minlength="2" maxlength="32" autocapitalize="none" spellcheck="false" pattern="[a-z][a-z0-9_\\-]{1,31}">
     <label><input type="checkbox" name="studio" checked> Grant access to shared Studio documents</label>
     <div class="home-actions"><button type="submit">Invite writer</button></div>
    </form>
    <div data-server-invite hidden><p data-server-invite-label></p><code id="invitation"></code></div>
   </section>
   <section class="home-action-section" aria-labelledby="serverStorageHeading">
    <h2 id="serverStorageHeading">Storage &amp; recovery</h2>
    <div role="status">
     <p data-server-capacity></p><p data-server-storage-state></p>
     <p data-server-backup></p>
    </div>
    <div class="home-actions"><button type="button" data-server-storage-refresh>Refresh storage status</button> <button type="button" data-server-check-backup>Check backup checksum</button></div>
   </section>
   <section class="home-action-section" aria-labelledby="serverNoticesHeading" data-server-notices></section>
   <section class="home-action-section" aria-labelledby="serverExportHeading">
    <h2 id="serverExportHeading">Export policy</h2>
    <p>Choose whether writers can export copies from this server.</p>
    <div class="home-actions"><button id="policy" type="button"></button></div>
   </section>
   <section class="home-action-section" aria-labelledby="serverDiagnosticsHeading" data-server-diagnostics></section>
  </div>`;
  const one=selector=>content.querySelector(selector);
  const controls={
   controls:one('[data-server-controls]'),status:one('[data-server-feedback]'),notice:one('[data-server-notice]'),
   policy:one('#policy'),invite:one('[data-server-invite]'),label:one('[data-server-invite-label]'),code:one('#invitation'),
   list:one('[data-server-people]'),confirm:one('[data-server-confirm]'),confirmText:one('#serverConfirmText'),
   cancel:one('[data-server-cancel]'),confirmButton:one('[data-server-remove]'),capacity:one('[data-server-capacity]'),
   storageState:one('[data-server-storage-state]'),backup:one('[data-server-backup]'),
   checkBackup:one('[data-server-check-backup]'),storageRefresh:one('[data-server-storage-refresh]')
  };
  view=controls;
  const form=one('#serverWriterForm');
  form.onsubmit=event=>{
   event.preventDefault();
   void perform('invite',{name:form.elements.writer.value.trim(),studio:form.elements.studio.checked});
  };
  one('[data-server-refresh]').onclick=refresh;
  controls.cancel.onclick=()=>{const previous=confirmation;confirmation=undefined;sync();focusPerson(previous?.request.name,previous?.action)};
  controls.confirmButton.onclick=()=>{if(confirmation)void perform(confirmation.action,confirmation.request)};
  controls.policy.onclick=()=>{if(roster)void perform('policy',{allow:!roster.allowExport})};
  controls.storageRefresh.onclick=()=>refreshStorage();
  controls.checkBackup.onclick=()=>refreshStorage(true);
  sync();
  void refresh();
  void refreshStorage();
  const disposeNotices=mountNoticeManager(one('[data-server-notices]'));
  const disposeDiagnostics=mountServerDiagnostics(one('[data-server-diagnostics]'));
  return ()=>{disposeNotices();disposeDiagnostics();if(view===controls){view=null;confirmation=undefined}};
 };
}
