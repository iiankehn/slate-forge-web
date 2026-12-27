import {api} from './api.mjs';

const labels={
 passwordReset:'Password reset',
 invitationCreated:'Writer invitation created',
 invitationRevoked:'Writer invitation revoked',
 writerSuspended:'Writer suspended',
 writerReactivated:'Writer reactivated',
 studioGranted:'Studio access granted',
 studioRemoved:'Studio access removed',
 exportsEnabled:'Exports enabled',
 exportsDisabled:'Exports disabled',
 noticeCreated:'Notice created',
 noticeUpdated:'Notice updated',
 noticeWithdrawn:'Notice withdrawn',
};

function time(value){
 const element=document.createElement('time'),date=new Date(value);
 element.dateTime=date.toISOString();
 element.textContent=date.toLocaleString();
 return element;
}

export function mountServerDiagnostics(section){
 section.innerHTML=`
  <h2 id="serverDiagnosticsHeading">Server diagnostics</h2>
  <p>The server keeps the latest 50 administrative changes across restarts. Entries show the change type and time.</p>
  <p role="status" data-diagnostics-status></p>
  <div data-diagnostics-details hidden>
   <p>Running revision <code data-diagnostics-revision></code></p>
   <p data-diagnostics-started>Server started </p>
   <h3>Recent activity</h3>
   <p data-diagnostics-empty>No administrative changes recorded.</p>
   <ul aria-label="Recent server activity"></ul>
  </div>
  <div class="home-actions"><button type="button">Refresh diagnostics</button></div>`;
 const status=section.querySelector('[data-diagnostics-status]');
 const details=section.querySelector('[data-diagnostics-details]');
 const revision=section.querySelector('[data-diagnostics-revision]');
 const started=section.querySelector('[data-diagnostics-started]');
 const empty=section.querySelector('[data-diagnostics-empty]');
 const list=section.querySelector('ul'),refresh=section.querySelector('button');
 let busy=false,disposed=false;
 refresh.onclick=async()=>{
  if(busy||disposed)return;
  busy=true;
  status.textContent='Checking server diagnostics…';
  try{
   const snapshot=await api('serverDiagnostics');
   if(disposed)return;
   revision.textContent=snapshot.revision??'Unrecorded';
   started.replaceChildren('Server started ',time(snapshot.startedAt));
   const rows=snapshot.activity.map(event=>{
    const item=document.createElement('li');
    item.append(labels[event.kind]??'Administrative change',' · ',time(event.at));
    return item;
   });
   list.replaceChildren(...rows);
   empty.hidden=rows.length>0;
   details.hidden=false;
   status.textContent='Server diagnostics loaded.';
  }catch(error){
   if(disposed)return;
   details.hidden=true;
   list.replaceChildren();
   status.textContent=error.status===401?'Sign in again to view server diagnostics.':'Server diagnostics unavailable. Try refreshing.';
  }finally{busy=false}
 };
 void refresh.onclick();
 return ()=>{disposed=true};
}
