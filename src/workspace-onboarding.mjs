import {RIBBON_MODES,THEME_PRESETS} from './appearance.mjs';
import {mountAppearance,mountInterfacePreview} from './workspace-settings.mjs';

const completionKey='slate-forge.onboarding.v1';
const steps=['Welcome to Slate Forge','Make it yours','Ready to write'];

export function initOnboarding(appearance,onFinish){
 const dialog=document.createElement('dialog');
 dialog.id='firstVisit';
 dialog.setAttribute('aria-labelledby','onboardingTitle');
 document.body.append(dialog);
 let step=0,initial=false,disposePanel,origin;
 let completedHere=false;

 function completed(){
  if(completedHere)return true;
  try{return localStorage.getItem(completionKey)==='1'}catch{return false}
 }

 function close(){
  disposePanel?.();
  disposePanel=undefined;
  if(dialog.open)dialog.close();
  dialog.replaceChildren();
 }

 function finish({tour=false,skip=false}={}){
  close();
  if(skip&&!initial){origin?.focus();return}
  completedHere=true;
  try{
   localStorage.setItem(completionKey,'1');
   localStorage.setItem('slate-forge.welcome.v1','1');
  }catch{}
  onFinish({initial,tour});
 }

 function render(){
  disposePanel?.();
  disposePanel=undefined;
  dialog.dataset.setupStep=String(step);
  dialog.innerHTML=`
   <header class="setup-top">
    <img class="forge-mark" src="brand/sf-symbol-small.svg" width="40" height="40" alt="">
    <ol class="setup-steps" aria-label="Setup progress">${['Welcome','Personalize','Ready'].map((label,index)=>
     `<li${index===step?' aria-current="step"':''}>${label}</li>`).join('')}</ol>
    <button type="button" data-skip>${initial?'Skip setup':'Close setup'}</button>
   </header>
   <div class="setup-heading"><h1 id="onboardingTitle" tabindex="-1">${steps[step]}</h1></div>
   <div class="setup-content"></div>
   <div class="setup-navigation">
    ${step>0?'<button type="button" data-back>Back</button>':''}
    <div>${step===2?'<button type="button" data-start-tour>Take a quick tour</button><button type="button" class="primary" data-finish>Start writing</button>':
     `<button type="button" class="primary" data-next>${step===0?'Personalize':'Continue'}</button>`}</div>
   </div>`;
  const content=dialog.querySelector('.setup-content');
  if(step===0){
   content.innerHTML=`
    <div class="setup-story">
     <div class="setup-capabilities">
      <p class="setup-description">A writing, design and PDF workspace in your browser. No account or subscription required.</p>
      <dl>
       <dt>Write and format</dt><dd>Start with a blank page or a template. Add images, tables and page layouts.</dd>
       <dt>Design and work with PDFs</dt><dd>Draw on a canvas, fill PDF forms and scan text from images.</dd>
      </dl>
     </div>
     <div data-intro-preview></div>
    </div>
    <section class="setup-storage-note" aria-label="Local saving and backups">
     <strong>Your work saves on this device</strong>
     <p>Slate Forge saves automatically in this browser and can work offline after the first online visit. Prepare PDF and OCR tools in Settings before going offline. Your work does not sync through the cloud.</p>
     <p>Export files to share or move them. Keep a workspace backup because clearing browser data can remove local documents.</p>
    </section>`;
   mountInterfacePreview(content.querySelector('[data-intro-preview]'),appearance,{welcome:true});
  }else if(step===1){
   content.innerHTML='<p class="setup-description">See each choice as you make it. You can change these preferences later in File → Settings.</p><div class="setup-personalization"></div>';
   disposePanel=mountAppearance(content.querySelector('.setup-personalization'),appearance,{setup:true});
  }else{
   const options=appearance.options();
   content.innerHTML=`<p class="setup-description">Start with your workspace, or take a short tour of the ribbon and File menu.</p>
    <dl class="setup-summary">
     <div><dt>Theme</dt><dd>${THEME_PRESETS[appearance.get()].label}</dd></div>
     <div><dt>Ribbon</dt><dd>${RIBBON_MODES[options.ribbonMode]}</dd></div>
     <div><dt>Editing view</dt><dd>${options.defaultView==='paged'?'Paged':'Continuous'}</dd></div>
    </dl>
    <p class="setup-ready-note">Use File for templates, exports and backups.</p>`;
  }
  dialog.querySelector('[data-skip]').onclick=()=>finish({skip:true});
  const back=dialog.querySelector('[data-back]'),next=dialog.querySelector('[data-next]');
  if(back)back.onclick=()=>{step--;render()};
  if(next)next.onclick=()=>{step++;render()};
  const start=dialog.querySelector('[data-finish]'),tour=dialog.querySelector('[data-start-tour]');
  if(start)start.onclick=()=>finish();
  if(tour)tour.onclick=()=>finish({tour:true});
  if(!dialog.open)dialog.showModal();
  dialog.querySelector('h1').focus({preventScroll:true});
  dialog.scrollTop=0;
 }

 dialog.addEventListener('cancel',event=>{event.preventDefault();finish({skip:true})});
 return {completed,close,show({initial:fromStartup=false}={}){
  initial=fromStartup;
  origin=document.activeElement;
  step=0;
  render();
 },dispose(){close();dialog.remove()}};
}
