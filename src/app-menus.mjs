import {personalRibbon} from './personal-ribbon.mjs';
import {RIBBON_MODES} from './appearance.mjs';
import {commandLabel} from './command-labels.mjs';
// Complete command catalog retained for search; the ribbon curates everyday tasks.
export const APP_MENUS=[
 ['File',[
  ['New document','new'],['Save as template…','saveTemplate'],['Open a file…','import'],['Save on this device','saveNow','Ctrl/⌘ S'],['Documents…','documents'],null,
  ['Export document…','export'],['Redact & share PDF…','redact'],['Editable redacted copy…','editableRedact'],['Print / Save as PDF…','export:print'],['Version history…','export:history'],['Duplicate document','export:duplicate'],null,
  ['Export workspace backup','backup'],['Encrypted workspace backup…','encryptedBackup'],['Recently deleted…','trash'],['End session…','end']]],
 ['Edit',[
  ['Undo','command:undo','Ctrl/⌘ Z'],['Redo','command:redo','Ctrl/⌘ Shift Z'],null,['Cut','clipboard:cut','Ctrl/⌘ X'],['Copy','clipboard:copy','Ctrl/⌘ C'],['Paste · keep original','clipboard:paste','Ctrl/⌘ V'],['Paste · merge formatting','clipboard:merge'],['Paste · text only','clipboard:text','Ctrl/⌘ Shift V'],['Clear text formatting','clearFormatting'],['Find and replace','find','Ctrl/⌘ F'],['Select all text','selectAll','Ctrl/⌘ A'],['Command search…','commands','Ctrl/⌘ K']]],
 ['View',[
  ['Paged editing','pagedEditing'],['Continuous editing','continuousEditing'],['Go to page…','goToPage'],['Previous page','previousPage'],['Next page','nextPage'],['Page preview…','pagePreview'],['Focus mode','focus'],['Document outline','outline'],['Documents…','documents'],null,['Fit page width','zoomFit'],['Zoom in','zoomIn'],['Zoom out','zoomOut'],['Actual size · 100%','zoomReset']]],
 ['Insert',[
  ['Image…','insert:image'],['Table','insert:table'],['Link…','link'],['Design canvas / drawing…','designCanvas'],null,
  ['Table of contents…','insert:insertTOC'],['Footnote…','insert:insertFootnote'],['Symbols and date…','insert:insertSymbol'],['Section / columns…','productivity:insertColumnSection'],null,
  ['Quotation','insert:quote'],['Divider','insert:rule'],['Page break','insert:pageBreak']]],
 ['Format',[
  ['Bold','command:bold','Ctrl/⌘ B'],['Italic','command:italic','Ctrl/⌘ I'],['Underline','command:underline','Ctrl/⌘ U'],['Strikethrough','command:strike'],['Superscript','command:superscript'],['Subscript','command:subscript'],['Code block','command:codeBlock'],null,
  ['Font and text style…','fontSettings'],['Paragraph settings','paragraph'],['Document styles and page design','layout'],['Heading color…','productivity']]],
 ['Tools',[
  ['Word count and writing goal…','stats'],['Document checks…','documentChecks'],['Writing tools…','writingTools'],['Snippets and custom templates…','productivity'],['Design templates…','productivity:openDesignTemplates'],null,
  ['PDF & forms…','pdfTools'],['Scan & OCR…','ocrTools'],null,
  ['Workspace privacy…','privacy'],['Open-source licenses','licenses']]],
 ['File → Settings',[
  ['Appearance…','appearance'],['Device storage…','deviceStorage'],['Encrypted recovery…','recovery'],
  ['Offline access…','offlineTools'],['App status…','appStatus'],['Install app…','installApp'],
  ['Getting started…','gettingStarted'],['Keyboard shortcuts…','shortcuts']]],
 ['Review',[
  ['Read Aloud…','readAloud'],
  ['Comments and tracked changes…','reviewTools'],['Comment on selection…','reviewTools:addComment'],['Redact selected text','redactSelection'],['Track changes settings…','reviewTools'],['Compare documents…','reviewTools:compareDocs'],['Redact & share PDF…','redact'],['Editable redacted copy…','editableRedact']]]
];
// The catalog remains the source for command search. The ribbon presents a
// smaller set of everyday tasks without duplicating editor controls or state.
export const RIBBON_TABS=[
 ['Home',[['Clipboard',[['Cut','clipboard:cut'],['Copy','clipboard:copy'],['Paste','clipboard:paste'],['Merge formatting','clipboard:merge'],['Text only','clipboard:text'],['Select all','selectAll']]],['Document',[['New','new']]],['Writing',[['Clear formatting','clearFormatting'],['Font settings','fontSettings'],['Find & replace','find'],['Link','link'],['Word count','stats']]]]],
 ['Insert',[['Add to your page',[['Image','insert:image'],['Table','insert:table'],['Link','link']]],['Structure',[['Page break','insert:pageBreak'],['Contents','insert:insertTOC'],['Footnote','insert:insertFootnote']]]]],
 ['Layout',[['Page',[['Page design','layout'],['Paragraph','paragraph'],['Sections & columns','productivity:insertColumnSection']]],['Output',[['Page preview','pagePreview'],['Print / PDF','export:print']]]]],
 ['Review',[['Review your writing',[['Read Aloud','readAloud'],['Comments & changes','reviewTools'],['Add comment','reviewTools:addComment'],['Compare','reviewTools:compareDocs']]],['Redaction',[['Redact text','redactSelection']]],['Finish',[['Document checks','documentChecks'],['Redact & share','redact'],['Editable redaction','editableRedact'],['Writing tools','writingTools']]]]],
 ['View',[['Workspace',[['Continuous','continuousEditing'],['Paged','pagedEditing'],['Focus','focus']]],['Comfort',[['Fit width','zoomFit'],['100%','zoomReset'],['Outline','outline']]],['Navigate',[['Go to page','goToPage'],['Previous page','previousPage'],['Next page','nextPage']]]]],
 ['Tools',[['Other file tools',[['PDF & forms','pdfTools'],['Scan & OCR','ocrTools'],['Drawing','designCanvas']]],['Reusable work',[['Text snippets','productivity'],['Design templates','productivity:openDesignTemplates']]],['Find',[['Command search','commands']]]]]
];
export const EXPANDED_ACTIONS=new Set([
 'insert:insertTOC','insert:insertFootnote','productivity:insertColumnSection',
 'reviewTools:compareDocs','redact','editableRedact',
 'pdfTools','ocrTools','designCanvas','productivity','productivity:openDesignTemplates'
]);

