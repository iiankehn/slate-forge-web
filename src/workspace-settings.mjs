import {RIBBON_MODES,THEME_PRESETS} from './appearance.mjs';

const categories={
 appearance:'Appearance',deviceStorage:'Device storage',recovery:'Encrypted recovery',
 offlineTools:'Offline access',appStatus:'App status',installApp:'Install app',
 shortcuts:'Keyboard shortcuts',gettingStarted:'Help & setup'
};
const accents={Sage:'#286453',Blue:'#2855d4',Violet:'#8550ca',Rose:'#bb4269',Amber:'#b16a16',Teal:'#087b82'};
export function mountSettings(host,initial,appearance,renderPanel,replay){
 const choices=Object.entries(categories);
 host.innerHTML=`<div class="settings-layout">
  <nav class="settings-nav" aria-label="Settings categories">${choices.map(([id,label])=>
   `<button type="button" data-setting="${id}" aria-controls="settingsPanel">${label}</button>`).join('')}</nav>
  <label class="settings-picker">Settings category<select id="settingsCategory">${choices.map(([id,label])=>
   `<option value="${id}">${label}</option>`).join('')}</select></label>
  <section id="settingsPanel" aria-labelledby="settingsHeading">
   <h2 id="settingsHeading" tabindex="-1"></h2><div id="settingsBody"></div>
   <p role="status" id="settingsFeedback"></p>
  </section></div>`;
 const picker=host.querySelector('select'),body=host.querySelector('#settingsBody');
 const heading=host.querySelector('h2'),buttons=host.querySelectorAll('[data-setting]');
 let dispose;
 function select(id,focus=false){
  dispose?.();
  picker.value=id;
  for(const button of buttons)button.setAttribute('aria-current',button.dataset.setting===id?'true':'false');
  heading.textContent=categories[id];
  host.querySelector('#settingsFeedback').textContent='';
  body.replaceChildren();
  dispose=id==='appearance'?mountAppearance(body,appearance):renderPanel(id,body,select);
  if(id==='gettingStarted'){
   const setup=document.createElement('button');
   setup.className='wide';setup.textContent='Replay first-time setup';
   setup.onclick=()=>replay();body.prepend(setup);
  }
  if(focus)heading.focus();
 }
 for(const button of buttons)button.onclick=()=>select(button.dataset.setting,true);
 picker.onchange=()=>select(picker.value,true);
 select(Object.hasOwn(categories,initial)?initial:'appearance');
 return ()=>{dispose?.();host.replaceChildren()};
}

function mountAppearance(host,model){
 host.innerHTML=`<p>Personalize Slate Forge on this browser.</p>
 <div class="settings-design">
  <div class="settings-controls">
   <label for="uiTheme">Interface theme</label>
   <select id="uiTheme">${Object.entries(THEME_PRESETS).map(([id,preset])=>`<option value="${id}">${preset.label}</option>`).join('')}</select>
   <div class="settings-accent"><label for="uiAccent">Accent color</label><input type="color" id="uiAccent"></div>
   <div class="accent-options">${Object.entries(accents).map(([name,color])=>
    `<button type="button" aria-label="${name} accent" data-accent="${color}" style="background:${color}"></button>`).join('')}</div>
  </div>
  <div class="settings-preview" aria-hidden="true">
   <div class="sample-bar"><i></i><i></i><i></i></div>
   <div class="sample-sheet"><small>FIELD NOTES</small><strong>Early spring</strong><i></i><i></i><i></i></div>
  </div>
 </div>
 <label class="check"><input type="checkbox" id="darkPageView"> Dark document page in dark themes</label>
 <p>Screen only. Printed pages, exported files and image colors keep their original appearance.</p>
 <label for="settingsRibbonMode">Ribbon mode</label>
 <select id="settingsRibbonMode">${Object.entries(RIBBON_MODES).map(([mode,label])=>`<option value="${mode}">${label}</option>`).join('')}</select>
 <p>Essentials shows everyday commands. Expanded adds specialist tools.</p>
 <label for="defaultEditorView">Default editing view</label>
 <select id="defaultEditorView"><option value="continuous">Continuous</option><option value="paged">Paged</option></select>
 <p>Applies when you next open the app. Switch the current view on the View ribbon.</p>
 <p id="appearanceStatus" role="status"></p>`;
 const get=id=>host.querySelector('#'+id);
 function sync(){
  const options=model.options();
  get('uiTheme').value=model.get();
  get('uiAccent').value=options.accent;
  get('darkPageView').checked=options.darkPage;
  get('settingsRibbonMode').value=options.ribbonMode;
  get('defaultEditorView').value=options.defaultView;
  for(const button of host.querySelectorAll('[data-accent]'))
   button.setAttribute('aria-pressed',String(button.dataset.accent===options.accent));
  get('appearanceStatus').textContent=options.saved?'':'Changes apply for now. Browser storage is unavailable.';
 }
 function report(saved){
  if(saved)get('appearanceStatus').textContent='Preferences saved on this browser.';
 }
 get('uiTheme').onchange=e=>report(model.set(e.target.value));
 get('uiAccent').oninput=e=>report(model.setAccent(e.target.value));
 get('darkPageView').onchange=e=>report(model.setDarkPage(e.target.checked));
 get('settingsRibbonMode').onchange=e=>report(model.setRibbonMode(e.target.value));
 get('defaultEditorView').onchange=e=>report(model.setDefaultView(e.target.value));
 for(const button of host.querySelectorAll('[data-accent]'))button.onclick=()=>report(model.setAccent(button.dataset.accent));
 sync();
 return model.subscribe(sync);
}
