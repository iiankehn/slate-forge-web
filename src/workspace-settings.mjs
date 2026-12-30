import {mountPersonalRibbon} from './personal-ribbon.mjs';
import {commandLabel} from './command-labels.mjs';
import {RIBBON_MODES,THEME_PRESETS,THEME_GROUPS,DEFAULT_BASE} from './appearance.mjs';

const categories={
 appearance:'Appearance',deviceStorage:'Device storage',recovery:'Encrypted recovery',
 offlineTools:'Offline access',appStatus:'App status',installApp:'Install app',
 shortcuts:'Keyboard shortcuts',gettingStarted:'Help & setup'
};
const accents={Sage:'#286453',Blue:'#2855d4',Violet:'#8550ca',Rose:'#bb4269',Amber:'#b16a16',Teal:'#087b82',Copper:'#a13e16',Indigo:'#403693',Cranberry:'#8b1641',Slate:'#425468'};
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

export function mountAppearance(host,model,{setup=false}={}){
 const id=name=>setup?'setup-'+name:name;
 const field=(key,label,options)=>`<label for="${id(key)}">${label}</label>
  <select id="${id(key)}">${Object.entries(options).map(([value,text])=>`<option value="${value}">${text}</option>`).join('')}</select>`;
 const more=`<label class="check"><input type="checkbox" id="${id('darkPageView')}"> Dark document page in dark themes</label>
 <p>Screen only. Printed pages, exported files and image colors keep their original appearance.</p>
 ${field('defaultEditorView','Default editing view',{continuous:'Continuous',paged:'Paged'})}
 <p>${setup?'The preview shows the selected view. Switch views while writing from the View ribbon.':'Applies when you next open the app. Switch the current view on the View ribbon.'}</p>`;
 host.innerHTML=`<div class="settings-design">
  <div class="settings-controls">
   <label for="${id('uiTheme')}">Interface theme</label>
   <select id="${id('uiTheme')}">${Object.entries(THEME_GROUPS).map(([group,keys])=>
    `<optgroup label="${group}">${keys.map(key=>{
     const preset=THEME_PRESETS[key],tone=group==='Standard'||group==='Bright'?'':(preset.mode==='dark'||key==='dark'?' · Dark':' · Light');
     return `<option value="${key}">${preset.label}${tone}</option>`;
    }).join('')}</optgroup>`).join('')}</select>
   ${field('settingsRibbonMode','Ribbon mode',RIBBON_MODES)}
   <p>Essentials shows everyday commands. Expanded adds tools for PDFs, scanning, drawing and more.</p>
   <div class="theme-pickers">
    <div data-base-controls><label for="${id('uiBase')}">Main color</label><input type="color" id="${id('uiBase')}"><span data-main-value></span></div>
    <div><label for="${id('uiAccent')}">Accent color</label><input type="color" id="${id('uiAccent')}"><span data-accent-value></span></div>
   </div>
   ${setup?'':'<p>Changing Main color switches to a custom theme. Surfaces use light or dark shades of your color. Accent color sets highlights.</p>'}
   <div data-color-reset hidden><button type="button" data-reset-base>Reset main color</button> <button type="button" data-reset-accent>Reset accent</button></div>
   <div class="accent-options">${Object.entries(accents).map(([name,color])=>
    `<button type="button" title="${name}" aria-label="${name} accent" data-accent="${color}" style="background:${color}"></button>`).join('')}</div>
   <p data-fixed-accent hidden>Accessibility themes use a fixed accent. Your chosen accent is kept for other themes.</p>
   ${setup?`<details class="setup-more"><summary>More personalization</summary>${more}</details>`:''}
  </div>
  <div data-interface-preview></div>
 </div>
 ${setup?'':more}
 ${!setup&&model.personalRibbon?'<details class="personal-ribbon"></details>':''}
 ${!setup&&model.reset?'<details><summary>Reset settings</summary><p>Restore the system theme, colors, Essentials ribbon, default editor view, 100% zoom, spelling and library view for this browser. Personal ribbon changes will be removed. Documents, accounts, backups and Server policies stay unchanged.</p><button type="button" data-reset-settings>Restore default settings</button></details>':''}
 <p id="${id('appearanceStatus')}" role="status"></p>`;
 if(host.querySelector('.personal-ribbon'))mountPersonalRibbon(host.querySelector('.personal-ribbon'),model.personalRibbon);
 const reset=host.querySelector('[data-reset-settings]');
 if(reset)reset.onclick=()=>{
  const saved=model.reset();
  const layout=host.querySelector('.personal-ribbon');
  if(layout)mountPersonalRibbon(layout,model.personalRibbon);
  get('appearanceStatus').textContent=saved?'Default settings restored.':'Some settings could not be saved in this browser.';
 };
 const preview=mountInterfacePreview(host.querySelector('[data-interface-preview]'),model);
 const get=key=>host.querySelector('#'+id(key));
 function sync(){
  const options=model.options();
  preview();
  get('uiTheme').value=model.get();
  const custom=THEME_PRESETS[model.get()]?.group==='Custom';
  host.querySelector('[data-base-controls]').hidden=setup&&!custom;
  host.querySelector('[data-color-reset]').hidden=!custom;
  get('uiBase').value=model.getBase?.()||DEFAULT_BASE;
  host.querySelector('[data-main-value]').textContent=get('uiBase').value;
  host.querySelector('[data-accent-value]').textContent=options.accent;
  const fixed=!!THEME_PRESETS[model.get()]?.fixed;
  host.querySelector('[data-fixed-accent]').hidden=!fixed;
  get('uiAccent').disabled=fixed;
  for(const choice of host.querySelectorAll('[data-accent]'))choice.disabled=fixed;
  get('uiAccent').value=options.accent;
  get('darkPageView').checked=options.darkPage;
  get('settingsRibbonMode').value=options.ribbonMode;
  get('defaultEditorView').value=options.defaultView;
  for(const button of host.querySelectorAll('[data-accent]'))
   button.setAttribute('aria-pressed',String(button.dataset.accent===options.accent));
  get('appearanceStatus').textContent=options.saved?'':'Changes apply for now. Browser storage is unavailable.';
 }
 function report(saved){
  if(saved&&model.options().saved)get('appearanceStatus').textContent='Preferences saved on this browser.';
 }
 host.querySelector('[data-reset-accent]').onclick=()=>report(model.setAccent('#286453'));
 get('uiBase').oninput=e=>report(model.setBase(e.target.value));
 host.querySelector('[data-reset-base]').onclick=()=>report(model.setBase(DEFAULT_BASE));
 get('uiTheme').onchange=e=>report(model.set(e.target.value));
 get('uiAccent').oninput=e=>report(model.setAccent(e.target.value));
 get('darkPageView').onchange=e=>report(model.setDarkPage(e.target.checked));
 get('settingsRibbonMode').onchange=e=>report(model.setRibbonMode(e.target.value));
 get('defaultEditorView').onchange=e=>report(model.setDefaultView(e.target.value));
 for(const button of host.querySelectorAll('[data-accent]'))button.onclick=()=>report(model.setAccent(button.dataset.accent));
 sync();
 const unsubscribe=model.subscribe(sync);
 const stopLayout=!setup&&model.personalRibbon?.subscribe(preview);
 return ()=>{unsubscribe();if(stopLayout)stopLayout()};
}