export function initAppMenus({appearance,onAction,isAvailable=()=>true,isPressed=()=>undefined}){
 const mount=document.getElementById('menuMount'),nav=document.createElement('section');nav.id='applicationMenus';nav.className='forge-ribbon';nav.setAttribute('aria-label','Writing ribbon');
 const tabs=document.createElement('div');tabs.className='ribbon-tabs';tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Ribbon sections');
 const file=document.createElement('button');file.type='button';file.className='ribbon-workspace';file.id='backstageToggle';file.textContent='File';file.setAttribute('aria-haspopup','dialog');file.onclick=()=>onAction('backstage');nav.append(file,tabs);
 const panels=document.createElement('div');panels.className='ribbon-panels';nav.append(panels);let active='Home';
 let preferences={};try{preferences=JSON.parse(document.defaultView.localStorage.getItem('slate-forge.ribbon-preferences')||'{}')||{}}catch{}
 let collapsed=preferences.collapsed===true,compact=preferences.compact===true;
 function remember(){try{document.defaultView.localStorage.setItem('slate-forge.ribbon-preferences',JSON.stringify({collapsed,compact}))}catch{}}
 function apply(){nav.classList.toggle('ribbon-collapsed',collapsed);nav.classList.toggle('ribbon-compact',compact);toggle?.setAttribute('aria-expanded',String(!collapsed));toggle?.setAttribute('aria-label',collapsed?'Expand ribbon':'Collapse ribbon');if(toggle)toggle.title=collapsed?'Expand ribbon':'Collapse ribbon';density.setAttribute('aria-pressed',String(compact))}
 const density=document.createElement('button');density.type='button';density.className='ribbon-density';density.textContent='Compact';density.setAttribute('aria-label','Compact ribbon');density.onclick=()=>{compact=!compact;apply();remember()};const controls=document.createElement('div');
 controls.className='ribbon-controls';
 const mode=document.createElement('select');
 mode.id='ribbonMode';
 mode.setAttribute('aria-label','Ribbon mode');
 for(const [value,label] of Object.entries(RIBBON_MODES)){
  const option=document.createElement('option');
  option.value=value;
  option.textContent=label;
  mode.append(option);
 }
 const status=document.createElement('span');
 status.className='ribbon-mode-status';
 status.setAttribute('role','status');
 mode.onchange=()=>{
  const saved=appearance?.setRibbonMode(mode.value);
  status.textContent=saved===false?'Ribbon mode applied for this visit. Browser storage is unavailable.':'';
 };
 controls.append(mode,density);
 nav.append(controls,status);
 const categories=[];
 function refresh(){nav.querySelectorAll('[data-menu-action]').forEach(button=>{const action=button.dataset.menuAction;button.disabled=!isAvailable(action);const pressed=isPressed(action);if(typeof pressed==='boolean')button.setAttribute('aria-pressed',String(pressed));else button.removeAttribute('aria-pressed')})}
 function revealTab(trigger){
  if(!trigger||!tabs.clientWidth)return;
  const strip=tabs.getBoundingClientRect(),tab=trigger.getBoundingClientRect();
  if(tab.left<strip.left+3)tabs.scrollLeft-=Math.ceil(strip.left+3-tab.left);
  else if(tab.right>strip.right-3)tabs.scrollLeft+=Math.ceil(tab.right-strip.right+3);
 }
 if(typeof ResizeObserver==='function')new ResizeObserver(()=>revealTab(categories.find(entry=>entry.name===active)?.trigger)).observe(tabs);
 function select(name,focus=false){
  active=name;
  collapsed=false;
  let selectedTab;
  for(const entry of categories){
   const selected=entry.name===name;
   entry.trigger.setAttribute('aria-selected',String(selected));
   entry.trigger.tabIndex=selected?0:-1;
   entry.panel.hidden=!selected;
   if(selected)selectedTab=entry.trigger;
  }
  refresh();apply();remember();
  if(focus)selectedTab?.focus({preventScroll:true});
  revealTab(selectedTab);
 }
 for(const [index,[name,groups]]of RIBBON_TABS.entries()){
  const trigger=document.createElement('button');trigger.type='button';trigger.className='app-menu-trigger';trigger.id='ribbon-tab-'+index;trigger.textContent=name;trigger.setAttribute('role','tab');trigger.setAttribute('aria-controls','ribbon-panel-'+index);trigger.onmousedown=event=>{if(event.button===0)event.preventDefault()};trigger.onclick=()=>select(name);
  const panel=document.createElement('div');panel.className='ribbon-panel';panel.id='ribbon-panel-'+index;panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',trigger.id);
  if(name==='Home'){const formatting=document.querySelector('.toolbar');if(formatting){const group=document.createElement('div');group.className='ribbon-group ribbon-formatting';const label=document.createElement('span');label.className='ribbon-group-label';label.textContent='Text & paragraph';group.append(formatting,label);panel.append(group)}}
  for(const [label,commands]of groups){const group=document.createElement('div');group.className='ribbon-group';group.setAttribute('role','group');group.setAttribute('aria-label',label);const controls=document.createElement('div');controls.className='ribbon-commands';
   for(const [title,action]of commands){const button=document.createElement('button');button.type='button';button.dataset.menuAction=action;commandLabel(button,title,action,APP_MENUS.flatMap(([,items])=>items).find(item=>item?.[1]===action)?.[2]);button.onmousedown=event=>{if(event.button===0)event.preventDefault()};button.onclick=()=>{if(!button.hidden&&isAvailable(action))onAction(action);refresh()};controls.append(button)}const caption=document.createElement('span');caption.className='ribbon-group-label';caption.textContent=label;group.append(controls,caption);panel.append(group)}
  tabs.append(trigger);panels.append(panel);categories.push({name,trigger,panel});
 }
 const toggle=document.getElementById('menuToggle');
 if(toggle){
  panels.id='ribbonCommands';
  toggle.setAttribute('aria-controls',panels.id);
  toggle.onclick=()=>{collapsed=!collapsed;apply();remember()};
  controls.append(toggle);
 }
 const layout=personalRibbon(RIBBON_TABS,()=>document.defaultView.localStorage);
 if(appearance)appearance.personalRibbon=layout;
 const originals=new Map();
 for(const button of panels.querySelectorAll('[data-menu-action]')){
  if(!originals.has(button.dataset.menuAction))originals.set(button.dataset.menuAction,button);
 }
 const pinned=document.createElement('div');
 pinned.className='ribbon-group';pinned.setAttribute('role','group');pinned.setAttribute('aria-label','Pinned');
 pinned.innerHTML='<div class="ribbon-commands"></div><span class="ribbon-group-label">Pinned</span>';
 function syncMode(force=false){
  const value=appearance?.options().ribbonMode||'essentials';
  if(force!==true&&mode.value===value&&nav.dataset.ribbonMode===value)return;
  mode.value=value;
  nav.dataset.ribbonMode=value;
  status.textContent='';
  const {pins,hidden}=layout.get();
  pinned.remove();
  for(const panel of panels.children){
   for(const group of panel.querySelectorAll('.ribbon-commands')){
    for(const button of group.children){
     button.hidden=hidden.includes(button.dataset.menuAction)||value==='essentials'&&EXPANDED_ACTIONS.has(button.dataset.menuAction);
     if(button.hidden&&document.activeElement===button)mode.focus();
    }
    group.parentElement.hidden=Array.from(group.children).every(button=>button.hidden);
   }
  }
  for(const {panel,name} of categories){
   if(name==='Home')continue;
   const note=panel.querySelector('.empty-ribbon');
   if(panel.querySelector('.ribbon-group:not([hidden])'))note?.remove();
   else if(!note){
    const reset=document.createElement('button');reset.type='button';reset.className='empty-ribbon';
    reset.textContent='All commands hidden · Customize ribbon';
    reset.onclick=()=>{onAction('appearance');const details=document.querySelector('.personal-ribbon');if(details){details.open=true;details.querySelector('select').focus()}};
    panel.append(reset);
   }
  }
  if(pins.length){
   const row=pinned.firstChild;
   row.replaceChildren();
   for(const id of pins){
    const original=originals.get(id);
    if(original.closest('[role=tabpanel]')===categories[0].panel){
     original.hidden=true;
     original.parentElement.parentElement.hidden=[...original.parentElement.children].every(item=>item.hidden);
    }
    const copy=original.cloneNode(true);
    copy.hidden=false;copy.onmousedown=original.onmousedown;
    copy.onclick=()=>{if(isAvailable(id))onAction(id);refresh()};
    row.append(copy);
   }
   categories[0].panel.prepend(pinned);
  }
 }
 layout.subscribe(()=>{syncMode(true);refresh()});
 appearance?.subscribe(syncMode);
 syncMode();
 tabs.addEventListener('keydown',event=>{const index=categories.findIndex(entry=>entry.trigger===event.target);if(index<0)return;if(['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){event.preventDefault();const next=event.key==='Home'?0:event.key==='End'?categories.length-1:(index+(event.key==='ArrowRight'?1:-1)+categories.length)%categories.length;select(categories[next].name,true)}if(event.key==='Escape'){event.preventDefault();document.getElementById('document-content')?.focus()}});
 mount.append(nav);const initialCollapsed=collapsed;select(active);collapsed=initialCollapsed;apply();remember();return {close(){},refresh,select,
  resetDisplay(){collapsed=false;compact=false;apply();remember()},
  get active(){return active}};
}
