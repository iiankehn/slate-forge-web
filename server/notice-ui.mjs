import {api} from './api.mjs';

const titles={announcement:'Announcement',maintenance:'Maintenance'};
const localTime=new Intl.DateTimeFormat(undefined,{
 year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'
});
const utcField=value=>new Date(value).toISOString().slice(0,16);
const utcInstant=value=>value+':00.000Z';
const clock=value=>localTime.format(value);

function text(tag,value){
 const element=document.createElement(tag);
 element.textContent=value;
 return element;
}

export function connectNoticeFeed(){
 const region=document.getElementById('forgeServerNotices');
 if(!region)return ()=>{};
 let key='',busy=false,stopped=false;
 async function poll(){
  if(busy||stopped)return;
  busy=true;
  let notices=[];
  try{({notices}=await api('noticeFeed'))}catch{}
  finally{busy=false}
  if(stopped)return;
  const next=JSON.stringify(notices);
  if(key===next)return;
  key=next;
  const entries=notices.map(notice=>{
   const item=document.createElement('div');
   const title=notice.kind==='maintenance'?(notice.upcoming?'Scheduled maintenance':'Maintenance window'):titles.announcement;
   item.append(text('strong',title),text('p',notice.message));
   if(notice.kind==='maintenance')item.append(text('small',clock(notice.starts)+' to '+clock(notice.ends)));
   return item;
  });
  region.replaceChildren(...entries);
  region.hidden=entries.length===0;
 }
 window.addEventListener('online',poll);
 const timer=setInterval(poll,25000);
 void poll();
 return ()=>{stopped=true;clearInterval(timer);window.removeEventListener('online',poll)};
}

export function mountNoticeManager(section){
 section.innerHTML=`<h2 id="serverNoticesHeading">Notices and maintenance</h2>
 <p>Notices appear in the signed-in editor while the server is reachable. A maintenance warning appears up to 24 hours before the start.</p>
 <p role="status" data-notice-feedback></p>
 <form data-notice-form>
  <label>Notice type<select name="kind"><option value="announcement">Announcement</option><option value="maintenance">Maintenance</option></select></label>
  <label>Message<textarea name="message" maxlength="600" rows="3" required></textarea></label>
  <label>Start (UTC)<input type="datetime-local" name="starts" required></label>
  <label>End (UTC)<input type="datetime-local" name="ends" required></label>
  <p data-notice-local></p>
  <div class="home-actions">
   <button type="submit">Create notice</button>
   <button type="button" data-notice-reset hidden>Cancel editing</button>
   <button type="button" data-notice-refresh>Refresh notices</button>
  </div>
 </form>
 <ul data-notice-list aria-label="Server notices"></ul>`;
 const form=section.querySelector('form'),feedback=section.querySelector('[data-notice-feedback]');
 const preview=section.querySelector('[data-notice-local]'),list=section.querySelector('ul');
 const {kind,message,starts,ends}=form.elements;
 const submit=form.querySelector('[type=submit]'),reset=form.querySelector('[data-notice-reset]');
 let editing=null,busy=false,disposed=false;
 function showLocal(){
  const start=Date.parse(utcInstant(starts.value)),end=Date.parse(utcInstant(ends.value));
  preview.textContent=Number.isFinite(start)&&Number.isFinite(end)?'On this device: '+clock(start)+' to '+clock(end):'';
 }
 function resetForm(){
  editing=null;form.reset();
  const now=Math.floor(Date.now()/60000)*60000;
  starts.value=utcField(now);ends.value=utcField(now+3600000);
  submit.textContent='Create notice';reset.hidden=true;
  showLocal();
 }
 function actions(title,row){
  const button=text('button',title);
  button.type='button';
  button.setAttribute('aria-label',title+' for '+clock(row.starts));
  return button;
 }
 async function renderList(){
  const {notices}=await api('noticeList');
  if(disposed)return;
  list.replaceChildren();
  for(const row of notices){
   const item=document.createElement('li');
   item.append(text('strong',titles[row.kind]+' · '+row.state),text('p',row.message),text('p',clock(row.starts)+' to '+clock(row.ends)));
   if(row.state==='Active'||row.state==='Scheduled'){
    const edit=actions('Edit notice',row),withdraw=actions('Withdraw notice',row);
    edit.onclick=()=>{
     editing=row;kind.value=row.kind;message.value=row.message;
     starts.value=utcField(row.starts);ends.value=utcField(row.ends);
     submit.textContent='Save notice changes';reset.hidden=false;
     showLocal();message.focus();
    };
    withdraw.onclick=()=>{
     if(window.confirm('Withdraw this notice from the editor?')){
      void perform(async()=>{await api('noticeWithdraw',{id:row.id,revision:row.revision});if(editing?.id===row.id)resetForm()},'Notice withdrawn.');
     }
    };
    const group=document.createElement('div');group.className='home-actions';
    group.append(edit,withdraw);item.append(group);
   }
   list.append(item);
  }
  if(!notices.length)list.append(text('li','No notices yet.'));
 }
 async function perform(change,success=''){
  if(busy||disposed)return;
  busy=true;feedback.textContent='';
  for(const button of section.querySelectorAll('button'))button.disabled=true;
  try{
   await change();
   if(disposed)return;
   feedback.textContent=success;
   try{await renderList()}catch(error){feedback.textContent=(success?success+' ':'')+error.message}
  }catch(error){if(!disposed)feedback.textContent=error.message}
  finally{busy=false;if(!disposed)for(const button of section.querySelectorAll('button'))button.disabled=false}
 }
 form.onsubmit=event=>{
  event.preventDefault();
  const payload={kind:kind.value,message:message.value,starts:utcInstant(starts.value),ends:utcInstant(ends.value)};
  if(editing)Object.assign(payload,{id:editing.id,revision:editing.revision});
  void perform(async()=>{await api('noticeSave',payload);if(!disposed)resetForm()},editing?'Notice updated.':'Notice created.');
 };
 form.oninput=showLocal;
 reset.onclick=()=>{resetForm();message.focus()};
 section.querySelector('[data-notice-refresh]').onclick=()=>perform(async()=>{});
 resetForm();
 void perform(async()=>{});
 return ()=>{disposed=true};
}