export function mountInterfacePreview(host,model,{welcome=false}={}){
 host.classList.add('interface-preview');
 host.setAttribute('aria-hidden','true');
 host.innerHTML=`<div class="preview-chrome"><img class="forge-mark" src="brand/sf-symbol-small.svg" alt="" width="20" height="20"><b>Field notes</b><span>Saved on this device</span></div>
  <div class="preview-ribbon"><strong>File</strong><span class="preview-tab">Home</span><span>Insert</span><span>Layout</span><span class="preview-mode"></span></div>
  <div class="preview-tools"></div>
  <div class="preview-desk"><article class="preview-paper"><small>GARDEN JOURNAL</small><strong>What grows in spring</strong>
   <div class="preview-lines"><i></i><i></i><i></i></div>
   <p>Start with a short list, add notes as you go, and leave room for what surprises you.</p>
  </article></div>`;
 const tools=host.querySelector('.preview-tools'),mode=host.querySelector('.preview-mode');
 function sync(){
  const options=model.options();
  host.dataset.previewView=options.defaultView;
  const ribbonMode=options.ribbonMode;
  const layout=model.personalRibbon?.get();
  const signature=JSON.stringify(layout);
  if(host.dataset.previewMode===ribbonMode&&host.dataset.layout===signature)return;
  if(layout)host.dataset.layout=signature;
  host.dataset.previewMode=ribbonMode;
  mode.textContent=RIBBON_MODES[ribbonMode];
  const items=[['New','new'],['Image','insert:image'],['Table','insert:table']];
  if(welcome||ribbonMode==='expanded')items.push(['Drawing','designCanvas'],['PDF & forms','pdfTools']);
  const shown=layout?[
   ...layout.pins.map(id=>[model.personalRibbon.commands.get(id).title,id]),
   ...items.filter(([,id])=>!layout.hidden.includes(id)&&!layout.pins.includes(id))
  ].slice(0,5):items;
  tools.replaceChildren(...shown.map(([label,action])=>{
   const item=host.ownerDocument.createElement('span');
   commandLabel(item,label,action);
   return item;
  }));
 }
 sync();
 return sync;
}
