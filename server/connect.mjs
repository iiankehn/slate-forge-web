import {api,useGrant} from './api.mjs';
const random=()=>encode(crypto.getRandomValues(new Uint8Array(32)));
const encode=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
let client;
export const embedded=location.search==='?inline';
export function notify(type,message){
 if(client)parent.postMessage({type,message},client);
}
export async function authorize(){
 if(parent===window||parent!==top||location.hash!=='#privateDoc')throw Error('Open this view from Forge Web.');
 const panel=document.createElement('dialog');
 panel.innerHTML='<h2>Connect to Forge Server</h2><p>Sign in on Forge Server. Choose your private library or an available Studio document. Close it to disconnect. Browser drafts stay in this Web connection.</p><button class="primary">Continue on Server</button><p role="status"></p>';
 panel.oncancel=e=>e.preventDefault();
 document.body.append(panel);
 panel.showModal();
 const button=panel.querySelector('button'),status=panel.querySelector('[role=status]');
 button.disabled=true;
 await new Promise(resolve=>{
  function init(e){
   if(e.source!==parent||e.data?.type!=='forge-init'||!e.origin.startsWith('https://'))return;
   client=e.origin;
   removeEventListener('message',init);
   notify('forge-ready');
   resolve();
  }
  addEventListener('message',init);
 });
 const verifier=random(),state=random();
 const challenge=encode(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
 button.disabled=false;
 await new Promise((resolve,reject)=>{
  button.onclick=()=>{
   const popup=window.open('/?view=connect','_blank','popup,width=520,height=760');
   if(!popup){status.textContent='Allow the sign-in window or open Server directly.';return}
   button.disabled=true;
   status.textContent='Finish signing in on Server.';
   const closed=setInterval(()=>{
    if(popup.closed){stop();reject(Error('Sign-in canceled.'))}
   },500);
   const timer=setTimeout(()=>{stop();reject(Error('Connection timed out.'))},180000);
   function stop(){clearInterval(closed);clearTimeout(timer);removeEventListener('message',receive);popup.close()}
   function receive(e){
    if(e.source!==popup||e.origin!==location.origin)return;
    if(e.data?.type==='request')popup.postMessage({type:'challenge',client,state,challenge},location.origin);
    if(e.data?.type==='approved'&&e.data.state===state){
     stop();
     notify('forge-opening');
     api('inlineExchange',{client,verifier,code:e.data.code}).then(({grant})=>{useGrant(grant);resolve()},reject);
    }
   }
   addEventListener('message',receive);
   addEventListener('pagehide',stop,{once:true});
  };
 });
 panel.close();panel.remove();
}

// Cross-origin frames cannot rely on window.confirm being available.
export function confirmDraft(){
 const question=document.createElement('dialog');
 question.innerHTML='<h2>Server save pending</h2><p>The encrypted draft is saved in this browser. Reconnect through the same Web origin, browser and Server account to recover it. Clearing browser data can erase it.</p><form method="dialog"><button value="stay">Keep editing</button><button value="leave">Leave encrypted draft</button></form>';
 document.body.append(question);
 return new Promise(resolve=>{
  question.onclose=()=>{question.remove();resolve(question.returnValue==='leave')};
  question.showModal();
 });
}
