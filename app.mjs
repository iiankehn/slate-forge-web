import {offerExportCopy,exportDelivery} from './src/export-picker.mjs';
import {closeHistory} from '@tiptap/pm/history';
import {mountReader} from './src/read-aloud.mjs';
import {pageMargin} from './src/page-margins.mjs';
import {paperDimensions} from './src/paper-sizes.mjs';
import {bindOutlineKeyboard} from './src/outline-keyboard.mjs';
import {closeInspectorOnEscape} from './src/inspector-keyboard.mjs';
import {selectedTextColor,hasTextColor,displayTextColor} from './src/text-color-state.mjs';
import {selectedFontSize,displayFontSize,selectedAlignment,selectedFontFamily,displayFontFamily} from './src/formatting-state.mjs';
import {bindFindKeyboard} from './src/find-keyboard.mjs';
import {bindDialogForm} from './src/dialog-form.mjs';
import {linkTarget} from './src/link-target.mjs';
import {exitFocusOnEscape} from './src/focus-mode.mjs';
import {commitTemplate} from './src/template-editor.mjs';
import {renderSavedTemplates} from './src/saved-templates.mjs';
import {prepareOdtNativePictures} from './src/odt-picture-preparation.mjs';
import {hasOdtReviewHistory} from './src/odt-review-history.mjs';
import {odtEditorContent} from './src/odt-editor-content.mjs';
import {createWritingClipboard} from './src/writing-clipboard.mjs';
import {initWritingContextMenu,writingSelectionContext,writingSelectAllIntent} from './src/writing-context-menu.mjs';
import {automaticUpdates} from './src/app-updates.mjs';
import {navigationChannel} from './src/tab-channel.mjs';
import {LiveImageExclusions} from './src/live-image-exclusions.mjs';
import {PageImagePlacement} from './src/image-placement.mjs';
import {needsReviewTree} from './src/docx-review-tree.mjs';
import {BoundaryReview,boundaryReviewItems,decideStructuralReview,BOUNDARY_REVIEW_CSS} from './src/boundary-review.mjs';
import {SafeFontFamily} from './src/font-extension.mjs';
import {fontCSS,selectFont,fontFamily} from './src/font-families.mjs';
import {PAGE_NOTE_CSS} from './src/page-notes.mjs';
import {BlockRevision,TrackBlockChanges,blockReviewItems,decideBlocks,BLOCK_REVIEW_CSS} from './src/block-review.mjs';
import {beginRestore,clearRestore,interruptedRestore,withRestoreLock} from './src/restore-progress.mjs';
import {MAX_DOCUMENTS,MAX_TRASH,LIBRARY_BATCH,checkRestoreCapacity,TabSessionCache,isDevicePointer,LibraryBodyIndex,workspaceUsage} from './src/workspace-capacity.mjs';
import {compareDocuments} from './src/document-comparison.mjs';
import {FormatChangeMark,ParagraphFormatReview,paragraphChangeAttrs,TrackFormattingChanges,formatReviewItems,decideFormatting,formatAttrs,withReviewCodeBlocks,FORMAT_REVIEW_CSS} from './src/format-review.mjs';
import {prepareImage} from './src/image-import.mjs';
import {imageExportKey,clipImageShape,parseImageContour} from './src/image-shapes.mjs';
import {importDOCX} from './src/docx-import.mjs';
import {collectOCRBackup,restoreOCRBackup,validateOCRBackup} from './src/ocr-backup.mjs';
import {exportODT,importODTDocument} from './src/odt.mjs';
import {ocrDraftStore} from './src/ocr-drafts.mjs';
import {encodeRecoveryPDFs,decodeRecoveryPDFs} from './src/pdf-recovery.mjs';
import {compareText} from './src/text-diff.mjs';
import {encryptBackup,decryptBackup} from './src/encrypted-backup.mjs';
import {replaceTextEdits,clearFormattingTransaction} from './src/text-replacement.mjs';
import {SaveDrain} from './src/save-drain.mjs';
import {workerManifest,offlineInventory,prepareOffline} from './src/offline-assets.mjs';
import {checkDocument} from './src/document-checks.mjs';
import {PageNavigation,validPageNumber,pageTextSelection} from './src/page-navigation.mjs';
import {EditorZoom} from './src/editor-zoom.mjs';
import {LivePagination} from './src/live-pagination.mjs';
import {createWorkspaceBackup,readWorkspaceBackup} from './src/workspace-backup.mjs';
import {CommentMark,CommentAnchor,ChangeMark,TrackTextChanges,reviewKey,reviewItems,reviewAttrs,decideChange,decideAllChanges,updateComment,finalDocumentJSON,REVIEW_CSS} from './src/review.mjs';
import {ColumnSection,sectionAttrs,SECTION_CSS} from './src/sections.mjs';
import {toolStore,hasToolDrafts,forgetToolDrafts} from './src/tool-storage.mjs';
import {DesignCanvasNode,normalizeScene,sceneSVG,sceneKey,rasterizeScene,DESIGN_CSS} from './src/design-model.mjs';
import {createDesignEditor} from './src/design-editor.mjs';
import {TableOfContentsNode,FootnoteNode,ReferenceIndex,referenceIndex,noteText,tocDepth,tocStart,REFERENCE_CSS,importMammothNotes} from './src/references.mjs';
import {Superscript,Subscript,transformSelectedText,WRITING_LANGUAGES,SPECIAL_CHARACTERS} from './src/writing-tools.mjs';
import {Editor,generateText,generateHTML} from '@tiptap/core';
import {deviceStore,DeviceWriter,requestPersistence} from './src/device-storage.mjs';
import {initSidebar} from './src/sidebar.mjs';
import {initAppMenus,APP_MENUS} from './src/app-menus.mjs';
import {bodyText,searchText,commandCatalog,searchCommands,libraryDocuments,filterOutline} from './src/workspace-discovery.mjs';
import {launchAction,consumeLaunchFiles,formatStorageEstimate} from './src/pwa-actions.mjs';
import {initAppearance} from './src/appearance.mjs';
import {initWorkspaceHome} from './src/workspace-home.mjs';
import {createRecoveryCode,parseRecoveryCode,openWorkspace,recoveryStore,RecoveryWriter} from './src/recovery.mjs';
import {moveImageTo,dropImage} from './src/image-movement.mjs';
let applyingRedactions=false;
const appearance=initAppearance();
appearance.resetEditorOptions=()=>{
 spelling=true;
 if(editor)editor.view.dom.spellcheck=true;
 menus.resetDisplay();
 screenZoom?.setManual(100);
 $('librarySort').selectedIndex=0;$('libraryScope').selectedIndex=0;
 renderList();
 try{
  localStorage.removeItem('slate-forge.ribbon-preferences');
  localStorage.removeItem('slate-forge.editor-zoom');
  localStorage.removeItem('slate-forge.spellcheck');
  localStorage.removeItem('slate-forge.library-view');
  return true;
 }catch{return false}
};
const sidebar=initSidebar();
let pageNavigation=null;
function ribbonPressed(action){if(action==='pagedEditing')return pagedEditing;if(action==='continuousEditing')return !pagedEditing;if(action==='focus')return document.body.classList.contains('focus');if(action==='zoomFit')return screenZoom?.preference.mode==='fit';if(action==='zoomReset')return screenZoom?.preference.mode==='manual'&&screenZoom.preference.percent===100}
// Template edits share the editor, but never become a workspace document.
let templateMode=null;
const templateWorkspaceCommands=new Set([
 'backstage','documents','new','saveTemplate','import','backup','encryptedBackup','trash','end',
 'appearance','gettingStarted','tour','shortcuts','installApp','productivity:openDesignTemplates',
 'productivity','pdfTools','ocrTools','deviceStorage','recovery','appStatus','offlineTools',
 'redactSelection','serverStudio','serverAccount','serverManage',
]);
function templateAllows(command){
 return !templateMode||(!templateMode.saving&&!templateWorkspaceCommands.has(command)&&command.split(':')[0]!=='export');
}
function commandAvailable(action){if(!templateAllows(action))return false;if(action==='redactSelection')return !applyingRedactions&&!!editor;if(['clipboard:cut','clipboard:copy'].includes(action))return !!editor&&!editor.state.selection.empty;if(editor?.isActive('codeBlock')&&['link','fontSettings','paragraph','command:bold','command:italic','command:underline','command:strike','command:highlight','command:superscript','command:subscript'].includes(action))return false;return action==='goToPage'?!!document.querySelector('.live-edit-sheet'):action==='previousPage'?!!pageNavigation&&pageNavigation.current>1:action==='nextPage'?!!pageNavigation&&pageNavigation.current<pageNavigation.total:action==='updateApp'?!document.getElementById('updateApp').hidden:action==='command:undo'?!!editor?.can().undo():action==='command:redo'?!!editor?.can().redo():true}

import {exportHTMLDocument,readHTMLDocument} from './src/html-documents.mjs';
import {DOCUMENT_STYLES,TEMPLATES,typographyCSS,styleKey} from './src/document-styles.mjs';
import {Selection} from '@tiptap/pm/state';
import {RedactionBar} from './src/redaction-bar.mjs';
import {selectedRedactionRange,redactedSnapshot} from './src/selected-text-redaction.mjs';
import StarterKit from '@tiptap/starter-kit';
import {DesignedImage as Image,TableDesign,normalizeImageDesign,normalizeTableDesign,OBJECT_CSS} from './src/object-design.mjs';
const objectStyle=document.createElement('style');objectStyle.textContent=OBJECT_CSS+REFERENCE_CSS+DESIGN_CSS+REVIEW_CSS+PAGE_NOTE_CSS+BLOCK_REVIEW_CSS+BOUNDARY_REVIEW_CSS+FORMAT_REVIEW_CSS+SECTION_CSS;document.head.append(objectStyle);
import TextAlign from '@tiptap/extension-text-align';
import {TableKit} from '@tiptap/extension-table';
import {TextStyle,Color,FontFamily,FontSize} from '@tiptap/extension-text-style';
import Highlight from '@tiptap/extension-highlight';
import Placeholder from '@tiptap/extension-placeholder';
import {findMatches,normalizeLayout,FONTS,persistSession,documentOutline,documentStatistics,textStatistics,normalizeWordGoal} from './src/document-model.mjs';
import {SearchHighlight,searchKey,ParagraphDesign,PageBreak,FocusParagraph} from './src/editor-extensions.mjs';
import {exportDocx} from './src/docx-export.mjs';
import mammoth from 'mammoth/mammoth.browser.js';
import DOMPurify from 'dompurify';
import {createSanitizer,safeLink,safeImage,validateDocxArchive,DOCX_INPUT_LIMIT} from './src/file-safety.mjs';
const sanitizeImport=createSanitizer(DOMPurify);
const $=id=>document.getElementById(id), KEY='document-studio.session.v1';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let pagedEditing=false;try{pagedEditing=localStorage.getItem('slate-forge.editor-view')==='paged'}catch{}let livePages=null;let liveImageFlow=null;let pageImageController=null;let screenZoom=null;
let activeDesignCleanup=null;let dialogVersion=0;let editorDocId;let state,editor,dirty=false,loading=false,timer,selection;let channel;let spelling=true;try{spelling=localStorage.getItem('slate-forge.spellcheck')!=='false'}catch{}
const uuid=()=>Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>b.toString(16).padStart(2,'0')).join('');
const writingClipboard=createWritingClipboard({getEditor:()=>editor,getSession:()=>state.id+':'+state.active+':'+dialogVersion,sanitize:cleanHTML,notify:toast});
const writingContext=initWritingContextMenu({getEditor:()=>editor,onAction:runMenuAction,isAvailable:commandAvailable});
const menus=initAppMenus({appearance,onAction:runMenuAction,isAvailable:commandAvailable,isPressed:ribbonPressed});
let workspaceHome=null;
const fresh=()=>({id:uuid(),docs:[],trash:[],active:null,recoveryId:null,snippets:[],templates:[]});
const blank=(title='Untitled document',content={type:'doc',content:[{type:'paragraph'}]})=>({id:uuid(),title,content,updated:Date.now(),layout:normalizeLayout({font:'Arial'}),history:[],wordGoal:0});
function toast(message){$('toast').textContent=message;$('toast').style.display='block';clearTimeout(timer);timer=setTimeout(()=>$('toast').style.display='none',4500)}
const tabCache=new TabSessionCache(),libraryIndex=new LibraryBodyIndex();let libraryLimit=LIBRARY_BATCH,librarySignature='';
function save(){
 if(templateMode){
  templateMode.dirty=true;
  $('templateModeStatus').textContent='Unsaved template changes';
  renderSaveStatus();
  return true;
 }
 state.modifiedAt=Math.max(Date.now(),(state.modifiedAt||0)+1);scheduleDeviceSave();scheduleRecovery();return cacheTab()}
