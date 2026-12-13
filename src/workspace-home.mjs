import {mountSettings} from './workspace-settings.mjs';
import {initOnboarding} from './workspace-onboarding.mjs';
const TOUR_KEY='slate-forge.tour.v1';
const wordmark='<img class="forge-mark" src="brand/sf-symbol-small.svg" width="40" height="40" alt="Slate Forge">';
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const read=key=>{try{return localStorage.getItem(key)}catch{return null}};
const remember=key=>{try{localStorage.setItem(key,'1');return true}catch{return false}};
export function initWorkspaceHome({documents,activeId,onOpen,onCreate,onAction,appearance,onInitialSetup=()=>{},onFocus,selectRibbon,renderSettings,renderTemplates,saveStatus=()=>({label:'Save status unavailable',detail:'Return to the document to check saving.',failed:false,pending:false})}){
 const home=document.createElement('dialog');home.id='workspaceHome';home.setAttribute('aria-labelledby','workspaceHomeTitle');document.body.append(home);
 let disposeSettings;
 let page='Home',query='',tourStep=0,origin=null;
 const onboarding=initOnboarding(appearance,({initial,tour})=>{
  if(initial)onInitialSetup();
  dismiss();
  if(tour)startTour();else onFocus();
 });
 const showOnboarding=()=>onboarding.show();
 const tour=document.createElement('dialog');tour.id='workspaceTour';tour.setAttribute('aria-labelledby','tourTitle');document.body.append(tour);
 function dismiss(){disposeSettings?.();disposeSettings=null;if(home.open)home.close();for(const id of ['backstageToggle','sidebarToggle'])document.getElementById(id)?.setAttribute('aria-expanded','false');if(origin?.isConnected)origin.focus();else onFocus()}
 function run(action){
  if(renderSettings&&['deviceStorage','recovery','appStatus'].includes(action)){open('Settings',action);return}
  dismiss();onAction(action)
 }
 function button(label,action,extra=''){return '<button type="button" data-home-action="'+action+'" '+extra+'>'+label+'</button>'}
 const actionButtons={Home:[['Open a file','import']],Documents:[['Open a file','import'],['Recently deleted','trash']]};
 function render(category){
  disposeSettings?.();disposeSettings=null;
  const pages=['Home','Documents','Templates','Print','Settings','Session'];
  home.innerHTML='<div class="workspace-home-layout"><aside class="home-sidebar"><div class="home-brand">'+wordmark+'</div><nav aria-label="Workspace">'+pages.map(name=>'<button type="button" data-home-page="'+name+'" aria-current="'+(page===name?'page':'false')+'">'+({Print:'Export and print',Session:'Backups'}[name]||name)+'</button>').join('')+'</nav><button type="button" data-tour>Take a quick tour</button></aside><section class="home-main"><header class="home-heading"><div><small class="eyebrow">YOUR WORKSPACE</small><h1 id="workspaceHomeTitle">'+(page==='Home'?'Documents':({Print:'Export and print',Session:'Backups'}[page]||page))+'</h1></div><button type="button" id="continueWriting" class="home-return">Close</button></header><section class="home-save-notice" aria-label="Workspace saving"><div role="status"><strong data-home-save-label></strong><p data-home-save-detail></p></div><button type="button" data-home-save-help>Saving details</button></section><div id="homeContent"></div><footer class="home-footnote">Your documents stay on this browser. Keep a backup before clearing site data or switching devices.</footer></section></div>';
  refreshSaveStatus();home.querySelector('[data-home-save-help]').onclick=()=>run('appStatus');
  home.querySelector('#continueWriting').onclick=()=>{dismiss();onFocus()};
  for(const b of home.querySelectorAll('[data-home-page]'))b.onclick=()=>{page=b.dataset.homePage;query='';render();home.querySelector('[aria-current="page"]')?.focus()};
  home.querySelector('[data-tour]').onclick=startTour;
  const content=home.querySelector('#homeContent');
  if(page==='Home'){
   content.innerHTML='<section class="home-starters" aria-label="Start a document"><button type="button" class="blank-starter" data-blank><span class="paper-preview" aria-hidden="true">＋</span><strong>Blank document</strong><small>Create an empty document.</small></button><button type="button" class="template-starter" data-templates><span class="template-lines" aria-hidden="true">Aa</span><strong>Start with a template</strong><small>Letters, reports and proposals.</small></button></section>';
   content.querySelector('[data-blank]').onclick=()=>{dismiss();onCreate()};content.querySelector('[data-templates]').onclick=()=>run('new');
  }
  if(page==='Templates'){
   content.innerHTML='<div class="home-explainer"><p>Create a document from a saved template, or choose a built-in layout. Changes to a new document do not change its template.</p></div><div class="home-actions"><button type="button" data-templates>Browse built-in templates</button><button type="button" data-save-template>Save current document as template</button></div><section aria-labelledby="savedTemplatesHeading"><h2 id="savedTemplatesHeading">Saved templates</h2><div id="homeSavedTemplates"></div></section>';
   content.querySelector('[data-templates]').onclick=()=>run('new');content.querySelector('[data-save-template]').onclick=()=>run('saveTemplate');
   if(renderTemplates)renderTemplates(content.querySelector('#homeSavedTemplates'),{beforeCreate:dismiss});else content.querySelector('#homeSavedTemplates').textContent='No saved templates yet.';
  }
  function actionSection(title,description,actions,danger=false){return '<section class="home-action-section'+(danger?' home-action-danger':'')+'"><h2>'+title+'</h2><p>'+description+'</p><div class="home-actions">'+actions.map(([label,action])=>button(label,action,action==='end'?'class="danger"':'')).join('')+'</div></section>'}
  if(page==='Print')content.innerHTML=actionSection('Document copies','Download an editable copy, or preview the pages before printing or saving a PDF.',[['Export Word, ODT, HTML or text','export'],['Preview and print / PDF','pagePreview']])+actionSection('Redacted copies','Remove selected content from a separate copy. The original stays in this workspace. Choose a PDF or a supported editable format.',[['Redact PDF','redact'],['Redact an editable copy','editableRedact']]);
  if(page==='Settings'&&renderSettings){
   home.querySelector('.home-main').classList.add('settings-main');
   disposeSettings=mountSettings(content,category,appearance,renderSettings,showOnboarding);
  }
  if(page==='Session')content.innerHTML=actionSection('Workspace backups','A workspace backup includes documents, templates and saved tool files. Use it to move your work to another browser or device, or keep an independent copy.',[['Open a backup','import'],['Download workspace backup','backup'],['Download encrypted backup','encryptedBackup']])+actionSection('Recovery and storage','Check this browser’s saved workspaces, storage space and recovery options.',[['Device storage','deviceStorage'],['Encrypted recovery','recovery'],['About browser storage','privacy']])+actionSection('Remove this workspace','Ending the session removes this workspace’s ordinary saved documents from this browser. Download a backup first. A separate confirmation is required.',[['End this session','end']],true);
  if(actionButtons[page]){const actions=document.createElement('div');actions.className='home-actions';actions.innerHTML=actionButtons[page].map(([label,action])=>button(label,action,action==='end'?'class="danger"':'')).join('');content.append(actions)}
  if(page==='Home'){const destination=document.createElement('button');destination.type='button';destination.dataset.homeDestination='Print';destination.textContent='Export and print';destination.onclick=()=>{page='Print';render();home.querySelector('[data-home-page="Print"]').focus({preventScroll:true})};content.querySelector('.home-actions').append(destination)}
  if(page==='Home'||page==='Documents'){
   const section=document.createElement('section');section.className='home-recents';section.innerHTML='<div class="recent-heading"><h2>'+ (page==='Home'?'Recent documents':'Your documents')+'</h2><label>Find a document<input id="homeSearch" type="search" placeholder="Search titles…" autocomplete="off"></label></div><div id="homeDocumentList"></div><p id="homeSearchStatus" role="status"></p>';content.append(section);
   const input=section.querySelector('input');input.value=query;input.oninput=()=>{query=input.value;renderDocuments()};renderDocuments();
  }
  for(const b of content.querySelectorAll('[data-home-action]'))b.onclick=()=>run(b.dataset.homeAction);
 }
 function refreshSaveStatus(){const notice=home.querySelector('.home-save-notice');if(!notice)return;const status=saveStatus();notice.dataset.state=status.failed?'error':status.pending?'saving':'saved';notice.querySelector('[data-home-save-label]').textContent=status.label;notice.querySelector('[data-home-save-detail]').textContent=status.detail}
 function renderDocuments(){const list=home.querySelector('#homeDocumentList');if(!list)return;const items=[...documents()].filter(doc=>doc.title.toLocaleLowerCase().includes(query.toLocaleLowerCase())).sort((a,b)=>(b.updated||0)-(a.updated||0));list.replaceChildren();
  for(const doc of items){const b=document.createElement('button');b.type='button';b.className='home-document';b.dataset.documentId=doc.id;const icon=document.createElement('span');icon.className='document-glyph';icon.textContent='≡';icon.setAttribute('aria-hidden','true');const title=document.createElement('strong');title.textContent=doc.title;const detail=document.createElement('small');detail.textContent=doc.id===activeId()?'Current document':'In this workspace';b.append(icon,title,detail);b.onclick=()=>{onOpen(doc.id);dismiss()};list.append(b)}
  if(!items.length){const p=document.createElement('p');p.className='home-empty';p.textContent=query?'No titles match. Try another word, or open a file.':'Your documents will appear here. Start a blank page or open a file.';list.append(p)}home.querySelector('#homeSearchStatus').textContent=items.length+' document'+(items.length===1?'':'s');
 }
 function open(next='Home',category){if(!home.open)origin=document.activeElement;page=next;render(category);if(!home.open)home.showModal();for(const id of ['backstageToggle','sidebarToggle']){const button=document.getElementById(id);button?.setAttribute('aria-controls','workspaceHome');button?.setAttribute('aria-expanded','true')}(home.querySelector(next==='Documents'?'#homeSearch':next==='Settings'?'#settingsHeading':'#continueWriting')||home.querySelector('#continueWriting')).focus({preventScroll:true});home.scrollTop=0;home.scrollLeft=0;const viewport=home.querySelector('.workspace-home-layout');viewport.scrollTop=0;viewport.scrollLeft=0}
 home.addEventListener('cancel',event=>{event.preventDefault();dismiss()});home.addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='f'){const input=home.querySelector('#homeSearch');if(input){event.preventDefault();input.focus();input.select()}}});
 const tourSteps=[['#applicationMenus','Your everyday tools','Use the ribbon tabs to format text, insert images and tables, or adjust your page. The tools stay grouped by what you are doing.','Home'],['#document-content','Document editing','Click the page and start writing. Your document title and save status are always above it.','Home'],['#backstageToggle','File menu','File brings you back to documents, templates, export, printing, appearance and backups.','Home'],['#export','Export and backups','Export an editable document or a PDF. File also has complete backups. Local saving is not cross-device sync.','Home']];
 function clearTour(){document.querySelectorAll('.tour-target').forEach(node=>node.classList.remove('tour-target'))}
 function startTour(){dismiss();tourStep=0;showTour()}
 function showTour(){clearTour();const [selector,title,text,tab]=tourSteps[tourStep];selectRibbon(tab);let target=document.querySelector(selector);if(selector==='#export'&&target?.getBoundingClientRect().width===0)target=document.querySelector('#backstageToggle');target?.classList.add('tour-target');tour.innerHTML='<p class="eyebrow">QUICK TOUR · '+(tourStep+1)+' / '+tourSteps.length+'</p><h2 id="tourTitle">'+title+'</h2><p>'+text+'</p><div class="tour-navigation"><button type="button" data-tour-end>Skip tour</button><button type="button" data-tour-back '+(tourStep===0?'disabled':'')+'>Back</button><button type="button" class="primary" data-tour-next>'+(tourStep===tourSteps.length-1?'Done':'Next')+'</button></div>';tour.querySelector('[data-tour-end]').onclick=endTour;tour.querySelector('[data-tour-back]').onclick=()=>{tourStep--;showTour()};tour.querySelector('[data-tour-next]').onclick=()=>{if(++tourStep===tourSteps.length)endTour();else showTour()};if(!tour.open)tour.showModal();tour.querySelector('[data-tour-next]').focus()}
 function endTour(){clearTour();remember(TOUR_KEY);tour.close();onFocus()}
 tour.addEventListener('cancel',event=>{event.preventDefault();endTour()});
 return {open,refreshSaveStatus,close(){onboarding.close();if(tour.open){tour.close();clearTour()}dismiss()},startTour,showOnboarding,start({direct=false}={}){if(direct)return;open();if(!onboarding.completed())onboarding.show({initial:true})},dispose(){disposeSettings?.();clearTour();home.remove();onboarding.dispose();tour.remove()}};
}
