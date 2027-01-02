import {connectServer} from './server-connection.mjs';
import {mountSettings} from './workspace-settings.mjs';
import {initOnboarding} from './workspace-onboarding.mjs';
import {renderStarterCards,renderRecentCards} from './workspace-cards.mjs';
const TOUR_KEY='slate-forge.tour.v1';
const wordmark='<img class="forge-mark" src="brand/sf-symbol-small.svg" width="40" height="40" alt="Slate Forge">';
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const remember=key=>{try{localStorage.setItem(key,'1');return true}catch{return false}};
export function initWorkspaceHome({documents,activeId,onOpen,onCreate,onTemplate,onAction,appearance,onInitialSetup=()=>{},onFocus,selectRibbon,renderSettings,renderTemplates,mountLibrary,saveStatus=()=>({label:'Save status unavailable',detail:'Return to the document to check saving.',failed:false,pending:false})}){
 const home=document.createElement('dialog');home.id='workspaceHome';home.setAttribute('aria-labelledby','workspaceHomeTitle');document.body.append(home);
 let disposePanel;
 let page='Home',tourStep=0,origin=null;
 const onboarding=initOnboarding(appearance,({initial,tour})=>{
  if(initial)onInitialSetup();
  dismiss();
  if(tour)startTour();else onFocus();
 });
 const showOnboarding=()=>onboarding.show();
 const tour=document.createElement('dialog');tour.id='workspaceTour';tour.setAttribute('aria-labelledby','tourTitle');document.body.append(tour);
 function dismiss(){disposePanel?.();disposePanel=null;if(home.open)home.close();for(const id of ['backstageToggle','sidebarToggle'])document.getElementById(id)?.setAttribute('aria-expanded','false');if(origin?.isConnected&&origin!==document.body)origin.focus({preventScroll:true});else onFocus()}
 function run(action){
  if(renderSettings&&['deviceStorage','recovery','appStatus'].includes(action)){open('Settings',action);return}
  dismiss();onAction(action)
 }
 function button(label,action,extra=''){return '<button type="button" data-home-action="'+action+'" '+extra+'>'+label+'</button>'}
 const pages={Home:'Home',Documents:'Documents',Print:'Export and print',Settings:'Settings',Session:'Backups'};
 function render(category){
  disposePanel?.();disposePanel=null;
  const saveNotice='<section class="home-save-notice" aria-label="Workspace saving"><div role="status"><strong data-home-save-label></strong><p data-home-save-detail></p></div><button type="button" data-home-save-help>Saving details</button></section>';
  home.innerHTML=`<div class="workspace-home-layout">
   <aside class="home-sidebar"><div class="home-brand">${wordmark}</div>
    <nav aria-label="Workspace">${Object.entries(pages).map(([key,label])=>`<button type="button" data-home-page="${key}" aria-current="${page===key?'page':'false'}">${label}</button>`).join('')}</nav>
    <button type="button" data-tour>Take a quick tour</button>
   </aside>
   <section class="home-main" data-home-view="${page}">
    <header class="home-heading"><h1 id="workspaceHomeTitle">${pages[page]}</h1>
     <button type="button" id="closeBackstage" class="home-return" aria-label="Close" title="Close">
      <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
     </button>
    </header>
    ${page==='Settings'?'':saveNotice}
    <div id="homeContent"></div>
    ${page==='Settings'?saveNotice:''}
    <footer class="home-footnote">Your documents stay in this browser. Keep a backup before clearing site data or switching devices.</footer>
   </section></div>`;
  refreshSaveStatus();
  home.querySelector('[data-home-save-help]').onclick=()=>run('appStatus');
  home.querySelector('#closeBackstage').onclick=dismiss;
  if(!globalThis.forgeWorkspace){
   const connect=document.createElement("button");
   connect.textContent="Connect to Server";connect.onclick=connectServer;
   home.querySelector("nav").append(connect);
  }
  for(const button of home.querySelectorAll('[data-home-page]'))button.onclick=()=>open(button.dataset.homePage);
  home.querySelector('[data-tour]').onclick=startTour;
  const content=home.querySelector('#homeContent');
  if(page==='Home'){
   content.innerHTML=`
    <section class="home-start" aria-label="Start or open a document">
     <button type="button" data-blank><strong>Blank document</strong><small>Start with an empty page</small></button>
     <button type="button" data-home-action="import"><strong>Open a file</strong><small>Import a document or backup</small></button>
    </section>
    <section class="home-section" aria-labelledby="recentHeading">
     <div class="home-section-heading"><h2 id="recentHeading">Recent documents</h2><button type="button" data-home-destination="Documents">All documents</button></div>
     <div id="homeDocumentList" class="home-recent-grid"></div>
    </section>
    <section class="home-section" aria-labelledby="builtInTemplatesHeading">
     <div class="home-section-heading"><h2 id="builtInTemplatesHeading">Built-in templates</h2><button type="button" data-templates>Choose a document style</button></div>
     <div class="home-template-grid" data-built-in-templates></div>
    </section>
    <section class="home-section" aria-labelledby="savedTemplatesHeading">
     <div class="home-section-heading"><h2 id="savedTemplatesHeading">Saved templates</h2><button type="button" data-save-template>Save current document as a template</button></div>
     <div id="homeSavedTemplates"></div>
    </section>
    <div class="home-actions"><button type="button" data-home-destination="Print">Export and print</button></div>`;
   content.querySelector('[data-blank]').onclick=()=>{dismiss();onCreate()};
   content.querySelector('[data-templates]').onclick=()=>run('new');
   content.querySelector('[data-save-template]').onclick=()=>run('saveTemplate');
   renderStarterCards(content.querySelector('[data-built-in-templates]'),id=>{dismiss();onTemplate(id)});
   renderRecentCards(content.querySelector('#homeDocumentList'),documents(),activeId(),id=>{dismiss();onOpen(id)},()=>run('import'));
   if(renderTemplates)renderTemplates(content.querySelector('#homeSavedTemplates'),{beforeCreate:dismiss,cards:true});
   else content.querySelector('#homeSavedTemplates').textContent='No saved templates yet.';
  }
  if(page==='Documents'){
   content.innerHTML=`<div class="home-actions library-actions">${button('Open a file','import')}${button('Recently deleted','trash')}</div><div class="backstage-library"></div>`;
   if(mountLibrary)disposePanel=mountLibrary(content.querySelector('.backstage-library'));
  }
  for(const button of content.querySelectorAll('[data-home-destination]'))button.onclick=()=>open(button.dataset.homeDestination);
  function actionSection(title,description,actions,danger=false){return '<section class="home-action-section'+(danger?' home-action-danger':'')+'"><h2>'+title+'</h2><p>'+description+'</p><div class="home-actions">'+actions.map(([label,action])=>button(label,action,action==='end'?'class="danger"':'')).join('')+'</div></section>'}
  if(page==='Print')content.innerHTML=actionSection('Document copies','Download an editable copy, or preview the pages before printing or saving a PDF.',[['Export Word, ODT, HTML or text','export'],['Preview and print / PDF','pagePreview']])+actionSection('Redacted copies','Remove selected content from a separate copy. The original stays in this workspace. Choose a PDF or a supported editable format.',[['Redact PDF','redact'],['Redact an editable copy','editableRedact']]);
  if(page==='Settings'&&renderSettings){
   home.querySelector('.home-main').classList.add('settings-main');
   disposePanel=mountSettings(content,category,appearance,renderSettings,showOnboarding);
  }
  if(page==='Session')content.innerHTML=actionSection('Workspace backups','A workspace backup includes documents, templates and saved tool files. Use it to move your work to another browser or device, or keep an independent copy.',[['Open a backup','import'],['Download workspace backup','backup'],['Download encrypted backup','encryptedBackup']])+actionSection('Recovery and storage','Check this browser’s saved workspaces, storage space and recovery options.',[['Device storage','deviceStorage'],['Encrypted recovery','recovery'],['About browser storage','privacy']])+actionSection('Remove this workspace','Ending the session removes this workspace’s ordinary saved documents from this browser. Download a backup first. A separate confirmation is required.',[['End this session','end']],true);
  for(const b of content.querySelectorAll('[data-home-action]'))b.onclick=()=>run(b.dataset.homeAction);
 }
 function refreshSaveStatus(){const notice=home.querySelector('.home-save-notice');if(!notice)return;const status=saveStatus();notice.dataset.state=status.failed?'error':status.pending?'saving':'saved';const label=notice.querySelector('[data-home-save-label]'),detail=notice.querySelector('[data-home-save-detail]');if(label.textContent!==status.label)label.textContent=status.label;if(detail.textContent!==status.detail)detail.textContent=status.detail}
 function open(next='Home',category,invoker){
  if(!home.open)origin=invoker||document.activeElement;
  page=Object.hasOwn(pages,next)?next:'Home';
  render(category);
  if(!home.open)home.showModal();
  for(const id of ['backstageToggle','sidebarToggle']){
   const button=document.getElementById(id);
   button?.setAttribute('aria-controls','workspaceHome');
   button?.setAttribute('aria-expanded','true');
  }
  home.scrollTop=0;
  home.querySelector('.workspace-home-layout').scrollTop=0;
  const target=page==='Documents'?'#search':page==='Settings'?'#settingsHeading':'#closeBackstage';
  (home.querySelector(target)||home.querySelector('#closeBackstage')).focus({preventScroll:true});
 }
 home.addEventListener('cancel',event=>{event.preventDefault();dismiss()});
 home.addEventListener('keydown',event=>{
  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='f'){
   if(page==='Home'){event.preventDefault();open('Documents')}
   else if(page==='Documents'){
    const input=home.querySelector('#search');
    if(input){event.preventDefault();input.focus();input.select()}
   }
  }
 });
 const tourSteps=[['#applicationMenus','Your everyday tools','Use the ribbon tabs to format text, insert images and tables, or adjust your page. The tools stay grouped by what you are doing.','Home'],['#document-content','Document editing','Click the page and start writing. Your document title and save status are always above it.','Home'],['#backstageToggle','File menu','File brings you back to documents, templates, export, printing, appearance and backups.','Home'],['#export','Export and backups','Export an editable document or a PDF. File also has complete backups. Local saving is not cross-device sync.','Home']];
 function clearTour(){document.querySelectorAll('.tour-target').forEach(node=>node.classList.remove('tour-target'))}
 function startTour(){dismiss();tourStep=0;showTour()}
 function showTour(){clearTour();const [selector,title,text,tab]=tourSteps[tourStep];selectRibbon(tab);let target=document.querySelector(selector);if(selector==='#export'&&target?.getBoundingClientRect().width===0)target=document.querySelector('#backstageToggle');target?.classList.add('tour-target');tour.innerHTML='<p class="eyebrow">QUICK TOUR · '+(tourStep+1)+' / '+tourSteps.length+'</p><h2 id="tourTitle">'+title+'</h2><p>'+text+'</p><div class="tour-navigation"><button type="button" data-tour-end>Skip tour</button><button type="button" data-tour-back '+(tourStep===0?'disabled':'')+'>Back</button><button type="button" class="primary" data-tour-next>'+(tourStep===tourSteps.length-1?'Done':'Next')+'</button></div>';tour.querySelector('[data-tour-end]').onclick=endTour;tour.querySelector('[data-tour-back]').onclick=()=>{tourStep--;showTour()};tour.querySelector('[data-tour-next]').onclick=()=>{if(++tourStep===tourSteps.length)endTour();else showTour()};if(!tour.open)tour.showModal();tour.querySelector('[data-tour-next]').focus()}
 function endTour(){clearTour();remember(TOUR_KEY);tour.close();onFocus()}
 tour.addEventListener('cancel',event=>{event.preventDefault();endTour()});
 return {open,refreshSaveStatus,close(){onboarding.close();if(tour.open){tour.close();clearTour()}dismiss()},startTour,showOnboarding,start({direct=false}={}){if(direct)return;open();if(!onboarding.completed())onboarding.show({initial:true})},dispose(){disposePanel?.();clearTour();home.remove();onboarding.dispose();tour.remove()}};
}
