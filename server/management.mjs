import {api} from './api.mjs';

// One controller per open Forge tab. A completed invitation can still be
// copied if the steward returned to the document while the request ran.
export function serverManagement(initialProfile){
 let profile=initialProfile,invitation='',invited='',message='',busy=false,view;
 function sync(){
  if(!view)return;
  view.controls.hidden=!profile.steward;
  for(const button of view.controls.querySelectorAll('button'))button.disabled=busy;
  view.notice.textContent=profile.warning?'Storage has 10% or less free.':'';
  view.status.textContent=message;
  view.policy.textContent=profile.allowExport?'Disable exports':'Enable exports';
  view.invite.hidden=!invitation;
  view.label.textContent=invited?'Invitation for '+invited:'';
  view.code.textContent=invitation;
 }
 async function refresh(){
  profile=await api('home');
  if(!profile.steward)throw Error('Server management is available to stewards.');
 }
 async function perform(action,values){
  if(busy)return;
  busy=true;message='';sync();
  try{
   await refresh();
   const result=await api(action,values);
   if(action==='invite'){
    invitation=result.invite;invited=values.name;
    message='Invitation created. Copy it and share it privately with this writer.';
   }else if(action==='grant'){
    message=values.allow?'Studio access restored.':'Studio access removed.';
   }else{
    profile={...profile,allowExport:values.allow};
    message=values.allow?'Exports enabled.':'Exports disabled.';
   }
  }catch(error){
   if(error.status===401||error.status===403){profile={...profile,steward:false};invitation='';invited=''}
   message=error.message;
  }finally{busy=false;sync()}
 }
 return function mount(content){
  content.innerHTML=`<p role="status" data-server-feedback></p><p data-server-notice></p>
  <div data-server-controls>
   <section class="home-action-section" aria-labelledby="serverStudioHeading">
    <h2 id="serverStudioHeading">Studio access</h2>
    <p>Invite a writer or change their access to Studio documents.</p>
    <form id="serverWriterForm">
     <label for="writer">Writer account</label>
     <input id="writer" name="writer" required minlength="2" maxlength="32" autocapitalize="none" spellcheck="false" pattern="[a-z][a-z0-9_\\-]{1,31}">
     <div class="home-actions">
      <button type="submit" value="invite">Invite writer</button>
      <button type="submit" value="remove">Remove access</button>
      <button type="submit" value="grant">Restore access</button>
     </div>
    </form>
    <div data-server-invite hidden><p data-server-invite-label></p><code id="invitation"></code></div>
   </section>
   <section class="home-action-section" aria-labelledby="serverExportHeading">
    <h2 id="serverExportHeading">Export policy</h2>
    <p>Choose whether writers can export copies from this server.</p>
    <div class="home-actions"><button id="policy" type="button"></button></div>
   </section>
  </div>`;
  const one=selector=>content.querySelector(selector);
  const controls={
   controls:one('[data-server-controls]'),status:one('[data-server-feedback]'),notice:one('[data-server-notice]'),
   policy:one('#policy'),invite:one('[data-server-invite]'),label:one('[data-server-invite-label]'),code:one('#invitation')
  };
  view=controls;
  const form=one('#serverWriterForm');
  form.onsubmit=event=>{
   event.preventDefault();
   const name=form.elements.writer.value.trim();
   const action=event.submitter?.value??'invite';
   if(action==='invite')void perform('invite',{name});
   else void perform('grant',{name,allow:action==='grant'});
  };
  controls.policy.onclick=()=>perform('policy',{allow:!profile.allowExport});
  sync();
  return ()=>{if(view===controls)view=null};
 };
}
