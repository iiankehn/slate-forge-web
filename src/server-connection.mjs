// A modal keeps the local editor mounted and inert. Only the Server frame
// handles remote data, authentication proofs and encrypted drafts.
export function connectServer(){
 const dialog=document.createElement('dialog');
 dialog.setAttribute('aria-label','Forge Server connection');
 dialog.style.cssText='width:min(440px,96vw);max-width:100vw;max-height:100dvh;color:var(--ink);background:var(--surface)';
 dialog.innerHTML=`<form><h2>Connect to Forge Server</h2>
 <p>Only connect to a Server you trust. Your local documents stay here. Choose a private library or a permitted Studio document on Server.</p>
 <label>Server HTTPS address<input type="url" required placeholder="https://forge.example.org" style="display:block;width:100%;font-size:16px;padding:8px"></label>
 <button class="primary">Connect</button></form>
 <div role="status" style="overflow-wrap:anywhere"></div>
 <a hidden style="color:var(--ink);text-decoration:underline" target="_blank" rel="noopener noreferrer">Open Server directly in a separate tab</a>
 <button type="button">Cancel</button>`;
 const form=dialog.querySelector('form'),input=form.querySelector('input'),status=dialog.querySelector('[role=status]');
 const cancel=dialog.lastElementChild,link=dialog.querySelector('a');
 let frame,origin,release,locked=false;
 function finish(){
  removeEventListener('message',receive);
  frame?.remove();dialog.close();dialog.remove();release?.();
 }
 function close(){
  if(locked)frame.contentWindow.postMessage({type:'forge-disconnect'},origin);
  else finish();
 }
 cancel.onclick=close;
 dialog.oncancel=e=>{e.preventDefault();close()};
 function receive(e){
  if(!frame||e.source!==frame.contentWindow||e.origin!==origin)return;
  const {type,message}=e.data||{};
  if(type==='forge-ready')status.textContent=origin;
  if(type==='forge-opening'){locked=true;cancel.disabled=true}
  if(type==='forge-connected'){
   locked=true;cancel.disabled=false;cancel.textContent='Disconnect';
   status.textContent=message+' · '+origin;
   link.hidden=true;
  }
  if(type==='forge-ended'){
   finish();
   if(message)alert(message);
  }
 }
 form.onsubmit=async e=>{
  e.preventDefault();
  if(frame)return;
  try{
   const url=new URL(input.value);
   if(url.protocol!=='https:'||url.origin===location.origin||url.href!==url.origin+'/')throw Error();
   origin=url.origin;
  }catch{status.textContent='Enter a trusted HTTPS origin without a path or credentials.';return}
  link.href=origin;link.hidden=false;
  status.textContent='If inline access is unavailable, use the separate Server tab.';
  if(!navigator.locks)return;
  await navigator.locks.request('forge-web-connection',{ifAvailable:true},lock=>{
   if(!dialog.open)return;
   if(!lock){status.textContent='Disconnect Forge Server in the other tab first.';return}
   form.hidden=true;
   dialog.style.cssText+=';width:100vw;height:100dvh;padding:8px;display:flex;flex-wrap:wrap;align-items:center;gap:6px;align-content:flex-start';
   frame=document.createElement('iframe');
   frame.title='Forge Server workspace';
   frame.style.cssText='width:100%;height:calc(100dvh - 110px);border:0';
   frame.referrerPolicy='no-referrer';
   frame.sandbox='allow-scripts allow-same-origin allow-forms allow-modals allow-downloads allow-popups allow-popups-to-escape-sandbox';
   addEventListener('message',receive);
   frame.onload=()=>{
    // A replacement frame cannot close or resume its predecessor's grant.
    if(locked){
     finish();
     alert('The Server view reloaded. Reconnect to check your last save. If the previous connection is still active, sign out directly on Server.');
     return;
    }
    frame.contentWindow.postMessage({type:'forge-init'},origin);
   };
   frame.src=origin+'/editor/?inline#privateDoc';
   dialog.append(frame);
   return new Promise(resolve=>{release=resolve});
  });
 };
 document.body.append(dialog);dialog.showModal();input.focus();
}