function cacheTab(){let result;try{result=tabCache.save(sessionStorage,KEY,state,{deviceAvailable:!!deviceWriter})}catch(error){result={saved:false,error}}dirty=!result.saved;renderSaveStatus();return result.saved}
function current(){return templateMode?.draft??state.docs.find(d=>d.id===state.active)}
function stats(){menus.refresh();renderNotes();updateContext();displayFontFamily($('fontFamily'),selectedFontFamily(editor));displayFontSize($('fontSize'),selectedFontSize(editor));displayTextColor($('textColor'),selectedTextColor(editor));$('automaticTextColor').disabled=editor.isActive('codeBlock')||!hasTextColor(editor);let metrics=getMetrics();const goal=normalizeWordGoal(current().wordGoal);const detail=document.createElement('span');detail.textContent=`${goal?' / '+goal.toLocaleString()+' goal':' · '+metrics.characters.toLocaleString()+' characters'}`;$('stats').replaceChildren(metrics.words.toLocaleString()+' words',detail);$('stats').setAttribute('aria-label',$('stats').textContent+', word count and writing goal');updateGoal(metrics.words,goal);refreshOutline();for(const id of ['fontFamily','fontSize','textColor'])$(id).disabled=editor.isActive('codeBlock');for(let b of document.querySelectorAll('[data-command]')){if(['undo','redo'].includes(b.dataset.command))b.disabled=!commandAvailable('command:'+b.dataset.command);if(['bold','italic','underline','strike','highlight','superscript','subscript'].includes(b.dataset.command))b.disabled=editor.isActive('codeBlock');let active=editor.isActive(b.dataset.command);b.classList.toggle('active',active);if(!['undo','redo'].includes(b.dataset.command))b.setAttribute('aria-pressed',active)}$('block').value=editor.isActive('codeBlock')?'code':[1,2,3,4,5,6].find(n=>editor.isActive('heading',{level:n}))?'h'+[1,2,3,4,5,6].find(n=>editor.isActive('heading',{level:n})):'p';for(const button of document.querySelectorAll('[data-align]')){button.disabled=editor.isActive('codeBlock');const active=selectedAlignment(editor)===button.dataset.align;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active))}}
const libraryDate=new Intl.DateTimeFormat([],{dateStyle:'medium',timeStyle:'short'});
function renderList(){const signature=JSON.stringify([state.id,$('search').value,$('librarySort').value,$('libraryScope').value]);if(signature!==librarySignature){libraryLimit=LIBRARY_BATCH;librarySignature=signature}const docs=libraryDocuments(state.docs,{query:$('search').value,sort:$('librarySort').value,scope:$('libraryScope').value,bodyIsNormalized:true,readBody:content=>libraryIndex.read(content,node=>searchText(bodyText(node)))});$('documents').replaceChildren();for(let d of docs.slice(0,libraryLimit)){let b=document.createElement('button');b.className='doc'+(d.id===state.active?' active':'');b.dataset.documentId=d.id;b.innerHTML=`<strong>▤ &nbsp;${esc(d.title||'Untitled document')}</strong><small>${esc(Number.isFinite(d.updated)&&Math.abs(d.updated)<=8640000000000000?libraryDate.format(d.updated):new Date(d.updated).toLocaleString())} · Device document</small>${d.tags?.length?`<small>${esc(d.tags.join(' · '))}</small>`:''}`;if(d.id===state.active)b.setAttribute('aria-current','page');b.onclick=()=>{const fromBackstage=$('workspaceHome')?.open;if(fromBackstage)workspaceHome.close();openDoc(d.id);if(fromBackstage)focusEditor()};$('documents').append(b)}if(docs.length>libraryLimit){const more=document.createElement('button');more.id='moreDocuments';more.className='wide';more.textContent='Show next '+Math.min(LIBRARY_BATCH,docs.length-libraryLimit)+' documents';more.onclick=()=>{const firstNew=libraryLimit;libraryLimit+=LIBRARY_BATCH;renderList();$('documents').querySelectorAll('button.doc')[firstNew]?.focus()};$('documents').append(more)}$('docCount').textContent=state.docs.length;$('libraryResults').textContent=`${Math.min(libraryLimit,docs.length)} of ${docs.length} matching documents · ${state.docs.length} total`;$('trashCount').textContent=state.trash.length;if(!docs.length)$('documents').innerHTML='<p class="empty">No matching documents. Try another search or scope.</p>'}
function update(){if(loading)return;dismissReader();let d=current();d.content=editor.getJSON();d.title=$('title').value.slice(0,160);d.updated=Date.now();if(!templateMode)dirty=true;save();stats();renderList();refreshFind(false)}
function layout(){const l=current().layout=normalizeLayout(current().layout);const landscape=l.orientation==='landscape';const paper=paperDimensions(l.size),[width,height]=landscape?[paper[1],paper[0]]:paper;$('page').style.maxWidth=width+'mm';$('page').style.width=innerWidth>1100?width+'mm':'100%';$('page').style.minHeight=height+'mm';$('page').style.padding=innerWidth>700?l.margin+'mm':'25px 22px';editor.view.dom.lang=l.language;editor.view.dom.spellcheck=spelling;editor.view.dom.style.fontFamily=fontCSS(l.font);editor.view.dom.style.lineHeight=l.line;$('pageLabel').textContent=l.size+' · '+(landscape?'Landscape':'Portrait');let style=$('print-style');if(!style){style=document.createElement('style');style.id='print-style';document.head.append(style)}style.textContent=`@page {size:${l.size} ${l.orientation};margin:${l.margin}mm}${typographyCSS(l,'#editor .tiptap')}`;for(let kind of ['header','footer']){let el=$('page-'+kind);if(!el){el=document.createElement('div');el.id='page-'+kind;el.className='page-furniture';$('page')[kind==='header'?'prepend':'append'](el)}el.textContent=l[kind]}livePages?.refresh();screenZoom?.refresh();displayFontSize($('fontSize'),selectedFontSize(editor));displayFontFamily($('fontFamily'),selectedFontFamily(editor));displayTextColor($('textColor'),selectedTextColor(editor))}
function openDoc(id){if(templateMode)return;checkpoint();clearSessionUI();state.active=id;loading=true;mountEditor();current().content=editor.getJSON();$('title').value=current().title;loading=false;layout();stats();renderList();save();sidebar.closeMobile()}
function checkpoint(){if(templateMode||!editor||!current()||editorDocId!==state.active)return;let d=current(),content=editor.getJSON();if(JSON.stringify(d.history.at(-1)?.content)!==JSON.stringify(content)||JSON.stringify(d.history.at(-1)?.layout)!==JSON.stringify(normalizeLayout(d.layout))||d.history.at(-1)?.title!==d.title){d.history.push({at:Date.now(),content,title:d.title,layout:normalizeLayout(d.layout)});d.history=d.history.slice(-12);save()}}
// Restore focus synchronously so a queued editor focus cannot override the next field.
function focusEditor(){if(editor&&!editor.isDestroyed)editor.view.focus()}
function closeInspector(){if($('inspector').hidden||document.querySelector('dialog[open]'))return;$('inspector').hidden=true;focusEditor()}
function add(title,content){if(templateMode)return;if(state.docs.length>=MAX_DOCUMENTS){toast('This workspace holds up to '+MAX_DOCUMENTS+' documents. Export a backup or use another workspace.');return}checkpoint();let d=blank(title,content);state.docs.push(d);openDoc(d.id);focusEditor();return d}
let disposeReader;
function stopReading(){
 const dispose=disposeReader;
 disposeReader=null;
 dispose?.();
}
function dismissReader(){if(disposeReader)close()}
window.addEventListener('pagehide',dismissReader);
$('dialog').addEventListener('cancel',stopReading);
function showReader(){
 const snapshot=editor.state;
 modal('Read Aloud','<div id="localReader"></div>');
 disposeReader=mountReader($('localReader'),snapshot,editor.view);
}
function modal(title,html){stopReading();writingContext.close();menus.close();sidebar.closeMobile();cleanupDesignEditor();dialogVersion++;selection={from:editor.state.selection.from,to:editor.state.selection.to};$('dialogTitle').textContent=title;$('dialogBody').innerHTML=html;$('dialog').showModal()}
function showEncryptedBackup(){if(templateMode)return;modal('Encrypted workspace backup','<p>Includes documents, history, templates, snippets, saved PDFs with edits and the saved OCR scan/correction draft. Keep the password separately; it cannot be reset.</p><label>Password · at least 12 characters<input id="backupPassword" type="password" autocomplete="new-password" minlength="12" maxlength="1024"></label><label>Confirm password<input id="backupConfirm" type="password" autocomplete="new-password" maxlength="1024"></label><button id="encryptWorkspace" class="primary">Create encrypted backup</button><p id="encryptStatus" role="status"></p>');const token=dialogVersion,id=state.id,valid=workspaceGuard();action('encryptWorkspace',async()=>{const password=$('backupPassword').value;if(password!==$('backupConfirm').value){$('encryptStatus').textContent='Passwords do not match.';return}const button=$('encryptWorkspace'),status=$('encryptStatus');button.disabled=true;status.textContent='Encrypting backup…';try{if(toolsPending)throw Error('Wait for pending PDF edits to finish.');checkpoint();const snapshot=structuredClone(state),pdfs=await toolStore().list(id,{includeDrafts:true});const bytes=await encryptBackup(createWorkspaceBackup(snapshot,pdfs,await collectOCRBackup(ocrDraftStore(),id)),password);if(!valid()||token!==dialogVersion)return;$('backupPassword').value='';$('backupConfirm').value='';download('Slate-Forge-workspace.sfbackup',bytes,'application/octet-stream');status.textContent='Encrypted backup prepared. Use the Save link.'}catch(error){if(valid()&&token===dialogVersion&&status.isConnected)status.textContent=error.message}finally{if(button.isConnected)button.disabled=false}})}
function chooseImage(){
 // Keep the picker in the activation event and bind its result to this editor.
 const owner=editor,doc=owner.state.doc,bookmark=owner.state.selection.getBookmark();
 const previous=$('imageInput'),input=previous.cloneNode(false);
 previous.replaceWith(input);
 input.oncancel=()=>{input.onchange=input.oncancel=null};
 input.onchange=()=>{
  input.onchange=input.oncancel=null;
  const file=input.files[0];input.value='';
  if(!file||!input.isConnected||owner!==editor||owner.isDestroyed||deviceEnding)return;
  if(owner.state.doc!==doc){toast('The document changed. Choose the image again.');return}
  insertImage(file,bookmark);
 };
 input.click();
}
async function insertImage(file,bookmark){
 const sessionId=state.id,docId=state.active,origin=editor;
 const map=({transaction})=>{bookmark=bookmark.map(transaction.mapping)};
 const valid=()=>!deviceEnding&&sessionId===state.id&&docId===state.active&&origin===editor&&!origin.isDestroyed;
 origin.on('transaction',map);
 toast('Preparing image…');
 try{
  const result=await prepareImage(file);
  if(!valid())return;
  origin.view.dispatch(closeHistory(origin.state.tr.setSelection(bookmark.resolve(origin.state.doc))));
  const inserted=origin.chain().focus().setImage({src:result.src,alt:file.name||'Image'}).run();
  if(!inserted){toast('Choose another insertion point for this image.');return}
  toast(result.processed?'Image inserted and optimized for this document.':'Image inserted.');
 }catch(error){if(valid())toast(error.message)}
 finally{origin.off('transaction',map)}
}
function runMenuAction(name){if(!editor||!templateAllows(name))return;if(name==='insert:image'){chooseImage();return}if(name==='readAloud'){showReader();return}if(name==='saveTemplate'){showTemplates();$('templateName').focus();return}if(name==='redactSelection'){void redactSelectedText();return}if(name==='editableRedact'){showEditableRedaction();return}if(name.startsWith('clipboard:')){const kind=name.split(':')[1];if(kind==='copy'||kind==='cut')writingClipboard.copy(kind==='cut');else writingClipboard.paste(kind==='merge'?'merge':kind==='text'?'text':'original');return}if(name==='clearFormatting'){editor.view.dispatch(clearFormattingTransaction(editor.state).scrollIntoView());focusEditor();return}if(name==='backstage'){workspaceHome?.open('Home',undefined,$('backstageToggle'));return}if(name==='tour'){workspaceHome?.startTour();return}if(name==='gettingStarted'){openSettings('gettingStarted');return}if(name==='encryptedBackup'){showEncryptedBackup();return}if(name==='documents'){workspaceHome?.open('Documents');return}if(name==='commands'){showCommands();return}if(name==='pagedEditing'||name==='continuousEditing'){pagedEditing=name==='pagedEditing';livePages?.refresh();menus.refresh();return}if(name==='saveNow'){saveWorkspaceNow();return}if(name==='offlineTools'){openSettings('offlineTools');return}if(name==='documentChecks'){showDocumentChecks();return}if(name==='goToPage'){showGoToPage();return}if(name==='previousPage'||name==='nextPage'){pageNavigation?.goTo(pageNavigation.current+(name==='nextPage'?1:-1));return}if(name==='pagePreview'){showPagePreview();return}if(name==='redact'){showRedaction();return}if(name==='fontSettings'){showFontSettings();return}if(name==='licenses'){window.open('./THIRD-PARTY-NOTICES.txt','_blank','noopener');return}if(name==='selectAll'){focusEditor();editor.commands.selectAll();return}if(name==='zoomFit'){screenZoom?.setFit();return}if(name.startsWith('zoom')){if(name==='zoomReset')screenZoom?.setManual(100);else screenZoom?.step(name==='zoomIn'?10:-10);return}const [target,child]=name.split(':');if(target==='command'){document.querySelector('[data-command="'+child+'"]').click();return}$(target)?.click();if(child)$(child)?.click()}
function navigateEditingPage(number,sheet){
 const root=$('page'),paper=sheet.getBoundingClientRect(),scale=root.getBoundingClientRect().width/root.offsetWidth||1,margin=current().layout.margin*96/25.4;
 const point={left:paper.left+(margin+1)*scale,top:paper.top+(margin+12)*scale};
 if(point.top>editor.view.dom.getBoundingClientRect().bottom){const note=[...root.querySelectorAll('#page-notes button')].find(el=>el.getBoundingClientRect().bottom>point.top);note?.focus({preventScroll:true});return}
 const hit=editor.view.posAtCoords(point);if(hit){const cursor=pageTextSelection(editor.state.doc,hit.pos);if(cursor){editor.view.dispatch(editor.state.tr.setSelection(cursor));editor.view.focus()}}
}
function showDocumentChecks(){
 const scannedDoc=editor.state.doc,documentId=state.active,report=checkDocument(scannedDoc,{title:$('title').value});
 modal('Document checks','<p>Local suggestions for image descriptions, heading order, table headers and common placeholders. Some findings may be intentional.</p><p id="checksSummary" role="status"></p><div class="checks-controls"><label for="checksFilter">Show</label><select id="checksFilter"><option value="all">All suggestions</option><option value="images">Images</option><option value="structure">Structure</option><option value="writing">Writing</option></select><button id="refreshChecks">Run again</button></div><ol id="checksResults" class="document-check-list"></ol>');
 $('checksSummary').textContent=report.issues.length?report.issues.length+' suggestion'+(report.issues.length===1?'':'s')+' · Images '+report.counts.images+' · Structure '+report.counts.structure+' · Writing '+report.counts.writing+(report.truncated?' · Showing the first '+report.issues.length+'; more content remains to check.':''):'No issues found by these checks.';
 for(const issue of report.issues){
  const row=document.createElement('li');row.dataset.category=issue.category;const label=document.createElement('small');label.textContent=issue.category;const heading=document.createElement('h3');heading.textContent=issue.message;const detail=document.createElement('p');detail.textContent=issue.detail;row.append(label,heading,detail);
  if(issue.excerpt){const excerpt=document.createElement('blockquote');excerpt.textContent=issue.excerpt;row.append(excerpt)}
  const button=document.createElement('button');button.textContent=({image:'Describe image',table:'Review table',title:'Edit title'})[issue.target]||'Review in document';button.onclick=()=>{
   if(editor.state.doc!==scannedDoc||state.active!==documentId){showDocumentChecks();toast('Document changed. Checks refreshed.');return}
   close();if(issue.target==='title'){$('title').focus();$('title').select();return}
   if(issue.target==='footnote'){showFootnote(issue.from);return}if(issue.target==='canvas'){showDesignCanvas(issue.from);return}if(issue.target==='image'){editor.chain().focus().setNodeSelection(issue.from).run();$('imageDescription').click();return}
   if(issue.target==='table'){const cursor=pageTextSelection(editor.state.doc,issue.from+1);if(cursor){editor.view.dispatch(editor.state.tr.setSelection(cursor).scrollIntoView());editor.view.focus();showPanel('object')}return}
   editor.chain().focus().setTextSelection({from:issue.from,to:issue.to}).scrollIntoView().run();
  };row.append(button);$('checksResults').append(row);
 }
 $('checksFilter').onchange=()=>{for(const row of $('checksResults').children)row.hidden=$('checksFilter').value!=='all'&&row.dataset.category!==$('checksFilter').value};action('refreshChecks',showDocumentChecks);
}
function showGoToPage(){
 if(!pageNavigation?.sheets().length){toast('Go to page is available in Paged editing.');return}pageNavigation.update();const navigation=pageNavigation,total=navigation.total,owner=editor,workspace=state,record=current();
 modal('Go to page','<form id="goToPageForm" novalidate><label id="pageNumberLabel" for="pageNumber">Page number · 1–'+total+'</label><input id="pageNumber" type="number" min="1" max="'+total+'" step="1" required inputmode="numeric" aria-describedby="pageNumberError" value="'+navigation.current+'"><p id="pageNumberError" class="dialog-field-status" role="status"></p><button class="primary" type="submit">Go to page</button></form>');
 const token=dialogVersion,form=$('goToPageForm'),field=$('pageNumber'),error=$('pageNumberError');
 field.oninput=()=>{error.textContent='';field.removeAttribute('aria-invalid')};
 bindDialogForm(form,()=>{
  if(dialogVersion!==token||!$('dialog').open||!form.isConnected)return;
  if(editor!==owner||owner.isDestroyed||state!==workspace||current()!==record||pageNavigation!==navigation){error.textContent='The document changed. Reopen Go to page to continue.';return}
  const count=navigation.sheets().length;if(!count){error.textContent='Go to page is available in Paged editing. Reopen it after changing views.';return}
  field.max=String(count);$('pageNumberLabel').textContent='Page number · 1–'+count;
  const number=field.validity.badInput?null:validPageNumber(field.value,count);if(number===null){error.textContent='Enter a whole page number from 1 to '+count+'.';field.setAttribute('aria-invalid','true');field.focus();return}
  close();if(navigation.goTo(number))toast('Page '+number+' of '+navigation.total);
 });field.focus();field.select();
}
function editableSharingExtensions(onCanvas,getLayout){return [RedactionBar,StarterKit.configure({link:false,undoRedo:false}),Image.configure({allowBase64:true}),PageImagePlacement.configure({layout:getLayout}),TextAlign.configure({types:['heading','paragraph']}),TableKit.configure({table:{resizable:false}}),TableDesign,TextStyle,Color,SafeFontFamily,FontSize,ParagraphDesign,PageBreak,ColumnSection,DesignCanvasNode.configure({onEdit:onCanvas}),Superscript,Subscript,TableOfContentsNode,ReferenceIndex,Highlight.configure({multicolor:true})]}
async function redactSelectedText(){if(templateMode)return;
 if(applyingRedactions)return;
 if(editor.state.selection.empty){showEditableRedaction();return}
 const range=selectedRedactionRange(editor.state);
 if(!range){toast('Select text within one paragraph, outside code blocks, inline objects or tracked deletions. Or use Editable redacted copy.');return}
 const owner=editor, origin=state, original=current(), writer=deviceWriter;
 const source=owner.state.doc, layout=JSON.stringify(original.layout);
 const stillCurrent=()=>editor===owner&&state===origin&&current()===original&&!deviceEnding&&
  deviceWriter===writer&&owner.state.doc===source&&JSON.stringify(original.layout)===layout;
 const checkReady=()=>{
  if(!stillCurrent())throw Error('The original changed. Select the text and choose Redact text again.');
  if(state.docs.length>=MAX_DOCUMENTS)throw Error('The workspace is full. Free a document slot and try again.');
  if(!writer)throw Error('Device storage is unavailable.');
 };
 applyingRedactions=true;
 menus.refresh();
 let locked=false, committed=false;
 try{
  checkReady();
  toast('Preparing a redacted copy…');
  const snapshot=redactedSnapshot(owner.state,range);
  const [{prepareEditableSharingDocument},{createSharingMediaPreparer}]=await Promise.all([
   import('./src/editable-redaction-model.mjs'),import('./src/editable-redaction-media.mjs'),
  ]);
  await document.fonts?.ready;
  checkReady();
  const prepared=await prepareEditableSharingDocument(snapshot,JSON.parse(layout),createSharingMediaPreparer());
  checkReady();
  const content=owner.schema.nodeFromJSON(prepared.doc);
  content.check();
  const copy=blank('Redacted document',content.toJSON());
  copy.layout=prepared.layout;

  // Keep the live workspace untouched until the existing device writer
  // commits the candidate. Lock navigation only for the commit window.
  document.body.inert=true;
  locked=true;
  await flushDeviceSave();
  checkReady();
  const modifiedAt=Math.max(Date.now(),(origin.modifiedAt||0)+1);
  const candidate={...origin,active:copy.id,docs:[...origin.docs,copy],modifiedAt};
  await writer.save(candidate);
  committed=true;
  if(!stillCurrent())throw Error('The workspace changed during the save.');
  Object.assign(origin,{docs:candidate.docs,active:copy.id,modifiedAt});
  deviceError='';
  document.body.inert=false;
  locked=false;
  openDoc(copy.id);
  if(matchMedia('(pointer: coarse)').matches)menus.select('Review',true);else focusEditor();
  toast('Redacted document saved and opened. The original is unchanged. Review the copy before sharing.');
 }catch(error){
  if(locked){document.body.inert=false;locked=false}
  toast(committed?'Redacted copy saved in its original workspace. Open it from Documents.':'No redacted copy was saved. '+error.message);
 }finally{
  if(locked)document.body.inert=false;
  applyingRedactions=false;
  menus.refresh();
 }
}
async function showEditableRedaction(kind='document',value=null){
 const sessionId=state.id,docId=state.active;let snapshot=kind==='scene'?{type:'doc',content:[{type:'designCanvas',attrs:{scene:structuredClone(value)}}]}:structuredClone(editor.getJSON());const settings={...current().layout,...(kind==='scene'?{header:'',footer:''}:{})};
 modal('Editable redacted sharing copy','<div id="editableSharingRoot"><p role="status">Preparing frozen sharing copy…</p></div>');$('dialog').classList.add('tool-dialog');const token=dialogVersion,abort=new AbortController();let dispose;const currentCopy=()=>state.id===sessionId&&state.active===docId&&dialogVersion===token&&$('dialog').open&&!abort.signal.aborted;
 activeDesignCleanup=()=>{abort.abort();dispose?.()};try{const {createEditableRedactionEditor}=await import('./src/editable-redaction-editor.mjs');if(!currentCopy())return;dispose=await createEditableRedactionEditor($('editableSharingRoot'),{snapshot,settings,extensions:editableSharingExtensions,signal:abort.signal,onExport(name,bytes,type){if(currentCopy())download(name,bytes,type)}});if(!currentCopy())dispose()}catch(error){if(currentCopy())$('editableSharingRoot').textContent='Editable sharing copy could not open: '+error.message}finally{snapshot=null}
}
async function showRedaction(kind='document',value=null){
 let canvasSnapshot;if(kind==='canvas'){canvasSnapshot=document.createElement('canvas');canvasSnapshot.width=value.width;canvasSnapshot.height=value.height;canvasSnapshot.getContext('2d').drawImage(value,0,0)}
 const sessionId=state.id,docId=state.active,html=kind==='document'?htmlDocument(true):null,settings=kind==='document'?structuredClone(current().layout):null;
 modal('Redact & share','<div id="redactionRoot"><p role="status">Preparing a separate rendered copy…</p></div>');$('dialog').classList.add('tool-dialog');const token=dialogVersion,abort=new AbortController();let source,dispose;
 const currentRedaction=()=>sessionId===state.id&&docId===state.active&&token===dialogVersion&&$('dialog').open&&!abort.signal.aborted;
 activeDesignCleanup=()=>{abort.abort();dispose?.();void Promise.resolve(source?.dispose?.()).catch(()=>{})};
 try{
  if(kind==='document'){const module=await import('./src/redaction-writing.mjs');if(!currentRedaction())return;source=await module.writingRedactionSource(html,settings,{signal:abort.signal})}
  else {const module=await import('./src/redaction-sources.mjs');if(!currentRedaction())return;source=kind==='scene'?await module.sceneRedactionSource(value,{signal:abort.signal}):kind==='canvas'?module.canvasRedactionSource(canvasSnapshot):kind==='pdf'?await module.pdfRedactionSource(value,{signal:abort.signal}):await module.fileRedactionSource(value,{signal:abort.signal})}
  if(!currentRedaction()){await source.dispose?.();return}const {createRedactionEditor}=await import('./src/redaction-editor.mjs');if(!currentRedaction()){await source.dispose?.();return}
  dispose=await createRedactionEditor($('redactionRoot'),{source,signal:abort.signal,onExport(name,bytes,type){if(currentRedaction())download(name,bytes,type)}});if(!currentRedaction())dispose();
 }catch(error){if(currentRedaction())$('redactionRoot').textContent='Redacted copy could not open: '+error.message}finally{if(canvasSnapshot){canvasSnapshot.width=0;canvasSnapshot.height=0}}
}
async function showPagePreview(){checkpoint();const html=htmlDocument(true),settings={...current().layout};modal('Page preview','<div class="preview-toolbar"><button id="printMeasuredPages" class="primary" disabled>Print / Save as PDF</button><label>Preview zoom<select id="previewZoom"><option value="fit">Fit width</option><option value="50">50%</option><option value="75">75%</option><option value="100">100%</option></select></label><span id="previewCount" role="status">Measuring pages…</span></div><p class="preview-notice">Read-only page preview. Close it to edit. For PDF output, disable the browser’s additional headers/footers and use 100% print scale.</p><p id="previewWarnings" class="preview-notice preview-warning" role="status"></p><div class="page-preview-scroll"><div id="previewPages"></div></div>');$('dialog').classList.add('page-preview-dialog');const token=dialogVersion,abort=new AbortController();let observer,cleanupPrint;activeDesignCleanup=()=>{abort.abort();observer?.disconnect();cleanupPrint?.();$('dialog').classList.remove('page-preview-dialog')};try{const {paginateDocument,fitPreview,printPreview}=await import('./src/pagination.mjs');if(token!==dialogVersion)return;const root=$('previewPages'),result=await paginateDocument(root,html,settings,{signal:abort.signal,onProgress:count=>{if(token===dialogVersion)$('previewCount').textContent='Measuring · '+count+' pages'}});if(token!==dialogVersion)return;$('previewCount').textContent=result.pages+' page'+(result.pages===1?'':'s');$('previewWarnings').textContent=result.warnings.join(' ');const fit=()=>fitPreview(root,$('previewZoom').value);fit();$('previewZoom').onchange=fit;if('ResizeObserver'in window){observer=new ResizeObserver(fit);observer.observe(root.parentElement)}$('printMeasuredPages').disabled=false;$('printMeasuredPages').onclick=()=>{cleanupPrint?.();cleanupPrint=printPreview(root)}}catch(error){if(token===dialogVersion)$('previewWarnings').textContent='Preview could not finish: '+error.message}}
function showFontSettings(){
 const owner=editor,doc=owner.state.doc,workspace=state.id,documentId=state.active,range={from:owner.state.selection.from,to:owner.state.selection.to},attrs=owner.getAttributes('textStyle');
 modal('Font and text style',`<form id="fontSettingsForm" novalidate><label for="formatFont">Font</label><select id="formatFont"><option value="">Document font</option>${FONTS.map(font=>`<option>${esc(font)}</option>`).join('')}</select><label for="formatDirection">Paragraph direction</label><select id="formatDirection"><option value="auto">Automatic from text</option><option value="ltr">Left to right</option><option value="rtl">Right to left</option></select><label for="formatSize">Size in points</label><input id="formatSize" type="number" min="8" max="72" step="any" aria-describedby="fontSettingsError" placeholder="Document size"><label for="formatColor">Text color</label><input id="formatColor" type="color"><p id="fontSettingsError" class="dialog-field-status" role="status"></p><button type="submit" id="applyFontSettings" class="primary">Apply to selection</button></form>`);
 const token=dialogVersion;selectFont($('formatFont'),attrs.fontFamily||'');$('formatSize').value=parseFloat(attrs.fontSize)||'';$('formatColor').value=/^#[a-f\d]{6}$/i.test(attrs.color||'')?attrs.color:'#242d2c';const originalColor=$('formatColor').value;let directionChanged=false;$('formatDirection').value=(owner.getAttributes(owner.isActive('heading')?'heading':'paragraph').textDirection)||'auto';$('formatDirection').onchange=()=>directionChanged=true;
 $('formatSize').oninput=()=>{$('fontSettingsError').textContent='';$('formatSize').removeAttribute('aria-invalid')};
 bindDialogForm($('fontSettingsForm'),()=>{
  if(editor!==owner||owner.isDestroyed||owner.state.doc!==doc||state.id!==workspace||state.active!==documentId||dialogVersion!==token||!$('dialog').open){if(dialogVersion===token&&$('dialog').open)$('fontSettingsError').textContent='The document changed. Reopen Font settings to continue.';return}
  const font=$('formatFont').value,size=$('formatSize').value,color=$('formatColor').value,direction=$('formatDirection').value;
  if($('formatSize').validity.badInput||(size&&(!Number.isFinite(Number(size))||Number(size)<8||Number(size)>72))){$('fontSettingsError').textContent='Use a font size between 8 and 72 points.';$('formatSize').setAttribute('aria-invalid','true');$('formatSize').focus();return}
  close();const chain=owner.chain().focus().setTextSelection(range);if(directionChanged)chain.updateAttributes('paragraph',{textDirection:direction}).updateAttributes('heading',{textDirection:direction});font?chain.setFontFamily(font):chain.unsetFontFamily();size?chain.setFontSize(Number(size)+'pt'):chain.unsetFontSize();if(color!==originalColor)chain.setColor(color);chain.run();
 });
}

function action(id,fn){$(id).onclick=fn}function close(){stopReading();cleanupDesignEditor();dialogVersion++;$('dialog').close()}
async function download(name,text,type){
 const authorizeDelivery=null;
 const owner=state,documentId=state.active,generation=dialogVersion,source=current(),content=editor.state.doc;
 const destination=$('dialog').open?$('dialogBody'):document.querySelector('main');
 const currentExport=()=>owner===state&&documentId===state.active&&!deviceEnding&&dialogVersion===generation&&
  current()===source&&editor.state.doc===content&&(destination!==$('dialogBody')||$('dialog').open);
 if(authorizeDelivery){
  try{await authorizeDelivery()}catch(error){if(currentExport())toast(error.message);return}
 }
 if(!currentExport())return;
 let panel=$('downloadResult');
 if(!panel){panel=document.createElement('div');panel.id='downloadResult'}
 if(panel.parentElement!==destination)destination.append(panel);
 panel.replaceChildren();
 const label=document.createElement('p'),link=document.createElement('a'),dismiss=document.createElement('button');
 label.setAttribute('role','status');
 label.textContent='Your file is ready. Save it before ending this session.';
 link.download=name;link.textContent='Save '+name;link.className='download-link';
 link.setAttribute('role','link');link.tabIndex=0;
 dismiss.textContent='Dismiss';dismiss.onclick=()=>panel.remove();
 panel.append(label,link);
 const file=new File([text],name,{type});
 const currentPanel=()=>link.isConnected&&currentExport();
 // Do not publish a reusable blob URL on the prepared panel.
 const deliver=exportDelivery(currentPanel,authorizeDelivery,message=>{if(link.isConnected)label.textContent=message});
 link.onclick=()=>deliver(()=>{
  const anchor=document.createElement('a'),url=URL.createObjectURL(file);
  anchor.href=url;anchor.download=name;
  try{anchor.click()}finally{setTimeout(()=>URL.revokeObjectURL(url),60000)}
 });
 link.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();link.click()}};
 offerExportCopy(panel,file,label,currentPanel,authorizeDelivery??undefined);
 if(navigator.canShare?.({files:[file]})){
  const share=document.createElement('button');
  share.textContent='Share / Save to Files';
  share.onclick=()=>deliver(()=>navigator.share({files:[file],title:name}),true);
  panel.append(share);
 }
 panel.append(dismiss);link.focus();
}

