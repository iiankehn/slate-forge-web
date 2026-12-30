// Compile an isolated copy of the canonical Web source. No writes to Web's
// checkout, build directory, service worker or installed dependencies.
import {appendFileSync,cpSync,existsSync,mkdirSync,readdirSync,readFileSync,writeFileSync,mkdtempSync,rmSync,symlinkSync,realpathSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {buildSync} from 'esbuild';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';

function adapt(root,file,edits){
 const target=join(root,file);
 let source=readFileSync(target,'utf8');
 for(const [before,after] of edits){
  const pos=source.indexOf(before);
  if(pos<0||source.indexOf(before,pos+1)!==-1)throw Error('Review Server binding in '+file+': '+before);
  source=source.slice(0,pos)+after+source.slice(pos+before.length);
 }
 writeFileSync(target,source);
}

// The shared checkout keeps its own lock. Select Server's exact pins for
// the browser libraries used by imports and signing, including their notices.
const pins=['dompurify','node-forge'];
export function editorModules(dir){
 const target=join(dir,'node_modules');
 const dependencies=JSON.parse(readFileSync('package.json','utf8')).dependencies;
 mkdirSync(target);
 for(const name of readdirSync('../node_modules')){
  if(!name.startsWith('.')&&!pins.includes(name))
   symlinkSync(realpathSync(join('../node_modules',name)),join(target,name),'dir');
 }
 for(const name of pins){
  const source=realpathSync(join('node_modules',name));
  if(JSON.parse(readFileSync(join(source,'package.json'))).version!==dependencies[name])
   throw Error('Install locked Server dependencies before building '+name);
  symlinkSync(source,join(target,name),'dir');
 }
}

function verifyEditorInputs(dir){
 const meta=JSON.parse(readFileSync(join(dir,'dist/build-meta.json')));
 if(existsSync(join(dir,'dist/sw.js'))||readFileSync(join(dir,'dist/index.html'),'utf8').includes('rel="manifest"'))
  throw Error('Keep offline installation and service workers out of Server.');
 const notices=readFileSync(join(dir,'dist/THIRD-PARTY-NOTICES.txt'),'utf8');
 for(const name of pins){
  const prefix=realpathSync(join('node_modules',name))+'/';
  const version=JSON.parse(readFileSync(join(prefix,'package.json'))).version;
  if(!notices.includes('\n'+name+' '+version+'\n'))throw Error('Missing Server editor notice for '+name);
  const files=Object.keys(meta.inputs).filter(file=>('/'+file).includes('/node_modules/'+name+'/'));
  if(!files.length||files.some(file=>!realpathSync(join(dir,file)).startsWith(prefix)))
   throw Error('Review bundled Server dependency: '+name);
 }
}

export function buildEditor(){
 const dir=mkdtempSync(join(tmpdir(),'forge-editor-'));
 try{
  for(const file of ['app.mjs','src','assets','scripts','package.json','package-lock.json','LICENSE.md']){
   cpSync('../'+file,join(dir,file),{recursive:true});
  }
  editorModules(dir);
  for(const file of ['index.html','app.css','brand','help.html','favicon.ico','icon-192.png','icon-512.png','icon-maskable-512.png','apple-touch-icon.png','manifest.webmanifest']){
   cpSync('../dist/'+file,join(dir,'dist',file),{recursive:true});
  }
  const edit=(file,changes)=>adapt(dir,file,changes);
  writeFileSync(join(dir,'src/workspace-host.mjs'),`export const workspaceHost=globalThis.forgeWorkspace;
if(!workspaceHost)throw Error('Open a permitted library from Forge Server.');`);
  for(const [file,method] of [['tool-storage','toolStore'],['ocr-drafts','ocrDraftStore'],['pdf-drafts','pdfDraftStore']]){
   const signature='export function '+method+'(factory=indexedDB){';
   edit('src/'+file+'.mjs',[[signature,"import {workspaceHost} from './workspace-host.mjs';\n"+signature+'return workspaceHost.'+method+';']]);
  }
  edit('src/pdf-workspace.mjs',[["status('Saved on this browser.')","status('PDF updated. Check workspace save status.')"]]);
  edit('src/ocr-workspace.mjs',[['Correction saved on this browser.','Correction updated. Check workspace save status.'],['Scan saved on this browser.','Scan updated. Check workspace save status.']]);
  edit('src/app-menus.mjs',[
   ['Save on this device','Save on Server'],
   ['End session…','Close workspace…']
  ]);
  edit('src/saved-templates.mjs',[
   ["row.append(create);",`if(globalThis.forgeWorkspace.shared){
    const label=document.createElement('strong');label.textContent=template.title;row.append(label);
   }else row.append(create);`]
  ]);
  edit('src/workspace-home.mjs',[
   ['    <section class="home-start" aria-label="Start or open a document">',`    <section class="home-section" aria-label="Forge Server"><div class="home-actions">
    \${globalThis.forgeWorkspace.studioAccess?'<button type="button" data-home-action="serverStudio">Studio documents</button>':''}
    <button type="button" data-home-action="serverAccount">\${server.embedded?'Disconnect':'Server account'}</button>
    </div></section>
    <section class="home-start" aria-label="Start or open a document">`],
   ["const pages={Home:'Home',Documents:'Documents',Print:'Export and print',Settings:'Settings',Session:'Backups'};",
    "const server=globalThis.forgeWorkspace;const pages=server.adminOnly?{ManageServer:'Manage Server'}:{Home:'Home',Documents:'Documents',Print:'Export and print',Settings:'Settings',Session:'Backups',...(server.steward?{ManageServer:'Manage Server'}:{})};"],
   ["    <button type=\"button\" data-tour>Take a quick tour</button>","    ${server.adminOnly?'':'<button type=\"button\" data-tour>Take a quick tour</button>'}"],
   ["${page==='Settings'?'':saveNotice}","${server.adminOnly||page==='Settings'?'':saveNotice}"],
   ["home.querySelector('[data-home-save-help]').onclick=()=>run('appStatus');","const saveHelp=home.querySelector('[data-home-save-help]');if(saveHelp)saveHelp.onclick=()=>run('appStatus');"],
   ["home.querySelector('[data-tour]').onclick=startTour;","const tourButton=home.querySelector('[data-tour]');if(tourButton)tourButton.onclick=startTour;"],
   ["  if(page==='Home'){\n   content.innerHTML","  if(page==='ManageServer'&&server.steward)disposePanel=server.mountManagement(content);\n  if(page==='Home'){\n   content.innerHTML"],
   ['  for(const b of content.querySelectorAll',`  if(server.shared){
   // Only this leased record is mounted. Other Studio rows need fresh consent.
   for(const node of content.querySelectorAll('.home-start,[aria-labelledby="builtInTemplatesHeading"],[data-home-action="import"],[data-home-action="trash"],#libraryNew'))node.hidden=true;
   if(page==='Home'||page==='Documents'){
    const scope=document.createElement('p');
    scope.textContent='Templates and tool files here belong to this Studio document. '+(server.embedded?'Disconnect and open Studio directly on Server to create a document or browse Studio resources.':'Use Studio documents to create or open another document.');
    content.prepend(scope);
   }
  }
  for(const b of content.querySelectorAll`],
   ['Your documents stay in this browser. Keep a backup before clearing site data or switching devices.','Changes save to the open Server library. Check save status before leaving.'],
   ['Check this browser’s saved workspaces, storage space and recovery options.','Check Server storage and encrypted draft recovery.'],
   ['Remove this workspace','Leave this library'],
   ['Ending the session removes this workspace’s ordinary saved documents from this browser. Download a backup first. A separate confirmation is required.','Close this library and release its lease. Server documents are retained.'],
   ['End this session','Close library']
  ]);
  // Replace local workspace discovery entirely. An invalid response must
  // never create a fresh browser workspace or overwrite a server record.
  const original=readFileSync(join(dir,'app.mjs'),'utf8');
  const startup=original.slice(original.indexOf('async function start(){let record=null;'),original.indexOf('if(!state.docs.length){let d=blank();'));
  edit('app.mjs',[
   ['import {Editor,generateText,generateHTML}',"import {workspaceHost as host} from './src/workspace-host.mjs';\nimport {Editor,getSchema,generateText,generateHTML}"],
   [original.split('\n').find(line=>line.startsWith("action('privacy',")),"action('privacy',()=>modal('About your workspace','<p>Documents, templates, PDFs and scans save to the open server library. Everyone granted access to Studio can read its shared library. This browser keeps interface preferences and encrypted pending drafts. Close the library and sign out before leaving.</p>'));"],
   ["function runMenuAction(name){if(!editor||!templateAllows(name))return;","function runMenuAction(name){if(!editor||!templateAllows(name))return;if(name==='serverStudio')return host.close('studio');if(name==='serverAccount')return host.close('account');"],
   ['Device document','Server document'],
   ['Save on this device writes to this browser’s storage.','Save on Server updates the open workspace.'],
   ["function commandAvailable(action){","function commandAvailable(action){if(host.shared&&['new','import','trash','export:duplicate'].includes(action))return false;"],
   ["action('delete',()=>{modal('Delete this document?',",`if(host.shared){$('delete').hidden=true;$('duplicate').hidden=true}
 action('delete',()=>{if(host.shared)return;modal('Delete this document?',`],
   ["modal('Create a document',`<p>Choose a starting point.", "modal(host.shared?'Studio templates':'Create a document',`<p>Choose a starting point."],
   ['previewStyle;previewStyle();for(const button',`previewStyle;previewStyle();
 if(host.shared){
  const body=$('dialogBody');
  body.querySelector('p').textContent='These templates are saved with this Studio document. Create new documents in Studio on Server.';
  for(const node of body.querySelectorAll('label[for=templateStyle],#templateStyle,h3:first-of-type,.template-grid'))node.hidden=true;
 }
 for(const button`],
   ["function add(title,content){","function add(title,content){if(host.shared){toast('Close this document and use Create document in Studio.');return}"],
   ["function showTrash(){","function showTrash(){if(host.shared){toast('Studio document deletion is unavailable in this preview.');return}"],
   ["action('import',()=>{","action('import',()=>{if(host.shared){toast('Import into your private library. Studio import is unavailable in this preview.');return}"],
   ["async function importFile(file){","async function importFile(file){if(host.shared){toast('Import into your private library. Studio import is unavailable in this preview.');return}"],
   [startup,`async function start(){
 state=host.restore({fresh,blank,normalizeLayout,cleanJSON,schema:getSchema(writingExtensions(normalizeLayout({}),true))});
 deviceWriter=new DeviceWriter(host);
 host.bind({flush:flushDeviceSave,status:renderSaveStatus,pending:()=>deviceDirty||toolsPending||templateWrite||toolsError,
  change:()=>state.modifiedAt,unstaged:()=>!!(toolsPending||toolsError||templateWrite||applyingRedactions)});
`],
   [original.split('\n').find(line=>line.startsWith('function cacheTab()')), 'function cacheTab(){dirty=false;renderSaveStatus();return true}'],
   ['layout();stats();renderList();save();if(state.recoveryId)','layout();stats();renderList();if(host.pending)save();else renderSaveStatus();if(state.recoveryId)'],
   [original.split('\n').find(line=>line.startsWith("action('end',")),"action('end',()=>host.close());"],
   ['offerExportCopy(panel,file,label,currentExport);',
    'offerExportCopy(panel,file,label,currentExport,()=>host.authorizeExport());'],
   ['function download(name,text,type){let url',`async function download(name,text,type){
 const token=dialogVersion;
 try{await host.authorizeExport()}catch(error){toast(error.message);return}
 if(token!==dialogVersion)return;
 let url`],
   ["$('printMeasuredPages').onclick=()=>{cleanupPrint?.();cleanupPrint=printPreview(root)","$('printMeasuredPages').onclick=async()=>{cleanupPrint?.();try{await host.authorizeExport()}catch(e){toast(e.message);return}if(token===dialogVersion)cleanupPrint=printPreview(root)"],
   ["$('storageWarning').hidden=!failed;","$('storageWarning').hidden=!failed&&!host.storagePaused;"],
   ["message=toolsError||deviceError||'This tab could not be saved. Export a backup before leaving.'","message=toolsError||deviceError||(host.storagePaused?'Server saves are paused because storage is low. New edits will wait to sync. Check save status before closing.':'This tab could not be saved. Export a backup before leaving.')"],
   [original.split('\n').find(line=>line.startsWith(' const label=failed?')), ' const label=host.label({failed,pending:deviceDirty});'],
   ["$('deviceStatus').textContent=deviceError?'Device save unavailable':deviceDirty?'Saving…':'Saved on this browser';","$('deviceStatus').textContent=label;"],
   ["toast('Workspace saved on this device.')","toast('Workspace saved on server.')"],
   ['onSave:()=>{if(state.id===sessionId)scheduleRecovery()}','onSave:()=>{if(state.id===sessionId)save()}'],
   [' switch(category){',` if(['deviceStorage','recovery','offlineTools','appStatus','installApp'].includes(category)){
  host.settings(body,category);return ()=>controller.abort();
 }
 switch(category){`],
   ['workspaceHome.start({direct:!!launchAction(location.search)})','workspaceHome.start({direct:true})'],
   ['setupPWA()}','}'],
   ['const appUpdates=automaticUpdates({beforeReload:prepareAppUpdate});','const appUpdates={ready:Promise.resolve()};'],
   ["'Changes save automatically in this browser.'","'Changes save to Forge Server.'"],
   ['if(dirty||deviceDirty||deviceError||recoveryDirty||toolsPending||toolsError){e.preventDefault()', 'if(!host.canLeave&&(dirty||deviceDirty||deviceError||recoveryDirty||toolsPending||toolsError)){e.preventDefault()']
  ]);
  edit('dist/index.html',[
   ['<div id="recoveryWarning"', '<aside id="forgeServerNotices" role="status" aria-label="Server notices" tabindex="0" hidden></aside><div id="recoveryWarning"'],
   ['onclick="location.reload()"','id="retryServer"'],
   ['src="app.js"','src="start.js"'],
   ['<link rel="manifest" href="manifest.webmanifest">',''],
   ['Documents save on this browser. End session removes this workspace’s device copy.','Close the library to release it for another writer.'],
   ['↪ End session','↪ Close library'],
   ['Work saves on this browser. Keep independent backups before clearing browser data or moving devices.','Changes save to your open Server library.']
  ]);
  for(const script of ['build','licenses'])execFileSync(process.execPath,['scripts/'+script+'.mjs'],{cwd:dir,stdio:'inherit'});
  appendFileSync(join(dir,'dist/app.css'),`
[data-home-view="ManageServer"] #writer{display:block;width:min(100%,24rem);min-height:44px;margin:6px 0 14px;padding:8px 10px;border:1px solid var(--line);border-radius:7px;background:var(--surface);color:var(--ink)}
[data-home-view="ManageServer"] #invitation{overflow-wrap:anywhere}
[data-server-people]{padding-inline-start:1.25rem}
[data-server-people] li{padding:8px 0 12px;border-bottom:1px solid var(--line)}
[data-server-people] li p{margin:3px 0 8px}
[data-server-people] .home-actions{margin:0}
[data-diagnostics-revision]{overflow-wrap:anywhere}
[data-server-confirm]{margin:16px 0 0;padding:12px;border:1px solid var(--line);border-radius:8px}
[data-notice-form] label{display:block;margin:8px 0}
[data-notice-form] :is(input,textarea,select){display:block;max-width:100%;min-height:42px;margin:3px 0;color:var(--ink);background:var(--surface);border:1px solid var(--line);border-radius:7px;padding:6px 9px;font:inherit}
[data-notice-form] textarea{width:min(100%,34rem);resize:vertical}
[data-notice-list] li{padding:8px 0;border-bottom:1px solid var(--line)}
[data-notice-list] li p{margin:4px 0;overflow-wrap:anywhere;white-space:pre-wrap}
[data-notice-list] .home-actions{margin:0}
#forgeServerNotices:not([hidden]){display:block;position:static;width:auto;height:auto;max-height:min(20dvh,120px);overflow:auto;flex-shrink:0;padding:7px 14px;margin:0;border:0;border-bottom:1px solid var(--line);background:var(--surface);color:var(--ink);font-size:12px}
#forgeServerNotices div+div{margin-top:7px}
#forgeServerNotices p{margin:2px 0;overflow-wrap:anywhere;white-space:pre-wrap}
@media print{#forgeServerNotices{display:none!important}}


`);
  const dist=join(dir,'dist');
  writeFileSync(join(dir,'manage-frame.mjs'),`import {initWorkspaceHome} from './src/workspace-home.mjs';
import {initAppearance} from './src/appearance.mjs';
document.querySelector('.shell').remove();
const appearance=initAppearance();
const backstage=initWorkspaceHome({appearance,onFocus:()=>location.replace('/?view=account')});
backstage.open('ManageServer',undefined,document.body);
`);
  buildSync({entryPoints:[join(dir,'manage-frame.mjs')],bundle:true,format:'esm',minify:true,outfile:join(dist,'manage-frame.js')});
  verifyEditorInputs(dir);
  rmSync(join(dist,'build-meta.json'));
  const scripts=[...readFileSync(join(dist,'index.html'),'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)];
  writeFileSync('editor-hashes.json',JSON.stringify(scripts.map(([,source])=>"'sha256-"+createHash('sha256').update(source).digest('base64')+"'")));
  rmSync('public/editor',{recursive:true,force:true});
  cpSync(dist,'public/editor',{recursive:true});
 }finally{rmSync(dir,{recursive:true,force:true})}
}