function filename(){return (current().title||'Untitled document').replace(/[^\p{L}\p{N} ._-]/gu,'').slice(0,100)||'Document'}
function plainDocumentText(){const notes=currentReferences().notes;return generateText(finalDocumentJSON(editor.getJSON()),editor.options.extensions)+(notes.length?'\n\nNotes\n'+notes.map(note=>note.number+'. '+note.text).join('\n'):'')}
function htmlDocument(final=false){const finalHTML=generateHTML(finalDocumentJSON(editor.getJSON()),editor.options.extensions);return exportHTMLDocument(final?finalHTML:editor.getHTML(),current().title,current().layout,finalHTML)}
function cleanHTML(html,options){return sanitizeImport(html,options)}
function cleanJSON(node,depth=0){if(depth>100||!node||typeof node!=='object'||typeof node.type!=='string')throw Error('Invalid document structure');let out={type:node.type};if(node.text!==undefined){if(typeof node.text!=='string')throw Error('Invalid text');out.text=node.text}if(node.attrs){out.attrs={...node.attrs};if(node.type==='image'&&!safeImage(node.attrs.src))throw Error('Only embedded raster images are supported');if(node.type==='link'&&!safeLink(node.attrs.href))throw Error('Invalid link');if(['tableCell','tableHeader'].includes(node.type)){out.attrs={colspan:Math.min(20,Math.max(1,Math.trunc(Number(node.attrs.colspan)||1))),rowspan:Math.min(100,Math.max(1,Math.trunc(Number(node.attrs.rowspan)||1)))}}if(node.type==='image')Object.assign(out.attrs,normalizeImageDesign(node.attrs));if(node.type==='table')out.attrs=normalizeTableDesign(node.attrs);if(['paragraph','heading'].includes(node.type)&&out.attrs?.paragraphChange)out.attrs.paragraphChange=paragraphChangeAttrs(out.attrs.paragraphChange);if(node.type==='formatChange')out.attrs=formatAttrs(node.attrs);if(node.type==='blockRevision'||node.type==='comment'||node.type==='commentAnchor'||node.type==='reviewChange')out.attrs=reviewAttrs(node.attrs);if(node.type==='columnSection')out.attrs=sectionAttrs(node.attrs);if(node.type==='designCanvas')out.attrs={scene:normalizeScene(node.attrs.scene)};if(node.type==='footnote')out.attrs={text:noteText(node.attrs?.text),number:1};if(node.type==='tableOfContents')out.attrs={title:String(node.attrs?.title||'Contents').slice(0,80),depth:tocDepth(node.attrs?.depth),startDepth:tocStart(node.attrs?.startDepth,node.attrs?.depth),entries:[]};if(node.type==='textStyle'){out.attrs={};if(fontFamily(node.attrs.fontFamily))out.attrs.fontFamily=fontFamily(node.attrs.fontFamily);if(/^(\d+(\.\d+)?)pt$/.test(node.attrs.fontSize||'')&&parseFloat(node.attrs.fontSize)>=8&&parseFloat(node.attrs.fontSize)<=72)out.attrs.fontSize=node.attrs.fontSize;if(/^#[a-f\d]{3,8}$/i.test(node.attrs.color||''))out.attrs.color=node.attrs.color}}if(node.content)out.content=node.content.map(n=>cleanJSON(n,depth+1));if(node.marks)out.marks=node.marks.map(n=>cleanJSON(n,depth+1));return out}
function importDoc(d){let content=cleanJSON(d.content);editor.schema.nodeFromJSON(content).check();let doc=blank(String(d.title||'Imported document').slice(0,160),content);doc.layout=normalizeLayout(d.layout);doc.wordGoal=normalizeWordGoal(d.wordGoal);doc.tags=(Array.isArray(d.tags)?d.tags:[]).map(tag=>String(tag).slice(0,30)).slice(0,10);doc.history=(Array.isArray(d.history)?d.history:[]).slice(-12).map(h=>{let content=cleanJSON(h.content);editor.schema.nodeFromJSON(content).check();return {content,title:String(h.title||doc.title).slice(0,160),at:Number.isFinite(h.at)?h.at:Date.now(),layout:normalizeLayout(h.layout||d.layout)}});return doc}
function writingExtensions(settings,template=false){return [RedactionBar,withReviewCodeBlocks(StarterKit).configure({link:{openOnClick:false,autolink:true,protocols:['http','https','mailto']}}),Image.configure({allowBase64:true}),...(template?[PageImagePlacement.configure({layout:()=>settings})]:[PageImagePlacement.configure({layout:()=>current().layout,onReady:controller=>{pageImageController=controller},onWrap:()=>livePages?.refresh(),onPositioned:()=>liveImageFlow?.refresh()}),LiveImageExclusions.configure({layout:()=>current().layout,position:()=>pageImageController?.place(),onReady:controller=>{liveImageFlow=controller},onLayout:()=>livePages?.refresh(),onWarning:message=>{if($('livePageNotice')){$('livePageNotice').hidden=false;$('livePageNotice').textContent=message}}})]),TextAlign.configure({types:['heading','paragraph']}),TableKit.configure({table:{resizable:false}}),TableDesign,TextStyle,Color,SafeFontFamily,FontSize,ParagraphDesign,PageBreak,BlockRevision,BoundaryReview.configure({onBlocked:toast}),TrackBlockChanges.configure({onBlocked:toast}),CommentMark,CommentAnchor,ChangeMark,FormatChangeMark,ParagraphFormatReview,TrackFormattingChanges,TrackTextChanges.configure({enabled:settings.trackChanges,author:settings.reviewAuthor}),ColumnSection,DesignCanvasNode.configure({onEdit:template?()=>toast("Design editing is available in documents."):showDesignCanvas}),Superscript,Subscript,TableOfContentsNode,FootnoteNode,ReferenceIndex,SearchHighlight,...(template?[]:[LivePagination.configure({enabled:()=>pagedEditing,layout:()=>current().layout,references:()=>currentReferences().notes,onReady:controller=>{livePages=controller},onStatus:status=>{screenZoom?.refresh();pageNavigation?.refresh();if($('editorViewState'))$('editorViewState').textContent=status.enabled?'Paged':'Continuous';if($('livePageNotice')){$('livePageNotice').hidden=!status.warning;$('livePageNotice').textContent=status.warning||''}}})]),FocusParagraph,Highlight.configure({multicolor:true}),Placeholder.configure({placeholder:'Start typing…'})]}
function mountEditor(){dismissReader();$('imageInput').onchange=$('imageInput').oncancel=null;if($('findbar')){$('findbar').hidden=true;$('selectionOnly').checked=false;$('selectionOnly').disabled=true}pageNavigation?.reset();if(editor)editor.destroy();editorDocId=state.active;editor=new Editor({element:$('editor'),extensions:writingExtensions(current().layout),content:current().content,editorProps:{attributes:{id:'document-content','aria-label':'Document content','aria-describedby':'writingHelp',role:'textbox','aria-multiline':'true'},handleDrop:dropImage,handleDOMEvents:{click(view,event){if(event.target.closest?.('[data-forge-comment-anchor]')){showReview();return true}const marker=event.target.closest?.('[data-forge-footnote]');if(marker){event.preventDefault();const note=currentReferences().notes[Number(marker.getAttribute('data-note-number'))-1];if(note)showFootnote(note.pos);return true}const toc=event.target.closest?.('[data-forge-toc]');if(toc){event.preventDefault();const anchor=event.target.closest?.('[data-toc-position]');if(anchor){const target=Number(anchor.getAttribute('data-toc-position'));if(view.state.doc.nodeAt(target)?.type.name==='heading')editor.chain().focus().setTextSelection(target+1).scrollIntoView().run()}else{const index=[...view.dom.querySelectorAll('[data-forge-toc]')].indexOf(toc);let count=0,position;view.state.doc.descendants((node,pos)=>{if(node.type.name==='tableOfContents'&&count++===index)position=pos});if(position!==undefined)showTOC(position)}return true}return false}},handlePaste(view,event){if(event.clipboardData?.files.length)return false;if(!event.clipboardData)return false;event.preventDefault();writingClipboard.handlePaste(event.clipboardData);return true}},onTransaction:({transaction})=>{if(transaction.storedMarksSet&&!transaction.docChanged)stats()},onUpdate:update,onSelectionUpdate:stats});}
function restoredExtras(data){
 const snippets=(data.snippets??[]).map(s=>({name:String(s.name||'Snippet').slice(0,80),text:String(s.text||'').slice(0,10000)}));
 const templates=(data.templates??[]).map(t=>{
  const {title,content,layout}=importDoc(t);
  return {title,content,layout};
 });
 return {snippets,templates};
}

let committingRestore=false;
const restoreBusy='Wait for the current restore to finish.';
async function restoreNotice(title,message){
 modal(title,'<p>'+esc(message)+'</p><p>Keep the original backup or recovery code. Check documents, PDF &amp; forms and Scan &amp; OCR before retrying to avoid duplicates. Closing without acknowledgment keeps this warning.</p><button class="primary" id="acknowledgeRestore">I understand the restore may be incomplete</button>');
 let acknowledged=false;
 action('acknowledgeRestore',()=>{acknowledged=true;close()});
 await new Promise(resolve=>$('dialog').addEventListener('close',resolve,{once:true}));
 return acknowledged;
}
async function reviewPreviousRestore(id,active){
 const message=interruptedRestore(localStorage,id);
 if(!message||!active())return false;
 if(await restoreNotice('Restore interrupted',message)&&active())clearRestore(localStorage,id);
 return true;
}
async function reportInterruptedRestore(){
 if(resumedCleanup)cleanupNotice(resumedCleanup==='finished'?'Interrupted workspace cleanup finished.':'Interrupted removal was cancelled. The previous workspace was kept.');
 if(!state)return;
 const id=state.id,active=workspaceGuard();
 try{
  if(!interruptedRestore(localStorage,id))return;
  await withRestoreLock(navigator.locks,id,()=>reviewPreviousRestore(id,active),()=>{if(active())toast('Another tab is restoring or reviewing this workspace.')});
 }catch{/* Blocked storage must not prevent opening existing work. */}
}

async function checkOCRDestination(id,ocr){
 if(!ocr)return;
 const drafts=ocrDraftStore();
 if(await drafts.get(id)||await drafts.getScan(id))throw Error('An OCR draft already exists. Use an empty workspace to keep both drafts.');
}

// Preflight is cancellable. Serialize only the commit window, keeping the
// workspace selected while its independent stores acknowledge their writes.
async function commitRestore(options){
 if(!options.valid())return;
 return withRestoreLock(navigator.locks,state.id,()=>commitLockedRestore(options),()=>{
  throw Error('Another tab is restoring or reviewing this workspace. Wait for it to finish.');
 });
}
async function commitLockedRestore({valid,records,ocr,incoming,replace=false,apply,complete}){
 if(committingRestore)throw Error(restoreBusy);
 if(!valid())return;
 if(toolsPending||hasToolDrafts(state.id))throw Error('Save pending PDF edits before restoring.');
 committingRestore=true;
 let progress,pausedWriter,detail='';
 try{
  if(await reviewPreviousRestore(state.id,workspaceGuard()))return;
  await flushDeviceSave();
  await flushRecovery();
  if(!valid())return;
  if(!deviceWriter||deviceError)throw Error(deviceError||'Device storage is unavailable.');
  await checkOCRDestination(state.id,ocr);
  if(!valid())return;
  if(!replace)checkRestoreCapacity(incoming,state);
  try{progress=beginRestore(localStorage,state.id)}
  catch{throw Error('Cannot record restore progress. Check browser storage and reopen this workspace before retrying.')}
  // openDoc and pagehide can both trigger recovery writes. Keep the last
  // acknowledged encrypted snapshot independent of partially merged stores.
  if(!replace&&recoveryWriter){
   pausedWriter=recoveryWriter;
   stopRecovery();
   recoveryStatus('Recovery paused during restore');
  }
  if(records.length){
   await toolStore().putMany(records);
   detail='PDFs saved. ';
   progress.savedPDFs();
  }
  if(!valid())throw Error('The original view changed. Check this workspace before retrying.');
  const next=apply();
  const currentOwner=workspaceGuard();
  detail+='Documents opened in this tab. Device save unconfirmed. ';
  openDoc(next);
  await flushDeviceSave();
  if(!currentOwner())return;
  if(!deviceWriter||deviceDirty||deviceError)throw Error(deviceError||'Check device storage before closing.');
  detail='Documents and any PDFs saved. ';
  if(ocr){
   detail+='OCR draft not confirmed. ';
   progress.savedDocuments();
   await restoreOCRBackup(ocrDraftStore(),state.id,ocr);
   if(!currentOwner())return;
  }
  detail='Data saved. ';
  progress.finish();
  if(pausedWriter){
   recoveryWriter=pausedWriter;
   scheduleRecovery();
  }
  complete();
 }catch(error){
  if(!progress)throw error;
  if(pausedWriter){
   recoveryStatus('Recovery locked — previous copy kept');
   detail+='Encrypted recovery is locked. The previous copy was kept. ';
  }
  if(await restoreNotice(replace?'Recovery incomplete':'Restore incomplete',detail+error.message)){
   try{progress.finish()}catch{/* A stale marker is safer than missing a warning. */}
  }
 }finally{committingRestore=false}
}

async function appendBackup(result,valid){
 const {workspace:data,pdfs,ocr}=result;
 if(!valid())return;
 checkRestoreCapacity(data,state);
 const docs=data.docs.map(importDoc),trash=(data.trash??[]).map(importDoc);
 const {snippets,templates}=restoredExtras(data);
 const sessionId=state.id,records=[];
 if(pdfs.length){
  const {loadPDF,normalizePDFState}=await import('./src/pdf-model.mjs');
  for(const item of pdfs){
   const pdf=await loadPDF(item.bytes);
   records.push({...item,id:uuid(),workspace:sessionId,state:normalizePDFState(item.state,pdf.getPageCount())});
  }
 }
 await commitRestore({valid,records,ocr,incoming:data,apply(){
  checkRestoreCapacity(data,state);
  state.docs.push(...docs);
  state.trash.push(...trash);
  state.snippets=[...(state.snippets??[]),...snippets];
  state.templates=[...(state.templates??[]),...templates];
  return docs[0].id;
 },complete(){
  toast('Complete backup restored: '+docs.length+' documents and '+records.length+' PDFs.');
 }});
}

function cleanupNotice(message,blocked=false){
 const notice=document.createElement(blocked?'dialog':'p');
 notice.id='cleanupNotice';
 notice.setAttribute('role',blocked?'alertdialog':'status');
 notice.setAttribute('aria-label','Workspace cleanup');
 notice.textContent=message+' Encrypted recovery copies are unchanged.';
 if(!blocked){
  ($('workspaceHome').querySelector('.home-main')||document.querySelector('main')).prepend(notice);
  const dismiss=document.createElement('button');
  dismiss.textContent='Dismiss';dismiss.onclick=()=>notice.remove();notice.append(' ',dismiss);
  return;
 }
 const retry=document.createElement('button');
 retry.textContent='Reload and retry cleanup';retry.onclick=()=>location.reload();
 notice.addEventListener('cancel',event=>event.preventDefault());
 notice.append(' ',retry);document.body.append(notice);notice.showModal();
}
let resumedCleanup;
async function start(){let record=null;
 let raw=null;
 try{raw=sessionStorage.getItem(KEY);state=raw?JSON.parse(raw):null}catch{}
 // Start the full ownership check while IndexedDB reads an existing tab.
 const probe=id=>{
  let collision=false;
  const token=uuid();
  channel=navigationChannel('document-studio-tabs-v1');
  channel.onmessage=e=>{if(e.data.kind==='owned'&&e.data.token===token)collision=true};
  channel.postMessage({kind:'probe',id,token});
  return {id,done:new Promise(r=>setTimeout(r,250)),claimed:()=>collision};
 };
 let pending='BroadcastChannel'in window&&state?.id?probe(state.id):null;
 const pointer=isDevicePointer(state);
 try{
  deviceDatabase=deviceStore();
  try{resumedCleanup=await deviceDatabase.removal.resume(navigator.locks)}
  catch(error){
   // If IndexedDB itself is unavailable, retain the normal session-only fallback.
   if(await deviceDatabase.removal.pending()){
    cleanupNotice('Workspace cleanup is incomplete. Close other tabs and retry before sharing this browser.',true);
    return;
   }
   throw error;
  }
  record=state?.id?await deviceDatabase.get(state.id):await deviceDatabase.latest();if(record?.ended){state=null;record=null}else if(record?.state&&(isDevicePointer(state)||!state||(record.state.modifiedAt||0)>(state.modifiedAt||0)))state=record.state;if(isDevicePointer(state)){state=null;toast('The saved workspace is unavailable. Import an exported backup to restore it.')}}catch{if(isDevicePointer(state))state=null;deviceError='Device storage is unavailable. Export a backup before closing.'}try{state??=fresh();if(!Array.isArray(state.docs)||!state.id)throw Error();if(!Array.isArray(state.trash))state.trash=[]}catch{state=fresh();record=null;toast('A new workspace was started. Import an exported backup to restore documents.')}
// A duplicated tab can inherit sessionStorage. Give it an empty workspace when its source tab is alive.
if('BroadcastChannel'in window){
 if(pending?.id!==state.id){channel?.close();pending=probe(state.id)}
 await pending.done;
 if(pending.claimed()){state=fresh();record=null}
 channel.onmessage=e=>{if(e.data.kind==='probe'&&e.data.id===state.id)channel.postMessage({kind:'owned',token:e.data.token})};
}
// Reopening an acknowledged device snapshot does not create a new revision.
// Session-only edits and repaired or new workspaces still need a durable write.
// A normal reload also has a full tab copy. Equal timestamps alone
// cannot prove that the latest tab edit reached IndexedDB.
let matchedTab=false;
if(raw&&!pointer&&record?.state&&record.state!==state&&record.state.id===state.id&&
   record.state.modifiedAt===state.modifiedAt&&current()){
 try{matchedTab=JSON.stringify(record.state)===raw}catch{}
}
raw=null;
const fromDevice=(matchedTab||record?.state===state)&&!!current()&&!!deviceDatabase;
if(fromDevice&&pointer)tabCache.reduced=true;
if(!deviceError)deviceWriter=new DeviceWriter(deviceDatabase,record?.revision||0);
if(!state.docs.length){let d=blank();state.docs.push(d);state.active=d.id}if(!current())state.active=state.docs[0].id;
mountEditor();
screenZoom??=new EditorZoom({page:$('page'),workspace:document.querySelector('.workspace'),input:$('zoom'),label:$('zoomLabel'),button:$('fitWidth'),onChange:()=>{pageNavigation?.refresh();menus.refresh()}});
pageNavigation??=new PageNavigation({root:$('page'),workspace:document.querySelector('.workspace'),button:$('pageNavigator'),onNavigate:navigateEditingPage,onChange:()=>menus.refresh()});
$('title').value=current().title;$('title').disabled=false;layout();stats();renderList();if(matchedTab)renderSaveStatus();else if(fromDevice)cacheTab();else save();if(state.recoveryId)recoveryStatus('Recovery locked — unlock to resume');setInterval(checkpoint,60000);
function allowCodeBlock(){const range=editor.state.selection;let conflict=false;editor.state.doc.descendants((node,pos)=>{if(!node.isTextblock)return;if(pos>range.to||pos+node.nodeSize<range.from)return false;if(node.attrs.paragraphChange)conflict=true;node.descendants(child=>{if(child.marks?.some(mark=>mark.type.name==='formatChange'))conflict=true});return false});if(conflict)toast('Accept or reject formatting changes in these paragraphs before converting to a code block.');return !conflict}
for(let b of document.querySelectorAll('[data-command]')){b.onmousedown=e=>e.preventDefault();b.onclick=()=>{let c=editor.chain().focus(),name=b.dataset.command;if(name==='codeBlock'&&!allowCodeBlock())return;let map={codeBlock:'toggleCodeBlock',undo:'undo',redo:'redo',bold:'toggleBold',italic:'toggleItalic',underline:'toggleUnderline',strike:'toggleStrike',highlight:'toggleHighlight',superscript:'toggleSuperscript',subscript:'toggleSubscript',bulletList:'toggleBulletList',orderedList:'toggleOrderedList'};c[map[name]]().run();stats()}}
$('title').oninput=update;$('search').oninput=renderList;try{const prefs=JSON.parse(localStorage.getItem('slate-forge.library-view')||'{}');for(const [id,key]of [['librarySort','sort'],['libraryScope','scope']])if([...$(id).options].some(option=>option.value===prefs[key]))$(id).value=prefs[key]}catch{}for(const id of ['librarySort','libraryScope'])$(id).onchange=()=>{try{localStorage.setItem('slate-forge.library-view',JSON.stringify({sort:$('librarySort').value,scope:$('libraryScope').value}))}catch{}renderList()};$('block').onchange=e=>{if(e.target.value==='code'&&!allowCodeBlock()){stats();return}let c=editor.chain().focus();e.target.value==='code'?c.setCodeBlock().run():e.target.value==='p'?c.setParagraph().run():c.setHeading({level:Number(e.target.value.slice(1))}).run()};for(const button of document.querySelectorAll('[data-align]')){button.onmousedown=event=>{if(event.button===0)event.preventDefault()};button.onclick=()=>{if(!editor.isActive('codeBlock'))editor.chain().focus().setTextAlign(button.dataset.align).run()}}$('textColor').oninput=e=>editor.chain().focus().setColor(e.target.value).run();$('automaticTextColor').onmousedown=event=>{if(event.button===0)event.preventDefault()};action('automaticTextColor',()=>{if(!editor.isActive('codeBlock')&&hasTextColor(editor))editor.chain().focus().unsetColor().run()});
action('pageNavigator',showGoToPage);
action('fitWidth',()=>screenZoom?.toggleFit());
$('zoomOptions').onclick=event=>{
 const button=event.target.closest('button');if(!button)return;
 if(button.hasAttribute('data-fit'))screenZoom.setFit();
 else if(Number(button.dataset.step))screenZoom.step(Number(button.dataset.step));
 else screenZoom.setManual(100);
};
$('zoomOptions').addEventListener('toggle',event=>{
 if(event.newState==='open')$('zoomOptions').querySelector('button:enabled').focus();
});
action('editorViewState',()=>runMenuAction(pagedEditing?'continuousEditing':'pagedEditing'));
action('libraryNew',()=>{if($('workspaceHome')?.open)workspaceHome.close();sidebar.closeMobile();$('new').click()});
action('pdfTools',()=>showDocumentTool('pdf'));action('ocrTools',()=>showDocumentTool('ocr'));action('productivity',showProductivity);action('reviewTools',showReview);action('new',showTemplates);action('designCanvas',()=>{if(editor.state.selection.node?.type.name==='designCanvas')showDesignCanvas(editor.state.selection.from);else insertDesignCanvas()});action('writingTools',showWritingTools);
action('link',()=>{
 const owner=editor,doc=owner.state.doc,workspace=state.id,documentId=state.active,target=linkTarget(doc,owner.state.selection,owner.schema.marks.link);
 modal(target.editing?'Edit link':'Add a link','<form id="linkForm" novalidate><label for="url">Web or email address</label><input id="url" type="url" aria-describedby="linkError" placeholder="https://example.com"><p id="linkError" class="dialog-field-status" role="status"></p><button type="submit" class="primary" id="applyLink">Apply link</button><button type="button" id="removeLink">Remove link</button></form>');const token=dialogVersion;$('url').value=target.href;$('removeLink').disabled=!target.canRemove;
 const valid=()=>{if(editor===owner&&!owner.isDestroyed&&editor.state.doc===doc&&state.id===workspace&&state.active===documentId&&dialogVersion===token&&$('dialog').open)return true;toast('The document changed. Reopen Link to continue.');return false};
 bindDialogForm($('linkForm'),()=>{if(!valid())return;const href=$('url').value.trim();if(!/^(https?:\/\/|mailto:)/i.test(href)||!safeLink(href)){$('linkError').textContent='Enter a complete web address or a mailto: email address.';$('url').setAttribute('aria-invalid','true');$('url').focus();return}close();const chain=owner.chain().focus().setTextSelection({from:target.from,to:target.to});if(target.from===target.to)chain.insertContent({type:'text',text:href,marks:[{type:'link',attrs:{href}}]}).run();else chain.setLink({href}).run()});
 $('url').oninput=()=>{$('linkError').textContent='';$('url').removeAttribute('aria-invalid')};action('removeLink',()=>{if(!target.canRemove||!valid())return;close();owner.chain().focus().setTextSelection({from:target.from,to:target.to}).unsetLink().run()});$('url').focus();$('url').select();
});
action('insert',()=>{modal('Insert into document','<button class="wide" id="insertDesignCanvas">Design canvas · Text boxes and shapes</button><button class="wide" id="insertTOC">Table of contents</button><button class="wide" id="insertFootnote">Footnote</button><button class="wide" id="insertSymbol">Symbols and date</button><button class="wide" id="image">Image from device</button><button class="wide" id="table">Table · 3 × 3</button><button class="wide" id="quote">Quotation</button><button class="wide" id="rule">Divider</button><button class="wide" id="pageBreak">Page break</button><button class="wide" id="row">Add table row</button><button class="wide" id="column">Add table column</button><button class="wide danger" id="removeTable">Delete selected table</button>');action('insertDesignCanvas',()=>{const range={...selection};close();insertDesignCanvas(range)});action('insertTOC',()=>showTOC());action('insertFootnote',()=>showFootnote());action('insertSymbol',showSymbols);action('pageBreak',()=>{close();editor.chain().focus().setTextSelection(selection).insertContent({type:'pageBreak'}).run()});action('image',()=>{close();chooseImage()});for(let [id,command]of [['table','insertTable'],['quote','toggleBlockquote'],['rule','setHorizontalRule'],['row','addRowAfter'],['column','addColumnAfter'],['removeTable','deleteTable']])action(id,()=>{close();let c=editor.chain().focus().setTextSelection(selection);let result=id==='table'?c.insertTable({rows:3,cols:3,withHeaderRow:true}).run():c[command]().run();if(!result)toast('Place the cursor inside a table first.')})});
action('layout',()=>showPanel('page'));action('paragraph',()=>showPanel('paragraph'));wireWorkspace();
action('export',()=>{if(templateMode)return;checkpoint();let hasDesigns=false,hasTextRevisions=false,hasStructuralRevisions=false,hasSequentialFlow=false,hasNestedPages=false;const nestedReview=needsReviewTree(editor.getJSON()),completeReview=hasOdtReviewHistory(editor.getJSON());editor.state.doc.descendants(node=>{if(node.type.name==='designCanvas')hasDesigns=true;if(node.type.name==='columnSection'&&node.content.content.some(child=>child.type.name==='columnSection'))hasNestedPages=true;if(node.type.name==='columnSection'&&node.attrs.columnFlow==='sequential')hasSequentialFlow=true;if(node.type.name==='blockRevision'||node.attrs.rowChange||node.attrs.paragraphBoundaryChange)hasStructuralRevisions=true;if(node.marks.some(mark=>mark.type.name==='reviewChange'))hasTextRevisions=true});modal('Export document',`<p>Your document saves automatically in this browser. Export a separate copy to share it or open it on another device.</p>${nestedReview?'<p>DOCX retains the full nested review snapshot for Slate Forge. Word shows the outer review layer with child decisions applied. The snapshot includes retained and deleted content; native/image-only canvas options retain image previews in that snapshot. A file changed in another editor imports its current Word content.</p>':''}${hasDesigns?'<label class="check"><input id="docxEditableDesigns" type="checkbox" checked> Keep design canvases editable in Slate Forge</label><p>Includes hidden layers and uncropped embedded images. Turn this off for an image-only DOCX copy. Other word processors display design previews unless native Word objects are selected below.</p>':''}${hasDesigns?'<label class="check"><input id="docxNativeDesigns" type="checkbox"> Export canvas objects as native editable Word shapes and text boxes</label><p>Native export omits hidden objects and the original Slate Forge canvas data. Native mode takes precedence over original-canvas embedding. Word controls text layout. Supported native objects can reopen as a canvas, but keep an HTML or workspace backup for exact canvas reopening. Pressure strokes use editable filled outlines. Supported translucent text and grouped layers remain editable. WebP pictures and unsupported effects require preview-image export. Locking is not transferred.</p>':''}<button class="wide" id="docxExport" ${hasSequentialFlow?'disabled':''}>Word document · DOCX<small>Common formatting, tables, images, and page settings.</small></button>${hasNestedPages?'<p>Supported nested sections export as flat Word sections. Keep HTML or a workspace backup to retain their nesting. Compatible continuous columns support vertical cell merges and full-width headings across two or three table cells, each followed by a data row, and a single two-cell span in a three-cell grid, on either side in any non-final row, with a data row below, direct paragraph keep and page-break settings, plain footnotes, and rectangular inline PNG/JPEG pictures at 15–99% column width with left, center or right alignment, or at full column width with left alignment. New-page nested scopes can clear headers or footers and show or hide page numbers, restoring the parent afterward. Nested new-page scopes can also change page-number style and restore the parent’s style. Direct nested new-page restarts export to Word and ODT. Keep HTML or a workspace backup for original scopes.</p>':''}${hasSequentialFlow?'<p>Sequential column flow uses ODT or editable HTML. DOCX cannot retain this mode through the tested editor exchange.</p>':''}${hasTextRevisions||hasStructuralRevisions?'<p>ODT retains supported inline insertion/deletion suggestions, whole-paragraph changes, whole-list and whole-table changes, and supported tracked paragraph splits/joins. A single plain middle-item replacement in a standalone bulleted list or a plain replacement in one cell of a standalone unmerged table reopens as text suggestions. Comments attached only to deleted text are omitted. Keep HTML or a workspace backup for the complete review history. Whole-paragraph review requires top-level paragraphs/headings; paired changes need an unchanged paragraph anchor. Whole-list/table changes need unchanged paragraph anchors. Tracked splits/joins need adjacent top-level paragraphs with matching design. Use retained review history below for nested, object, row and formatting histories, or decide those changes before native ODT export.</p>':''}${hasDesigns?'<p>ODT shows canvas previews in other editors. Enable original-canvas retention below to reopen unchanged previews as editable canvases in Slate Forge. Includes hidden layers and uncropped embedded images. External edits or removed metadata keep the current preview as an image.</p><label class="check"><input id="odtEditableDesigns" type="checkbox" checked> Retain original canvases in ODT</label><p>Turn this off for an image-only ODT copy. Native ODF mode below takes precedence over original-canvas retention.</p><label class="check"><input id="odtNativeDesigns" type="checkbox"> Export native editable ODF shapes and text boxes</label><p>Supports bounded rotations and X skews on basic shapes and static PNG/JPEG/GIF/WebP pictures, rotated uniform text boxes, and rigidly transformed lines, arrows and straight-segment drawing paths. Skewed strokes become editable filled outlines. Pressure strokes become editable filled outlines. Rotated and reflected bordered contours retain editable paths and constant-width borders. Preserves up to eight levels of adjacent opaque groups containing supported shapes, uniform text, static PNG/JPEG/GIF/WebP pictures and bounded paths. Group transforms/effects and mirrored/skewed text require preview export. Omits hidden objects, locking and original canvas data. These static pictures retain editable crop, horizontal/vertical flips and opacity. Their whole image files, including cropped-out pixels and embedded metadata, are included. WebP pixels are embedded as PNG to preserve editable crop across editors. Animated GIF/WebP and WebP orientation/color metadata require preview export. A flattened preview copy excludes original picture files when original-canvas retention is off. Sheared bordered contours, unrepresentable short/edge-positioned lines, mirrored/skewed text, transformed picture frames thinner than 2 canvas units or 0.35 mm at the exported page scale, other picture formats and unsupported transforms require preview export. Objects must fit the canvas before and after transformation. Edited curves or custom arrowheads require a compatible editor. Other editors control text layout; keep an HTML or workspace backup.</p>':''}${completeReview?'<label class="check"><input id="odtRetainReview" type="checkbox"> Retain complete review history for Slate Forge</label><p>Includes deleted content, comments, earlier formatting and original embedded images. Editable canvas retention also includes hidden layers. Other editors show an editable accepted document. Native/image-only canvas choices retain image previews in this history. Editing the ODT elsewhere reopens its current native content instead of the stored history. Use an editable redacted copy for sharing without this retained data.</p>':''}<button class="wide" id="odtExport">OpenDocument · ODT<small>Text, tables, comments, text suggestions, canvas previews and supported column sections.</small></button><button class="wide" id="htmlExport">HTML document<small>Editable in this app; preserves formatting and embedded images.</small></button><button class="wide" id="txtExport">Plain text<small>Universal text, without formatting.</small></button><button class="wide" id="editableRedactExportCopy">Editable redacted copy<small>Remove selected text or objects while retaining editable content.</small></button><button class="wide" id="redactExportCopy">Redact & share PDF<small>Remove marked page pixels from a separate image-only PDF.</small></button><label>Redact a PDF or image<input id="redactFile" type="file" accept="application/pdf,image/png,image/jpeg,image/webp,image/gif"></label><button class="wide" id="print">Print / Save as PDF<small>Uses your browser’s print dialog.</small></button><button class="wide" id="history">Version history</button><button class="wide" id="duplicate">Duplicate document</button><button class="wide danger" id="delete">Delete document</button>`);action('docxExport',saveWord);action('odtExport',async()=>{const valid=workspaceGuard(),token=dialogVersion,d=current(),content=editor.getJSON(),settings={...d.layout},title=d.title,name=filename(),button=$('odtExport'),editableDesigns=$('odtEditableDesigns')?.checked===true,nativeDesigns=$('odtNativeDesigns')?.checked===true,retainReviewHistory=$('odtRetainReview')?.checked===true,reviewHTML=editor.getHTML();button.disabled=true;try{const snapshotPreviews=retainReviewHistory&&(nativeDesigns||!editableDesigns),images=await prepareImages(content,{nativeDesigns:nativeDesigns&&!snapshotPreviews});if(nativeDesigns)await prepareOdtNativePictures(retainReviewHistory?finalDocumentJSON(content):content,images);const bytes=exportODT(content,settings,title,images,{editableDesigns,nativeDesigns,retainReviewHistory,reviewHTML});if(button.isConnected&&valid()&&token===dialogVersion&&current()===d)download(name+'.odt',bytes,'application/vnd.oasis.opendocument.text')}catch(error){if(valid()&&token===dialogVersion)toast('Could not export ODT: '+error.message)}finally{if(button.isConnected)button.disabled=false}});action('htmlExport',()=>download(filename()+'.html',htmlDocument(),'text/html'));action('txtExport',()=>download(filename()+'.txt',plainDocumentText(),'text/plain'));action('print',showPagePreview);action('redactExportCopy',()=>showRedaction());action('editableRedactExportCopy',()=>showEditableRedaction());$('redactFile').onchange=event=>{const file=event.target.files[0];if(file)showRedaction('file',file)};action('duplicate',()=>{let d=current();close();if(!add(d.title+' (copy)',d.content))return;current().layout={...d.layout};current().wordGoal=normalizeWordGoal(d.wordGoal);layout();stats();save()});action('delete',()=>{modal('Delete this document?',`<p>You can restore this document from Recently deleted until you end this session.</p><button class="primary" id="confirmDelete">Move to Recently deleted</button>`);action('confirmDelete',()=>{if(state.trash.length>=MAX_TRASH){toast('Recently deleted holds up to '+MAX_TRASH+' documents. Restore a deleted document or use another workspace before deleting this one.');return}let id=state.active;state.trash.push({...current(),deletedAt:Date.now()});state.docs=state.docs.filter(d=>d.id!==id);if(!state.docs.length)state.docs.push(blank());state.active=state.docs[0].id;close();openDoc(state.active)})});action('history',showHistory)});
action('trash',showTrash);action('storageExport',()=>$('backup').click());
action('backup',async()=>{
 const valid=workspaceGuard(),id=state.id;
 if(!valid()||templateMode)return;
 try{
  if(toolsPending)throw Error('A PDF edit is still processing. Wait for it to finish, then export the complete backup.');
  checkpoint();
  const snapshot=structuredClone(state),pdfs=await toolStore().list(id,{includeDrafts:true});
  if(!valid())return;
  const ocr=await collectOCRBackup(ocrDraftStore(),id);
  if(valid())download('Slate-Forge-workspace.zip',createWorkspaceBackup(snapshot,pdfs,ocr),'application/zip');
 }catch(error){
  if(!valid())return;
  modal('Backup needs attention','<p>Complete backup could not be created: '+esc(error.message)+'</p><p>You can still export a text-only JSON copy. It excludes PDFs and OCR drafts.</p><button id="emergencyTextBackup" class="primary">Export text-only backup</button>');
  const token=dialogVersion;
  action('emergencyTextBackup',()=>{
   if(!valid()||token!==dialogVersion)return;
   const {docs,trash,snippets,templates}=state;
   download('Slate-Forge-text-backup.json',JSON.stringify({format:'document-studio-backup',version:1,docs,trash,snippets,templates}),'application/json');
  });
 }
});

action('import',()=>{if(templateMode)return;modal('Open a document',`<p>Choose or drop one ODT, DOCX, PDF, HTML, text file, or a workspace ZIP, encrypted .sfbackup, or legacy JSON backup.</p><label for="nativeFileInput">Choose a file · PDF 40 MB, DOCX/HTML 20 MB, ODT/text 5 MB, JSON 50 MB, ZIP 120 MB</label><input type="file" id="nativeFileInput" accept=".odt,.docx,.pdf,.html,.htm,.txt,.json,.zip,.sfbackup"><p>DOCX import keeps supported document content; complex page layouts and tracked changes can change.</p>`);
 const input=$('nativeFileInput'),owner=state,version=dialogVersion;
 function openSelected(files){
  if(!files?.length||!input.isConnected||!$('dialog').open||version!==dialogVersion||state!==owner||deviceEnding||templateMode)return;
  const file=files[0];
  if(files.length!==1||!/\.(docx|odt|pdf|html?|txt|zip|json|sfbackup)$/i.test(file.name)){
   input.setCustomValidity('Choose one supported file.');input.reportValidity();return;
  }
  input.setCustomValidity('');
  close();
  if(/\.pdf$/i.test(file.name))consumeLaunchFiles({files:[{getFile:()=>file}]},f=>showDocumentTool('pdf',f),toast,()=>state===owner&&!deviceEnding&&!templateMode);
  else importFile(file);
 }
 input.onchange=()=>openSelected(input.files);
 // Limit drops to the picker. Do not intercept editor selection or image drags.
 const dropzone=document.createElement('div');
 input.before(dropzone);
 dropzone.append(input.labels[0],input);
 dropzone.ondragover=event=>{if(event.dataTransfer?.types.includes('Files'))event.preventDefault()};
 dropzone.ondrop=event=>{event.preventDefault();openSelected(event.dataTransfer?.files)};
});$('fileInput').onchange=e=>{let file=e.target.files[0];e.target.value='';if(file)importFile(file)};
async function importFile(file){const active=workspaceGuard(),valid=()=>active()&&!templateMode;if(!valid())return;if(/\.sfbackup$/i.test(file.name)){if(file.size>120000053){toast('Encrypted backup exceeds 120 MB.');return}modal('Unlock workspace backup','<p>Enter the password used when exporting this backup. Restored content will save in ordinary device storage.</p><label>Password<input id="unlockBackupPassword" type="password" autocomplete="current-password" maxlength="1024"></label><button id="unlockBackup" class="primary">Unlock and restore</button><p id="unlockBackupStatus" role="status"></p>');const token=dialogVersion;action('unlockBackup',async()=>{const button=$('unlockBackup'),status=$('unlockBackupStatus'),password=$('unlockBackupPassword').value;button.disabled=true;status.textContent='Unlocking…';try{const bytes=await decryptBackup(new Uint8Array(await file.arrayBuffer()),password);if(token!==dialogVersion||!valid())return;$('unlockBackupPassword').value='';close();await importFile(new File([bytes],'Restored-workspace.zip',{type:'application/zip'}))}catch(error){if(status.isConnected)status.textContent=error.message}finally{if(button.isConnected)button.disabled=false}});return}if(file.size>(/\.zip$/i.test(file.name)?120000000:/\.json$/i.test(file.name)?50000000:/\.html?$/i.test(file.name)?20000000:/\.docx$/i.test(file.name)?DOCX_INPUT_LIMIT:5000000)){toast('Choose DOCX/HTML under 20 MB, ODT/text under 5 MB, JSON under 50 MB, or ZIP under 120 MB.');return}try{if(/\.odt$/i.test(file.name)){const result=importODTDocument(new Uint8Array(await file.arrayBuffer()));if(!valid())return;if(!add(file.name.replace(/\.odt$/i,''),odtEditorContent(result,editor.schema,cleanHTML,document)))return;current().layout=result.layout;layout();save();toast('ODT opened with supported formatting and page design. '+(result.warnings.join(' ')||'Complex layout and review metadata may change.'));return}if(/\.docx$/i.test(file.name)){const result=await importDOCX(new Uint8Array(await file.arrayBuffer()));if(!valid())return;if(!add(file.name.replace(/\.docx$/i,''),cleanHTML(result.html)))return;current().layout=result.layout;layout();save();toast('DOCX opened with supported formatting and text revisions. '+(result.warnings.join(' ')||'Complex layout and comments may change.'));return}
 if(/\.zip$/i.test(file.name)){
  const bytes=await file.arrayBuffer();
  if(valid())await appendBackup(readWorkspaceBackup(new Uint8Array(bytes)),valid);
  return;
 }
 let text=await file.text();
 if(!valid())return;
 if(/\.json$/i.test(file.name)){
  const data=JSON.parse(text);
  if(data.format!=='document-studio-backup'||data.version!==1)throw Error('Invalid backup');
  await appendBackup({workspace:data,pdfs:[],ocr:null},valid);
  return;
 }else if(/\.html?$/i.test(file.name)){let imported=readHTMLDocument(text,cleanHTML);if(!add(imported.title||file.name,imported.content))return;current().layout=imported.layout;layout();save()}else if(/\.txt$/i.test(file.name)){
  const title=file.name.replace(/\.txt$/i,'')||'Untitled document';
  const content=text.split(/\r\n?|\n/).map(t=>({type:'paragraph',...(t?{content:[{type:'text',text:t}]}:{})}));
  if(!add(title,{type:'doc',content}))return;
 }else throw Error('Unsupported format');toast('File opened in this session.')}catch(error){if(valid())toast('Could not open file: '+error.message)}};
action('end',()=>{modal('End this session?',`<p>Export your documents or a session backup first. Ending removes this workspace from the tab and ordinary device storage. Its encrypted recovery copy remains locked, if enabled.</p><button class="wide" id="backupBeforeEnd">Export session backup</button><button class="wide danger" id="confirmEnd">End session and clear documents</button>`);action('backupBeforeEnd',()=>$('backup').click());action('confirmEnd',async()=>{const token=dialogVersion;try{await flushRecovery();if(token!==dialogVersion||!$('dialog').open)return}catch{if(token!==dialogVersion||!$('dialog').open)return;modal('Latest recovery save failed','<p>Export a backup before ending if you need your latest changes. The last successful recovery copy will remain locked.</p><button id="saveBeforeEnd" class="wide">Export backup</button><button id="forceEnd" class="wide danger">End without saving latest changes</button>');action('saveBeforeEnd',()=>$('backup').click());action('forceEnd',endSessionNow);return}endSessionNow()})});
action('privacy',()=>modal('About your workspace',`<p>This app has no user accounts or cloud document storage. Random workspace tokens organize browser-local files; they are not logins or hardware identifiers. There is no cross-device sync. Documents, trash and history save automatically in this browser profile and reopen after closing. Ordinary device copies are not code-protected. Anyone using this browser profile can open saved work.</p><p>Separate live tabs use separate workspaces. This is workspace separation, not user authentication. On shared devices, use End session before handing over the browser: it removes this workspace’s ordinary device copy and tab contents.</p><p>Optional encrypted recovery is separate and requires its code. End session leaves that copy locked. Keep codes private. Appearance preferences are saved separately and remain after ending.</p><p>Browser clearing or storage limits can remove local work. Keep exported backups. Downloaded files remain after End session.</p>`));
if('launchQueue'in window)window.launchQueue.setConsumer(params=>{if(deviceEnding){toast('Finish workspace cleanup before opening a file.');return}if(templateMode){toast('Finish editing the template before opening a file.');return}workspaceHome?.close();const id=state.id;return consumeLaunchFiles(params,file=>/\.pdf$/i.test(file.name)?showDocumentTool('pdf',file):importFile(file),toast,()=>state.id===id)});wireDeviceFeatures();handleShortcut();action('focus',toggleFocus);action('closeDialog',close);$('dialog').addEventListener('close',()=>{if(!$('dialog').open){stopReading();cleanupDesignEditor()}});$('dialog').addEventListener('click',e=>{if(e.target===$('dialog'))close()});addEventListener('resize',layout);addEventListener('beforeunload',e=>{if(dirty||deviceDirty||deviceError||recoveryDirty||toolsPending||toolsError){e.preventDefault();e.returnValue=''}});document.addEventListener('keydown',e=>{if(closeInspectorOnEscape(e,{open:!$('inspector').hidden,dialogOpen:!!document.querySelector('dialog[open]'),onClose:closeInspector}))return;if(exitFocusOnEscape(e,{focused:document.body.classList.contains('focus'),dialogOpen:!!document.querySelector('dialog[open]'),onExit:()=>toggleFocus(false)}))return;if(e.defaultPrevented)return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='p'&&!document.querySelector('dialog[open]')){e.preventDefault();showPagePreview()}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!document.querySelector('dialog[open]')){e.preventDefault();showCommands()}if((e.ctrlKey||e.metaKey)&&e.key==='f'&&!document.querySelector('dialog[open]')){e.preventDefault();showFind()}if((e.ctrlKey||e.metaKey)&&e.key==='s'){e.preventDefault();saveWorkspaceNow()}if(e.key==='Escape'&&!document.querySelector('dialog[open]')){if(document.body.classList.contains('show-library'))sidebar.closeMobile(true)}});}
async function endSessionNow(){
 if(deviceEnding)return;
 const dialog=$('dialog'),hold=e=>e.preventDefault();
 dialog.inert=true;dialog.addEventListener('cancel',hold);
 try{
  const valid=workspaceGuard();
  await withRestoreLock(navigator.locks,state.id,()=>valid()&&removeCurrentWorkspace(),()=>{
   toast('Another tab is restoring this workspace. Wait for it to finish.');
  });
 }finally{dialog.inert=false;dialog.removeEventListener('cancel',hold)}
}
async function removeCurrentWorkspace(){if(committingRestore){toast(restoreBusy);return}if(templateMode)return;dismissReader();if(deviceEnding)return;clearTimeout(deviceTimer);deviceEnding=true;workspaceEpoch++;
 const owner=state,writer=deviceWriter;
 const report=message=>{
  deviceEnding=false;deviceError=message;renderSaveStatus();
  if(!$('dialog').open){toast(message);return}
  let status=$('endSessionStatus');
  if(!status){
   status=document.createElement('p');status.id='endSessionStatus';status.setAttribute('role','alert');
   $('dialogBody').append(status);
  }
  status.textContent=message;
 };
 try{
  if(!writer)throw Error('Device storage is unavailable.');
  if(!navigator.locks)return report('Close other tabs and use a secure browser with Web Locks to remove this workspace. Nothing was removed.');
  await writer.tail.catch(()=>{});
  const record=await deviceDatabase.get(owner.id);
  if(state!==owner||deviceWriter!==writer||record?.ended||(record?.revision??0)!==writer.revision){
   return report('Workspace changed. Nothing was removed. Export your changes, then reload and review the current copy.');
  }
  const result=await deviceDatabase.removal.remove(navigator.locks,owner.id,writer.revision,
   ()=>state===owner&&deviceWriter===writer&&deviceEnding);
  if(result==='cancelled')return report('Removal cancelled. Nothing was removed. Export your changes and reload to check the saved copy.');
  writer.ended=true;
  stopRecovery();forgetToolDrafts(owner.id);
  deviceDirty=false;deviceError='';dirty=false;
  try{
   // Keep a pointer to the ended ID during retry, never the old plaintext
   // or a different workspace selected by recency.
   if(result==='incomplete')sessionStorage.setItem(KEY,JSON.stringify({format:'slate-forge-device-pointer',version:1,id:owner.id}));
   else sessionStorage.removeItem(KEY);
  }catch{
   cleanupNotice('Device documents were removed. Tab cleanup failed. Close this tab before sharing this browser.',true);
   return;
  }
  if(result==='incomplete'){
   cleanupNotice('Device documents were removed but PDF or scan cleanup is incomplete. Close other tabs and retry before sharing this browser.',true);
   return;
  }
 }catch{
  return report('Could not confirm complete removal. Reload to check cleanup before sharing this browser.');
 }
 clearSessionUI();$('search').value='';editor.destroy();editor=null;state=fresh();deviceWriter=new DeviceWriter(deviceDatabase);deviceEnding=false;deviceDirty=false;deviceError='';toolsError='';let d=blank();state.docs=[d];state.active=d.id;close();loading=true;mountEditor();$('title').value=d.title;loading=false;layout();stats();renderList();save();workspaceHome?.open();toast('Session ended. Its device copy was removed; encrypted recovery remains locked.')}
function showHistory(){let history=current().history;modal('Version history','<p>Snapshots are kept in this session, up to 12 per document. Restoring replaces the current content.</p>'+history.map((h,i)=>`<button class="wide" data-restore="${i}">${esc(h.title||'Untitled document')}<small>${new Date(h.at).toLocaleString()}</small></button>`).reverse().join(''));for(let b of document.querySelectorAll('[data-restore]'))b.onclick=()=>{let snapshot=history[Number(b.dataset.restore)];close();checkpoint();editor.commands.setContent(snapshot.content);$('title').value=snapshot.title;if(snapshot.layout){current().layout=normalizeLayout(snapshot.layout);layout()}update();toast('Version restored.')}}
let panelSelection,findIndex=0,findSelection=null;
function clearSessionUI(){dismissReader();objectPanelAnchor='';panelImagePosition=null;toggleFocus(false);metricsCache=null;outlineSignature='';$('downloadResult')?.remove();if($('findbar'))$('findbar').hidden=true;for(let id of ['findQuery','replaceQuery'])if($(id))$(id).value='';if($('findCount'))$('findCount').textContent='Type to search';if($('inspector'))$('inspector').hidden=true;if($('panelBody'))$('panelBody').replaceChildren();if($('contextbar'))$('contextbar').hidden=true;findIndex=0}
function updateContext(){if(!editor)return;const image=selectedImagePosition()!==null,table=!image&&editor.isActive('table');$('contextbar').hidden=!table&&!image;$('contextLabel').textContent=table?'TABLE TOOLS':image?'IMAGE TOOLS':'';$('objectTab').hidden=!table&&!image;$('objectTab').textContent=image?'Image':'Table';$('objectDesign').textContent=image?'Image design':'Table design';for(let id of ['addRow','addColumn','deleteRow','deleteColumn'])$(id).hidden=!table;for(let id of ['removeImage','imageDescription'])$(id).hidden=!image;if(editor.isFocused)panelSelection=editor.state.selection.toJSON();if(!$('inspector').hidden&&$('objectTab').classList.contains('active')){if(!image&&!table){$('panelBody').innerHTML='<p>Select an image or place the cursor in a table to continue designing.</p>';objectPanelAnchor=''}else if(objectAnchor()!==objectPanelAnchor)showObjectDesign()}}
function enterInspector(){
 const panel=$('inspector');
 panel.scrollTop=0;
 panel.querySelector('.panel-tabs .active')?.focus({preventScroll:true});
}
function showPanel(mode){if(document.body.classList.contains('focus'))toggleFocus(false);if(mode==='outline'){showOutline();return}if(mode==='object'){showObjectDesign();if(!$('inspector').hidden)enterInspector();return}const owner=editor,workspace=state,record=current();function panelCurrent(button,error){if($('inspector').hidden||!button.isConnected||$(button.id)!==button||document.querySelector('dialog[open]'))return false;if(editor===owner&&!owner.isDestroyed&&state===workspace&&current()===record)return true;error.textContent='The document changed. Reopen '+(mode==='page'?'Page design':'Paragraph')+' to continue.';return false}panelSelection=editor.state.selection.toJSON();$('inspector').hidden=false;$('panelTitle').textContent=mode==='page'?'Page design':'Paragraph';$('objectTab').classList.remove('active');$('outlineTab').classList.remove('active');$('pageTab').classList.toggle('active',mode==='page');$('paragraphTab').classList.toggle('active',mode!=='page');enterInspector();
 if(mode==='page'){
 const l=normalizeLayout(current().layout);
 $('panelBody').innerHTML=`<p>Set the page size, margins and document formatting.</p><label for="documentStyle">Document style</label><select id="documentStyle">${Object.entries(DOCUMENT_STYLES).map(([id,style])=>`<option value="${id}">${style.name}</option>`).join('')}</select><div id="stylePreview" class="style-preview"></div><p class="panel-note">Styles change the default typography. Text you formatted individually keeps its overrides.</p><div class="panel-divider"></div><label for="size">Paper size</label><select id="size"><option>A4</option><option>Letter</option><option>Legal</option></select><label for="orientation">Orientation</label><select id="orientation"><option value="portrait">Portrait</option><option value="landscape">Landscape</option></select><label for="margin">Page margins in mm</label><input id="margin" type="number" min="5" max="50" step="0.001" inputmode="decimal" list="marginChoices" aria-describedby="marginHelp panelApplyError"><datalist id="marginChoices"><option value="15"></option><option value="22"></option><option value="25.4"></option><option value="30"></option></datalist><p id="marginHelp" class="panel-note">Use the same margin on all sides, from 5 to 50 mm. One inch is 25.4 mm.</p><div class="panel-divider"></div><label for="font">Document typeface</label><select id="font">${FONTS.map(f=>`<option>${esc(f)}</option>`).join('')}</select><label for="line">Default line spacing</label><select id="line"><option value="1.3">Compact · 1.3</option><option value="1.65">Comfortable · 1.65</option><option value="2">Double · 2</option></select><div class="panel-divider"></div><label for="headerText">Header</label><input id="headerText" maxlength="120" placeholder="Optional header"><label for="footerText">Footer</label><input id="footerText" maxlength="120" placeholder="Optional footer"><label class="check"><input type="checkbox" id="pageNumbers"> Page numbers</label><label class="check"><input type="checkbox" id="hideFirstPageNumber"> Hide the first page number</label><label for="pageNumberStyle">Page-number style</label><select id="pageNumberStyle"><option value="decimal">1, 2, 3</option><option value="lowerRoman">i, ii, iii</option><option value="upperRoman">I, II, III</option><option value="lowerLetter">a, b, c … aa, bb</option><option value="upperLetter">A, B, C … AA, BB</option></select><label for="notePlacement">Note placement · paged editing and print</label><select id="notePlacement"><option value="end">End of document</option><option value="page">Bottom of reference page</option></select><p class="panel-note">Headers, footers and numbers repeat in DOCX and File → Export and print → Preview and print / PDF. Use a single section with decimal numbers and a number-only footer to hide the first page number in DOCX. For ODT, use plain paragraphs with decimal numbers and a number-only footer. HTML remains a continuous document.</p><p id="panelApplyError" class="dialog-field-status" role="status"></p><button class="primary" id="applyLayout" aria-describedby="panelApplyError">Apply page design</button>`;
 selectFont($('font'),l.font);$('pageNumberStyle').value=l.pageNumberStyle||'decimal';for(let k of ['size','orientation','margin','line','notePlacement'])$(k).value=l[k];$('documentStyle').value=l.theme;renderStylePreview();$('documentStyle').onchange=()=>{const style=DOCUMENT_STYLES[$('documentStyle').value];$('font').value=style.font;$('line').value=style.line;renderStylePreview()};$('headerText').value=l.header;$('footerText').value=l.footer;$('pageNumbers').checked=l.pageNumbers;$('hideFirstPageNumber').checked=l.hideFirstPageNumber===true;const syncFirstNumber=()=>{$('hideFirstPageNumber').disabled=!$('pageNumbers').checked};$('pageNumbers').onchange=syncFirstNumber;syncFirstNumber();$('margin').oninput=()=>{$('margin').removeAttribute('aria-invalid');$('panelApplyError').textContent=''};
 const applyButton=$('applyLayout'),error=$('panelApplyError'),pageFingerprint=()=>{const value=normalizeLayout(record.layout);return JSON.stringify(['theme','size','orientation','margin','font','line','header','footer','pageNumbers','hideFirstPageNumber','pageNumberStyle','notePlacement'].map(key=>value[key]))};let pageSnapshot=pageFingerprint();action('applyLayout',()=>{if(!panelCurrent(applyButton,error))return;if(pageFingerprint()!==pageSnapshot){error.textContent='The page settings changed. Reopen Page design to continue.';return}const margin=pageMargin($('margin').value);if($('margin').validity.badInput||margin===null){error.textContent='Enter a margin from 5 to 50 mm.';$('margin').setAttribute('aria-invalid','true');$('margin').focus();return}error.textContent='';$('margin').removeAttribute('aria-invalid');checkpoint();record.layout=normalizeLayout({...record.layout,theme:$('documentStyle').value,size:$('size').value,orientation:$('orientation').value,margin:$('margin').value,font:$('font').value,line:$('line').value,header:$('headerText').value,footer:$('footerText').value,pageNumbers:$('pageNumbers').checked,hideFirstPageNumber:$('pageNumbers').checked&&$('hideFirstPageNumber').checked,pageNumberStyle:$('pageNumberStyle').value,notePlacement:$('notePlacement').value});layout();checkpoint();save();pageSnapshot=pageFingerprint();toast('Page design applied.')});
 }else{
 if(editor.isActive('codeBlock')){$('panelBody').innerHTML='<p>Code blocks use monospaced text. Choose Body text in the toolbar to apply paragraph formatting.</p>';return}
 const paragraphRange=owner.state.selection.toJSON();let paragraphDocument=owner.state.doc;let a=owner.getAttributes(owner.isActive('heading')?'heading':'paragraph');
 $('panelBody').innerHTML=`<p>Applies to the paragraph or paragraphs selected when this panel opened. Reopen Paragraph after editing the document.</p><label for="paragraphLine">Line spacing</label><select id="paragraphLine"><option value="">Document default</option><option value="1.3">Compact · 1.3</option><option value="1.65">Comfortable · 1.65</option><option value="2">Double · 2</option></select><label for="paragraphSpace">Space after paragraph</label><select id="paragraphSpace"><option value="">Default</option><option value="0pt">None</option><option value="6pt">6 pt</option><option value="8pt">8 pt</option><option value="12pt">12 pt</option><option value="18pt">18 pt</option><option value="24pt">24 pt</option></select><label for="indentLevel">Left indentation</label><select id="indentLevel">${Array.from({length:7},(_,i)=>`<option value="${i}">${i===0?'None':i*24+' pt'}</option>`).join('')}</select><label class="check"><input id="widowControl" type="checkbox"> Prevent isolated first or last lines</label><label class="check"><input id="keepTogether" type="checkbox"> Keep paragraph together</label><label class="check"><input id="keepWithNext" type="checkbox"> Keep with next paragraph</label><label class="check"><input id="pageBreakBefore" type="checkbox"> Start on a new page</label><p id="panelApplyError" class="dialog-field-status" role="status"></p><button class="primary" id="applyParagraph" aria-describedby="panelApplyError">Apply to selection</button><div class="panel-divider"></div><button class="wide" id="clearFormat" aria-describedby="panelApplyError">Clear text formatting</button><p class="panel-note">Use the toolbar to change the font or size of selected text. With no selection, changes apply to your next typing.</p>`;
 for(const id of ['keepTogether','keepWithNext','pageBreakBefore'])$(id).checked=a[id]===true;$('widowControl').checked=a.widowControl!==false;$('paragraphLine').value=a.paragraphLine||'';$('paragraphSpace').value=a.paragraphSpacing||'';$('indentLevel').value=a.indent||0;
 const applyButton=$('applyParagraph'),clearButton=$('clearFormat'),error=$('panelApplyError');function paragraphCurrent(button){if(!panelCurrent(button,error))return false;if(owner.state.doc!==paragraphDocument){error.textContent='The document changed. Reopen Paragraph to continue.';return false}error.textContent='';return true}action('applyParagraph',()=>{if(!paragraphCurrent(applyButton))return;const attrs={widowControl:$('widowControl').checked,keepTogether:$('keepTogether').checked,keepWithNext:$('keepWithNext').checked,pageBreakBefore:$('pageBreakBefore').checked,paragraphLine:$('paragraphLine').value||null,paragraphSpacing:$('paragraphSpace').value||null,indent:Number($('indentLevel').value)};owner.chain().focus().command(({tr})=>{tr.setSelection(Selection.fromJSON(tr.doc,paragraphRange));return true}).updateAttributes('paragraph',attrs).updateAttributes('heading',attrs).run();paragraphDocument=owner.state.doc;toast('Paragraph design applied.')});
 action('clearFormat',()=>{if(!paragraphCurrent(clearButton))return;const range=Selection.fromJSON(owner.state.doc,paragraphRange);owner.view.dispatch(clearFormattingTransaction(owner.state,range));paragraphDocument=owner.state.doc;focusEditor()});
 }
}
function matches(){return findMatches(editor.state.doc,$('findQuery').value,$('matchCase').checked,{wholeWord:$('wholeWord').checked,scope:searchKey.getState(editor.state).scope})}
function revealFindMatch(){
 const bar=$('findbar').getBoundingClientRect(),workspace=$('page').closest('.workspace');
 if(!bar.height||!workspace)return;
 const view=editor.view,point=view.coordsAtPos(view.state.selection.from);
 const bounds=workspace.getBoundingClientRect();
 const top=bounds.top+4,bottom=Math.min(bounds.bottom,bar.top)-4;
 if(bottom<=top)return;
 if(point.bottom>bottom)workspace.scrollTop+=point.bottom-bottom;
 else if(point.top<top)workspace.scrollTop+=point.top-top;
}
function refreshFind(select=false){if(!editor||$('findbar').hidden)return;editor.view.dispatch(editor.state.tr.setMeta(searchKey,{query:$('findQuery').value,matchCase:$('matchCase').checked,wholeWord:$('wholeWord').checked}));let all=matches();findIndex=Math.max(0,Math.min(findIndex,all.length-1));$('findCount').textContent=$('findQuery').value?(all.length?`${findIndex+1} of ${all.length}`:'No matches'):'Type to search';if($('selectionOnly').checked)$('findCount').textContent+=' · Selected text';for(let id of ['previousMatch','nextMatch','replaceOne','replaceAll'])$(id).disabled=!all.length;if(select&&all.length){editor.commands.setTextSelection(all[findIndex]);revealFindMatch()}}
function replaceFindMatches(allMode){const found=matches(),edits=(allMode?found:found[findIndex]?[found[findIndex]]:[]).map(match=>({...match,replacement:$('replaceQuery').value}));if(!edits.length)return;const snapshot=editor.state.doc,sessionId=state.id,docId=state.active;function apply(acceptExisting=false){if(snapshot!==editor.state.doc||sessionId!==state.id||docId!==state.active){toast('The document changed. Run the replacement again.');return false}const tr=replaceTextEdits(editor.state,edits,{acceptExisting});checkpoint();editor.view.dispatch(tr);refreshFind(!allMode);toast('Replaced '+edits.length+' '+(edits.length===1?'match':'matches')+'.');return true}try{apply()}catch(error){if(error.code!=='review-conflict'){toast(error.message);return}const ids=new Set(error.revisionIds),items=reviewItems(snapshot,'reviewChange').filter(item=>ids.has(item.id));modal('Replace text with existing revisions',`<p>This replacement overlaps ${ids.size} existing ${ids.size===1?'change':'changes'}. Continuing accepts each complete affected change, including paired deletions or text outside the matched selection, then applies the replacement. Other changes remain unresolved.</p><p>If Track changes is enabled, replacement text creates new revisions. Undo restores the previous text and revisions in one step.</p><div id="replacementRevisions"></div><button id="confirmReviewedReplace" class="primary">Accept affected changes and replace</button><button id="cancelReviewedReplace">Cancel</button>`);for(const item of items){const p=document.createElement('p');p.textContent=item.author+' · '+item.text.slice(0,200);$('replacementRevisions').append(p)}action('cancelReviewedReplace',close);action('confirmReviewedReplace',()=>{try{if(apply(true))close()}catch(error){toast(error.message)}})}}
function navigateFind(step){const all=matches();if(!all.length)return;findIndex=(findIndex+step+all.length)%all.length;refreshFind();editor.chain().setTextSelection(all[findIndex]).scrollIntoView().run();revealFindMatch()}
function showFind(){if($('findbar').hidden){const range=editor.state.selection;findSelection=range.empty?null:{from:range.from,to:range.to};$('selectionOnly').checked=false;$('selectionOnly').disabled=!findSelection;editor.view.dispatch(editor.state.tr.setMeta(searchKey,{scope:null,capture:findSelection}))}$('findbar').hidden=false;refreshFind();$('findQuery').focus()}
function wireWorkspace(){action('objectDesign',()=>showPanel('object'));action('objectTab',()=>showPanel('object'));
 action('outline',()=>showPanel('outline'));action('outlineTab',()=>showPanel('outline'));action('stats',showStatistics);action('shortcuts',()=>openSettings('shortcuts'));action('pageTab',()=>showPanel('page'));action('paragraphTab',()=>showPanel('paragraph'));action('closePanel',closeInspector);
 $('fontFamily').onchange=e=>{let c=editor.chain().focus();e.target.value?c.setFontFamily(e.target.value).run():c.unsetFontFamily().run()};$('fontSize').onchange=e=>{let c=editor.chain().focus();e.target.value?c.setFontSize(e.target.value).run():c.unsetFontSize().run()};
 action('find',showFind);action('closeFind',()=>{$('findbar').hidden=true;$('findQuery').value='';$('replaceQuery').value='';editor.view.dispatch(editor.state.tr.setMeta(searchKey,{query:'',matchCase:false,wholeWord:false,scope:null}));editor.commands.focus()});$('findQuery').oninput=()=>{findIndex=0;refreshFind(true)};$('matchCase').onchange=$('wholeWord').onchange=()=>{findIndex=0;refreshFind(true)};$('selectionOnly').onchange=()=>{editor.view.dispatch(editor.state.tr.setMeta(searchKey,{scope:$('selectionOnly').checked?searchKey.getState(editor.state).capture:null}));findIndex=0;refreshFind(true)};
 for(let [id,step]of [['previousMatch',-1],['nextMatch',1]])action(id,()=>navigateFind(step));
 bindFindKeyboard($('findbar'),{navigate:navigateFind,close:()=>$('closeFind').click()});
 action('replaceOne',()=>replaceFindMatches(false));action('replaceAll',()=>replaceFindMatches(true));
 for(let [id,command]of [['addRow','addRowAfter'],['addColumn','addColumnAfter'],['deleteRow','deleteRow'],['deleteColumn','deleteColumn']]){action(id,()=>editor.chain().focus()[command]().run());$(id).onmousedown=e=>e.preventDefault()}
 action('removeImage',()=>editor.chain().focus().deleteSelection().run());$('removeImage').onmousedown=e=>e.preventDefault();action('imageDescription',()=>{let alt=editor.getAttributes('image').alt||'';modal('Describe this image',`<label for="imageAlt">Description for screen readers</label><input id="imageAlt" maxlength="300"><button class="primary" id="applyAlt">Save description</button>`);$('imageAlt').value=alt;action('applyAlt',()=>{let value=$('imageAlt').value;close();editor.chain().focus().updateAttributes('image',{alt:value}).run()})});
}
async function prepareImages(content,{nativeDesigns=false}={}){let images=new Map();const sources=new Map(),designs=new Map();function visit(n){if(n.type==='image')sources.set(imageExportKey(n.attrs),n.attrs);if(n.type==='designCanvas'&&!nativeDesigns)designs.set(sceneKey(n.attrs.scene),normalizeScene(n.attrs.scene));for(let child of n.content||[])visit(child)}visit(content);
 for(let [key,attrs] of sources){const src=attrs.src;try{let img=new window.Image();img.src=src;await img.decode();let width=img.naturalWidth,height=img.naturalHeight;let canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;if(canvas.width*canvas.height>24000000)throw Error('Image too large');const ctx=canvas.getContext('2d');clipImageShape(ctx,canvas.width,canvas.height,attrs.imageShape,attrs.imageContour);ctx.drawImage(img,0,0);let data=canvas.toDataURL('image/png').split(',')[1];images.set(key,{type:'png',width,height,data:Uint8Array.from(atob(data),c=>c.charCodeAt(0))})}catch{throw Error('An image could not be exported. Remove or replace it and try again.')}}for(const [key,scene]of designs)images.set(key,await rasterizeScene(scene));return images}
async function saveWord(){let d=current(),content=editor.getJSON(),reviewHTML=editor.getHTML(),settings={...d.layout},title=d.title,valid=workspaceGuard(),token=dialogVersion,editableDesigns=$('docxEditableDesigns')?.checked!==false,nativeDesigns=$('docxNativeDesigns')?.checked===true;const button=$('docxExport');button.disabled=true;button.textContent='Preparing DOCX…';try{const snapshotPreviews=needsReviewTree(content)&&(nativeDesigns||!editableDesigns),images=await prepareImages(content,{nativeDesigns:nativeDesigns&&!snapshotPreviews});const blob=await exportDocx(content,settings,title,images,{editableDesigns,nativeDesigns,reviewHTML});if(!valid()||token!==dialogVersion||current()!==d||!button.isConnected)return;download((title||'Document').replace(/[^\p{L}\p{N} ._-]/gu,'').slice(0,100)+'.docx',blob,'application/vnd.openxmlformats-officedocument.wordprocessingml.document');toast('DOCX prepared. Use the Save link to download it.')}catch(error){if(valid()&&token===dialogVersion)toast('Could not export DOCX: '+error.message)}finally{if(button.isConnected){button.disabled=false;button.textContent='Word document · DOCX'}}}

function showTrash(){if(templateMode)return;let html='<p>Deleted documents remain in this session until you end it. Restore a document to keep editing.</p>';if(!state.trash.length)html+='<p>No deleted documents.</p>';for(let d of [...state.trash].reverse())html+=`<button class="wide" data-restore-trash="${esc(d.id)}">Restore ${esc(d.title||'Untitled document')}<small>Includes its session version history.</small></button>`;modal('Recently deleted',html);for(let b of document.querySelectorAll('[data-restore-trash]'))b.onclick=()=>{if(state.docs.length>=MAX_DOCUMENTS){toast('The workspace is limited to '+MAX_DOCUMENTS+' active documents.');return}let id=b.dataset.restoreTrash,d=state.trash.find(d=>d.id===id);if(!d)return;state.trash=state.trash.filter(d=>d.id!==id);delete d.deletedAt;state.docs.push(d);close();openDoc(d.id);toast('Document restored.')}}
let metricsCache=null,outlineSignature='';
function getMetrics(){if(metricsCache?.doc!==editor.state.doc)metricsCache={doc:editor.state.doc,value:documentStatistics(editor.state.doc)};return metricsCache.value}
function updateGoal(words,goal){let el=$('goalProgress');el.hidden=!goal;if(goal){el.setAttribute('aria-valuemax',goal);el.setAttribute('aria-valuenow',Math.min(words,goal));el.setAttribute('aria-valuetext',`${words} of ${goal} words`);el.firstElementChild.style.width=Math.min(100,words/goal*100)+'%';el.classList.toggle('complete',words>=goal)}}
function toggleFocus(force){let active=typeof force==='boolean'?force:!document.body.classList.contains('focus');document.body.classList.toggle('focus',active);$('focus').textContent=active?'Exit focus':'Focus';$('focus').setAttribute('aria-pressed',active);$('sidebarToggle').hidden=active;if(active){$('inspector').hidden=true;sidebar.closeMobile();editor?.commands.focus()}menus.refresh()}
function showOutline(){$('objectTab').classList.remove('active');$('inspector').hidden=false;$('panelTitle').textContent='Document outline';$('pageTab').classList.remove('active');$('paragraphTab').classList.remove('active');$('outlineTab').classList.add('active');$('panelBody').innerHTML='<p>Choose a heading to move to that part of the document.</p><label for="outlineSearch">Find a heading</label><input id="outlineSearch" type="search" aria-controls="outlineList" aria-describedby="outlineKeyboardHelp" placeholder="Search headings"><label for="outlineDepth">Show levels</label><select id="outlineDepth"><option value="6">All headings</option><option value="1">Heading 1</option><option value="2">Headings 1–2</option><option value="3">Headings 1–3</option></select><p id="outlineKeyboardHelp" class="panel-note">Use ↑ and ↓ to choose a heading, Enter to jump, and Escape to close.</p><p id="outlineResults" role="status"></p><nav id="outlineList" aria-label="Document headings"></nav><p class="panel-note">Use Heading 1–6 in the toolbar to add sections.</p>';outlineSignature='';$('outlineSearch').oninput=refreshOutline;$('outlineDepth').onchange=refreshOutline;bindOutlineKeyboard($('outlineSearch'),$('outlineList'));refreshOutline();$('outlineSearch').focus({preventScroll:true})}
function refreshOutline(){const list=$('outlineList');if(!list||$('inspector').hidden)return;const allHeadings=documentOutline(editor.state.doc),headings=filterOutline(allHeadings,$('outlineSearch').value,Number($('outlineDepth').value)),signature=JSON.stringify(headings);$('outlineResults').textContent=`${headings.length} of ${allHeadings.length} headings`;if(signature!==outlineSignature){outlineSignature=signature;list.replaceChildren();if(!headings.length){let empty=document.createElement('p');empty.className='outline-empty';empty.textContent=allHeadings.length?'No matching headings. Try another search or level.':'No headings yet. Add a heading to build your outline.';list.append(empty)}const owner=editor,workspace=state,record=current();for(let h of headings){let button=document.createElement('button');button.type='button';button.className='outline-item';button.dataset.position=h.pos;button.style.paddingLeft=(h.level-1)*14+10+'px';let level=document.createElement('span');level.textContent='H'+h.level;let title=document.createElement('span');title.textContent=h.title;button.append(level,title);button.onclick=()=>{if(!button.isConnected||$('outlineList')!==list||$('inspector').hidden||document.querySelector('dialog[open]')||editor!==owner||owner.isDestroyed||state!==workspace||current()!==record)return;const target=documentOutline(owner.state.doc).find(item=>item.pos===h.pos&&item.level===h.level&&item.title===h.title);if(!target)return;owner.chain().setTextSelection(target.pos+1).scrollIntoView().run();if(innerWidth<=850)closeInspector();else focusEditor()};list.append(button)}}let active=[...allHeadings].reverse().find(h=>h.pos<=editor.state.selection.from);for(let b of list.querySelectorAll('button')){let selected=active&&Number(b.dataset.position)===active.pos;b.classList.toggle('active',!!selected);if(selected)b.setAttribute('aria-current','location');else b.removeAttribute('aria-current')}}
function showStatistics(){const owner=editor,workspace=state,record=current(),metrics=getMetrics(),selection=editor.state.selection,selected=selection.empty?null:textStatistics(bodyText({type:'doc',content:editor.state.doc.slice(selection.from,selection.to).content.toJSON()}));modal('Word count',`<div class="metrics-grid"><div><strong>${metrics.words.toLocaleString()}</strong><span>Words</span></div><div><strong>${metrics.characters.toLocaleString()}</strong><span>Characters</span></div><div><strong>${metrics.paragraphs}</strong><span>Paragraphs</span></div><div><strong>${metrics.headings}</strong><span>Headings</span></div></div><p>${metrics.readingMinutes?`About ${metrics.readingMinutes} min reading time at 200 words/min.`:'Start writing to see your reading time.'} ${metrics.charactersWithoutSpaces.toLocaleString()} characters excluding whitespace.</p>${selected?`<p class="selection-summary">Selected text: <strong>${selected.words} words</strong> · ${selected.characters} characters.</p>`:''}<p class="panel-note">Counts include body text and inserted revisions; deleted revisions, generated contents, canvas text and note text are excluded.</p><form id="wordGoalForm" novalidate><label for="wordGoal">Writing goal in words</label><input id="wordGoal" aria-describedby="wordGoalHelp wordGoalError" type="number" min="0" max="100000" step="1" value="${normalizeWordGoal(current().wordGoal)}"><p id="wordGoalHelp">Enter 0 to turn off the goal for this document.</p><p id="wordGoalError" class="dialog-field-status" role="status"></p><button type="submit" class="primary" id="applyGoal">Save goal</button></form>`);const token=dialogVersion;bindDialogForm($('wordGoalForm'),()=>{if(editor!==owner||owner.isDestroyed||state!==workspace||current()!==record||dialogVersion!==token||!$('dialog').open){if(dialogVersion===token&&$('dialog').open)$('wordGoalError').textContent='The document changed. Reopen Word count to continue.';return}const value=Number($('wordGoal').value);if($('wordGoal').validity.badInput||!Number.isInteger(value)||value<0||value>100000){$('wordGoalError').textContent='Enter a whole number between 0 and 100,000.';$('wordGoal').setAttribute('aria-invalid','true');$('wordGoal').focus();return}record.wordGoal=value;save();stats();close()});$('wordGoal').oninput=()=>{$('wordGoalError').textContent='';$('wordGoal').removeAttribute('aria-invalid')}}
function renderShortcuts(body){const entries=commandCatalog(APP_MENUS).filter(item=>item.shortcut);body.innerHTML=('<div class="shortcut-list">'+entries.map(item=>`<p><span>${esc(item.label)}</span><kbd>${esc(item.shortcut)}</kbd></p>`).join('')+'<p><span>Cycle document, ribbon and word count</span><kbd>F6 / Shift + F6</kbd></p><p><span>Command search</span><kbd>Ctrl / ⌘ K</kbd></p><p><span>Print preview</span><kbd>Ctrl / ⌘ P</kbd></p><p><span>Leave focus mode</span><kbd>Escape</kbd></p></div><p>Choose Review → Read Aloud to hear selected text or the document body with an installed local voice. Screen readers work independently.</p><p>Select document text and right-click or press Shift + F10 for writing commands. Shift + right-click opens the browser menu for spelling and clipboard options. On touchscreens, long-press for native selection or use Home for writing commands.</p><p>Save on this device writes to this browser’s storage. Export a document or workspace backup for a separate copy.</p>')}
let objectPanelAnchor='',panelImagePosition=null;
function selectedImagePosition(){let selection=editor.state.selection;if(selection.node?.type.name==='image')return selection.from;let position=null;if(!selection.empty)editor.state.doc.nodesBetween(selection.from,selection.to,(node,pos)=>{if(position===null&&node.type.name==='image')position=pos});return position}
function objectAnchor(){let selection=editor.state.selection;let imagePos=selectedImagePosition();let type=imagePos!==null?'image':editor.isActive('table')?'table':'';let attrs=type==='image'?editor.state.doc.nodeAt(imagePos).attrs:editor.getAttributes(type);let pos=imagePos??selection.from;if(type==='table'){let resolved=selection.$from;for(let i=resolved.depth;i>0;i--)if(resolved.node(i).type.name==='table'){pos=resolved.before(i);break}}return type+':'+pos+':'+JSON.stringify(type==='image'?{...normalizeImageDesign(attrs),alt:attrs.alt}:normalizeTableDesign(attrs))}
function showObjectDesign(){objectPanelAnchor=objectAnchor();
 const image=selectedImagePosition()!==null,table=editor.isActive('table');if(!image&&!table){toast('Select an image or place the cursor in a table first.');return}
 panelSelection=editor.state.selection.toJSON();$('inspector').hidden=false;$('panelTitle').textContent=image?'Image design':'Table design';for(let id of ['pageTab','paragraphTab','outlineTab'])$(id).classList.remove('active');$('objectTab').classList.add('active');
 if(image){panelImagePosition=selectedImagePosition();let attrs=editor.state.doc.nodeAt(panelImagePosition).attrs,design=normalizeImageDesign(attrs);$('panelBody').innerHTML='<p>Give this image the right size and position. Its proportions stay intact.</p><label for="imagePlacement">Placement</label><select id="imagePlacement"><option value="flow">In document flow</option><option value="page">Position on anchor page · above text</option></select><div id="pageImageControls"><label>Text around positioned image<select id="imagePageFlow"><option value="overlay">Above text · no exclusion</option><option value="both">Text on both sides</option><option value="left">Text on the left only</option><option value="right">Text on the right only</option><option value="block">Text above and below</option></select></label><label>X from page left · mm<input id="imageX" type="number" min="0" max="420" step="0.1"></label><label>Y from page top · mm<input id="imageY" type="number" min="0" max="420" step="0.1"></label><label>Image width · mm<input id="imagePageWidth" type="number" min="10" max="300" step="0.1"></label><p>Coordinates refer to the page containing the image’s document anchor. The image stays within the page. Place its anchor before the text that should avoid it. Move the anchor to change pages. The editor and Page preview apply exclusions. Complex layouts can fall back to an in-flow anchor with a notice.</p></div><label for="imageWidth">Width of available space · flow mode</label><input id="imageWidth" type="range" min="15" max="100" step="1" aria-label="Image width percentage"><output id="imageWidthValue"></output><label for="imageWrap">Text wrapping</label><select id="imageWrap"><option value="none">Above and below</option><option value="left">Image left · text wraps right</option><option value="right">Image right · text wraps left</option></select><label for="imageShape">Image shape and wrapping contour</label><select id="imageShape"><option value="rectangle">Rectangle</option><option value="ellipse">Oval</option><option value="diamond">Diamond</option><option value="polygon">Custom contour</option></select><label for="imageContour">Contour points · x,y percentages</label><textarea id="imageContour" rows="3" maxlength="800" placeholder="50,0 100,50 50,100 0,50"></textarea><p class="panel-note">Use 3–32 points around the image, from 0 to 100. For example, 0,0 100,50 0,100 makes a triangle. Text follows the contour on the wrapping side.</p><label for="imageGap">Space between image and text · pixels</label><input id="imageGap" type="number" min="0" max="48"><label for="imageAlign">Alignment</label><select id="imageAlign"><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></select><label for="objectAlt">Image description</label><textarea id="objectAlt" rows="3" maxlength="300" placeholder="Describe the image for screen readers"></textarea><button class="primary" id="applyObject">Apply image design</button><button id="moveImageEarlier" class="wide">Move image earlier</button><button id="moveImageLater" class="wide">Move image later</button><p class="panel-note">Drag a selected image to another paragraph. Drop near the left or right edge to wrap text, or near the center to keep it on its own line. Use these move buttons on touch devices. Use less than full width to leave room for text. Page placement uses the X/Y controls above. The editor and Page preview apply two-sided text flow and page exclusions.</p>';$('imagePlacement').value=design.imagePlacement;$('imagePageFlow').value=design.imagePageFlow;for(const key of ['imageX','imageY','imagePageWidth'])$(key).value=design[key];const placementControls=()=>{$('pageImageControls').hidden=$('imagePlacement').value!=='page';for(const id of ['imageWidth','imageWrap','imageAlign'])$(id).disabled=$('imagePlacement').value==='page'};$('imagePlacement').onchange=placementControls;$('imageWidth').value=design.imageWidth;$('imageWidthValue').textContent=design.imageWidth+'%';$('imageWidth').oninput=()=>{$('imageWidthValue').textContent=$('imageWidth').value+'%'};$('imageWrap').value=design.imageWrap;$('imageGap').value=design.imageGap;$('imageShape').value=design.imageShape;$('imageContour').value=design.imageContour||'50,0 100,50 50,100 0,50';$('imageContour').disabled=design.imageShape!=='polygon';$('imageShape').onchange=()=>{$('imageContour').disabled=$('imageShape').value!=='polygon'};$('imageAlign').disabled=design.imageWrap!=='none';$('imageWrap').onchange=()=>{$('imageAlign').disabled=$('imageWrap').value!=='none';if($('imageWrap').value!=='none')$('imageAlign').value=$('imageWrap').value};for(let [id,step]of [['moveImageEarlier',-1],['moveImageLater',1]])action(id,()=>moveSelectedImage(step));$('imageAlign').value=design.imageAlign;$('objectAlt').value=attrs.alt||'';placementControls();action('applyObject',()=>{if(panelImagePosition===null||editor.state.doc.nodeAt(panelImagePosition)?.type.name!=='image'){toast('Select the image again before applying its design.');return}if($('imageShape').value==='polygon'&&!parseImageContour($('imageContour').value)){toast('Enter 3–32 contour points as x,y percentages between 0 and 100. The shape must have an area.');return}const attributes={...normalizeImageDesign({imagePlacement:$('imagePlacement').value,imagePageFlow:$('imagePageFlow').value,imageX:$('imageX').value,imageY:$('imageY').value,imagePageWidth:$('imagePageWidth').value,imageContour:$('imageContour').value,imageShape:$('imageShape').value,imageWidth:$('imageWidth').value,imageAlign:$('imageAlign').value,imageWrap:$('imageWrap').value,imageGap:$('imageGap').value}),alt:$('objectAlt').value};const position=panelImagePosition,snapshot=editor.state.doc;editor.chain().setNodeSelection(position).updateAttributes('image',attributes).setNodeSelection(position).run();editor.commands.focus();if(editor.state.doc!==snapshot)toast('Image design applied.')});
 }else{let design=normalizeTableDesign(editor.getAttributes('table'));$('panelBody').innerHTML='<p>Make information easier to scan, with a style suited to your document.</p><label for="tableStyle">Table style</label><select id="tableStyle"><option value="grid">Grid · Clear structure</option><option value="striped">Striped · Alternating rows</option><option value="minimal">Minimal · Quiet lines</option></select><label for="tablePalette">Color</label><select id="tablePalette"><option value="sage">Sage</option><option value="ink">Ink</option><option value="warm">Warm</option></select><label for="tableDensity">Cell spacing</label><select id="tableDensity"><option value="compact">Compact</option><option value="comfortable">Comfortable</option><option value="spacious">Spacious</option></select><button class="primary" id="applyObject">Apply table design</button><div class="panel-divider"></div><p>Table structure</p><button class="wide" id="toggleHeader">Toggle header row</button><button class="wide" id="mergeCells">Merge selected cells</button><button class="wide" id="splitCell">Split merged cell</button><p class="panel-note">Select several cells to merge them, or place the cursor in a merged cell to split it.</p>';for(let key of ['tableStyle','tablePalette','tableDensity'])$(key).value=design[key];action('applyObject',()=>{if(!editor.isActive('table')){toast('Place the cursor in the table before applying its design.');return}const attributes=normalizeTableDesign({tableStyle:$('tableStyle').value,tablePalette:$('tablePalette').value,tableDensity:$('tableDensity').value});editor.chain().focus().command(({tr})=>{tr.setSelection(Selection.fromJSON(tr.doc,panelSelection));return true}).updateAttributes('table',attributes).run();toast('Table design applied.')});for(let [id,command]of [['toggleHeader','toggleHeaderRow'],['mergeCells','mergeCells'],['splitCell','splitCell']])action(id,()=>{let success=editor.chain().focus()[command]().run();if(!success)toast('Select the relevant table cells first.');else panelSelection=editor.state.selection.toJSON()});}
}
function renderStylePreview(){let style=DOCUMENT_STYLES[$('documentStyle').value];$('stylePreview').innerHTML=`<strong style="font-family:'${style.headingFont}',serif;color:#${style.color}">Document preview</strong><span style="font-family:'${style.font}',serif">Preview the selected font and paragraph settings.</span><small>${style.description}</small>`}
function refreshTemplateEditor(){
 loading=true;
 try{
  clearSessionUI();
  mountEditor();
  $('title').value=current().title;
  $('title').readOnly=!!templateMode;
 }finally{loading=false}
 layout();stats();renderList();
}
function editSavedTemplate(source){
 if(templateMode||deviceEnding||committingRestore||toolsPending||applyingRedactions||editor.view.composing)return;
 try{editor.schema.nodeFromJSON(source.content).check()}
 catch{toast('Cannot open this template safely. The original is unchanged.');return}
 const draft=blank(source.title,structuredClone(source.content));
 draft.layout=normalizeLayout(structuredClone(source.layout));
 templateMode={owner:state,active:state.active,source,draft,writer:deviceWriter,dirty:false,saving:false};
 close();
 workspaceHome?.close();
 $('title').setAttribute('aria-label','Saved template name');
 $('templateModeTitle').textContent='Editing template: '+source.title;
 $('templateModeStatus').textContent='Changes apply only to future documents.';
 $('templateMode').hidden=false;
 $('templateCopyForm').hidden=true;
 $('templateModeActions').hidden=false;
 for(const id of ['backstageToggle','sidebarToggle','connectionStatus','storageExport','recoveryWarningOpen'])$(id).disabled=true;
 refreshTemplateEditor();
 renderSaveStatus();
 editor.view.focus();
}
function finishTemplateEdit(saved){
 templateMode=null;
 $('templateMode').hidden=true;
 $('title').setAttribute('aria-label','Document title');
 for(const id of ['backstageToggle','sidebarToggle','connectionStatus','storageExport','recoveryWarningOpen'])$(id).disabled=false;
 refreshTemplateEditor();
 renderSaveStatus();
 workspaceHome.open('Home',undefined,$('backstageToggle'));
 const index=state.templates.indexOf(saved);
 (document.querySelectorAll('#homeSavedTemplates .saved-template-use')[index]||$('closeBackstage')).focus();
}
async function saveEditedTemplate(){
 const mode=templateMode;
 if(!mode||mode.saving||editor.view.composing||document.querySelector('dialog[open]'))return;
 const {owner,source,writer,active,draft}=mode;
 const name=$('templateCopyName'),copyTitle=$('templateCopyForm').hidden?undefined:name.value;
 if(copyTitle!==undefined&&!copyTitle.trim()){name.reportValidity();name.focus();return}
 mode.saving=true;
 $('templateModeStatus').textContent='Saving template…';
 const editorElement=editor.view.dom;
 const controls=$('templateMode').querySelectorAll('button,input');
 controls.forEach(control=>control.disabled=true);
 document.body.inert=true;
 editor.setEditable(false,false);
 let saved;
 try{
  const pending=commitTemplate({owner,source,content:editor.getJSON(),layout:draft.layout,copyTitle,writer,flush:flushDeviceSave,
   valid:()=>templateMode===mode&&state===owner&&state.active===active&&writer===deviceWriter&&!deviceEnding});
  templateWrite=pending;
  saved=await pending;
 }catch(error){
  $('templateModeStatus').textContent='Template not saved. '+error.message;
 }finally{
  templateWrite=null;
  mode.saving=false;
  document.body.inert=false;
  controls.forEach(control=>control.disabled=false);
  editor.setEditable(true,false);
 }
 if(!saved){(copyTitle===undefined?editorElement:name).focus();return}
 scheduleRecovery();cacheTab();
 finishTemplateEdit(saved);
 toast('Saved template: '+saved.title);
}
function cancelTemplateEdit(){
 const mode=templateMode;
 if(!mode||mode.saving)return;
 if(mode.dirty&&!confirm('Discard unsaved template changes?'))return;
 finishTemplateEdit(mode.source);
}
$('templateCommit').onclick=saveEditedTemplate;
$('templateCancel').onclick=cancelTemplateEdit;
$('templateCopy').onclick=()=>{
 $('templateModeActions').hidden=true;
 $('templateCopyForm').hidden=false;
 $('templateCopyName').value=templateMode.source.title.slice(0,75)+' copy';
 $('templateCopyName').focus();
 $('templateCopyName').select();
};
$('templateCopyBack').onclick=()=>{
 $('templateCopyForm').hidden=true;
 $('templateModeActions').hidden=false;
 $('templateCopy').focus();
};
$('templateCopyForm').onsubmit=event=>{event.preventDefault();void saveEditedTemplate()};
addEventListener('beforeunload',event=>{
 if(committingRestore||templateMode?.dirty||templateMode?.saving){event.preventDefault();event.returnValue=''}
});
function mountSavedTemplates(container,{beforeCreate=close,cards=false}={}){
 const owner=state;owner.templates??=[];
 const valid=template=>!templateMode&&state===owner&&owner.templates.includes(template);
 const library=renderSavedTemplates(container,{cards,onEdit:source=>{
  if(valid(source))editSavedTemplate(source);
 },templates:()=>state===owner?owner.templates:[],onCreate:template=>{if(!valid(template))return false;const snapshot=structuredClone(template);beforeCreate();const doc=add('Untitled '+snapshot.title,snapshot.content);if(doc){doc.layout=normalizeLayout(snapshot.layout);layout();save()}},onRename:(template,title)=>{if(!valid(template))return false;title=title.trim().slice(0,80);if(!title)return false;template.title=title;save();toast('Template renamed.');return true},onDelete:template=>{if(!valid(template))return false;owner.templates.splice(owner.templates.indexOf(template),1);save();toast('Template deleted.');return true}});
 return library;
}
function createBuiltInTemplate(id,design='studio'){
 const template=TEMPLATES.find(item=>item.id===id);
 if(!template)return;
 const key=styleKey(design),style=DOCUMENT_STYLES[key];
 const doc=add(id==='blank'?'Untitled document':'Untitled '+template.name.toLowerCase(),template.content);
 if(!doc)return;
 doc.layout=normalizeLayout({...doc.layout,theme:key,font:style.font,line:style.line});
 layout();
 save();
}
function mountBackstageLibrary(host){
 const library=$('library'),originalHost=library.parentElement;
 host.append(library);
 renderList();
 return ()=>originalHost.append(library);
}
function showTemplates(){if(templateMode)return;modal('Create a document',`<p>Choose a starting point. Use a template to start a separate document, or edit a saved template.</p><label for="templateStyle">Document style</label><select id="templateStyle">${Object.entries(DOCUMENT_STYLES).map(([id,style])=>`<option value="${id}">${style.name}</option>`).join('')}</select><h3>Built-in templates</h3><div class="template-grid">${TEMPLATES.map(template=>`<button class="template-card" data-template="${template.id}"><span class="template-paper" aria-hidden="true"><span class="preview-title">${template.id==='blank'?'Aa':esc(template.name)}</span><span class="preview-line"></span><span class="preview-line short"></span>${template.id==='blank'?'':'<span class="preview-section"></span><span class="preview-line"></span><span class="preview-line short"></span>'}</span><strong>${template.name}</strong><small>${template.description}</small></button>`).join('')}</div><h3>Saved templates</h3><div id="savedTemplates"></div><form id="templateSaveForm" novalidate><label>Template name<input id="templateName" maxlength="80" aria-describedby="templateSaveError"></label><p id="templateSaveError" class="dialog-field-status" role="status"></p><button type="submit" id="saveDocumentTemplate">Save current document as a template</button></form>`);state.templates??=[];const templateOwner=state,templateDocument=state.active,templateDialog=dialogVersion;const library=mountSavedTemplates($("savedTemplates"));bindDialogForm($("templateSaveForm"),()=>{if(state!==templateOwner||state.active!==templateDocument||dialogVersion!==templateDialog||!$("dialog").open){toast("The workspace changed. Reopen Templates.");return}const title=$("templateName").value.trim();if(!title){$("templateSaveError").textContent="Enter a template name.";$("templateName").setAttribute("aria-invalid","true");$("templateName").focus();return}if(state.templates.length>=20){$("templateSaveError").textContent="You can save up to 20 templates.";return}state.templates.push({title,content:structuredClone(editor.getJSON()),layout:structuredClone(current().layout)});save();$("templateName").value="";$("templateSaveError").textContent="";$("templateName").removeAttribute("aria-invalid");library.refresh();toast("Template saved.")});$("templateName").oninput=()=>{$("templateSaveError").textContent="";$("templateName").removeAttribute("aria-invalid")};function previewStyle(){let style=DOCUMENT_STYLES[$('templateStyle').value];let grid=document.querySelector('.template-grid');grid.style.setProperty('--preview-font',`'${style.headingFont}'`);grid.style.setProperty('--preview-accent','#'+style.color)}$('templateStyle').onchange=previewStyle;previewStyle();for(const button of document.querySelectorAll('[data-template]'))button.onclick=()=>{const design=$('templateStyle').value;close();createBuiltInTemplate(button.dataset.template,design)}}
function moveSelectedImage(step){let from=selectedImagePosition();if(from===null){toast('Select the image first.');return}let anchors=[];editor.state.doc.descendants((node,pos)=>{if(node.isTextblock)anchors.push(pos)});let target=step<0?[...anchors].reverse().find(pos=>pos<from):anchors.find(pos=>pos>from+editor.state.doc.nodeAt(from).nodeSize);if(target===undefined){toast('There is no paragraph in that direction.');return}moveImageTo(editor.view,from,target,editor.state.doc.nodeAt(from).attrs.imageWrap);editor.commands.focus()}
function cleanupDesignEditor(){const cleanup=activeDesignCleanup;activeDesignCleanup=null;cleanup?.();$('dialog')?.classList.remove('design-dialog','tool-dialog')}
function insertDesignCanvas(range={from:editor.state.selection.from,to:editor.state.selection.to}){const scene=normalizeScene({id:uuid()});editor.chain().focus().setTextSelection(range).insertContent({type:'designCanvas',attrs:{scene}}).run();let position;editor.state.doc.descendants((node,pos)=>{if(node.type.name==='designCanvas'&&node.attrs.scene.id===scene.id)position=pos});if(position!==undefined)showDesignCanvas(position)}
function showDesignCanvas(position){const node=editor.state.doc.nodeAt(position);if(node?.type.name!=='designCanvas')return;const sessionId=state.id,docId=state.active,scene=normalizeScene(node.attrs.scene);modal('Design canvas','<div id="designEditorRoot"></div><p id="designSaveStatus" role="status"></p><button id="designBackup" hidden>Export workspace backup</button><button class="primary" id="finishDesign">Done</button>');$('dialog').classList.add('design-dialog');const token=dialogVersion;activeDesignCleanup=createDesignEditor($('designEditorRoot'),scene,{onChange(next){if(sessionId!==state.id||docId!==state.active||token!==dialogVersion||editor.state.doc.nodeAt(position)?.type.name!=='designCanvas')return;editor.view.dispatch(editor.state.tr.setNodeMarkup(position,undefined,{scene:next}))},onExport(name,content,type){if(sessionId!==state.id||docId!==state.active||token!==dialogVersion)return;download(name.replace(/[^\p{L}\p{N} ._-]/gu,'').slice(0,120)||'Design',content,type)},onMessage:toast,onEditableRedact(next){if(sessionId===state.id&&docId===state.active&&token===dialogVersion)showEditableRedaction('scene',structuredClone(next))},onRedact(next){if(sessionId===state.id&&docId===state.active&&token===dialogVersion)showRedaction('scene',structuredClone(next))}});$('designSaveStatus').textContent=$('saveState').textContent;$('designBackup').hidden=!(dirty||deviceError);action('designBackup',()=>$('backup').click());action('finishDesign',()=>{close();toast('Design saved with this document.')})}
let toolsPending=0,toolsError='';
async function showDocumentTool(kind,initialFile=null){if(templateMode)return;modal(kind==='pdf'?'PDF & forms':'Scan & OCR','<div id="documentToolRoot">Loading tools…</div>');$('dialog').classList.add('tool-dialog');const sessionId=state.id,token=dialogVersion,active=workspaceGuard();let dispose;try{const module=kind==='pdf'?await import('./src/pdf-workspace.mjs'):await import('./src/ocr-workspace.mjs');if(token!==dialogVersion||!$('dialog').open)return;dispose=await (kind==='pdf'?module.createPDFWorkspace($('documentToolRoot'),{workspace:sessionId,initialFile,onExport(...args){if(active()&&token===dialogVersion&&$('dialog').open)download(...args)},onRedact(bytes){if(token===dialogVersion&&sessionId===state.id)showRedaction('pdf',bytes)},onText:text=>{if(token===dialogVersion){close();add('PDF page text',textContentJSON(text))}},onSave:()=>{if(state.id===sessionId){toolsError=hasToolDrafts(sessionId)?toolsError:'';save()}},onError:message=>{if(state.id===sessionId){toolsError=message;scheduleRecovery();renderSaveStatus();toast(message)}},onPending:pending=>{toolsPending=Math.max(0,toolsPending+(pending?1:-1))}}):module.createOCRWorkspace($('documentToolRoot'),{workspace:sessionId,onRedact(canvas){if(token===dialogVersion&&sessionId===state.id)showRedaction('canvas',canvas)},onSave:()=>{if(state.id===sessionId)scheduleRecovery()},onText:text=>{if(token===dialogVersion){close();add('Recognized text',textContentJSON(text))}}}));if(token!==dialogVersion||!$('dialog').open){dispose?.();return}activeDesignCleanup=dispose}catch(error){if(token===dialogVersion)$('documentToolRoot').textContent='Tools could not open: '+error.message}}
function textContentJSON(text){return {type:'doc',content:String(text).split(/\r?\n/).map(line=>({type:'paragraph',...(line?{content:[{type:'text',text:line}]}:{})}))}}
function showCommands(){const catalog=commandCatalog(APP_MENUS);modal('Command search','<label for="commandQuery">Find an action</label><input id="commandQuery" placeholder="Search commands…" autocomplete="off"><p id="commandResults" role="status"></p><div id="commandList" aria-label="Matching commands"></div><p class="panel-note">Use ↑ and ↓ to move, Enter to run, and Escape to close.</p>');const input=$('commandQuery'),list=$('commandList');function render(){const results=searchCommands(catalog,input.value);list.replaceChildren();$('commandResults').textContent=results.length+' matching commands';for(const item of results){const b=document.createElement('button');b.className='wide command-result';b.dataset.commandAction=item.action;b.disabled=!commandAvailable(item.action);const label=document.createElement('span'),hint=document.createElement('small');label.textContent=item.label;hint.textContent=item.category+(item.shortcut?' · '+item.shortcut:'')+(b.disabled?' · Unavailable now':'');b.append(label,hint);b.onclick=()=>{if(!commandAvailable(item.action))return;close();runMenuAction(item.action)};list.append(b)}if(!results.length){const p=document.createElement('p');p.textContent='No matching commands. Try a tool name or menu category.';list.append(p)}}input.oninput=render;const keys=event=>{if(event.isComposing)return;const buttons=[...list.querySelectorAll('button:not(:disabled)')];if(!buttons.length)return;const index=buttons.indexOf(document.activeElement);if(['ArrowDown','ArrowUp'].includes(event.key)){event.preventDefault();buttons[index<0?(event.key==='ArrowDown'?0:buttons.length-1):(index+(event.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length].focus()}else if(event.target===input&&event.key==='Enter'){event.preventDefault();buttons[0].click()}else if(event.target!==input&&['Home','End'].includes(event.key)){event.preventDefault();buttons[event.key==='Home'?0:buttons.length-1].focus()}};input.onkeydown=keys;list.onkeydown=keys;render();input.focus()}
function showProductivity(){if(templateMode)return;state.snippets??=[];state.templates??=[];modal('Productivity',`<button class="wide" id="openCommands">Command search · Ctrl / ⌘ K</button><label>Document tags · comma separated<input id="documentTags" maxlength="250"></label><button id="saveTags">Save tags</button><div class="panel-divider"></div><h3>Reusable text snippets</h3><label>Name<input id="snippetName" maxlength="80"></label><label>Text<textarea id="snippetText" rows="3" maxlength="10000"></textarea></label><button id="saveSnippet">Save snippet</button><div id="snippetList"></div><div class="panel-divider"></div><button class="wide" id="manageSavedTemplates">Saved templates</button><div class="panel-divider"></div><button class="wide" id="insertColumnSection">Insert section / columns</button><button class="wide" id="openDesignTemplates">Design templates</button><label>Document heading color<input id="headingColor" type="color"></label><button id="saveHeadingColor">Apply heading color throughout document</button>`);const range={...selection};$('documentTags').value=(current().tags||[]).join(', ');$('headingColor').value=current().layout.headingColor||'#'+DOCUMENT_STYLES[current().layout.theme].color;action('saveHeadingColor',()=>{checkpoint();current().layout=normalizeLayout({...current().layout,headingColor:$('headingColor').value});layout();save();toast('Document heading color applied.')});action('saveTags',()=>{current().tags=$('documentTags').value.split(',').map(tag=>tag.trim().slice(0,30)).filter(Boolean).slice(0,10);save();renderList();toast('Tags saved.')});action('openCommands',showCommands);function snippets(){const list=$('snippetList');list.replaceChildren();state.snippets.forEach((snippet,i)=>{const b=document.createElement('button');b.className='wide';b.textContent='Insert '+snippet.name;b.onclick=()=>{close();editor.chain().focus().setTextSelection(range).insertContent(textContentJSON(snippet.text).content).run()};list.append(b)})}action('saveSnippet',()=>{const name=$('snippetName').value.trim(),text=$('snippetText').value;if(!name||!text)return;if(state.snippets.length>=30){toast('Up to 30 snippets per workspace.');return}state.snippets.push({name,text});save();snippets();$('snippetName').value='';$('snippetText').value=''});snippets();action('manageSavedTemplates',showTemplates);action('insertColumnSection',showSectionTools);action('openDesignTemplates',showDesignTemplates)}
function showSectionTools(){modal('Insert section','<p>Sections provide columns and distinct headers and footers. Balanced columns support DOCX. Sequential flow uses ODT or editable HTML. Editing stays continuous. Insert at the document level, outside tables.</p><label>Columns<select id="sectionColumns"><option>1</option><option selected>2</option><option>3</option></select></label><label>Column flow<select id="sectionColumnFlow"><option value="balance">Balance columns</option><option value="sequential">Fill each column top to bottom</option></select></label><p>Sequential columns support text and lists. Check their page flow in Page preview; editing stays continuous.</p><label>Orientation<select id="sectionOrientation"><option value="portrait">Portrait</option><option value="landscape">Landscape</option></select></label><label>Section paper<select id="sectionSize"><option value="">Document default</option><option value="A4">A4</option><option value="Letter">Letter</option><option value="Legal">Legal</option></select></label><label for="sectionMargin">Section margins in mm</label><input id="sectionMargin" type="number" min="5" max="50" step="0.001" inputmode="decimal" placeholder="Document default" aria-describedby="sectionMarginHelp sectionMarginError"><p id="sectionMarginHelp">Leave blank to inherit the document margin, or enter 5 to 50 mm.</p><p id="sectionMarginError" class="dialog-field-status" role="status"></p><label>Section header · blank inherits document<input id="sectionHeader" maxlength="120"></label><label class="check"><input id="sectionBlankHeader" type="checkbox"> No header text in this section</label><label>Section footer · blank inherits document<input id="sectionFooter" maxlength="120"></label><label class="check"><input id="sectionBlankFooter" type="checkbox"> No footer text in this section</label><label>Section page numbers<select id="sectionPageNumbers"><option value="">Document default</option><option value="show">Show</option><option value="hide">Hide</option></select></label><label>Section page-number style<select id="sectionPageNumberStyle"><option value="">Document default</option><option value="decimal">1, 2, 3</option><option value="lowerRoman">i, ii, iii</option><option value="upperRoman">I, II, III</option><option value="lowerLetter">a, b, c … aa, bb</option><option value="upperLetter">A, B, C … AA, BB</option></select></label><p>Hidden pages still count. Numbering continues unless a start number is set. Styles change the label, not the count.</p><label>Start page numbering at · blank continues<input id="sectionPageStart" type="number" min="1" max="9999" step="1"></label><label class="check"><input id="sectionPageBreak" type="checkbox" checked> Start on a new page</label><button id="insertSection" class="primary">Insert section</button>');const flow=$('sectionColumnFlow'),count=$('sectionColumns'),start=$('sectionPageBreak');const syncFlow=()=>{flow.disabled=count.value==='1';if(flow.disabled)flow.value='balance';start.disabled=flow.value==='sequential'||$('sectionPageStart').value!=='';if(start.disabled)start.checked=true};flow.onchange=syncFlow;count.onchange=syncFlow;$('sectionPageStart').oninput=syncFlow;syncFlow();for(const [flag,input]of [['sectionBlankHeader','sectionHeader'],['sectionBlankFooter','sectionFooter']])$(flag).onchange=()=>{$(input).disabled=$(flag).checked};const range={...selection};$('sectionMargin').oninput=()=>{$('sectionMargin').removeAttribute('aria-invalid');$('sectionMarginError').textContent=''};action('insertSection',()=>{const marginField=$('sectionMargin');if(marginField.validity.badInput||marginField.value!==''&&pageMargin(marginField.value)===null){$('sectionMarginError').textContent='Enter a margin from 5 to 50 mm, or leave it blank.';marginField.setAttribute('aria-invalid','true');marginField.focus();return}if(editor.isActive('table')){toast('Insert sections outside a table.');return}const startValue=$('sectionPageStart').value;if(startValue!==''&&!$('sectionPageStart').checkValidity()){$('sectionPageStart').reportValidity();return}if(startValue!==''&&editor.isActive('columnSection')){toast('Start page numbering in a document-level section, outside existing sections.');return}const attrs=sectionAttrs({columns:$('sectionColumns').value,columnFlow:$('sectionColumnFlow').value,orientation:$('sectionOrientation').value,size:$('sectionSize').value,margin:$('sectionMargin').value,pageNumberStyle:$('sectionPageNumberStyle').value,pageStart:$('sectionPageStart').value===''?null:Number($('sectionPageStart').value),pageNumbers:$('sectionPageNumbers').value===''?null:$('sectionPageNumbers').value==='show',header:$('sectionHeader').value,footer:$('sectionFooter').value,blankHeader:$('sectionBlankHeader').checked,blankFooter:$('sectionBlankFooter').checked,pageBreak:$('sectionPageBreak').checked});close();editor.chain().focus().setTextSelection(range).insertContent({type:'columnSection',attrs,content:[{type:'paragraph'}]}).run()})}
function showDesignTemplates(){modal('Design templates','<p>Create an editable starting layout. Replace its placeholder text with your own content.</p><button class="wide" id="templateFlyer">Flyer</button><button class="wide" id="templateWorksheet">Worksheet</button><button class="wide" id="templateNewsletter">Newsletter</button>');for(const [id,name]of [['templateFlyer','Flyer'],['templateWorksheet','Worksheet'],['templateNewsletter','Newsletter']])action(id,()=>{const objects=[{id:'background',type:'rect',x:40,y:40,width:820,height:920,fill:name==='Flyer'?'#e3efdf':'#f5f6f2',strokeWidth:0},{id:'title',type:'text',x:80,y:100,width:740,height:160,text:'Your '+name.toLowerCase()+' title',fontSize:64,bold:true,fill:'none'},{id:'intro',type:'text',x:80,y:280,width:740,height:140,text:'Add your introduction here.',fontSize:28,fill:'none'}];if(name==='Worksheet')for(let i=0;i<5;i++)objects.push({id:'line'+i,type:'line',x:80,y:480+i*80,width:730,height:20});else objects.push({id:'body',type:'text',x:80,y:470,width:720,height:380,text:name==='Flyer'?'Add the key details, date and contact information.':'Add your story, sections and updates.',fontSize:30,fill:'none'});const scene=normalizeScene({id:uuid(),title:name,description:'Editable '+name.toLowerCase()+' template',height:1000,objects});close();add('Untitled '+name.toLowerCase(),{type:'doc',content:[{type:'designCanvas',attrs:{scene}},{type:'paragraph'}]})})}
function showReview(){const blocks=[...blockReviewItems(editor.state.doc),...boundaryReviewItems(editor.state.doc)],comments=reviewItems(editor.state.doc,'comment'),changes=reviewItems(editor.state.doc,'reviewChange'),formats=formatReviewItems(editor.state.doc),reviewSnapshot=editor.state.doc,reviewWorkspace=state.id,reviewDocument=state.active;function reviewCurrent(){if(editor.state.doc===reviewSnapshot&&state.id===reviewWorkspace&&state.active===reviewDocument)return true;toast('The document changed. Open Review again.');return false}modal('Review and compare',`<label>Reviewer name<input id="reviewAuthor" maxlength="80"></label><label class="check"><input id="trackChanges" type="checkbox" ${current().layout.trackChanges?'checked':''}> Track text, formatting and block changes</label><p>Text edits in paragraphs and code blocks, and supported inline and paragraph formatting changes, are tracked. Structural and object edits are grouped within their supported container, including individual table cells and lists. Moves pair the original and destination blocks in one decision. Deleted copies are protected. Structural edits inside pending insertions create child suggestions; children can be decided independently. Bulk structural decisions resolve all retained layers. Review includes table-row insertions/deletions and tracked paragraph splits/joins. DOCX retains these and supported structural suggestions as native Word revisions. ODT retains supported native inline, whole-paragraph, whole-list/table and paragraph-boundary suggestions. Broader histories need the optional Retain complete review history for Slate Forge export choice or decisions before native export. HTML/device backups retain the complete supported review model. DOCX keeps nested suggestions in a Slate Forge review snapshot while Word shows the outer review layer; section changes inside a structural suggestion still need decisions. Native text edits above 5,000 changed characters per transaction are direct edits. Text edits can be tracked inside inserted suggestions, and later structural edits create nested suggestions. Review is local, with no accounts or live collaboration.</p><button class="wide" id="addComment">Add comment at selection or cursor</button><button class="wide" id="compareDocs">Compare documents</button><div class="writing-actions"><button id="acceptAllChanges">Accept all text changes</button><button id="rejectAllChanges">Reject all text changes</button></div><h3>Comments</h3><div id="commentItems"></div><h3>Text changes</h3><div id="changeItems"></div><h3>Structural and object changes</h3><div class="writing-actions"><button id="acceptAllBlocks">Accept all block changes</button><button id="rejectAllBlocks">Reject all block changes</button></div><div id="blockItems"></div><h3>Formatting changes</h3><div class="writing-actions"><button id="acceptAllFormatting">Accept all formatting</button><button id="rejectAllFormatting">Reject all formatting</button></div><div id="formatItems"></div>`);$('reviewAuthor').value=current().layout.reviewAuthor||'Reviewer';function setTracking(){const author=$('reviewAuthor').value.trim()||'Reviewer';current().layout=normalizeLayout({...current().layout,reviewAuthor:author,trackChanges:$('trackChanges').checked});editor.view.dispatch(editor.state.tr.setMeta(reviewKey,{enabled:current().layout.trackChanges,author}));save()}$('reviewAuthor').onchange=setTracking;$('trackChanges').onchange=setTracking;const range={...selection};for(const [id,accept]of [['acceptAllChanges',true],['rejectAllChanges',false]]){ $(id).disabled=!changes.length;action(id,()=>{const snapshot=editor.state.doc,workspace=state.id,documentId=state.active;modal(accept?'Accept all text changes?':'Reject all text changes?',`<p>This will ${accept?'accept':'reject'} all ${changes.length} text changes in this document, including changes outside the selection. Comments on retained text remain. You can undo this in one step.</p><button id="confirmAllChanges" class="primary">${accept?'Accept':'Reject'} all text changes</button><button id="cancelAllChanges">Cancel</button>`);action('cancelAllChanges',showReview);action('confirmAllChanges',()=>{if(snapshot!==editor.state.doc||workspace!==state.id||documentId!==state.active){toast('The document changed. Open Review again.');return}checkpoint();editor.view.dispatch(decideAllChanges(editor.state,accept));showReview()})})}action('addComment',()=>{const author=$('reviewAuthor').value.trim()||'Reviewer';modal('Add comment','<form id="commentForm" novalidate><label>Comment<textarea id="commentBody" maxlength="4000" rows="4" aria-describedby="commentHelp commentError"></textarea></label><p id="commentHelp">Enter starts a new line. Ctrl/⌘+Enter adds the comment.</p><p id="commentError" class="dialog-field-status" role="status"></p><button type="submit" id="saveComment" class="primary" aria-keyshortcuts="Control+Enter Meta+Enter">Add comment</button></form>');const commentDialog=dialogVersion;bindDialogForm($('commentForm'),()=>{if(dialogVersion!==commentDialog||!$('dialog').open||!reviewCurrent())return;const body=$('commentBody').value.trim();if(!body){$('commentError').textContent='Write a comment.';$('commentBody').focus();return}const attrs=reviewAttrs({id:uuid(),author,body,date:new Date().toISOString()}),tr=editor.state.tr;if(range.from===range.to){const cursor=editor.state.doc.resolve(range.from);if(!cursor.parent.canReplaceWith(cursor.index(),cursor.index(),editor.schema.nodes.commentAnchor)){toast('Place the cursor in a rich-text paragraph, or select text for a ranged comment.');return}tr.insert(range.from,editor.schema.nodes.commentAnchor.create(attrs))}else tr.addMark(range.from,range.to,editor.schema.marks.comment.create(attrs));close();editor.view.dispatch(tr.setMeta('forgeReviewApplying',true))},{modifiedEnter:true});$('commentBody').oninput=()=>{$('commentError').textContent=''};$('commentBody').focus()});for(const item of comments){const b=document.createElement('button');b.className='wide';b.textContent=(item.resolved?'Resolved · ':'')+item.author+': '+item.body;b.onclick=()=>{modal('Comment',`<p>${esc(item.text.slice(0,250))}</p><form id="commentEditForm" novalidate><label>Comment<textarea id="editComment" maxlength="4000" aria-describedby="editCommentHelp editCommentError"></textarea></label><p id="editCommentHelp">Enter starts a new line. Ctrl/⌘+Enter saves the comment.</p><p id="editCommentError" class="dialog-field-status" role="status"></p><button type="submit" id="saveCommentEdit" aria-keyshortcuts="Control+Enter Meta+Enter">Save comment</button></form><button id="resolveComment">${item.resolved?'Reopen':'Resolve'}</button><button id="removeComment">Remove comment</button><button id="jumpComment">Go to text</button>`);const commentDialog=dialogVersion;const commentCurrent=()=>dialogVersion===commentDialog&&$('dialog').open&&reviewCurrent();$('editComment').value=item.body;bindDialogForm($('commentEditForm'),()=>{if(!commentCurrent())return;const body=$('editComment').value;if(!body.trim()){$('editCommentError').textContent='Write a comment.';$('editComment').focus();return}editor.view.dispatch(updateComment(editor.state,item.id,{body}));close()},{modifiedEnter:true});$('editComment').oninput=()=>{$('editCommentError').textContent=''};$('editComment').focus();action('resolveComment',()=>{if(!commentCurrent())return;editor.view.dispatch(updateComment(editor.state,item.id,{resolved:!item.resolved}));close()});action('removeComment',()=>{if(!commentCurrent())return;editor.view.dispatch(updateComment(editor.state,item.id,null));close()});action('jumpComment',()=>{if(!commentCurrent())return;close();editor.chain().focus().setTextSelection({from:item.from,to:item.to}).scrollIntoView().run()})};$('commentItems').append(b)}if(!comments.length)$('commentItems').textContent='No comments.';for(const item of changes){const row=document.createElement('div');row.className='review-item';const p=document.createElement('p');p.textContent=item.author+' · '+item.text.slice(0,160);row.append(p);for(const accept of [true,false]){const b=document.createElement('button');b.textContent=accept?'Accept':'Reject';b.onclick=()=>{editor.view.dispatch(decideChange(editor.state,item.id,accept));showReview()};row.append(b)}$('changeItems').append(row)}if(!changes.length)$('changeItems').textContent='No tracked text changes.';for(const item of formats){const row=document.createElement('div');row.className='review-item';const label=document.createElement('p');label.textContent=item.author+(item.kind==='paragraphFormat'?' · Paragraph design · ':' · Formatting · ')+item.text.slice(0,160);row.append(label);for(const accept of [true,false]){const button=document.createElement('button');button.textContent=accept?'Accept':'Reject';button.onclick=()=>{if(!reviewCurrent())return;checkpoint();editor.view.dispatch(decideFormatting(editor.state,item.id,accept));showReview()};row.append(button)}const jump=document.createElement('button');jump.textContent='Go to text';jump.onclick=()=>{if(!reviewCurrent())return;close();editor.chain().focus().setTextSelection({from:item.from,to:item.to}).scrollIntoView().run()};row.append(jump);$('formatItems').append(row)}if(!formats.length)$('formatItems').textContent='No formatting changes.';for(const [id,accept]of [['acceptAllFormatting',true],['rejectAllFormatting',false]]){$(id).disabled=!formats.length;action(id,()=>{if(!reviewCurrent())return;const snapshot=editor.state.doc,workspace=state.id,documentId=state.active;modal(accept?'Accept all formatting changes?':'Reject all formatting changes?',`<p>This will ${accept?'accept':'reject'} all ${formats.length} formatting changes, including changes outside the selection. Text revisions and comments remain. Undo restores this decision in one step.</p><button id="confirmFormatting" class="primary">${accept?'Accept':'Reject'} formatting</button><button id="cancelFormatting">Cancel</button>`);action('cancelFormatting',showReview);action('confirmFormatting',()=>{if(snapshot!==editor.state.doc||workspace!==state.id||documentId!==state.active){toast('The document changed. Open Review again.');return}checkpoint();editor.view.dispatch(decideFormatting(editor.state,null,accept));showReview()})})}for(const item of blocks){const row=document.createElement('div'),label=document.createElement('p');label.textContent=item.author+' · '+(item.dormant?'In deleted parent · ':'')+(item.depth?'Nested · ':'')+(item.type?(item.type==='rowChange'?'Table row':'Paragraph boundary')+' · '+item.kind+' · ':((item.operation==='move'?'Move · ':'')+item.deleted+' deleted / '+item.inserted+' inserted blocks · '))+item.text;row.append(label);for(const accept of [true,false]){const button=document.createElement('button');button.textContent=accept?'Accept':'Reject';button.onclick=()=>{if(!reviewCurrent())return;try{const decision=decideStructuralReview(editor.state,item.id,accept);checkpoint();editor.view.dispatch(decision);showReview()}catch(error){toast(error.message)}};row.append(button)}$('blockItems').append(row)}if(!blocks.length)$('blockItems').textContent='No structural/object changes.';for(const [id,accept]of [['acceptAllBlocks',true],['rejectAllBlocks',false]]){$(id).disabled=!blocks.length;action(id,()=>{if(!reviewCurrent())return;modal(accept?'Accept all block changes?':'Reject all block changes?',`<p>This decides ${blocks.length} structural/object change groups, including their later edits. Undo restores the decision in one step.</p><button id="confirmBlockChanges" class="primary">Confirm</button><button id="cancelBlockChanges">Cancel</button>`);action('cancelBlockChanges',showReview);action('confirmBlockChanges',()=>{if(!reviewCurrent())return;try{const decision=decideStructuralReview(editor.state,null,accept);checkpoint();editor.view.dispatch(decision);showReview()}catch(error){toast(error.message)}})})}action('compareDocs',()=>{
 modal('Compare documents','<p>Compare the current document with another open document. Review text changes, paragraph formatting, structure, objects and page design. Exact-content moves and clearly similar rewritten passages can match automatically. Use manual matching below to resolve repeated or ambiguous blocks.</p><label>Compare with<select id="compareTarget"></select></label><label class="check"><input id="compareSemantic" type="checkbox"> Match rewritten English passages by meaning on this device</label><p>Optional local model download, about 23 MB. Text stays in this browser. Semantic matching considers up to 80 rewritten passages per document and the first 256 tokens of each passage; ambiguous results still need manual matching.</p><p id="compareSemanticStatus" role="status"></p><button id="runCompare">Compare</button><p id="compareSummary" role="status"></p><div id="compareChanges" class="compare-changes" aria-label="Text differences"></div><h3>Design and structure differences</h3><p id="compareDesignSummary" role="status"></p><div id="compareDesignDetails"></div><details><summary>Match repeated or rewritten blocks manually</summary><p>Choose corresponding passages or objects. A manual match takes priority for this comparison and does not edit either document. Choices include the first 1,000 supported blocks on each side.</p><label>Block in the other document<select id="compareMatchBefore"></select></label><label>Corresponding block in this document<select id="compareMatchAfter"></select></label><button id="compareAddMatch" disabled>Match these blocks</button><button id="compareResetMatches" disabled>Clear manual matches</button><div id="compareManualMatches" role="status"></div></details><div class="compare-grid"><label>Other document<textarea id="compareOld" readonly rows="12"></textarea></label><label>Current document<textarea id="compareNew" readonly rows="12"></textarea></label></div>');
 const semanticCache=new Map();let semanticAbort=null,compareSequence=0;activeDesignCleanup=()=>{semanticAbort?.abort();semanticCache.clear()};
 let matches=[],choices={before:[],after:[]},sourceSnapshot=null,currentSnapshot=null,targetId=null;
 for(const doc of state.docs.filter(d=>d.id!==state.active))$('compareTarget').append(new Option(doc.title,doc.id));
 $('compareTarget').onchange=()=>{matches=[];$('runCompare').click()};
 $('compareSemantic').onchange=()=>{semanticAbort?.abort();compareSequence++;$('runCompare').disabled=false;$('compareSemanticStatus').textContent='';if(!$('compareSemantic').checked)$('runCompare').click()};
 action('compareResetMatches',()=>{matches=[];$('runCompare').click()});
 action('compareAddMatch',()=>{
  const before=choices.before.find(item=>item.path===$('compareMatchBefore').value),after=choices.after.find(item=>item.path===$('compareMatchAfter').value),paragraphs=['paragraph','heading','codeBlock'];
  if(!before||!after)return;
  if(before.type!==after.type&&!(paragraphs.includes(before.type)&&paragraphs.includes(after.type))){toast('Match passages to passages, or objects of the same kind.');return}
  const overlaps=(a,b)=>a===b||a.startsWith(b+'/')||b.startsWith(a+'/');
  matches=matches.filter(match=>!overlaps(match.beforePath,before.path)&&!overlaps(match.afterPath,after.path));matches.push({beforePath:before.path,afterPath:after.path});$('runCompare').click();
 });
 action('runCompare',async()=>{
  const doc=state.docs.find(d=>d.id===$('compareTarget').value);if(!doc)return;semanticAbort?.abort();const abort=new AbortController(),request=++compareSequence,token=dialogVersion;semanticAbort=abort;
  if(targetId!==doc.id||sourceSnapshot!==doc.content||currentSnapshot!==editor.state.doc)matches=[];
  targetId=doc.id;sourceSnapshot=doc.content;currentSnapshot=editor.state.doc;
  const content=editor.getJSON();$('compareOld').value=generateText(finalDocumentJSON(doc.content),editor.options.extensions).slice(0,200000);$('compareNew').value=generateText(finalDocumentJSON(content),editor.options.extensions).slice(0,200000);
  let design=compareDocuments(doc.content,content,doc.layout,current().layout,{matchOverrides:matches}),semanticLimited=false;const semanticStatus=$('compareSemanticStatus');semanticStatus.textContent='';
  if($('compareSemantic').checked&&design.semanticCandidates.before.length&&design.semanticCandidates.after.length){
   $('runCompare').disabled=true;semanticStatus.textContent='Preparing on-device semantic comparison…';
   try{
    const {semanticBlockMatches}=await import('./src/semantic-comparison.mjs'),result=await semanticBlockMatches(design.semanticCandidates,{signal:abort.signal,cache:semanticCache,onProgress:progress=>{if(token===dialogVersion&&request===compareSequence)semanticStatus.textContent=progress.status==='progress'?'Comparing passages: '+progress.done+' of '+progress.total+'…':'Preparing the local comparison model…'}});
    if(abort.signal.aborted||request!==compareSequence||token!==dialogVersion||editor.state.doc!==currentSnapshot||doc.content!==sourceSnapshot)return;
    design=compareDocuments(doc.content,content,doc.layout,current().layout,{matchOverrides:[...matches,...result.matches]});semanticLimited=result.limited;semanticStatus.textContent=design.semanticMatches+' semantic block matches.'+(semanticLimited?' The model’s passage/length limits applied.':'')+' Review uncertain matches using the manual controls.';
   }catch(error){if(abort.signal.aborted||request!==compareSequence||token!==dialogVersion)return;semanticStatus.textContent='Semantic matching is unavailable: '+error.message+' The report below uses text similarity and your manual matches.'}
   finally{if(token===dialogVersion&&request===compareSequence)$('runCompare').disabled=false}
  }
  choices=design.matchChoices;
  for(const [side,id]of [['before','compareMatchBefore'],['after','compareMatchAfter']]){const select=$(id),previous=select.value;select.replaceChildren();for(const block of choices[side])select.append(new Option(block.path+' · '+block.type+' · '+(block.text||'(empty)'),block.path));if(choices[side].some(block=>block.path===previous))select.value=previous}
  $('compareAddMatch').disabled=!choices.before.length||!choices.after.length;$('compareResetMatches').disabled=!matches.length;
  const matchHost=$('compareManualMatches');matchHost.replaceChildren();for(const [index,match]of matches.entries()){const row=document.createElement('p'),remove=document.createElement('button');row.textContent=match.beforePath+' → '+match.afterPath+' ';remove.textContent='Remove match';remove.onclick=()=>{matches.splice(index,1);$('runCompare').click()};row.append(remove);matchHost.append(row)}
  $('compareDesignDetails').replaceChildren();for(const item of design.details){const row=document.createElement('p');row.textContent=item.path+' · '+item.description;$('compareDesignDetails').append(row)}
  $('compareDesignSummary').textContent=`${design.counts.structure} structure, ${design.counts.formatting} formatting, ${design.counts.objects} object and ${design.counts.page} page-design differences.`+(design.manualMatches?' '+design.manualMatches+' manual block matches.':'')+(design.semanticMatches?' '+design.semanticMatches+' semantic block matches.':'')+(design.limited?' Report is partial because of remaining ambiguity or matching/text/detail limits (10,000 nodes, 200,000 text characters per document and 200 details).':'')+' '+design.formattingScope;
  const diff=compareText($('compareOld').value,$('compareNew').value);$('compareChanges').replaceChildren();for(const part of diff.parts){const el=document.createElement(part.kind==='insert'?'ins':part.kind==='delete'?'del':'span');el.textContent=part.text;if(part.kind!=='equal')el.setAttribute('aria-label',part.kind==='insert'?'Added text':'Removed text');$('compareChanges').append(el)}
  $('compareSummary').textContent=diff.parts.some(p=>p.kind!=='equal')?'Comparing up to the first 200,000 characters of each document. Removed text is struck through; added text is underlined.'+(diff.coarse?' Large changed passages are shown as whole replacements.':''):'No text differences in the compared range (up to 200,000 characters per document).';
 });
})}

let referencesDoc=null,referencesCache=null,notesSignature='';
function currentReferences(){if(referencesDoc!==editor.state.doc){referencesDoc=editor.state.doc;referencesCache=referenceIndex(referencesDoc)}return referencesCache}
function renderNotes(){if(!editor)return;const notes=currentReferences().notes;let host=$('page-notes');if(!notes.length){host?.remove();notesSignature='';return}const signature=JSON.stringify(notes);if(host&&signature===notesSignature)return;notesSignature=signature;if(!host){host=document.createElement('section');host.id='page-notes';host.className='forge-footnotes';host.setAttribute('aria-label','Footnotes');$('editor').after(host)}host.replaceChildren();const title=document.createElement('h2');title.textContent='Notes';const list=document.createElement('ol');for(const note of notes){const item=document.createElement('li'),button=document.createElement('button');button.textContent=note.text;button.setAttribute('aria-label','Edit footnote '+note.number);button.onclick=()=>showFootnote(note.pos);item.id='sf-note-'+note.number;item.append(button);list.append(item)}host.append(title,list)}
function showFootnote(position){if(position===undefined&&editor.state.selection.node?.type.name==='footnote')position=editor.state.selection.from;const existing=Number.isInteger(position)?editor.state.doc.nodeAt(position):null;if(existing&&existing.type.name!=='footnote'){toast('Select the footnote again.');return}modal(existing?'Edit footnote':'Insert a footnote',`<p>Footnotes are numbered automatically. Notes use the Page design placement in paged editing and print preview; continuous editing lists them below the text. DOCX uses native footnotes.</p><label for="footnoteText">Note text</label><textarea id="footnoteText" maxlength="4000" rows="5" placeholder="Add a source, explanation or reference"></textarea><button class="primary" id="saveFootnote">${existing?'Save footnote':'Insert footnote'}</button>${existing?'<button class="danger" id="removeFootnote">Remove footnote</button>':''}`);$('footnoteText').value=existing?noteText(existing.attrs.text):'';const range={...selection};action('saveFootnote',()=>{const text=noteText($('footnoteText').value).trim();if(!text){toast('Enter some note text.');return}close();if(existing){if(editor.state.doc.nodeAt(position)?.type.name!=='footnote')return;editor.view.dispatch(editor.state.tr.setNodeMarkup(position,undefined,{...existing.attrs,text}));editor.commands.focus()}else editor.chain().focus().setTextSelection(range).insertContent({type:'footnote',attrs:{text,number:1}}).run()});if(existing)action('removeFootnote',()=>{close();editor.chain().focus().deleteRange({from:position,to:position+existing.nodeSize}).run()})}
function showTOC(position){if(position===undefined&&editor.state.selection.node?.type.name==='tableOfContents')position=editor.state.selection.from;const existing=Number.isInteger(position)?editor.state.doc.nodeAt(position):null;if(existing&&existing.type.name!=='tableOfContents')return;modal(existing?'Edit table of contents':'Insert table of contents',`<p>Your contents updates automatically from Heading 1–6 paragraphs. Select an entry to jump to that section. Editor and HTML contents show heading titles; DOCX and ODT include live contents fields whose page numbers can update in a word processor.</p><label for="tocTitle">Title</label><input id="tocTitle" maxlength="80"><label for="tocStart">First heading level</label><select id="tocStart">${[1,2,3,4,5,6].map(level=>`<option value="${level}">Heading ${level}</option>`).join('')}</select><label for="tocDepth">Last heading level</label><select id="tocDepth">${[1,2,3,4,5,6].map(level=>`<option value="${level}">Heading ${level}</option>`).join('')}</select><button class="primary" id="saveTOC">${existing?'Save contents':'Insert contents'}</button>${existing?'<button class="danger" id="removeTOC">Remove contents</button>':''}`);$('tocTitle').value=String(existing?.attrs.title||'Contents');$('tocDepth').value=String(tocDepth(existing?.attrs.depth));$('tocStart').value=String(tocStart(existing?.attrs.startDepth,existing?.attrs.depth));const range={...selection};action('saveTOC',()=>{if(Number($('tocStart').value)>Number($('tocDepth').value)){toast('The first heading level must not exceed the last.');return}const attrs={title:$('tocTitle').value.trim()||'Contents',depth:tocDepth($('tocDepth').value),startDepth:tocStart($('tocStart').value,$('tocDepth').value),entries:[]};close();if(existing){editor.view.dispatch(editor.state.tr.setNodeMarkup(position,undefined,attrs));editor.commands.focus()}else editor.chain().focus().setTextSelection(range).insertContent({type:'tableOfContents',attrs}).run()});if(existing)action('removeTOC',()=>{close();editor.chain().focus().deleteRange({from:position,to:position+existing.nodeSize}).run()})}
function showSymbols(){modal('Symbols and date','<p>Insert a character or today’s date at the cursor. Inserted dates are ordinary editable text.</p><div class="symbol-grid">'+SPECIAL_CHARACTERS.map(([name,symbol],i)=>`<button data-symbol="${i}" aria-label="${name}" title="${name}">${symbol==='\u00a0'?'NBSP':esc(symbol)}</button>`).join('')+'</div><button class="wide" id="insertDate">Insert today’s date</button>');const range={...selection};for(const button of document.querySelectorAll('[data-symbol]'))button.onclick=()=>{const text=SPECIAL_CHARACTERS[Number(button.dataset.symbol)][1];close();editor.chain().focus().setTextSelection(range).insertContent({type:'text',text}).run()};action('insertDate',()=>{const text=new Intl.DateTimeFormat(current().layout.language,{dateStyle:'long'}).format(new Date());close();editor.chain().focus().setTextSelection(range).insertContent({type:'text',text}).run()})}
function showWritingTools(){modal('Writing tools',`<p>Transform selected text while preserving its formatting and paragraph structure. Every edit can be undone.</p><div class="writing-actions"><button id="caseUpper">UPPERCASE</button><button id="caseLower">lowercase</button><button id="normalizeSpaces">Collapse repeated spaces</button><button id="clearTextMarks">Clear text formatting</button></div><label for="documentLanguage">Document language</label><select id="documentLanguage">${Object.entries(WRITING_LANGUAGES).map(([id,name])=>`<option value="${id}">${name}</option>`).join('')}</select><label class="check"><input type="checkbox" id="nativeSpellcheck" ${spelling?'checked':''}> Browser spelling suggestions</label><p>Suggestions depend on your browser and installed dictionaries. Language is saved with the document and included in HTML and DOCX exports.</p><button class="wide" id="manageNotes">Footnotes</button><button class="wide" id="writingSymbols">Symbols and date</button>`);const range={...selection};$('documentLanguage').value=current().layout.language;$('documentLanguage').onchange=()=>{checkpoint();current().layout=normalizeLayout({...current().layout,language:$('documentLanguage').value});layout();save()};$('nativeSpellcheck').onchange=()=>{spelling=$('nativeSpellcheck').checked;try{localStorage.setItem('slate-forge.spellcheck',String(spelling))}catch{toast('Spelling preference could not be remembered.')}layout()};function transform(kind){if(range.from===range.to){toast('Select text in your document first.');return}close();try{if(!transformSelectedText(editor.view,range,kind,current().layout.language))toast('The selected text already matches.')}catch(error){toast(error.message)}editor.commands.focus()};action('caseUpper',()=>transform('upper'));action('caseLower',()=>transform('lower'));action('normalizeSpaces',()=>transform('spaces'));action('clearTextMarks',()=>{if(range.from===range.to){toast('Select text first.');return}close();editor.view.dispatch(clearFormattingTransaction(editor.state,range).scrollIntoView());editor.commands.focus()});action('writingSymbols',showSymbols);action('manageNotes',()=>{const notes=currentReferences().notes;modal('Footnotes','<p>Notes follow their reference when you move or edit text. Removing a reference removes its note.</p><button class="primary" id="newFootnote">Insert a footnote</button><div id="noteList"></div>');for(const note of notes){const button=document.createElement('button');button.className='wide note-list-item';button.textContent=note.number+'. '+note.text;button.onclick=()=>showFootnote(note.pos);$('noteList').append(button)}if(!notes.length)$('noteList').textContent='No footnotes yet.';action('newFootnote',()=>showFootnote())})}
// A recovery can replace the workspace while keeping its ID. Ending also
// invalidates pending output immediately, even when storage cleanup fails.
let workspaceEpoch=0;
function workspaceGuard(){
 const owner=state,id=owner.id,epoch=workspaceEpoch;
 return ()=>!deviceEnding&&epoch===workspaceEpoch&&state===owner&&owner.id===id;
}
let templateWrite=null,deviceDatabase=null,deviceWriter=null,deviceTimer=null,deviceDirty=false,deviceVersion=0,deviceError='',deviceEnding=false;
function renderSaveStatus(){const failed=dirty||!!deviceError||!!toolsError;$('storageWarning').hidden=!failed;const warning=$('storageWarning').querySelector('span'),message=toolsError||deviceError||'This tab could not be saved. Export a backup before leaving.';
 if(warning.textContent!==message)warning.textContent=message;
 const label=failed?'Save problem — export a backup':deviceDirty?'Saving on this device…':'Saved on this device';
 const displayLabel=templateMode?(templateMode.dirty?'Unsaved template changes':'Editing a template'):label;
 if($('saveState').textContent!==displayLabel)$('saveState').textContent=displayLabel;
 $('deviceStatus').textContent=deviceError?'Device save unavailable':deviceDirty?'Saving…':'Saved on this browser';if($('designSaveStatus'))$('designSaveStatus').textContent=$('saveState').textContent;if($('designBackup'))$('designBackup').hidden=!failed;workspaceHome?.refreshSaveStatus()}
function scheduleDeviceSave(){if(deviceEnding)return;if(!deviceWriter){deviceError||='Device storage is unavailable. Export a backup before closing.';return}deviceDirty=true;deviceVersion++;clearTimeout(deviceTimer);deviceTimer=setTimeout(()=>flushDeviceSave().catch(()=>{}),300)}
async function flushDeviceSave(){if(templateWrite)await templateWrite;clearTimeout(deviceTimer);if(deviceEnding||!deviceDirty)return;if(!deviceWriter)throw Error(deviceError||'Device storage is unavailable.');return deviceSaveDrain.flush()}

async function saveWorkspaceNow(){if(templateMode)return saveEditedTemplate();try{checkpoint();save();await flushDeviceSave();await flushRecovery();if(dirty||deviceDirty||deviceError||recoveryDirty||toolsPending||toolsError)throw Error(toolsError||deviceError||'Some changes still need saving. Check App status or export a backup.');toast('Workspace saved on this device.')}catch(error){toast(error.message)}}
function mountClearData(body){
 const scope=document.createElement('details'),active=workspaceGuard();
 scope.innerHTML=`<summary>Clear my data</summary>
 <p>Only this browser. Clear the current workspace to remove its documents, history, trash, templates, snippets, PDFs and scans. Other workspaces, Server data, downloaded backups and settings remain. This cannot be undone. Close other tabs first.</p>
 <label>Type CLEAR to remove this workspace<input autocomplete="off" data-confirm-local></label>
 <button type="button" class="danger" data-clear-local>Clear current workspace only</button>
 <p>Encrypted recovery copies remain locked. To remove one separately, enter its private code. This also removes access to that copy from any other workspace using it here.</p>
 <label>Recovery code<input data-remove-code type="password" autocomplete="off"></label>
 <label class="check"><input type="checkbox" data-confirm-code> Permanently remove this encrypted copy</label>
 <button type="button" class="danger" data-clear-code>Delete recovery copy only</button>
 <p role="status"></p>`;
 body.append(scope);
 const field=key=>scope.querySelector('[data-'+key+']');
 const status=scope.querySelector('[role=status]');
 const valid=()=>active()&&scope.isConnected&&$('workspaceHome').open&&!templateMode;
 async function clear(recovery){
  if(!valid()||committingRestore||toolsPending||templateWrite){status.textContent='Finish pending saves first.';return}
  if(recovery?!field('confirm-code').checked:field('confirm-local').value!=='CLEAR'){
   status.textContent=recovery?'Confirm removal of the encrypted copy.':'Type CLEAR first.';return;
  }
  try{
   if(interruptedRestore(localStorage,state.id)){status.textContent='Review the interrupted restore first.';return}
  }catch{status.textContent='Unable to check restore status. Nothing was removed.';return}
  const code=field('remove-code').value.trim();
  const home=$('workspaceHome'),hold=e=>e.preventDefault();
  home.addEventListener('cancel',hold);home.inert=true;
  try{
   await withRestoreLock(navigator.locks,state.id,async()=>{
    if(!valid())return;
    if(recovery){
     const {id}=parseRecoveryCode(code);
     if(id===state.recoveryId){await flushRecovery();await recoveryWriter?.tail}
     if(!valid())return;
     await recoveryStore().remove(code);
     if(active()&&id===state.recoveryId){stopRecovery();state.recoveryId=null;save()}
     field('remove-code').value='';field('confirm-code').checked=false;
     status.textContent='Encrypted copy removed. Ordinary documents were kept.';
    }else{
     await flushDeviceSave();await flushRecovery();
     if(!valid()||deviceError||deviceDirty||!deviceWriter)throw Error('Resolve pending saves first.');
     await removeCurrentWorkspace();
     if(deviceError)status.textContent=deviceError;
    }
   },()=>{status.textContent='Another tab is restoring this workspace.'});
  }catch(error){status.textContent=error.message||'Removal could not be verified.'}
  finally{home.inert=false;home.removeEventListener('cancel',hold)}
 }
 field('clear-local').onclick=()=>clear(false);
 field('clear-code').onclick=()=>clear(true);
}
function renderDeviceStorage(body,notify){body.innerHTML=('<p>Documents save automatically on this browser, even with encrypted recovery off. Each workspace has a random local token, not a hardware device ID. No app account is required. Closing and reopening restores saved work. Anyone using this browser profile can open ordinary saved documents. Use End session to remove this workspace on shared devices.</p><button class="wide" id="saveDeviceNow">Save on device now</button><button class="wide primary" id="requestDevicePersistence">Allow persistent device storage</button><p id="persistenceStatus" role="status">Checking storage permission…</p><p>The browser may show a permission prompt or decide automatically. If permission is declined, saving still works but the browser may evict data. Clearing site data removes saved work regardless of permission. Keep exported backups.</p><h3>Workspace capacity</h3><p id="workspaceCapacity"></p><p id="storageCapacityEstimate" role="status">Checking available storage…</p><button id="refreshStorageCapacity" class="wide">Refresh capacity</button><h3>Saved workspaces on this browser</h3><div id="savedWorkspaces">Loading…</div>');const workspaceId=state.id;async function refreshCapacity(){if(workspaceId!==state.id)return;const stats=workspaceUsage(state);$('workspaceCapacity').textContent=`${stats.documents} of ${stats.documentLimit} documents · ${stats.deleted} deleted · ${stats.historyEntries} history entries · ${(stats.bytes/1048576).toFixed(1)} MB of text, embedded images and history.`+(tabCache.reduced?' Tab cache is reduced; committed work reopens from device storage.':'');const output=$('storageCapacityEstimate');try{const estimate=formatStorageEstimate(await navigator.storage?.estimate?.());if(!output.isConnected||workspaceId!==state.id)return;output.textContent=estimate?`${estimate.usedMB} MB used of approximately ${estimate.quotaMB} MB for this site (${estimate.percent}%). `+(estimate.nearLimit?'Storage is nearly full. Export backups and remove unused files or workspaces.':'This includes offline components and saved document tools. Browser capacity can change.'):'The browser does not provide a storage-capacity estimate.'}catch{if(output.isConnected)output.textContent='Storage capacity could not be checked.'}}action('refreshStorageCapacity',refreshCapacity);refreshCapacity();const output=$('persistenceStatus');navigator.storage?.persisted?.().then(granted=>{if(output.isConnected)output.textContent=granted?'Persistent storage is allowed.':'Persistent storage has not been granted.'}).catch(()=>{if(output.isConnected)output.textContent='Permission status is unavailable.'});if(!navigator.storage?.persist)output.textContent='Persistent storage permission is unavailable in this browser context.';action('saveDeviceNow',async()=>{try{deviceDirty=true;await flushDeviceSave();notify('Workspace saved on this device.')}catch(error){notify(error.message)}});action('requestDevicePersistence',async()=>{const result=await requestPersistence(navigator.storage);if(output.isConnected)output.textContent={granted:'Persistent storage allowed. Manual clearing still removes saved work.',denied:'The browser did not grant persistent storage. Device saving remains available.',unavailable:'Persistent storage permission is unavailable.'}[result]});const list=$('savedWorkspaces');deviceDatabase?.summaries().then(records=>{if(!list.isConnected)return;list.replaceChildren();for(const record of records){const button=document.createElement('button');button.className='wide';const titles=record.titles;button.textContent=titles.slice(0,2).join(' · ')+(record.documentCount>2?' +'+(record.documentCount-2):'');button.setAttribute('aria-label','Open workspace: '+button.textContent);button.disabled=record.id===state.id;button.onclick=()=>openDeviceWorkspace(record.id,notify);const small=document.createElement('small');small.textContent=record.id===state.id?'Current workspace':new Date(record.updated).toLocaleString();button.append(small);list.append(button)}if(!records.length)list.textContent='No saved workspaces yet.'}).catch(()=>{if(list.isConnected)list.textContent='Saved workspaces could not be read.'});if(!deviceDatabase)list.textContent='Device storage is unavailable.'}
async function workspaceIsOpen(id){if(!('BroadcastChannel'in window))return false;const probe=new BroadcastChannel('document-studio-tabs-v1'),token=uuid();let owned=false;probe.onmessage=e=>{if(e.data.kind==='owned'&&e.data.token===token)owned=true};probe.postMessage({kind:'probe',id,token});await new Promise(resolve=>setTimeout(resolve,250));probe.close();return owned}
async function openDeviceWorkspace(id,notify){if(committingRestore){notify(restoreBusy);return}const sessionId=state.id,token=dialogVersion;try{await flushDeviceSave();await flushRecovery();const record=await deviceDatabase.get(id);if(!record?.state||record.ended)throw Error('This workspace is no longer available.');if(await workspaceIsOpen(id))throw Error('This workspace is open in another tab. Use that tab or close it first.');if(sessionId!==state.id||token!==dialogVersion||!$('workspaceHome').open)return;if(committingRestore){notify(restoreBusy);return}stopRecovery();clearSessionUI();state=record.state;toolsError=hasToolDrafts(state.id)?'Unsaved PDF edits remain in this tab. Export a complete backup before closing.':'';deviceWriter=new DeviceWriter(deviceDatabase,record.revision);deviceDirty=false;deviceError='';workspaceHome.close();openDoc(state.active);if(state.recoveryId)recoveryStatus('Recovery locked — unlock to resume');toast('Saved workspace opened.');reportInterruptedRestore()}catch(error){notify(error.message)}}

let recoveryWriter=null,recoveryTimer=null,recoveryDirty=false,recoveryVersion=0,recoveryDatabase=null,recoveryLastSaved='';
function recoveryAvailable(){return !!(globalThis.crypto?.subtle&&globalThis.indexedDB)}
function recoveryStatus(message){$('recoveryStatus').textContent=message;$('storageMode').textContent=recoveryWriter?'Device + recovery':'Device storage'}
function scheduleRecovery(){if(!recoveryWriter)return;recoveryDirty=true;recoveryVersion++;recoveryStatus('Recovery: saving…');clearTimeout(recoveryTimer);recoveryTimer=setTimeout(()=>flushRecovery().catch(()=>{}),800)}
async function flushRecovery(){clearTimeout(recoveryTimer);return recoverySaveDrain.flush()}

const deviceSaveDrain=new SaveDrain({read:()=>({writer:deviceEnding?null:deviceWriter,dirty:deviceDirty,version:deviceVersion,value:state}),onSaved:version=>{if(version===deviceVersion){deviceDirty=false;deviceError='';dirty=false}renderSaveStatus()},onError:error=>{deviceError=error.message;renderSaveStatus()}});
const recoverySaveDrain=new SaveDrain({read:()=>({writer:recoveryWriter,dirty:recoveryDirty,version:recoveryVersion,value:state}),onSaved:version=>{recoveryLastSaved=new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});if(version===recoveryVersion){recoveryDirty=false;recoveryStatus('Recovery saved '+recoveryLastSaved);$('recoveryWarning').hidden=true}},onError:error=>{recoveryDirty=true;recoveryStatus('Recovery not saved');$('recoveryWarning').hidden=false;$('recoveryWarningText').textContent=error.message}});
function completeRecoveryWriter(code,revision){return new RecoveryWriter(code,revision,recoveryDatabase,crypto,async id=>encodeRecoveryPDFs(await toolStore().list(id,{includeDrafts:true})),id=>collectOCRBackup(ocrDraftStore(),id))}
function stopRecovery(){clearTimeout(recoveryTimer);recoveryWriter=null;recoveryDirty=false;recoveryLastSaved='';$('recoveryWarning').hidden=true;recoveryStatus('Recovery off')}
function openSettings(category){if(!templateAllows(category))return;
 if($('dialog').open)close();
 workspaceHome.open('Settings',category);
}
function renderSettings(category,body,select){
 dialogVersion++;
 const controller=new AbortController();
 const signal=controller.signal;
 const feedback=$('settingsFeedback');
 const notify=message=>{if(!signal.aborted&&feedback.isConnected)feedback.textContent=message};
 const showBackups=()=>workspaceHome.open('Session');
 switch(category){
  case 'deviceStorage':renderDeviceStorage(body,notify);mountClearData(body);break;
  case 'recovery':renderRecovery(body,notify);break;
  case 'offlineTools':renderOfflinePreparation(body,controller);break;
  case 'appStatus':renderAppStatus(body,select,showBackups);break;
  case 'installApp':renderInstall(body,signal);break;
  case 'shortcuts':renderShortcuts(body);break;
  case 'gettingStarted':renderGettingStarted(body,select,showBackups);break;
 }
 return ()=>{dialogVersion++;controller.abort()};
}
function renderInstall(body,signal){
 body.innerHTML=`<p id="installState" role="status"></p>
 <button type="button" class="primary" id="installNow">Install Slate Forge</button>
 <p>On iPhone or iPad, open this page in Safari, choose Share, then Add to Home Screen. On desktop or Android, look for Install app in the browser menu.</p>
 <p>Documents stay in this browser profile. Download a backup before changing browsers or devices.</p>`;
 const button=$('installNow'),state=$('installState');
 function refresh(){
  const installed=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true||$('installApp').textContent==='App installed';
  button.disabled=false;button.hidden=installed||!installPrompt;
  state.textContent=installed?'Slate Forge is installed.':installPrompt?'Ready to install on this device.':'Use your browser’s installation options below.';
 }
 addEventListener('appinstalled',refresh,{signal});
 addEventListener('beforeinstallprompt',refresh,{signal});
 refresh();
 button.onclick=async()=>{
  const prompt=installPrompt;
  if(!prompt)return;
  installPrompt=null;
  button.disabled=true;
  try{
   await prompt.prompt();
   const choice=await prompt.userChoice;
   refresh();
   if(choice.outcome==='accepted')state.textContent='Installation requested.';
  }catch{refresh();state.textContent='Use your browser’s install menu.'}
 };
}
function renderRecovery(body,notify){if(!recoveryAvailable()){body.innerHTML=('<p>Encrypted recovery requires HTTPS, Web Crypto and IndexedDB. It is unavailable in this browser context. Export files to keep your work.</p>');return}recoveryDatabase??=recoveryStore();if(recoveryWriter){body.innerHTML=(`<p>Encrypted recovery is on for this workspace. ${recoveryLastSaved?'Last saved '+esc(recoveryLastSaved)+'.':''}</p><p>Keep your code private. It is needed again after reloading, returning, or ending a session. There is no password reset.</p><button class="wide" id="saveRecoveryNow">Save recovery now</button><button class="wide" id="showRecoveryCode">Show recovery code</button>`);action('saveRecoveryNow',async()=>{try{recoveryDirty=true;await flushRecovery();notify('Recovery saved on this browser.')}catch(error){notify(error.message)}});action('showRecoveryCode',()=>{let label=document.createElement('label');label.textContent='Recovery code';let field=document.createElement('textarea');field.readOnly=true;field.value=recoveryWriter.code;field.setAttribute('aria-label','Recovery code');body.append(label,field);field.select()});return}
 body.innerHTML=('<p>Keep a separate encrypted recovery copy of documents and saved PDFs on this browser. Ordinary device saves still reopen without a code. No documents or codes are sent to a server.</p><button class="wide" id="createRecovery">Enable recovery for this workspace</button><div class="panel-divider"></div><label for="recoveryCodeInput">Open an existing recovery copy</label><input id="recoveryCodeInput" type="password" autocomplete="off" spellcheck="false" placeholder="Paste your DS1 recovery code"><label class="check"><input id="replaceRecoveryWorkspace" type="checkbox"> Replace this tab’s workspace with the recovered copy</label><button class="wide" id="resumeRecovery" hidden>Unlock recovery and keep this tab’s work</button><button class="primary" id="openRecovery">Replace with recovery copy</button><p>Export current work before replacing it. Recovery works only on the browser/profile where the copy was saved. Losing the code or clearing site data can make it unrecoverable.</p>');
 action('createRecovery',()=>{const code=createRecoveryCode();
  body.innerHTML='<h3>Save your recovery code</h3><p>Save this code somewhere private before enabling recovery. Anyone with the code can unlock its copy on this browser. We cannot recover a lost code.</p><label for="newRecoveryCode">Recovery code</label><textarea id="newRecoveryCode" readonly></textarea><label class="check"><input type="checkbox" id="savedRecoveryCode"> I have saved this code somewhere private</label><button id="confirmRecovery" class="primary">Enable encrypted recovery</button><button id="cancelRecovery">Cancel</button>';
  action('cancelRecovery',()=>openSettings('recovery'));
  $('newRecoveryCode').value=code;$('newRecoveryCode').focus();
  action('confirmRecovery',async()=>{if(committingRestore){notify(restoreBusy);return}if(!$('savedRecoveryCode').checked){notify('Save the recovery code and tick the checkbox first.');return}let sessionId=state.id,token=dialogVersion;const button=$('confirmRecovery');button.disabled=true;try{let writer=completeRecoveryWriter(code,0);await writer.save(state);if(sessionId!==state.id||token!==dialogVersion||!button.isConnected)return;recoveryWriter=writer;state.recoveryId=parseRecoveryCode(code).id;recoveryLastSaved=new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});recoveryStatus('Recovery enabled');save();openSettings('recovery');$('settingsFeedback').textContent='Encrypted recovery enabled. Keep your code safe.'}catch(error){notify('Recovery could not be enabled: '+error.message);if(button.isConnected)button.disabled=false}})});
 async function openSavedRecovery(resume=false){
  if(committingRestore){notify(restoreBusy);return}
  if(!resume&&!$('replaceRecoveryWorkspace').checked){notify('Confirm replacing this tab’s workspace first.');return}
  const code=$('recoveryCodeInput').value.trim(),sessionId=state.id,token=dialogVersion,active=workspaceGuard();
  const valid=()=>active()&&token===dialogVersion&&$('workspaceHome').open&&!templateMode;
  try{
   const {id}=parseRecoveryCode(code),record=await recoveryDatabase.get(id),payload=await openWorkspace(record,code);
   if(!valid())return;
   checkRestoreCapacity(payload);
   if(!Array.isArray(payload.trash))throw Error('The recovery copy has an invalid workspace.');
   if(resume){
    if(interruptedRestore(localStorage,state.id)){notify('Reopen the workspace and review the interrupted restore before resuming recovery.');return}
    if(id!==state.recoveryId)throw Error('Use the recovery code belonging to this tab’s workspace.');
    recoveryWriter=completeRecoveryWriter(code,record.revision);
    openSettings('recovery');
    scheduleRecovery();
    $('settingsFeedback').textContent='Recovery unlocked. This tab’s latest work was kept.';
    return;
   }
   const extras=restoredExtras(payload),docs=payload.docs.map(importDoc),trash=payload.trash.map(importDoc);
   const ocr=validateOCRBackup(payload.__recoveryOCR),pdfs=decodeRecoveryPDFs(payload.__recoveryPDFs),records=[];
   if(pdfs.length){
    const {loadPDF,normalizePDFState}=await import('./src/pdf-model.mjs');
    for(const item of pdfs){
     const pdf=await loadPDF(item.bytes);
     records.push({...item,id:uuid(),workspace:sessionId,state:normalizePDFState(item.state,pdf.getPageCount())});
    }
   }
   await commitRestore({valid,records,ocr,replace:true,apply(){
    stopRecovery();
    clearSessionUI();
    const selected=docs[Math.max(0,payload.docs.findIndex(d=>d.id===payload.active))].id;
    state={...fresh(),id:sessionId,docs,trash,...extras,active:selected};
    workspaceHome.close();
    return selected;
   },complete(){
    // Do not let ordinary autosave replace the encrypted source with a
    // partial restore, even if the next edit happens immediately.
    recoveryWriter=completeRecoveryWriter(code,record.revision);
    state.recoveryId=id;
    save();
    toast('Workspace recovered from this browser.');
   }});
  }catch(error){if(valid())notify('Could not recover: '+error.message)}
 }
 action('openRecovery',()=>openSavedRecovery(false));action('resumeRecovery',()=>openSavedRecovery(true));$('resumeRecovery').hidden=!/^[a-f0-9]{24}$/.test(state.recoveryId||'');
}
function renderGettingStarted(body,select,showBackups){body.innerHTML=('<p>Write and format in Continuous editing, then use File → Export and print for a separate copy. Layout, review and PDF tools have format-specific limits. Keep originals, inspect exported files and use the supported-workflow guide below.</p><p><strong>Documents save on this browser/profile.</strong> They do not sync to an account. Private browsing, clearing site data, device loss or browser eviction can remove them. Save warnings need attention before closing the tab.</p><p>File → Backups includes documents, history, PDFs and OCR drafts. Save the downloaded file, then restore through Open a file. Encrypted backups need their original password.</p><p>Moving from the original Site to GitHub Pages changes the address that owns browser storage. Export a complete backup at the old address and import it at the new address before removing the original.</p><button id="guideBackup" class="wide">Go to Backups</button><button id="guideImport" class="wide">Open a document or backup</button><button id="guideStatus" class="wide">Check saving and offline status</button><p><a href="./help.html#support-matrix" target="_blank" rel="noopener">Supported workflows and file limits</a></p><p><a href="./help.html" target="_blank" rel="noopener">Read the full guide and known limits</a></p>');action('guideBackup',showBackups);action('guideImport',()=>{workspaceHome.close();$('import').click()});action('guideStatus',()=>select('appStatus',true))}
function setupWelcome(){
 $('welcomeBanner').hidden=true;if($('startupHelp'))$('startupHelp').hidden=true;
 workspaceHome=initWorkspaceHome({renderSettings,
 onInitialSetup:()=>runMenuAction(appearance.options().defaultView==='paged'?'pagedEditing':'continuousEditing'),saveStatus:()=>({label:$('saveState').textContent,failed:dirty||!!deviceError||!!toolsError,pending:deviceDirty,detail:toolsError||deviceError||(dirty?'This tab could not be saved. Export a backup before leaving.':deviceDirty?'Keep this page open until saving finishes.':'Changes save automatically in this browser.')}),renderTemplates:mountSavedTemplates,mountLibrary:mountBackstageLibrary,onTemplate:createBuiltInTemplate,documents:()=>state.docs,activeId:()=>state.active,onOpen:id=>{openDoc(id);focusEditor()},onCreate:()=>{if(state.docs.length===1&&current().title==='Untitled document'&&editor.isEmpty&&!current().history?.length){focusEditor();return}add('Untitled document','<p></p>')},onAction:runMenuAction,appearance,onFocus:()=>{livePages?.refresh();screenZoom?.refresh();focusEditor()},selectRibbon:name=>menus.select(name)});
 $('sidebarToggle').onclick=()=>{if(!templateMode)workspaceHome.open('Documents',undefined,$('sidebarToggle'))};
 $('openGettingStarted').onclick=()=>workspaceHome.showOnboarding();$('dismissWelcome').onclick=()=>{$('welcomeBanner').hidden=true};
 workspaceHome.start({direct:!!launchAction(location.search)});
}
function wireDeviceFeatures(){setupWelcome();for(const name of ['deviceStorage','appearance','recovery'])action(name,()=>openSettings(name));action('recoveryWarningOpen',()=>openSettings('recovery'));addEventListener('pagehide',()=>{flushDeviceSave().catch(()=>{});flushRecovery().catch(()=>{})});document.addEventListener('visibilitychange',()=>{if(document.hidden){flushDeviceSave().catch(()=>{});flushRecovery().catch(()=>{})}});setupPWA()}
let installPrompt=null,offlineShellStatus='Checking…',offlinePreparing=false;
function handleShortcut(){const action=launchAction(location.search);if(!action)return;const url=new URL(location.href);url.searchParams.delete('action');history.replaceState(null,'',url);if(action==='new')showTemplates();if(action==='open')$('import').click();if(action==='storage')openSettings('deviceStorage');if(action==='pdf')showDocumentTool('pdf');if(action==='ocr')showDocumentTool('ocr')}
function updateNetworkStatus(){const offline=navigator.onLine===false;$('connectionStatus').textContent=offline?'Offline':'On device';$('connectionStatus').dataset.offline=String(offline);$('connectionStatus').title=offline?'Offline — documents save on this device':'Documents save on this device; open app status'}
async function renderOfflinePreparation(body,abort){
 body.innerHTML=('<p>Download PDF, OCR and comparison components for use on this browser without a connection. Keep this panel open until preparation finishes. This can use substantial device storage.</p><p id="offlinePreparationStatus" role="status">Checking components…</p><progress aria-label="Offline components cached" id="offlinePreparationProgress" value="0" max="1"></progress><button id="prepareOfflineButton" class="primary" disabled>Prepare PDF and OCR</button><button id="cancelOfflinePreparation" disabled>Cancel download</button>');
 const output=$('offlinePreparationStatus'),start=$('prepareOfflineButton'),cancel=$('cancelOfflinePreparation'),progress=$('offlinePreparationProgress');
 try{if(!isSecureContext||!('serviceWorker'in navigator))throw Error('Offline preparation requires HTTPS and service-worker support.');const manifest=await workerManifest(navigator.serviceWorker.controller||appUpdates.registration?.active);if(!output.isConnected)return;const status=await offlineInventory(manifest);if(!output.isConnected)return;output.textContent=status.shellReady?status.ready+' of '+status.total+' components cached.':'The app shell is not cached on this host. Reconnect and reopen the app.';start.disabled=!status.shellReady||status.ready===status.total;progress.max=status.total||1;progress.value=status.ready;
 start.onclick=async()=>{start.disabled=true;cancel.disabled=false;offlinePreparing=true;let completed=false;cancel.onclick=()=>abort.abort();try{await prepareOffline(manifest,{signal:abort.signal,onProgress:value=>{if(output.isConnected){output.textContent=value.ready+' of '+value.total+' components cached…';progress.value=value.ready}}});completed=true;if(output.isConnected)output.textContent='PDF, OCR and semantic comparison components are ready offline on this browser.'}catch(error){if(output.isConnected)output.textContent=error.name==='AbortError'?'Download cancelled. Completed components are kept; reopen this panel to resume.':error.message}finally{offlinePreparing=false;if(start.isConnected&&!completed&&!abort.signal.aborted){start.disabled=false;start.textContent='Retry preparation'}if(cancel.isConnected)cancel.disabled=true}};
 }catch(error){if(output.isConnected)output.textContent=error.message}
}
async function renderAppStatus(body,select,showBackups){const installed=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;body.innerHTML=(`<div class="app-status-grid"><div><small>Workspace storage</small><strong id="appSaveStatus"></strong></div><div><small>Connection signal</small><strong>${navigator.onLine===false?'Offline':'Online'}</strong></div><div><small>Offline app</small><strong id="appOfflineStatus"></strong></div><div><small>App mode</small><strong>${installed?'Installed app':'Browser tab'}</strong></div></div><p id="appStorageUsage">Checking available storage…</p><p id="appPersistenceStatus">Checking storage protection…</p><button class="wide" id="checkAppUpdates">Check for app updates</button><button class="wide" id="statusBackup">Go to Backups</button><button class="wide" id="statusDeviceStorage">Manage device storage</button><p id="appUpdateStatus" role="status"></p><p>Documents stay on this browser/profile. Keep independent backups before clearing browser data or switching devices. Network status is a browser signal; it does not guarantee a working connection.</p>`);$('appSaveStatus').textContent=dirty||deviceError||toolsError||!$('recoveryWarning').hidden?'Save needs attention':deviceDirty||toolsPending||recoveryDirty?'Saving…':'Saved on this device';$('appOfflineStatus').textContent=offlineShellStatus;const offlineButton=document.createElement('button');offlineButton.className='wide';offlineButton.textContent='Prepare PDF and OCR for offline use';offlineButton.onclick=()=>select('offlineTools',true);body.append(offlineButton);action('statusBackup',showBackups);action('statusDeviceStorage',()=>select('deviceStorage',true));action('checkAppUpdates',async()=>{const output=$('appUpdateStatus');try{const registration=appUpdates.registration;if(!registration)throw Error('Update checking requires HTTPS and a working service worker.');await registration.update();if(output.isConnected)output.textContent=registration.waiting?'An update is ready and will apply automatically when pending work is saved.':'Update check complete. New releases apply automatically.'}catch(error){if(output.isConnected)output.textContent=error.message}});const usage=$('appStorageUsage'),permission=$('appPersistenceStatus');try{const estimate=formatStorageEstimate(await navigator.storage?.estimate?.());if(usage.isConnected)usage.textContent=estimate?`${estimate.usedMB} MB used of approximately ${estimate.quotaMB} MB allowed for this site.${estimate.nearLimit?' Storage is nearly full — export backups and remove unneeded workspaces.':''}`:'Storage usage is unavailable in this browser.'}catch{if(usage.isConnected)usage.textContent='Storage usage is unavailable.'}try{const granted=await navigator.storage?.persisted?.();if(permission.isConnected)permission.textContent=granted?'Persistent storage is allowed.':'Persistent storage is not confirmed. Request it in Device storage.'}catch{if(permission.isConnected)permission.textContent='Storage protection status is unavailable.'}}
function setupPWA(){updateNetworkStatus();addEventListener('online',updateNetworkStatus);addEventListener('offline',updateNetworkStatus);action('appStatus',()=>openSettings('appStatus'));action('connectionStatus',()=>openSettings('appStatus'));const installed=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;function installLabel(){$('installApp').textContent=installed()?'App installed':'Install app'}installLabel();addEventListener('appinstalled',()=>{installPrompt=null;$('installApp').textContent='App installed';toast('Slate Forge installed.')});addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event});action('installApp',()=>openSettings('installApp'));if(!('serviceWorker'in navigator)||!isSecureContext){offlineShellStatus='Requires HTTPS';$('offlineStatus').textContent='Offline setup requires HTTPS';return}navigator.serviceWorker.ready.then(async()=>{try{const available=await caches.match(new URL('./',location.href).href);offlineShellStatus=available?'Available on this browser':'Unavailable on this host';$('offlineStatus').textContent=available?'Offline shell available':'Offline page unavailable on this host'}catch{offlineShellStatus='Unavailable';$('offlineStatus').textContent='Offline shell unavailable'}}).catch(()=>{})}
async function prepareAppUpdate(){if(committingRestore)return false;if(!state||!editor)return true;if(templateMode||applyingRedactions||offlinePreparing||toolsPending||document.querySelector('dialog[open]:not(#workspaceHome)')||editor.view.composing)return false;checkpoint();save();try{await flushDeviceSave();await flushRecovery()}catch{return false}return !(committingRestore||templateMode||dirty||deviceError||deviceDirty||recoveryDirty||toolsPending||toolsError)}
const appUpdates=automaticUpdates({beforeReload:prepareAppUpdate});
appUpdates.ready.then(()=>{if(!appUpdates.reloading)return start().then(reportInterruptedRestore)}).catch(error=>{if($('startupHelp'))$('startupHelp').hidden=false;$('saveState').textContent='Workspace could not start';toast('The editor could not start. Reload the page or try another browser.');console.error(error)});

// Keep select-all inside writing; native fields and other editors own their shortcuts.
document.addEventListener('keydown',event=>{if(writingSelectAllIntent(event,editor?.view.dom,document)){event.preventDefault();runMenuAction('selectAll')}});

document.addEventListener('keydown',event=>{if(event.key==='Escape'||writingSelectionContext(event.target,editor?.view.dom,document))writingClipboard.keydown(event)},true);
document.addEventListener('pointerdown',()=>writingClipboard.cancel(),true);

// Preserve native editing keys and leave dialogs and composition in control.
document.addEventListener('keydown',event=>{
 if(event.key!=='F6'||event.altKey||event.ctrlKey||event.metaKey||event.defaultPrevented||event.isComposing||!editor||document.querySelector('dialog[open]'))return;
 const ribbon=document.querySelector('#applicationMenus [role=tab][aria-selected=true]');
 const stops=[editor.view.dom,ribbon,$('stats')].filter(el=>el?.getClientRects().length);
 if(!stops.length)return;
 event.preventDefault();
 const here=event.target.closest('#applicationMenus')?ribbon:event.target.closest('footer')?$('stats'):event.target;
 const index=stops.indexOf(here);
 const next=stops[index<0?0:(index+(event.shiftKey?-1:1)+stops.length)%stops.length];
 if(next===editor.view.dom)focusEditor();else next.focus();
});
