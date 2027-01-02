import {EXPANDED_ACTIONS} from '../src/app-menus.mjs';
import AxeBuilder from '@axe-core/playwright';
import {capacityPDF} from '../test/fixtures/pdf-capacity.mjs';
import forge from 'node-forge';
import {signPDF} from '../src/pdf-signing.mjs';
import {PDFDocument,StandardFonts} from 'pdf-lib';
import {editablePDFText} from '../src/pdf-text-edit.mjs';
import {unzipSync,zipSync,strFromU8,strToU8} from 'fflate';
import {encodeScene,decodeScene} from '../src/design-model.mjs';
import {exportHTMLDocument} from '../src/html-documents.mjs';
import {test,expect} from '@playwright/test';
import fs from 'node:fs/promises';
import {createWorkspaceBackup,readWorkspaceBackup} from '../src/workspace-backup.mjs';
import {loadPDF,describeFields} from '../src/pdf-model.mjs';

async function enterEditor(page){await expect(page.locator('#workspaceHome')).toBeAttached();if(await page.locator('#firstVisit').isVisible())await page.locator('[data-skip]').click();if(await page.locator('#workspaceHome').isVisible())await page.locator('#closeBackstage').click();await expect(page.locator('#workspaceHome')).toBeHidden()}
async function settingsCategory(page,id){
 const picker=page.locator('#settingsCategory');
 if(await picker.isVisible())await picker.selectOption(id);
 else await page.locator('[data-setting="'+id+'"]').click();
 await expect(page.locator('#settingsHeading')).toBeFocused();
}
async function menu(page,name,action){await enterEditor(page);if(action==='saveNow'){await page.locator('#document-content').press('ControlOrMeta+s');return}if(['appearance','offlineTools'].includes(action)){
 await page.locator('#backstageToggle').click();await page.locator('[data-home-page=Settings]').click();
 if(action!=='appearance')await settingsCategory(page,action);
 return
}if(name==='File'){
 await page.locator('#backstageToggle').click();const section=['backup','encryptedBackup','end','recovery','privacy','deviceStorage'].includes(action)?'Session':['export','redact','editableRedact','pagePreview'].includes(action)?'Print':null;if(section)await page.locator('[data-home-page="'+section+'"]').click();await page.locator('[data-home-action="'+action+'"]').click();
 }else{if(EXPANDED_ACTIONS.has(action))await page.locator('#ribbonMode').selectOption('expanded');const tab=action==='pagePreview'?'Layout':{Edit:'Home',Format:'Home',View:'View',Insert:'Insert',Review:'Review',Tools:'Tools'}[name]||name;await page.locator('[role="tab"]').filter({hasText:new RegExp('^'+tab+'$')}).click();await page.locator('.ribbon-panel:not([hidden]) [data-menu-action="'+action+'"]').click()}}
async function start(page){await page.goto('./');await expect(page.locator('#document-content')).toBeAttached();await enterEditor(page)}
async function write(page){await page.locator('#title').fill('Release smoke document');await page.locator('#document-content').fill('An independent backup keeps this document safe.');await menu(page,'File','saveNow');await expect(page.locator('#saveState')).toHaveText('Saved on this device');await expect(page.locator('#toast')).toHaveText('Workspace saved on this device.')}
async function download(page,testInfo,extension){const link=page.locator('.download-link[download$=".'+extension+'"]');await expect(link).toBeVisible();const event=page.waitForEvent('download');await link.click();const result=await event,file=testInfo.outputPath(result.suggestedFilename());await result.saveAs(file);expect(await result.failure()).toBeNull();return file}
async function open(page,file){await menu(page,'File','import');await page.locator('#nativeFileInput').setInputFiles(file)}
async function expectDocumentSelection(page,expected){
 const selected=await page.locator('#document-content').evaluate(root=>{const native=window.getSelection(),editor=root.editor;return {from:editor.state.selection.from,to:editor.state.selection.to,size:editor.state.doc.content.size,anchorInside:root.contains(native.anchorNode),focusInside:root.contains(native.focusNode),text:native.toString()}});
 expect(selected.from).toBe(0);expect(selected.to).toBe(selected.size);expect(selected.anchorInside).toBe(true);expect(selected.focusInside).toBe(true);
 // WebKit includes trailing paragraph boundary newlines in native selection text.
 expect(selected.text.replace(/\n+$/,'')).toBe(expected);
}

test.beforeEach(async({page,context})=>{const errors=[],external=[];page.on('pageerror',error=>errors.push(error.stack||error.message));context.on('request',request=>{const url=new URL(request.url());if(['http:','https:'].includes(url.protocol)&&url.origin!=='http://127.0.0.1:4173')external.push(url.origin)});page.__releaseErrors=errors;page.__externalRequests=external});
test.afterEach(async({page})=>{expect(page.__releaseErrors).toEqual([]);expect(page.__externalRequests).toEqual([])});

test('phone portrait File precedes Home on the tabs row with separate mode controls',async({page},testInfo)=>{
 await page.setViewportSize({width:390,height:844});
 await start(page);
 await menu(page,'File','appearance');
 await page.locator('#uiTheme').selectOption('midnight');
 await page.locator('#closeBackstage').click();
 const file=page.getByRole('button',{name:'File',exact:true}),mode=page.locator('#ribbonMode');
 const home=page.getByRole('tab',{name:'Home',exact:true}),tools=page.getByRole('tab',{name:'Tools',exact:true});
 const editor=page.locator('#document-content');
 const box=async control=>{const bounds=await control.boundingBox();expect(bounds).not.toBeNull();return bounds};
 const centerY=b=>b.y+b.height/2;
 const viewportFits=async()=>expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);
 await editor.fill('Keep writing after opening File.');
 await page.getByRole('button',{name:'Compact ribbon',exact:true}).click();
 await expect(file).toHaveAttribute('aria-haspopup','dialog');

 for(const [width,height,scope] of [[390,844,'essentials'],[320,480,'expanded'],[390,520,'essentials']]){
  await page.setViewportSize({width,height});await mode.selectOption(scope);
  if(height<600)await editor.focus();
  const [fileBox,homeBox,modeBox,compactBox,collapseBox]=await Promise.all(
   [file,home,mode,page.locator('.ribbon-density'),page.locator('#menuToggle')].map(box));
  expect(fileBox.width).toBeGreaterThanOrEqual(44);
  expect(fileBox.height).toBeGreaterThanOrEqual(44);
  expect(Math.abs(centerY(fileBox)-centerY(homeBox))).toBeLessThanOrEqual(3);
  const gap=homeBox.x-fileBox.x-fileBox.width;
  expect(gap).toBeGreaterThanOrEqual(0);expect(gap).toBeLessThanOrEqual(10);
  for(const control of [modeBox,compactBox,collapseBox])expect(control.y+control.height).toBeLessThanOrEqual(fileBox.y+1);
  await viewportFits();
  if(testInfo.project.use.hasTouch){
   await page.screenshot({path:testInfo.outputPath('file-row-phone-'+width+'-'+height+'.png')});
   await file.tap();
  }else await file.press('Enter');
  await expect(page.locator('#workspaceHomeTitle')).toHaveText('Home');
  await page.locator('#closeBackstage').click();
  await expect(file).toBeFocused();
  await expect(editor).toHaveText('Keep writing after opening File.');
 }
 await home.press('End');await expect(tools).toBeFocused();
 await expect(tools).toBeInViewport({ratio:.99});
 await tools.press('Home');await expect(home).toBeFocused();
 await home.press('ArrowRight');await expect(page.getByRole('tab',{name:'Insert',exact:true})).toBeFocused();
 await page.getByRole('tab',{name:'Insert',exact:true}).press('Home');

 // The shipped tablet layout uses one row with File, tabs, then the mode controls.
 await page.setViewportSize({width:800,height:1024});
 const [tabletFile,tabletHome,tabletMode]=await Promise.all([file,home,mode].map(box));
 expect(Math.abs(centerY(tabletFile)-centerY(tabletHome))).toBeLessThanOrEqual(5);
 expect(Math.abs(centerY(tabletMode)-centerY(tabletHome))).toBeLessThanOrEqual(5);
 expect(tabletFile.x+tabletFile.width).toBeLessThan(tabletHome.x);
 expect(tabletHome.x+tabletHome.width).toBeLessThan(tabletMode.x);
 await viewportFits();
 await page.screenshot({path:testInfo.outputPath('file-row-tablet-ribbon.png')});
 await file.press('Enter');await expect(page.locator('#workspaceHomeTitle')).toHaveText('Home');
 await page.screenshot({path:testInfo.outputPath('file-row-tablet-backstage.png')});
 await page.keyboard.press('Escape');await expect(file).toBeFocused();
});


test('write, reload, download HTML and reopen the exact downloaded file',async({page},testInfo)=>{
 await start(page);await write(page);await page.reload();await expect(page.locator('#title')).toHaveValue('Release smoke document');await expect(page.locator('#document-content')).toContainText('An independent backup keeps this document safe.');
 await menu(page,'File','export');await page.locator('#htmlExport').click();const file=await download(page,testInfo,'html');expect(await fs.readFile(file,'utf8')).toContain('An independent backup keeps this document safe.');await page.locator('#closeDialog').click();await open(page,file);await expect(page.locator('#docCount')).toHaveText('2');await expect(page.locator('#document-content')).toContainText('An independent backup keeps this document safe.');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2)).toBe(true);
});

test('complete ZIP retains an actually rendered PDF field through download and restore',async({page},testInfo)=>{
 await start(page);await write(page);await menu(page,'Tools','pdfTools');await page.locator('#pdfNew').click();await expect(page.locator('#pdfPage canvas')).toBeVisible();await expect(page.locator('#pdfStatus')).toContainText('Saved edits');await page.locator('#pdfMode').selectOption('field-text');await page.locator('#pdfFieldName').fill('Release field');await page.locator('#pdfText').fill('Stored value');await page.locator('#pdfPage').click({position:{x:100,y:100}});await expect(page.locator('[data-pdf-field="Release field"]')).toHaveValue('Stored value');await page.locator('#pdfSave').click();const pdfFile=await download(page,testInfo,'pdf'),pdf=await loadPDF(new Uint8Array(await fs.readFile(pdfFile)));expect(describeFields(pdf).find(field=>field.name==='Release field')?.value).toBe('Stored value');await page.locator('#closeDialog').click();
 await menu(page,'File','backup');const file=await download(page,testInfo,'zip'),backup=readWorkspaceBackup(new Uint8Array(await fs.readFile(file)));expect(backup.pdfs).toHaveLength(1);await open(page,file);await expect(page.locator('#docCount')).toHaveText('2');await menu(page,'Tools','pdfTools');await expect(page.locator('#pdfSaved option')).toHaveCount(3);const last=await page.locator('#pdfSaved option').last().getAttribute('value');await page.locator('#pdfSaved').selectOption(last);await expect(page.locator('[data-pdf-field="Release field"]')).toHaveValue('Stored value');
});

test('encrypted backup rejects a wrong password and restores the exact downloaded file',async({page},testInfo)=>{
 await start(page);await write(page);await menu(page,'File','encryptedBackup');await page.locator('#backupPassword').fill('fixture-backup-password');await page.locator('#backupConfirm').fill('fixture-backup-password');await page.locator('#encryptWorkspace').click();const file=await download(page,testInfo,'sfbackup');await page.locator('#closeDialog').click();await open(page,file);await page.locator('#unlockBackupPassword').fill('wrong-password');await page.locator('#unlockBackup').click();await expect(page.locator('#unlockBackupStatus')).not.toHaveText('Unlocking…');await expect(page.locator('#docCount')).toHaveText('1');await page.locator('#unlockBackupPassword').fill('fixture-backup-password');await page.locator('#unlockBackup').click();await expect(page.locator('#docCount')).toHaveText('2');await expect(page.locator('#document-content')).toContainText('An independent backup keeps this document safe.');
});

test('project-path PWA reopens offline and recognizes a local OCR scan after preparation',async({page,context})=>{
 await start(page);await write(page);await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>!!navigator.serviceWorker.controller);await menu(page,'File','offlineTools');await expect(page.locator('#prepareOfflineButton')).toBeEnabled();await page.locator('#prepareOfflineButton').click();await expect(page.locator('#offlinePreparationStatus')).toContainText('ready offline',{timeout:60000});await page.locator('#closeBackstage').click();await context.setOffline(true);await page.reload();await expect(page.locator('#document-content')).toContainText('An independent backup keeps this document safe.');await menu(page,'Tools','ocrTools');await page.locator('#ocrLanguage').selectOption('fra');await page.locator('#ocrFile').setInputFiles('test/fixtures/ocr-french.png');await expect(page.locator('#ocrStatus')).toContainText('Adjust the crop');await page.locator('#ocrRun').click();await expect(page.locator('#ocrStatus')).toContainText('Recognition complete',{timeout:60000});await expect(page.locator('#ocrResult')).toHaveValue(/Bonjour café/);await page.locator('#ocrInsert').click();await expect(page.locator('#document-content')).toContainText('Bonjour café');
});

test('long page-bottom notes continue without losing text or overlapping the body',async({page},testInfo)=>{
 await start(page);const note=('A long note retains its café and 😀 characters across page boundaries. '.repeat(55)).slice(0,3900),file=testInfo.outputPath('long-note.html');await fs.writeFile(file,exportHTMLDocument('<p>A reference<sup data-forge-footnote="true" data-note-text="'+encodeURIComponent(note)+'">1</sup></p>','Long note',{notePlacement:'page'}));await open(page,file);await expect(page.locator('#title')).toHaveValue('Long note');await menu(page,'View','pagePreview');await expect(page.locator('#printMeasuredPages')).toBeEnabled();expect(await page.locator('.preview-page-notes .note-fragment').count()).toBeGreaterThan(1);
 const geometry=await page.locator('.preview-page').evaluateAll(pages=>pages.map(sheet=>{const body=sheet.querySelector('.preview-body'),notes=sheet.querySelector('.preview-page-notes');return {bodyBottom:body.getBoundingClientRect().bottom,noteTop:notes?.getBoundingClientRect().top,hasText:!!body.textContent.trim()}}));for(const item of geometry)if(item.hasText&&item.noteTop!==undefined)expect(item.bodyBottom).toBeLessThanOrEqual(item.noteTop+2);expect((await page.locator('.preview-page-notes .note-fragment').allTextContents()).join('')).toBe(note);await page.locator('#closeDialog').click();await menu(page,'View','pagedEditing');await expect(page.locator('.live-edit-footnotes [data-note-continued="true"]').first()).toBeAttached();expect((await page.locator('.live-edit-footnotes .note-fragment').allTextContents()).join('')).toBe(note);
});
test('custom image contour can be edited, downloaded and reopened with its wrapping',async({page},testInfo)=>{
 await start(page);const png='data:image/png;base64,'+(await fs.readFile('test/fixtures/ocr-french.png')).toString('base64'),file=testInfo.outputPath('contour.html');await fs.writeFile(file,exportHTMLDocument('<img src="'+png+'" data-image-width="40"><p>Text follows the image contour. '+'</p>','Contour',{}));await open(page,file);await page.locator('#document-content img').click();await page.locator('#objectDesign').click();await page.locator('#imageShape').selectOption('polygon');await page.locator('#imageContour').fill('0,0 100,50 0,100');await page.locator('#imageWrap').selectOption('right');await page.locator('#applyObject').click();const image=page.locator('#document-content img');await expect(image).toHaveAttribute('data-image-contour','0,0 100,50 0,100');await expect(image).toHaveCSS('shape-outside',/polygon/);await page.locator('#closePanel').click();await menu(page,'File','export');await page.locator('#htmlExport').click();const downloaded=await download(page,testInfo,'html');await page.locator('#closeDialog').click();await open(page,downloaded);await expect(page.locator('#document-content img')).toHaveAttribute('data-image-contour','0,0 100,50 0,100');await expect(page.locator('#document-content img')).toHaveAttribute('data-image-wrap','right');
});

test('native Word shapes download and reopen as an editable canvas with text intact',async({page},testInfo)=>{
 await start(page);const scene={title:'Native objects',objects:[{id:'text',type:'text',text:'Editable Word café',x:40,y:50,width:400,height:120,group:'word-pair',flipX:true,skewX:15,opacity:60},{id:'oval',type:'ellipse',x:500,y:200,width:200,height:100,group:'word-pair',skewX:20},{id:'pressure',type:'path',x:70,y:380,width:350,height:100,stroke:'#123456',strokeWidth:8,points:[[0,0,.2],[.5,1,.5],[1,.2,1]]},{id:'hidden',type:'text',text:'Do not export this hidden layer',hidden:true}]},file=testInfo.outputPath('native-canvas.html');await fs.writeFile(file,exportHTMLDocument('<div data-forge-design="'+encodeScene(scene)+'"></div>','Native canvas',{}));await open(page,file);await expect(page.locator('#document-content .forge-design')).toHaveCount(1);await menu(page,'File','export');await page.locator('#docxNativeDesigns').check();await page.locator('#docxExport').click();const downloaded=await download(page,testInfo,'docx'),files=unzipSync(new Uint8Array(await fs.readFile(downloaded))),xml=strFromU8(files['word/document.xml']);expect(xml).toContain('wpg:wgp');expect(xml).toContain('Editable Word café');expect(xml).not.toContain('Do not export this hidden layer');expect(files['customXml/slateForgeDesigns.xml']).toBeUndefined();expect(xml).toContain('wpg:grpSp');files['word/document.xml']=strToU8(xml.replace('<w:drawing>','<w:t>Before grouped drawing</w:t><w:drawing>').replace('</w:drawing>','</w:drawing><w:t>After grouped drawing</w:t>'));const mixed=testInfo.outputPath('mixed-native.docx');await fs.writeFile(mixed,zipSync(files));await page.locator('#closeDialog').click();await open(page,mixed);await expect(page.locator('#docCount')).toHaveText('3');await expect(page.locator('#document-content .forge-design > svg')).toContainText('Editable Word café');await expect(page.locator('#document-content .forge-design button')).toContainText('Edit design');await expect(page.locator('#document-content')).toContainText('Before grouped drawing');await expect(page.locator('#document-content')).toContainText('After grouped drawing');await expect(page.locator('#document-content .forge-design path[fill="#123456"]')).toHaveCount(1);expect(await page.locator('#document-content .forge-design [transform*="skewX"]').count()).toBeGreaterThan(0);
});

test('existing simple PDF text edits render, undo and survive actual downloaded PDF export',async({page},testInfo)=>{
 await start(page);const pdf=await PDFDocument.create(),font=await pdf.embedFont(StandardFonts.Helvetica);pdf.addPage([400,400]).drawText('Original editable text',{font,x:40,y:300,size:16});const file=testInfo.outputPath('simple-text.pdf');await fs.writeFile(file,await pdf.save());await menu(page,'Tools','pdfTools');await page.locator('#pdfFile').setInputFiles(file);await expect(page.locator('#pdfStatus')).toContainText('Saved edits');await page.locator('summary').filter({hasText:'Edit existing page text'}).click();await page.locator('#pdfExistingTextValue').fill('Changed existing text');await page.locator('#pdfApplyExistingText').click();await expect(page.locator('#documentToolRoot')).toHaveAttribute('aria-busy','false');await expect(page.locator('#pdfStatus')).toContainText('Saved edits');await expect(page.locator('#pdfExistingTextValue')).toHaveValue('Changed existing text');await page.locator('#pdfUndo').click();await expect(page.locator('#pdfStatus')).toContainText('Saved edits');await expect(page.locator('#pdfExistingTextValue')).toHaveValue('Original editable text');await page.locator('#pdfRedo').click();await expect(page.locator('#pdfStatus')).toContainText('Saved edits');await page.locator('#pdfSave').click();const downloaded=await download(page,testInfo,'pdf'),updated=await loadPDF(new Uint8Array(await fs.readFile(downloaded)));expect(editablePDFText(updated,0).items.map(item=>item.text)).toContain('Changed existing text');expect(editablePDFText(updated,0).items.map(item=>item.text)).not.toContain('Original editable text');
});

test('a downloaded additional PDF signature preserves the original signed revision',async({page},testInfo)=>{
 await start(page);const keys=forge.pki.rsa.generateKeyPair(2048),cert=forge.pki.createCertificate();cert.publicKey=keys.publicKey;cert.serialNumber='01';cert.validity.notBefore=new Date('2020-01-01');cert.validity.notAfter=new Date('2100-01-01');cert.setSubject([{name:'commonName',value:'Ephemeral browser fixture'}]);cert.setIssuer(cert.subject.attributes);cert.sign(keys.privateKey,forge.md.sha256.create());const p12=Uint8Array.from(forge.asn1.toDer(forge.pkcs12.toPkcs12Asn1(keys.privateKey,[cert],'fixture',{algorithm:'3des'})).getBytes(),char=>char.charCodeAt(0)),pdf=await PDFDocument.create();pdf.addPage();const signed=await signPDF(await pdf.save(),p12,'fixture'),source=testInfo.outputPath('first-signed.pdf'),certificate=testInfo.outputPath('ephemeral-fixture.p12');await fs.writeFile(source,signed);await fs.writeFile(certificate,p12);await menu(page,'Tools','pdfTools');await page.locator('#pdfFile').setInputFiles(source);await expect(page.locator('#pdfStatus')).toContainText('Signed PDF');await page.locator('summary').filter({hasText:'Sign the exported PDF with a certificate'}).click();await page.locator('#pdfSigningCertificate').setInputFiles(certificate);await page.locator('#pdfSigningPassword').fill('fixture');await page.locator('#pdfSignAdditional').click();const downloaded=await download(page,testInfo,'pdf'),result=new Uint8Array(await fs.readFile(downloaded));expect(Buffer.from(result.subarray(0,signed.length))).toEqual(Buffer.from(signed));expect((await loadPDF(result)).getForm().getFields().filter(field=>field.constructor.name==='PDFSignature')).toHaveLength(2);await expect(page.locator('#pdfSigningPassword')).toHaveValue('');
});

test('continuous columns keep fitting tables/images on the page and split long content without loss',async({page},testInfo)=>{
 await start(page);const image='data:image/png;base64,'+(await fs.readFile('test/fixtures/ocr-french.png')).toString('base64'),attrs=encodeURIComponent(JSON.stringify({columns:2,orientation:'portrait',pageBreak:false})),wrap=body=>'<section data-forge-section="'+attrs+'"><div data-forge-section-content>'+body+'</div></section>',table='<table><tbody><tr><th>Heading</th><th>Value</th></tr><tr><td>Row</td><td>One</td></tr></tbody></table>',picture='<img src="'+image+'" data-image-width="40">',small=testInfo.outputPath('fitting-columns.html');await fs.writeFile(small,exportHTMLDocument('<p>Before</p>'+wrap('<p>Column text</p>'+table+picture)+'<p>After</p>','Fitting columns',{}));await open(page,small);await menu(page,'View','pagePreview');await expect(page.locator('#printMeasuredPages')).toBeEnabled();await expect(page.locator('.preview-page')).toHaveCount(1);await expect(page.locator('.preview-object-columns table')).toHaveCount(1);await expect(page.locator('.preview-object-columns img')).toHaveCount(1);await page.locator('#closeDialog').click();const text='Every column keeps its café and Unicode 😀 text. '.repeat(250),large=testInfo.outputPath('long-columns.html');await fs.writeFile(large,exportHTMLDocument('<p>Before</p>'+wrap('<p>'+text+'</p>'+table+picture)+'<p>After</p>','Long columns',{}));await open(page,large);await expect(page.locator('#title')).toHaveValue('Long columns');const expected=await page.locator('#document-content').textContent();await menu(page,'View','pagePreview');await expect(page.locator('#printMeasuredPages')).toBeEnabled();expect(await page.locator('.preview-page').count()).toBeGreaterThan(1);expect((await page.locator('.preview-body').allTextContents()).join('')).toBe(expected);const fits=await page.locator('.preview-body,.preview-object-columns').evaluateAll(items=>items.every(item=>item.scrollWidth<=item.clientWidth+2&&item.scrollHeight<=item.clientHeight+2));expect(fits).toBe(true);await expect(page.locator('.preview-scaled-block')).toHaveCount(0);
});

test('mixed-direction PDF annotation and form text render with a local font and export logical field values',async({page},testInfo)=>{
 await start(page);await menu(page,'Tools','pdfTools');await page.locator('#pdfNew').click();await expect(page.locator('#pdfStatus')).toContainText('Saved edits');await page.locator('#pdfFont').setInputFiles('test/fixtures/DejaVuSans-bidi-subset.ttf');await expect(page.locator('#pdfFontStatus')).toContainText('DejaVuSans-bidi-subset.ttf');await expect(page.locator('#documentToolRoot')).toHaveAttribute('aria-busy','false');await page.locator('#pdfMode').selectOption('text');await page.locator('#pdfText').fill('السَّلَامُ world 123');await page.locator('#pdfPage').click({position:{x:100,y:100}});await expect(page.locator('#documentToolRoot')).toHaveAttribute('aria-busy','false');await expect(page.locator('#pdfStatus')).toContainText('Saved edits');await page.locator('#pdfMode').selectOption('field-text');await page.locator('#pdfFieldName').fill('Bilingual');await page.locator('#pdfText').fill('Hello שלום 123');await page.locator('#pdfPage').click({position:{x:100,y:180}});await expect(page.locator('#documentToolRoot')).toHaveAttribute('aria-busy','false');await expect(page.locator('[data-pdf-field="Bilingual"]')).toHaveValue('Hello שלום 123');await page.locator('#pdfSave').click();const downloaded=await download(page,testInfo,'pdf'),pdf=await loadPDF(new Uint8Array(await fs.readFile(downloaded)));expect(pdf.getForm().getTextField('Bilingual').getText()).toBe('Hello שלום 123');
});


test('250-page PDF navigation, edited-field export and saved workspace restoration stay bounded',async({page},testInfo)=>{
 await start(page);const file=testInfo.outputPath('capacity-250.pdf');await fs.writeFile(file,await capacityPDF());await menu(page,'Tools','pdfTools');const opened=Date.now();await page.locator('#pdfFile').setInputFiles(file);await expect(page.locator('#pdfPageLabel')).toHaveText('1 / 250',{timeout:30000});await expect(page.locator('#documentToolRoot')).toHaveAttribute('aria-busy','false');const openMs=Date.now()-opened,turned=Date.now();await page.locator('#pdfPageNumber').fill('250');await page.locator('#pdfPageNumber').press('Tab');await expect(page.locator('#pdfPageLabel')).toHaveText('250 / 250',{timeout:15000});await expect(page.locator('#documentToolRoot')).toHaveAttribute('aria-busy','false');const pageTurnMs=Date.now()-turned;await page.locator('[data-pdf-field="Final page"]').fill('Last-page value');await page.locator('#pdfApplyFields').click();await expect(page.locator('#documentToolRoot')).toHaveAttribute('aria-busy','false');await expect(page.locator('#pdfStatus')).toContainText('Saved edits');const exported=Date.now();await page.locator('#pdfSave').click();const downloaded=await download(page,testInfo,'pdf'),output=await loadPDF(new Uint8Array(await fs.readFile(downloaded)));expect(output.getPageCount()).toBe(250);expect(output.getForm().getTextField('Final page').getText()).toBe('Last-page value');const exportMs=Date.now()-exported;expect(openMs).toBeLessThan(30000);expect(pageTurnMs).toBeLessThan(15000);expect(exportMs).toBeLessThan(30000);const metrics={browser:testInfo.project.name,openMs,pageTurnMs,exportMs,sourceBytes:(await fs.stat(file)).size};console.log('250-page PDF metrics '+JSON.stringify(metrics));await testInfo.attach('250-page-performance.json',{body:JSON.stringify(metrics),contentType:'application/json'});await page.locator('#closeDialog').click();await page.reload();await expect(page.locator('#document-content')).toBeVisible();await menu(page,'Tools','pdfTools');await page.locator('#pdfSaved').selectOption({index:1});await expect(page.locator('#pdfPageLabel')).toHaveText('1 / 250',{timeout:30000});await expect(page.locator('[data-pdf-field="Final page"]')).toHaveValue('Last-page value');await page.locator('#closeDialog').click();await menu(page,'File','backup');const zip=await download(page,testInfo,'zip'),backup=readWorkspaceBackup(new Uint8Array(await fs.readFile(zip)));expect(backup.pdfs).toHaveLength(1);expect(backup.pdfs[0].state.values['Final page']).toBe('Last-page value');expect((await loadPDF(backup.pdfs[0].bytes)).getPageCount()).toBe(250);await open(page,zip);await expect(page.locator('#docCount')).toHaveText('2');await menu(page,'Tools','pdfTools');await expect(page.locator('#pdfSaved option')).toHaveCount(3);
});

test('native ODT sections download and reopen with columns, landscape furniture and body order intact',async({page},testInfo)=>{
 await start(page);const nested=encodeURIComponent(JSON.stringify({columns:3,orientation:'portrait',header:'Inner header',pageBreak:false})),attrs=encodeURIComponent(JSON.stringify({columns:2,orientation:'landscape',header:'Wide header',footer:'Wide footer',pageBreak:true})),file=testInfo.outputPath('odt-sections.html');await fs.writeFile(file,exportHTMLDocument('<p>Before section</p><section data-forge-section="'+attrs+'"><div data-forge-section-content><p>Wide first</p><section data-forge-section="'+nested+'"><div data-forge-section-content><p>Inner content</p></div></section><table><tbody><tr><td>Wide table</td></tr></tbody></table><p>Wide last</p></div></section><p>After section</p>','ODT sections',{}));await open(page,file);await expect(page.locator('#document-content .forge-section')).toHaveCount(2);await menu(page,'File','export');await page.locator('#odtExport').click();const downloaded=await download(page,testInfo,'odt'),files=unzipSync(new Uint8Array(await fs.readFile(downloaded)));expect(strFromU8(files['content.xml'])).toContain('<text:section ');expect(strFromU8(files['content.xml'])).toContain('fo:column-count="2"');expect(strFromU8(files['styles.xml'])).toContain('style:print-orientation="landscape"');await page.locator('#closeDialog').click();await open(page,downloaded);await expect(page.locator('#docCount')).toHaveText('3');await expect(page.locator('#document-content .forge-section')).toHaveCount(2);const restored=await page.locator('#document-content .forge-section').first().getAttribute('data-forge-section'),design=JSON.parse(decodeURIComponent(restored));expect(design).toMatchObject({columns:2,orientation:'landscape',header:'Wide header',footer:'Wide footer',pageBreak:true});await expect(page.locator('#document-content .forge-section table')).toContainText('Wide table');await expect(page.locator('#document-content')).toContainText('Before section');await expect(page.locator('#document-content')).toContainText('After section');await menu(page,'View','pagePreview');await expect(page.locator('#printMeasuredPages')).toBeEnabled();const sizes=await page.locator('.preview-page').evaluateAll(items=>items.map(item=>({width:parseFloat(item.style.width),height:parseFloat(item.style.height)})));expect(sizes.some(size=>size.width>size.height)).toBe(true);expect(sizes.some(size=>size.width<size.height)).toBe(true);expect(await page.locator('.preview-header').filter({hasText:'Wide header'}).count()).toBeGreaterThan(0);await expect(page.locator('.preview-header').filter({hasText:'Inner header'})).toHaveCount(1);await expect(page.locator('.preview-body').filter({hasText:'Inner content'})).toHaveCount(1);
});

test('ODT downloads retain overlapping comments and cursor anchors while canvas previews reopen as images',async({page},testInfo)=>{
 await start(page);const annotation=id=>encodeURIComponent(JSON.stringify({id,author:'ODT reviewer',body:'Comment '+id+' <literal>',date:'2026-11-03T12:00:00.000Z',resolved:id==='second'})),scene=encodeScene({title:'ODT preview',description:'Canvas preview description',objects:[{id:'label',type:'text',text:'Visible canvas label',x:30,y:30,width:500,height:100},{id:'hidden',type:'text',text:'Do not embed hidden canvas objects',hidden:true}]}),file=testInfo.outputPath('odt-comments.html');
 await fs.writeFile(file,exportHTMLDocument('<p>Before <span data-forge-comment="'+annotation('first')+'">first <span data-forge-comment="'+annotation('second')+'">overlap</span></span><span data-forge-comment="'+annotation('second')+'"> last</span><span data-forge-comment-anchor="'+annotation('point')+'">💬</span> after</p><div data-forge-design="'+scene+'"></div><p>After preview</p>','ODT comments and canvas',{}));await open(page,file);await expect(page.locator('#document-content .forge-design')).toHaveCount(1);
 await menu(page,'File','export');await expect(page.locator('#dialog')).toContainText('ODT shows canvas previews in other editors');await page.locator('#odtEditableDesigns').uncheck();await page.locator('#odtExport').click();const downloaded=await download(page,testInfo,'odt'),files=unzipSync(new Uint8Array(await fs.readFile(downloaded))),xml=strFromU8(files['content.xml']);expect((xml.match(/<office:annotation /g)||[]).length).toBe(3);expect((xml.match(/<office:annotation-end /g)||[]).length).toBe(2);expect(xml).not.toContain('Do not embed hidden canvas objects');expect(Object.keys(files).filter(name=>name.startsWith('Pictures/'))).toHaveLength(1);
 await page.locator('#closeDialog').click();await open(page,downloaded);await expect(page.locator('#docCount')).toHaveText('3');await expect(page.locator('#document-content .forge-design')).toHaveCount(0);await expect(page.locator('#document-content img[alt="Canvas preview description"]')).toBeVisible();await expect(page.locator('#document-content .forge-comment-anchor')).toHaveCount(1);const comments=await page.locator('#document-content [data-forge-comment]').evaluateAll(nodes=>nodes.map(node=>({attrs:JSON.parse(decodeURIComponent(node.getAttribute('data-forge-comment'))),text:node.textContent})));expect(comments.some(item=>item.attrs.body==='Comment first <literal>'&&item.text.includes('first'))).toBe(true);expect(comments.some(item=>item.attrs.body==='Comment second <literal>'&&item.attrs.resolved&&item.text.includes('last'))).toBe(true);await expect(page.locator('#document-content')).toContainText('After preview');
});

test('ODT original canvases survive download, reopen and device reload while changed previews remain images',async({page},testInfo)=>{
 await start(page);const scene=encodeScene({title:'Retained ODT canvas',objects:[{id:'label',type:'text',text:'Editable visible label'},{id:'hidden',type:'text',text:'Hidden retained layer',hidden:true,locked:true}]}),file=testInfo.outputPath('odt-editable.html');await fs.writeFile(file,exportHTMLDocument('<p>Before canvas</p><div data-forge-design="'+scene+'"></div><p>After canvas</p>','Editable ODT',{}));await open(page,file);
 await menu(page,'File','export');await expect(page.locator('#odtEditableDesigns')).toBeChecked();await page.locator('#odtExport').click();const downloaded=await download(page,testInfo,'odt'),files=unzipSync(new Uint8Array(await fs.readFile(downloaded)));expect(JSON.parse(strFromU8(files['SlateForge/designs.json'])).canvases[0].scene.objects[1].hidden).toBe(true);await page.locator('#closeDialog').click();await open(page,downloaded);await expect(page.locator('#document-content .forge-design')).toHaveCount(1);await expect(page.getByRole('button',{name:'Edit design canvas: Retained ODT canvas',exact:true})).toBeVisible();await menu(page,'File','saveNow');await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);await expect(page.locator('#document-content .forge-design')).toHaveCount(1);await menu(page,'File','export');await page.locator('#htmlExport').click();const retainedHTML=await download(page,testInfo,'html');expect(await fs.readFile(retainedHTML,'utf8')).toContain('data-forge-design="'+scene+'"');await page.locator('#closeDialog').click();
 const changed=testInfo.outputPath('odt-changed-preview.odt');files['content.xml']=strToU8(strFromU8(files['content.xml']).replace(/svg:width="[^"]+"/,'svg:width="77mm"'));await fs.writeFile(changed,zipSync(files));await open(page,changed);await expect(page.locator('#document-content .forge-design')).toHaveCount(0);await expect(page.locator('#document-content img')).toHaveCount(1);await expect(page.locator('#document-content')).toContainText('After canvas');
});

test('native ODT shapes download without scene metadata and current native edits reopen after save/reload',async({page},testInfo)=>{
 await start(page);const scene=encodeScene({title:'Native canvas',objects:[{type:'rect',x:30,y:30,width:250,height:150,radius:20},{type:'ellipse',x:400,y:50,width:200,height:120},{type:'text',x:30,y:300,width:700,height:150,text:'Native label',fontSize:32,bold:true},{type:'text',text:'Hidden native secret',hidden:true}]}),file=testInfo.outputPath('native-odt.html');await fs.writeFile(file,exportHTMLDocument('<p>Before native canvas</p><div data-forge-design="'+scene+'"></div><p>After native canvas</p>','Native ODT',{}));await open(page,file);await menu(page,'File','export');await page.locator('#odtNativeDesigns').check();await page.locator('#odtExport').click();const downloaded=await download(page,testInfo,'odt'),files=unzipSync(new Uint8Array(await fs.readFile(downloaded))),xml=strFromU8(files['content.xml']);expect(xml).toContain('<draw:ellipse');expect(xml).toContain('<draw:text-box>');expect(xml).not.toContain('Hidden native secret');expect(Object.keys(files).some(name=>name.startsWith('SlateForge/')||name.startsWith('Pictures/'))).toBe(false);await page.locator('#closeDialog').click();const edited=testInfo.outputPath('native-edited.odt');files['content.xml']=strToU8(xml.replace('Native label','Current native edit'));await fs.writeFile(edited,zipSync(files));await open(page,edited);await expect(page.getByRole('button',{name:'Edit design canvas: Native canvas',exact:true})).toBeVisible();await menu(page,'File','saveNow');await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);await menu(page,'File','export');await page.locator('#htmlExport').click();const html=await download(page,testInfo,'html'),source=await fs.readFile(html,'utf8');expect(source).toContain(encodeURIComponent('Current native edit'));expect(source).not.toContain(encodeURIComponent('Hidden native secret'));await page.locator('#closeDialog').click();await open(page,'test/fixtures/odt-native-libreoffice-resaved.odt');await expect(page.getByRole('button',{name:'Edit design canvas: Native ODF',exact:true})).toBeVisible();await expect(page.locator('#document-content')).toContainText('Before');await expect(page.locator('#document-content')).toContainText('After');
});

test('native ODT strokes download as editable geometry and current path edits survive reload',async({page},testInfo)=>{
 await start(page);const scene=encodeScene({title:'Native stroke canvas',objects:[{type:'line',x:30,y:30,width:220,height:100,strokeWidth:3},{type:'arrow',x:400,y:50,width:250,height:150,strokeWidth:4,flipX:true},{type:'path',x:30,y:300,width:300,height:150,points:[[0,0],[.2,.8],[.8,.2],[1,1]],strokeWidth:6},{type:'path',x:450,y:300,width:300,height:150,points:[[0,.4,.1],[.3,.2,.8],[.8,.7,1],[1,.6,.3]],strokeWidth:12},{type:'text',text:'Hidden stroke secret',hidden:true}]}),file=testInfo.outputPath('native-strokes.html');await fs.writeFile(file,exportHTMLDocument('<p>Before strokes</p><div data-forge-design="'+scene+'"></div><p>After strokes</p>','Native strokes',{}));await open(page,file);await menu(page,'File','export');await page.locator('#odtNativeDesigns').check();await page.locator('#odtExport').click();const downloaded=await download(page,testInfo,'odt'),files=unzipSync(new Uint8Array(await fs.readFile(downloaded))),xml=strFromU8(files['content.xml']);expect((xml.match(/<draw:line /g)||[]).length).toBe(2);expect(xml).toContain('<draw:polyline');expect(xml).toContain('<draw:path');expect(strFromU8(files['styles.xml'])).toContain('<draw:marker');expect(Object.keys(files).some(name=>name.startsWith('SlateForge/')||name.startsWith('Pictures/'))).toBe(false);expect(xml).not.toContain('Hidden stroke secret');await page.locator('#closeDialog').click();files['content.xml']=strToU8(xml.replace('1000000,1000000','750000,750000'));const edited=testInfo.outputPath('native-strokes-edited.odt');await fs.writeFile(edited,zipSync(files));await open(page,edited);await expect(page.getByRole('button',{name:'Edit design canvas: Native stroke canvas',exact:true})).toBeVisible();await menu(page,'File','saveNow');await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);await menu(page,'File','export');await page.locator('#htmlExport').click();const html=await download(page,testInfo,'html'),source=await fs.readFile(html,'utf8');expect(source).toContain(encodeURIComponent('"points":[[0,0],[0.2,0.8],[0.8,0.2],[0.75,0.75]]'));expect(source).not.toContain(encodeURIComponent('Hidden stroke secret'));await page.locator('#closeDialog').click();await open(page,'test/fixtures/odt-strokes-libreoffice-resaved.odt');await expect(page.getByRole('button',{name:'Edit design canvas: Native strokes',exact:true})).toBeVisible();await expect(page.locator('#document-content')).toContainText('Before');await expect(page.locator('#document-content')).toContainText('After');
});

test('ODT text suggestions survive actual download, reload, accept, undo and reject',async({page},testInfo)=>{
 await start(page);const revision=kind=>encodeURIComponent(JSON.stringify({id:'replacement',kind,author:'ODT reviewer',date:'2026-11-03T22:00:00.000Z'})),comment=encodeURIComponent(JSON.stringify({id:'new-comment',body:'Review the replacement',author:'Reader'})),file=testInfo.outputPath('odt-text-revisions.html');await fs.writeFile(file,exportHTMLDocument('<p>Before <span data-forge-change="'+revision('delete')+'"><strong>Original wording</strong></span><span data-forge-change="'+revision('insert')+'"><span data-forge-comment="'+comment+'">Replacement wording</span></span> after</p>','ODT text revisions',{}));await open(page,file);
 await menu(page,'File','export');await expect(page.locator('#dialog')).toContainText('ODT retains supported inline insertion/deletion suggestions');await page.locator('#odtExport').click();const downloaded=await download(page,testInfo,'odt'),files=unzipSync(new Uint8Array(await fs.readFile(downloaded))),xml=strFromU8(files['content.xml']);expect(xml).toContain('<text:tracked-changes');expect(xml).toContain('<text:deletion>');expect(xml).toContain('<text:insertion>');expect(xml.replace(/<text:tracked-changes[\s\S]*<\/text:tracked-changes>/,'')).not.toContain('Original wording');await page.locator('#closeDialog').click();await open(page,downloaded);await expect(page.locator('#document-content [data-forge-change]')).toHaveCount(2);await expect(page.locator('#document-content')).toHaveText('Before Original wordingReplacement wording after');await expect(page.locator('#document-content [data-forge-comment]')).toHaveText('Replacement wording');
 await menu(page,'File','saveNow');await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);await expect(page.locator('#document-content [data-forge-change]')).toHaveCount(2);
 await menu(page,'Review','reviewTools');await page.locator('#acceptAllChanges').click();await page.locator('#confirmAllChanges').click();await page.locator('#closeDialog').click();await expect(page.locator('#document-content')).toHaveText('Before Replacement wording after');await expect(page.locator('#document-content [data-forge-comment]')).toHaveText('Replacement wording');await page.locator('#document-content').press('ControlOrMeta+z');await expect(page.locator('#document-content')).toHaveText('Before Original wordingReplacement wording after');await expect(page.locator('#document-content [data-forge-change]')).toHaveCount(2);
 await menu(page,'Review','reviewTools');await page.locator('#rejectAllChanges').click();await page.locator('#confirmAllChanges').click();await page.locator('#closeDialog').click();await expect(page.locator('#document-content')).toHaveText('Before Original wording after');await expect(page.locator('#document-content [data-forge-change]')).toHaveCount(0);
});

test('international font names and paragraph direction survive real HTML and Word downloads',async({page},testInfo)=>{
 await start(page);const file=testInfo.outputPath('international-directions.html');await fs.writeFile(file,exportHTMLDocument('<p dir="rtl"><span style="font-family:Noto Naskh Arabic">العربية 2026</span></p><p dir="ltr">English العربية</p>','International directions',{}));await open(page,file);await expect(page.locator('#title')).toHaveValue('International directions');const paragraphs=page.locator('#document-content p');await expect(paragraphs.nth(0)).toHaveAttribute('dir','rtl');await expect(paragraphs.nth(1)).toHaveAttribute('dir','ltr');expect(await paragraphs.nth(0).evaluate(node=>getComputedStyle(node).direction)).toBe('rtl');await paragraphs.nth(0).click();await menu(page,'Format','fontSettings');await expect(page.locator('#formatFont')).toHaveValue('Noto Naskh Arabic');await expect(page.locator('#formatDirection')).toHaveValue('rtl');await page.locator('#closeDialog').click();await menu(page,'File','export');await page.locator('#docxExport').click();const word=await download(page,testInfo,'docx');await page.locator('#closeDialog').click();await open(page,word);await expect(page.locator('#docCount')).toHaveText('3');await expect(page.locator('#document-content p').nth(0)).toHaveAttribute('dir','rtl');await expect(page.locator('#document-content p').nth(1)).toHaveAttribute('dir','ltr');await expect(page.locator('#document-content')).toContainText('العربية 2026');await menu(page,'File','export');await page.locator('#htmlExport').click();const html=await download(page,testInfo,'html'),source=await fs.readFile(html,'utf8');expect(source).toContain('Noto Naskh Arabic');expect(source).toContain('dir="rtl"');
});

test('page-positioned two-sided image flow preserves editable text and downloaded source',async({page},testInfo)=>{
 await start(page);
 const png='data:image/png;base64,'+(await fs.readFile('test/fixtures/ocr-french.png')).toString('base64'),text='Text around the page image retains café and 😀. '.repeat(30),file=testInfo.outputPath('page-image.html');
 await fs.writeFile(file,exportHTMLDocument('<img src="'+png+'" data-image-placement="page" data-image-page-flow="both" data-image-x="70" data-image-y="35" data-image-page-width="45"><p>'+text+'</p>','Page image audit',{}));
 await open(page,file);await expect(page.locator('#title')).toHaveValue('Page image audit');
 const image=page.locator('#document-content img');await expect(image).toHaveAttribute('data-image-placement','page');await expect(image).toHaveAttribute('data-image-page-flow','both');await expect(image).toBeVisible();
 await menu(page,'File','saveNow');await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await expect(page.locator('#document-content')).toContainText(text.trim());
 await menu(page,'View','pagePreview');await expect(page.locator('#printMeasuredPages')).toBeEnabled();expect((await page.locator('.preview-body').allTextContents()).join('')).toContain(text.trim());await page.locator('#closeDialog').click();
 await menu(page,'File','export');await page.locator('#htmlExport').click();const downloaded=await download(page,testInfo,'html'),html=await fs.readFile(downloaded,'utf8');expect(html).toContain('data-image-page-flow="both"');expect(html).toContain(text.trim());expect(await page.evaluate(content=>new DOMParser().parseFromString(content,'text/html').querySelector('article .live-image-exclusion-spacer')===null,html)).toBe(true);
});

test('first visit chooses a palette, completes the tour and returns to a searchable workspace',async({page},testInfo)=>{
 await page.goto('./');await expect(page.locator('#firstVisit')).toBeVisible();await expect(page.locator('#onboardingTitle')).toContainText('Welcome to Slate Forge');await expect(page.locator('#onboardingTitle')).toHaveCSS('font-family',/sans-serif/);await expect(page.locator('.setup-top img.forge-mark')).toHaveJSProperty('naturalWidth',16);
 await expect(page.locator('.setup-storage-note')).toBeVisible();await expect(page.locator('.setup-storage-note')).toContainText('clearing browser data');await page.screenshot({path:testInfo.outputPath('setup-welcome-light.png')});await page.locator('[data-next]').click();await page.locator('#setup-uiTheme').selectOption('midnight');await expect(page.locator('body')).toHaveAttribute('data-ui-theme','dark');await expect(page.locator('body')).toHaveAttribute('data-ui-palette','midnight');
 await page.locator('[data-next]').click();await expect(page.locator('#onboardingTitle')).toHaveText('Ready to write');await expect(page.locator('#workspaceTour')).toBeHidden();await page.locator('[data-start-tour]').click();await expect(page.locator('#workspaceTour')).toBeVisible();
 for(let step=0;step<4;step++)await page.locator('[data-tour-next]').click();await expect(page.locator('#workspaceTour')).not.toBeVisible();await expect(page.locator('.tour-target')).toHaveCount(0);await expect(page.locator('#document-content')).toHaveCSS('font-family',/Arial/);
 await page.locator('#title').fill('My first letter');await page.locator('#document-content').fill('This text must survive interface changes.');await menu(page,'File','saveNow');await expect(page.locator('#saveState')).toHaveText('Saved on this device');
 await page.locator('#backstageToggle').click();await expect(page.locator('#workspaceHome')).toBeVisible();await page.screenshot({path:testInfo.outputPath('workspace-dark.png')});await page.locator('[data-home-destination=Documents]').click();await page.locator('#search').fill('first letter');await expect(page.locator('#documents .doc')).toHaveCount(1);await page.locator('#documents .doc').click();await expect(page.locator('#document-content')).toHaveText('This text must survive interface changes.');
 await page.reload();await expect(page.locator('#workspaceHome')).toBeVisible();await expect(page.locator('#firstVisit')).not.toBeVisible();await expect(page.locator('body')).toHaveAttribute('data-ui-palette','midnight');await page.locator('#closeBackstage').click();await expect(page.locator('#document-content')).toHaveText('This text must survive interface changes.');
 await page.screenshot({path:testInfo.outputPath('ribbon-dark.png')});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2)).toBe(true);
});

test('mobile chrome stays inside simulated iPhone safe areas through setup, workspace, scrolling and rotation',async({page},testInfo)=>{
 await page.setViewportSize({width:393,height:852});await page.addInitScript(()=>{try{localStorage.setItem('document-studio.appearance','forest')}catch{}});await page.goto('./');await expect(page.locator('#firstVisit')).toBeVisible();
 async function insets(top,right,bottom,left){await page.evaluate(values=>{for(const [name,value]of Object.entries(values))document.documentElement.style.setProperty('--app-safe-'+name,value+'px')},{top,right,bottom,left});await page.evaluate(()=>new Promise(requestAnimationFrame))}
 async function inside(locator,area){await expect(locator).toBeVisible();const box=await locator.boundingBox();expect(box).not.toBeNull();expect(box.x).toBeGreaterThanOrEqual(area.left-1);expect(box.y).toBeGreaterThanOrEqual(area.top-1);expect(box.x+box.width).toBeLessThanOrEqual(area.width-area.right+1);expect(box.y+box.height).toBeLessThanOrEqual(area.height-area.bottom+1)}
 const portrait={width:393,height:852,top:59,right:0,bottom:34,left:0};await insets(59,0,34,0);await inside(page.locator('#firstVisit'),portrait);await inside(page.locator('[data-skip]'),portrait);await page.locator('[data-skip]').click();await enterEditor(page);await page.locator('#title').fill('Mobile safe-area writing');await page.locator('#document-content').fill('The document title and tools must remain visible.');
 for(const area of [portrait,{...portrait,height:650},{width:852,height:393,top:0,right:59,bottom:21,left:59},{width:320,height:568,top:20,right:0,bottom:0,left:0},{width:393,height:852,top:0,right:0,bottom:0,left:0}]){
  await page.setViewportSize({width:area.width,height:area.height});await insets(area.top,area.right,area.bottom,area.left);
  for(const selector of ['#workspaceBrand','#title','#ribbonMode','#menuToggle','#connectionStatus','#shortcuts','#stats'])await inside(page.locator(selector),area);
  await page.locator('#title').focus();await inside(page.locator('#title'),area);await page.locator('.workbody .workspace').evaluate(node=>{node.scrollTop=node.scrollHeight});await inside(page.locator('.app-header'),{...area,bottom:0});await page.locator('.workbody .workspace').evaluate(node=>{node.scrollTop=0});
  const ribbon=page.locator('.ribbon-panel:not([hidden])');await ribbon.evaluate(node=>{node.scrollLeft=node.scrollWidth});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);await inside(page.locator('#menuToggle'),area);await ribbon.evaluate(node=>{node.scrollLeft=0});
  if(area===portrait)await page.screenshot({path:testInfo.outputPath('safe-area-portrait.png')});if(area.left)await page.screenshot({path:testInfo.outputPath('safe-area-landscape.png')});
  await page.locator('#backstageToggle').click();await expect(page.locator('#workspaceHome')).toBeVisible();await inside(page.locator('#workspaceHome .home-brand'),area);expect(await page.locator('#workspaceHome').evaluate(node=>node.scrollWidth<=node.clientWidth+1)).toBe(true);const tourButton=page.locator('#workspaceHome [data-tour]');await tourButton.scrollIntoViewIfNeeded();await inside(tourButton,area);const homeScroll=page.locator('#workspaceHome .workspace-home-layout');await homeScroll.evaluate(node=>{node.scrollTop=node.scrollHeight});await inside(homeScroll,area);await page.keyboard.press('Escape');await expect(page.locator('#workspaceHome')).not.toBeVisible();
 }
 await expect(page.locator('#title')).toHaveValue('Mobile safe-area writing');await expect(page.locator('#document-content')).toHaveText('The document title and tools must remain visible.');
});

test('ribbon keyboard access, preferences, templates and end-session cancellation preserve writing',async({page},testInfo)=>{
 test.setTimeout(180000);
 await start(page);await page.locator('#backstageToggle').click();await page.evaluate(async()=>{document.querySelector('#closeBackstage').click();document.querySelector('#title').focus();await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame)});await expect(page.locator('#title')).toBeFocused();await write(page);await expect(page.locator('#title')).toHaveValue('Release smoke document');await page.locator('[role=tab]').filter({hasText:/^Home$/}).focus();await page.keyboard.press('ArrowRight');await expect(page.locator('[role=tab][aria-selected=true]')).toHaveText('Insert');await page.keyboard.press('End');await expect(page.locator('[role=tab][aria-selected=true]')).toHaveText('Tools');await page.keyboard.press('Home');await expect(page.locator('[role=tab][aria-selected=true]')).toHaveText('Home');
 await page.locator('#backstageToggle').click();await page.locator('[data-home-page=Settings]').click();await expect(page.locator('#settingsHeading')).toHaveText('Appearance');await page.locator('#uiTheme').selectOption('linen');await page.locator('#closeBackstage').click();await expect(page.locator('body')).toHaveAttribute('data-ui-palette','linen');await page.screenshot({path:testInfo.outputPath('ribbon-linen.png')});
 const original=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('document-studio.session.v1')).active);
 try{for(let iteration=0;iteration<8;iteration++){
  await page.locator('#backstageToggle').click();await page.locator('[data-starter=letter]').click();await expect(page.locator('#title')).toHaveValue('Untitled letter');
  await page.locator('#backstageToggle').click();await page.locator('[data-home-page=Documents]').click();await page.locator('#search').fill('Release smoke');await expect(page.locator('#documents .doc')).toHaveCount(1);await expect(page.locator('#documents .doc')).toHaveAttribute('data-document-id',original);await page.locator('#documents .doc').click();await expect(page.locator('#document-content')).toContainText('An independent backup');
 }}catch(error){await testInfo.attach('document-discovery-state.json',{body:JSON.stringify(await page.evaluate(()=>{const state=JSON.parse(sessionStorage.getItem('document-studio.session.v1'));return {workspace:state.id,active:state.active,documents:state.docs?.map(({id,title,content})=>({id,title,text:JSON.stringify(content).slice(0,300)})),title:document.querySelector('#title')?.value,query:document.querySelector('#search')?.value,rows:[...document.querySelectorAll('#documents .doc')].map(node=>({id:node.dataset.documentId,text:node.textContent})),status:document.querySelector('#homeSearchStatus')?.textContent,screen:document.querySelector('#workspaceHomeTitle')?.textContent}}),null,2),contentType:'application/json'});throw error}
 await page.locator('#backstageToggle').click();await page.locator('[data-home-page=Session]').click();await page.locator('[data-home-action=end]').click();await expect(page.locator('#confirmEnd')).toBeVisible();await page.locator('#closeDialog').click();await expect(page.locator('#document-content')).toContainText('An independent backup');
 await page.locator('#backstageToggle').click();await page.screenshot({path:testInfo.outputPath('workspace-linen.png')});expect(await page.locator('#workspaceHome').evaluate(el=>el.scrollWidth<=el.clientWidth+2)).toBe(true);await page.keyboard.press('Escape');await expect(page.locator('#workspaceHome')).not.toBeVisible();
});

test('workspace and editor meet automated accessibility checks in light and dark palettes',async({page},testInfo)=>{
 test.setTimeout(180000);const findings=[];const audit=async name=>{const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze();await testInfo.attach(name+'.json',{body:JSON.stringify(result.violations,null,2),contentType:'application/json'});if(result.violations.length)findings.push({screen:name,violations:result.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}))})};
 await page.goto('./');await expect(page.locator('#firstVisit')).toBeVisible();await audit('first-visit');await page.locator('[data-next]').click();await audit('personalization-light');await page.locator('#setup-uiTheme').selectOption('midnight');await audit('personalization-midnight');await page.locator('#setup-uiTheme').selectOption('white');await page.locator('[data-skip]').click();await page.locator('#backstageToggle').click();await audit('workspace-light');await page.locator('#closeBackstage').click();
 for(const theme of ['white','linen','mist','sage','grey','colored','dark','midnight','plum','forest','system']){await menu(page,'File','appearance');if(theme==='white')await audit('preferences');await page.locator('#uiTheme').selectOption(theme);await page.locator('#closeBackstage').click();await audit('editor-'+theme)}
 await page.locator('#backstageToggle').click();await audit('workspace-final');expect(findings).toEqual([]);
});

test('saved writing survives repeated reloads while another tab gets its own workspace',async({page,context})=>{
 test.setTimeout(180000);await start(page);await write(page);const workspace=()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('document-studio.session.v1')).id),id=await workspace();
 for(let pass=0;pass<6;pass++){await page.reload();await expect(page.locator('#title')).toHaveValue('Release smoke document');await enterEditor(page);await expect(page.locator('#document-content')).toContainText('An independent backup keeps this document safe.');await expect(page.locator('#saveState')).toHaveText('Saved on this device');expect(await workspace()).toBe(id)}
 const other=await context.newPage(),errors=[];other.on('pageerror',error=>errors.push(error.message));try{await start(other);await expect(other.locator('#title')).toHaveValue('Untitled document');expect(await other.evaluate(()=>JSON.parse(sessionStorage.getItem('document-studio.session.v1')).id)).not.toBe(id);await expect(page.locator('#title')).toHaveValue('Release smoke document');expect(await workspace()).toBe(id);expect(errors).toEqual([])}finally{await other.close()}
 await page.reload();await expect(page.locator('#title')).toHaveValue('Release smoke document');await enterEditor(page);await expect(page.locator('#document-content')).toContainText('An independent backup keeps this document safe.');expect(await workspace()).toBe(id);
});

test('a new release applies silently on launch and keeps writing in both tabs',async({page,context},testInfo)=>{
 test.setTimeout(180000);
 const directory='update-fixture-'+testInfo.project.name,root='dist/'+directory,base='./'+directory+'/',worker=await fs.readFile('dist/sw.js','utf8'),html=await fs.readFile('dist/index.html','utf8'),app=await fs.readFile('dist/app.js','utf8');
 await fs.mkdir(root,{recursive:true});let other;
 const publish=async(version,hash)=>{await fs.writeFile(root+'/app.js',app+'\ndocument.body.dataset.testRelease='+JSON.stringify(version)+';');await fs.writeFile(root+'/index.html',html);await fs.writeFile(root+'/sw.js',worker.replace(/const CACHE=PREFIX\+'[a-f0-9]{16}'/,"const CACHE=PREFIX+'"+hash+"'"))};
 try{
  for(const entry of await fs.readdir('dist',{withFileTypes:true}))if(!entry.name.startsWith('update-fixture-')&&!['vendor','index.html','sw.js','app.js'].includes(entry.name))await fs.cp('dist/'+entry.name,root+'/'+entry.name,{recursive:true});
  await publish('A','1111111111111111');await page.goto(base);await expect(page.locator('#document-content')).toBeAttached();await enterEditor(page);await write(page);await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  const identity=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('document-studio.session.v1')).id);
  other=await context.newPage();const errors=[];other.on('pageerror',error=>errors.push(error.message));await other.goto(base);await expect(other.locator('#document-content')).toBeAttached();await enterEditor(other);await other.locator('#title').fill('Other tab document');await other.locator('#document-content').fill('Other tab writing stays intact.');await menu(other,'File','saveNow');await expect(other.locator('#toast')).toHaveText('Workspace saved on this device.');
  await publish('B','2222222222222222');await page.reload();await expect(page.locator('body')).toHaveAttribute('data-test-release','B',{timeout:60000});await expect(page.locator('#title')).toHaveValue('Release smoke document');await enterEditor(page);await expect(page.locator('#document-content')).toContainText('An independent backup');expect(await page.evaluate(()=>JSON.parse(sessionStorage.getItem('document-studio.session.v1')).id)).toBe(identity);
  await expect(other.locator('body')).toHaveAttribute('data-test-release','B',{timeout:60000});await expect(other.locator('#title')).toHaveValue('Other tab document');await enterEditor(other);await expect(other.locator('#document-content')).toContainText('Other tab writing stays intact.');expect(errors).toEqual([]);await expect(page.locator('[data-menu-action=updateApp]')).toHaveCount(0);
  await context.setOffline(true);await page.reload();await expect(page.locator('body')).toHaveAttribute('data-test-release','B');await expect(page.locator('#title')).toHaveValue('Release smoke document');await enterEditor(page);await expect(page.locator('#document-content')).toContainText('An independent backup');
 }finally{await other?.close();await context.close();await fs.rm(root,{recursive:true,force:true})}
});

test('native ODT pictures download with editable crop and current image edits survive device reload',async({page},testInfo)=>{
 await start(page);const png='data:image/png;base64,'+(await fs.readFile('test/fixtures/odt-pictures/quadrants.png')).toString('base64'),scene=encodeScene({title:'Native picture canvas',objects:[{type:'image',src:png,aspectRatio:1.5,x:40,y:40,width:300,height:200,zoom:150,cropX:25,cropY:70,flipX:true,opacity:70},{type:'text',text:'Hidden picture secret',hidden:true}]}),file=testInfo.outputPath('pictures.html');await fs.writeFile(file,exportHTMLDocument('<p>Before pictures</p><div data-forge-design="'+scene+'"></div><p>After pictures</p>','Native pictures',{}));await open(page,file);await menu(page,'File','export');await page.locator('#odtNativeDesigns').check();await expect(page.locator('#dialog')).toContainText('cropped-out pixels');await page.locator('#odtExport').click();const downloaded=await download(page,testInfo,'odt'),files=unzipSync(new Uint8Array(await fs.readFile(downloaded))),xml=strFromU8(files['content.xml']);expect(xml).toContain('<draw:image');expect(xml).toContain('fo:clip="rect(');expect(xml).not.toContain('Hidden picture secret');expect(Object.keys(files).some(n=>n.startsWith('SlateForge/'))).toBe(false);await page.locator('#closeDialog').click();files['content.xml']=strToU8(xml.replace('draw:image-opacity="70%"','draw:image-opacity="45%"'));const edited=testInfo.outputPath('pictures-edited.odt');await fs.writeFile(edited,zipSync(files));await open(page,edited);await expect(page.getByRole('button',{name:'Edit design canvas: Native picture canvas',exact:true})).toBeVisible();await menu(page,'File','saveNow');await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);await menu(page,'File','export');await page.locator('#htmlExport').click();const html=await download(page,testInfo,'html'),source=await fs.readFile(html,'utf8');expect(source).toContain(encodeURIComponent('"opacity":45'));expect(source).not.toContain(encodeURIComponent('Hidden picture secret'));await page.locator('#closeDialog').click();await open(page,'test/fixtures/odt-pictures-libreoffice-resaved.odt');await expect(page.getByRole('button',{name:'Edit design canvas: Native pictures',exact:true})).toBeVisible();
});

test('native ODT transforms and vertical picture flips survive download, current edits and device reload',async({page},testInfo)=>{
 await start(page);const png='data:image/png;base64,'+(await fs.readFile('test/fixtures/odt-pictures/quadrants.png')).toString('base64'),scene=encodeScene({title:'Native transform canvas',height:850,objects:[{type:'rect',x:150,y:100,width:180,height:120,rotation:30,skewX:15},{type:'text',x:300,y:330,width:300,height:100,rotation:-20,text:'Rotated native text',fontSize:32},{type:'image',src:png,aspectRatio:1.5,x:150,y:550,width:210,height:140,rotation:25,skewX:12,flipY:true,zoom:150,cropX:25,cropY:70,opacity:70}]}),file=testInfo.outputPath('transforms.html');await fs.writeFile(file,exportHTMLDocument('<p>Before transforms</p><div data-forge-design="'+scene+'"></div><p>After transforms</p>','Native transforms',{}));await open(page,file);await menu(page,'File','export');await page.locator('#odtNativeDesigns').check();await page.locator('#odtExport').click();const downloaded=await download(page,testInfo,'odt'),files=unzipSync(new Uint8Array(await fs.readFile(downloaded))),xml=strFromU8(files['content.xml']);expect(xml).toContain('skewX(');expect(xml).toContain('rotate(');expect(Object.keys(files).some(n=>n.startsWith('SlateForge/'))).toBe(false);await page.locator('#closeDialog').click();files['content.xml']=strToU8(xml.replace('Rotated native text','Current transformed edit'));const edited=testInfo.outputPath('transforms-edited.odt');await fs.writeFile(edited,zipSync(files));await open(page,edited);await expect(page.getByRole('button',{name:'Edit design canvas: Native transform canvas',exact:true})).toBeVisible();await menu(page,'File','saveNow');await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);await menu(page,'File','export');await page.locator('#htmlExport').click();const html=await download(page,testInfo,'html'),source=await fs.readFile(html,'utf8');expect(source).toContain(encodeURIComponent('Current transformed edit'));expect(source).toContain(encodeURIComponent('"skewX":12'));await page.locator('#closeDialog').click();await open(page,'test/fixtures/odt-transforms-libreoffice-resaved.odt');await expect(page.getByRole('button',{name:'Edit design canvas: Native transforms',exact:true})).toBeVisible();
});

test('native transformed strokes retain current geometry through download, device reload and actual editor resave',async({page},testInfo)=>{
 await start(page);const scene=encodeScene({title:'Transformed stroke canvas',height:1000,objects:[{type:'line',x:100,y:100,width:260,height:80,rotation:-17.1,strokeWidth:4},{type:'arrow',x:450,y:130,width:100,height:220,rotation:24.4,strokeWidth:5},{type:'path',x:100,y:350,width:260,height:140,rotation:25,flipX:true,strokeWidth:5,points:[[0,0],[.2,.8],[1,.3]]},{type:'arrow',x:500,y:420,width:180,height:100,rotation:-20,skewX:35,strokeWidth:8,opacity:60},{type:'path',x:100,y:600,width:280,height:140,skewX:25,strokeWidth:8,points:[[0,.5],[.3,.2],[.6,.8],[1,.5]]}]}),file=testInfo.outputPath('stroke-transforms.html');await fs.writeFile(file,exportHTMLDocument('<p>Before stroke transforms</p><div data-forge-design="'+scene+'"></div><p>After stroke transforms</p>','Stroke transforms',{}));await open(page,file);await menu(page,'File','export');await page.locator('#odtNativeDesigns').check();await page.locator('#odtExport').click();const downloaded=await download(page,testInfo,'odt'),files=unzipSync(new Uint8Array(await fs.readFile(downloaded))),xml=strFromU8(files['content.xml']);expect((xml.match(/<draw:line /g)||[]).length).toBe(2);expect(xml).toContain('<draw:path');expect(Object.keys(files).some(n=>n.startsWith('SlateForge/')||n.startsWith('Pictures/'))).toBe(false);await page.locator('#closeDialog').click();files['content.xml']=strToU8(xml.replace('Transformed stroke canvas','Current stroke edit'));const edited=testInfo.outputPath('stroke-transforms-edited.odt');await fs.writeFile(edited,zipSync(files));await open(page,edited);await expect(page.getByRole('button',{name:'Edit design canvas: Current stroke edit',exact:true})).toBeVisible();await menu(page,'File','saveNow');await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);await menu(page,'File','export');await page.locator('#htmlExport').click();const html=await download(page,testInfo,'html'),source=await fs.readFile(html,'utf8');expect(source).toContain(encodeURIComponent('Current stroke edit'));expect(source).toContain(encodeURIComponent('"outlines":'));await page.locator('#closeDialog').click();await open(page,'test/fixtures/odt-stroke-transforms-libreoffice-resaved.odt');await expect(page.getByRole('button',{name:'Edit design canvas: Stroke transforms',exact:true})).toBeVisible();
});

test('actual opaque ODF stroke groups retain membership through native download, reopening and device reload',async({page},testInfo)=>{await start(page);await open(page,'docs/fixtures/odt-grouped-strokes-libreoffice-probe.odt');await expect(page.locator('#document-content .forge-design')).toHaveCount(1);await menu(page,'File','export');await page.locator('#odtNativeDesigns').check();await page.locator('#odtExport').click();const file=await download(page,testInfo,'odt'),files=unzipSync(new Uint8Array(await fs.readFile(file)));expect((strFromU8(files['content.xml']).match(/<draw:g /g)||[]).length).toBe(2);await page.locator('#closeDialog').click();await open(page,file);await menu(page,'File','saveNow');await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);await menu(page,'File','export');await page.locator('#htmlExport').click();const html=await fs.readFile(await download(page,testInfo,'html'),'utf8'),scene=decodeScene(html.match(/data-forge-design="([^"]+)"/)[1]);expect(scene.objects[0].group).toBeTruthy();expect(scene.objects[1].group).toBe(scene.objects[0].group);expect(scene.objects[2].group).toBe('')});

test('writing selection, context commands and remembered ribbon modes stay within the document',async({page})=>{
 await start(page);const root=page.locator('#document-content');await root.fill('Only the document is selected.');await expect(page.locator('#backstageToggle')).toHaveText('File');await page.locator('[role=tab]').filter({hasText:/^Home$/}).focus();await page.keyboard.press('ControlOrMeta+a');await expectDocumentSelection(page,'Only the document is selected.');await page.locator('#title').fill('Title field');await page.locator('#title').press('ControlOrMeta+a');await page.locator('#title').press('X');await expect(page.locator('#title')).toHaveValue('X');await expect(root).toHaveText('Only the document is selected.');
 await root.focus();const nativeContext=await root.evaluate(el=>{const event=new MouseEvent('contextmenu',{bubbles:true,cancelable:true});el.dispatchEvent(event);return {prevented:event.defaultPrevented,spellcheck:el.spellcheck,language:el.lang}});expect(nativeContext.prevented).toBe(false);expect(nativeContext.spellcheck).toBe(true);expect(nativeContext.language).toBeTruthy();await expect(page.getByRole('menu',{name:'Writing commands'})).toHaveCount(0);

 await page.getByRole('button',{name:'Compact ribbon',exact:true}).click();await expect(page.locator('#applicationMenus')).toHaveClass(/ribbon-compact/);await page.locator('#menuToggle').click();await expect(page.locator('#menuToggle')).toHaveAttribute('aria-expanded','false');await page.reload();await enterEditor(page);await expect(page.locator('#applicationMenus')).toHaveClass(/ribbon-compact/);await expect(page.locator('#applicationMenus')).toHaveClass(/ribbon-collapsed/);await page.getByRole('button',{name:'Compact ribbon',exact:true}).click();await expect(page.locator('#applicationMenus')).toHaveClass(/ribbon-collapsed/);await page.locator('[role=tab]').filter({hasText:/^Home$/}).click();await expect(page.locator('#menuToggle')).toHaveAttribute('aria-expanded','true');await expect(page.locator('[data-menu-action="clipboard:merge"]')).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});

test('clipboard paste modes preserve content and report denied reads without changing the document',async({page})=>{
 await start(page);const root=page.locator('#document-content');await root.fill('Replace me');await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{read:async()=>[{types:['text/html','text/plain'],getType:async type=>new Blob([type==='text/html'?'<p><strong>Bold</strong> <span style="color:#ff0000">colored</span></p>':'<b>literal</b>\nsecond'],{type})}]}}));
 const select=async()=>{await page.locator('[data-menu-action="selectAll"]').click()};await select();await page.locator('[data-menu-action="clipboard:paste"]').click();await expect(root.locator('strong')).toHaveText('Bold');await expect(root.locator('span[style*=color]')).toHaveText('colored');await select();await page.locator('[data-menu-action="clipboard:merge"]').click();await expect(root.locator('strong')).toHaveText('Bold');await expect(root.locator('span[style*=color]')).toHaveCount(0);await select();await page.locator('[data-menu-action="clipboard:text"]').click();await expect(root).toHaveText('<b>literal</b>second');await expect(root.locator('b,strong')).toHaveCount(0);
 const before=await root.innerHTML();await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{read:async()=>{throw Error('denied')}}}));await page.locator('[data-menu-action="clipboard:paste"]').click();await expect(page.locator('#toast')).toContainText('Paste permission is unavailable');expect(await root.innerHTML()).toBe(before);
});

test('actual reflected ODF leaves download and reopen with picture and path content editable',async({page},testInfo)=>{await start(page);await open(page,'test/fixtures/odt-rigid-reflections-libreoffice-resaved.odt');await expect(page.locator('#document-content .forge-design')).toHaveCount(2);await menu(page,'File','export');await page.locator('#odtNativeDesigns').check();await page.locator('#odtExport').click();const file=await download(page,testInfo,'odt');await page.locator('#closeDialog').click();await open(page,file);await expect(page.locator('#document-content .forge-design')).toHaveCount(2);await menu(page,'File','saveNow');await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);await menu(page,'File','export');await page.locator('#htmlExport').click();const source=await fs.readFile(await download(page,testInfo,'html'),'utf8'),scenes=[...source.matchAll(/data-forge-design="([^"]+)"/g)].map(m=>decodeScene(m[1]));expect(scenes).toHaveLength(2);for(const scene of scenes){expect(scene.objects).toHaveLength(8);expect(scene.objects.filter(o=>o.type==='image')).toHaveLength(2);expect(scene.objects.some(o=>o.type==='path'&&o.outlines?.length===2)).toBe(true)}});

test('nested native ODT groups survive download, reopening and saved-device reload',async({page},testInfo)=>{
 await start(page);await open(page,'test/fixtures/odt-nested-groups-libreoffice-resaved.odt');await expect(page.locator('#document-content .forge-design')).toHaveCount(1);await menu(page,'File','export');await page.locator('#odtNativeDesigns').check();await page.locator('#odtExport').click();const file=await download(page,testInfo,'odt'),files=unzipSync(new Uint8Array(await fs.readFile(file)));expect((strFromU8(files['content.xml']).match(/<draw:g /g)||[]).length).toBe(7);await page.locator('#closeDialog').click();await open(page,file);await menu(page,'File','saveNow');await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);await menu(page,'File','export');await page.locator('#htmlExport').click();const html=await fs.readFile(await download(page,testInfo,'html'),'utf8'),scene=decodeScene(html.match(/data-forge-design="([^"]+)"/)[1]);expect(scene.objects).toHaveLength(24);expect(scene.objects[0].groupPath).toHaveLength(2);expect(scene.objects[7].groupPath).toHaveLength(3);expect(scene.objects[0].group).toBe(scene.objects[7].group);expect(scene.objects[0].groupPath[1]).not.toBe(scene.objects[7].groupPath[1]);expect(scene.objects[7].groupPath[1]).toBe(scene.objects[14].groupPath[1]);expect(scene.objects[7].groupPath[2]).not.toBe(scene.objects[14].groupPath[2]);expect(scene.objects[23].group).toBe('');
});

test('whole-paragraph ODT changes survive download, reload, accept, undo and reject',async({page},testInfo)=>{
 await start(page);const attrs=kind=>encodeURIComponent(JSON.stringify({id:'paragraph-replacement',kind,author:'Paragraph reviewer',date:'2026-11-11T12:00:00.000Z'})),file=testInfo.outputPath('odt-paragraph-revisions.html');await fs.writeFile(file,exportHTMLDocument('<p>Before</p><div data-forge-block-change="'+attrs('delete')+'"><p>Old paragraph</p></div><div data-forge-block-change="'+attrs('insert')+'"><p>New paragraph</p></div><p>After</p>','Paragraph revisions',{}));await open(page,file);await expect(page.locator('#document-content [data-forge-block-change]')).toHaveCount(2);await menu(page,'File','export');await expect(page.locator('#dialog')).toContainText('whole-paragraph changes');await page.locator('#odtExport').click();const downloaded=await download(page,testInfo,'odt'),xml=strFromU8(unzipSync(new Uint8Array(await fs.readFile(downloaded)))['content.xml']);expect(xml).toContain('ForgeBlockChange_');expect(xml.replace(/<text:tracked-changes[\s\S]*<\/text:tracked-changes>/,'')).not.toContain('Old paragraph');await page.locator('#closeDialog').click();await open(page,downloaded);await expect(page.locator('#document-content [data-forge-block-change]')).toHaveCount(2);await menu(page,'File','saveNow');await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);await expect(page.locator('#document-content [data-forge-block-change]')).toHaveCount(2);
 await menu(page,'Review','reviewTools');await page.locator('#acceptAllBlocks').click();await page.locator('#confirmBlockChanges').click();await page.locator('#closeDialog').click();await expect(page.locator('#document-content')).toHaveText('BeforeNew paragraphAfter');await expect(page.locator('#document-content [data-forge-block-change]')).toHaveCount(0);await page.locator('#document-content').press('ControlOrMeta+z');await expect(page.locator('#document-content [data-forge-block-change]')).toHaveCount(2);await menu(page,'Review','reviewTools');await page.locator('#rejectAllBlocks').click();await page.locator('#confirmBlockChanges').click();await page.locator('#closeDialog').click();await expect(page.locator('#document-content')).toHaveText('BeforeOld paragraphAfter');await expect(page.locator('#document-content [data-forge-block-change]')).toHaveCount(0);await open(page,'test/fixtures/odt-paragraph-revisions/tailReplace.odt');await expect(page.locator('#document-content [data-forge-block-change]')).toHaveCount(2);
});

test('tracked ODT paragraph joins retain spaces through download, reload and both review decisions',async({page},testInfo)=>{
 await start(page);await open(page,'docs/fixtures/odt-boundaries/spaceJoin.odt');await expect(page.locator('#document-content [data-forge-boundary-change]')).toHaveCount(1);const paragraphs=()=>page.locator('#document-content').evaluate(root=>root.editor.state.doc.content.content.map(n=>n.textContent));expect(await paragraphs()).toEqual(['Left  ','  Right']);await menu(page,'File','export');await page.locator('#odtExport').click();const file=await download(page,testInfo,'odt'),xml=strFromU8(unzipSync(new Uint8Array(await fs.readFile(file)))['content.xml']);expect(xml).toContain('ForgeBoundaryChange_');await page.locator('#closeDialog').click();await open(page,file);await menu(page,'File','saveNow');await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);await expect(page.locator('#document-content [data-forge-boundary-change]')).toHaveCount(1);expect(await paragraphs()).toEqual(['Left  ','  Right']);await menu(page,'Review','reviewTools');await page.locator('#acceptAllBlocks').click();await page.locator('#confirmBlockChanges').click();await page.locator('#closeDialog').click();expect(await paragraphs()).toEqual(['Left    Right']);await expect(page.locator('#document-content [data-forge-boundary-change]')).toHaveCount(0);await page.locator('#document-content').press('ControlOrMeta+z');await expect(page.locator('#document-content [data-forge-boundary-change]')).toHaveCount(1);expect(await paragraphs()).toEqual(['Left  ','  Right']);await menu(page,'Review','reviewTools');await page.locator('#rejectAllBlocks').click();await page.locator('#confirmBlockChanges').click();await page.locator('#closeDialog').click();expect(await paragraphs()).toEqual(['Left  ','  Right']);await expect(page.locator('#document-content [data-forge-boundary-change]')).toHaveCount(0);
 await open(page,'test/fixtures/odt-boundary-insert-from-docx.odt');await expect(page.locator('#document-content [data-forge-boundary-change]')).toHaveCount(1);await menu(page,'Review','reviewTools');await page.locator('#rejectAllBlocks').click();await page.locator('#confirmBlockChanges').click();await page.locator('#closeDialog').click();expect(await paragraphs()).toEqual(['Before','LeftRight','After']);
});

test('whole-list/table ODT history survives native download, saved reload and both review decisions',async({page},testInfo)=>{
 await start(page);await open(page,'docs/fixtures/odt-containers/independentChanges.odt');await expect(page.locator('#document-content [data-forge-block-change]')).toHaveCount(2);const shape=()=>page.locator('#document-content').evaluate(root=>root.editor.state.doc.content.content.map(n=>[n.type.name,n.textContent]));
 await menu(page,'File','export');await expect(page.locator('#dialog')).toContainText('whole-list and whole-table');await page.locator('#odtExport').click();const file=await download(page,testInfo,'odt');await page.locator('#closeDialog').click();const countBeforeReopen=Number(await page.locator('#docCount').textContent());await open(page,file);await expect(page.locator('#docCount')).toHaveText(String(countBeforeReopen+1));await expect(page.locator('#document-content [data-forge-block-change]')).toHaveCount(2);await menu(page,'File','saveNow');await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);await expect(page.locator('#document-content [data-forge-block-change]')).toHaveCount(2);
 await menu(page,'Review','reviewTools');await page.locator('#acceptAllBlocks').click();await page.locator('#confirmBlockChanges').click();await page.locator('#closeDialog').click();expect(await shape()).toEqual([['paragraph','Before'],['paragraph','Middle'],['table','ABCD'],['paragraph','After']]);await page.locator('#document-content').press('ControlOrMeta+z');await expect(page.locator('#document-content [data-forge-block-change]')).toHaveCount(2);
 await menu(page,'Review','reviewTools');await page.locator('#rejectAllBlocks').click();await page.locator('#confirmBlockChanges').click();await page.locator('#closeDialog').click();expect(await shape()).toEqual([['paragraph','Before'],['bulletList','OneTwo'],['paragraph','Middle'],['paragraph','After']]);await expect(page.locator('#document-content table')).toHaveCount(0);
 await open(page,'test/fixtures/odt-containers/delete-numbered.odt');await expect(page.locator('#document-content [data-forge-block-change]')).toHaveCount(1);await menu(page,'Review','reviewTools');await page.locator('#rejectAllBlocks').click();await page.locator('#confirmBlockChanges').click();await page.locator('#closeDialog').click();await expect(page.locator('#document-content ol')).toHaveAttribute('start','3');expect(await shape()).toEqual([['paragraph','Before'],['orderedList','OneTwo'],['paragraph','After']]);
});

test('affine picture matrices normalize through native download, reopening and saved reload',async({page},testInfo)=>{
 await start(page);await open(page,'docs/fixtures/odt-affine-pictures/raw-input.odt');await expect(page.locator('#document-content .forge-design')).toHaveCount(2);await menu(page,'File','export');await page.locator('#odtNativeDesigns').check();await page.locator('#odtExport').click();const file=await download(page,testInfo,'odt'),files=unzipSync(new Uint8Array(await fs.readFile(file)));expect(strFromU8(files['content.xml'])).not.toContain('matrix(');expect((strFromU8(files['content.xml']).match(/<draw:frame /g)||[]).length).toBe(16);expect(Object.keys(files).filter(n=>n.startsWith('Pictures/'))).toHaveLength(3);expect(Object.keys(files).some(n=>n.startsWith('SlateForge/'))).toBe(false);
 await page.locator('#closeDialog').click();const count=Number(await page.locator('#docCount').textContent());await open(page,file);await expect(page.locator('#docCount')).toHaveText(String(count+1));await menu(page,'File','saveNow');await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);await expect(page.locator('#docCount')).toHaveText(String(count+1));await expect(page.locator('#document-content .forge-design')).toHaveCount(2);await menu(page,'File','export');await page.locator('#htmlExport').click();const html=await fs.readFile(await download(page,testInfo,'html'),'utf8'),scenes=[...html.matchAll(/data-forge-design="([^"]+)"/g)].map(m=>decodeScene(m[1])),source=JSON.parse(await fs.readFile('test/fixtures/odt-affine-pictures/source.json','utf8'));
 const point=(o,u,v)=>{const base=o.fit==='contain'?Math.min(o.width,o.height*o.aspectRatio):Math.max(o.width,o.height*o.aspectRatio),width=base*o.zoom/100,height=width/o.aspectRatio;let x=(o.width-width)*o.cropX/100+u*width,y=(o.height-height)*o.cropY/100+v*height;if(o.flipX)x=o.width-x;if(o.flipY)y=o.height-y;x-=o.width/2;y-=o.height/2;x+=Math.tan((o.skewX||0)*Math.PI/180)*y;const r=o.rotation*Math.PI/180;return[o.x+o.width/2+x*Math.cos(r)-y*Math.sin(r),o.y+o.height/2+x*Math.sin(r)+y*Math.cos(r)]};
 expect(scenes).toHaveLength(2);for(let s=0;s<2;s++){expect(scenes[s].objects).toHaveLength(8);for(let i=0;i<8;i++){const a=source[s].objects[i],b=scenes[s].objects[i];expect(b.src).toBe(a.src);expect(b.opacity).toBe(a.opacity);for(const[u,v]of [[0,0],[0,1],[1,0],[1,1]]){const p=point(a,u,v),q=point(b,u,v);expect(Math.hypot(p[0]-q[0],p[1]-q[1])).toBeLessThan(.3)}}expect(scenes[s].objects[0].group).toBeTruthy();expect(scenes[s].objects[0].group).toBe(scenes[s].objects[1].group)}
});

test('thin transformed native pictures retain placement through download, reopening and saved reload',async({page},testInfo)=>{
 await start(page);await open(page,'docs/fixtures/odt-thin-pictures/native-input.odt');await expect(page.locator('#document-content .forge-design')).toHaveCount(2);await menu(page,'File','export');await expect(page.locator('#dialog')).toContainText('thinner than 2 canvas units');await page.locator('#odtNativeDesigns').check();await page.locator('#odtExport').click();const file=await download(page,testInfo,'odt'),files=unzipSync(new Uint8Array(await fs.readFile(file)));expect((strFromU8(files['content.xml']).match(/<draw:frame /g)||[]).length).toBe(16);expect(Object.keys(files).filter(n=>n.startsWith('Pictures/'))).toHaveLength(2);expect(Object.keys(files).some(n=>n.startsWith('SlateForge/'))).toBe(false);
 await page.locator('#closeDialog').click();const count=Number(await page.locator('#docCount').textContent());await open(page,file);await expect(page.locator('#docCount')).toHaveText(String(count+1));await menu(page,'File','saveNow');await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);await expect(page.locator('#docCount')).toHaveText(String(count+1));await expect(page.locator('#document-content .forge-design')).toHaveCount(2);await menu(page,'File','export');await page.locator('#htmlExport').click();const html=await fs.readFile(await download(page,testInfo,'html'),'utf8'),scenes=[...html.matchAll(/data-forge-design="([^"]+)"/g)].map(m=>decodeScene(m[1])),source=JSON.parse(await fs.readFile('test/fixtures/odt-thin-pictures/source.json','utf8'));
 const point=(o,u,v)=>{const width=Math.min(o.width,o.height*o.aspectRatio)*o.zoom/100,height=width/o.aspectRatio;let x=(o.width-width)*o.cropX/100+u*width,y=(o.height-height)*o.cropY/100+v*height;if(o.flipX)x=o.width-x;if(o.flipY)y=o.height-y;x-=o.width/2;y-=o.height/2;x+=Math.tan((o.skewX||0)*Math.PI/180)*y;const r=o.rotation*Math.PI/180;return [o.x+o.width/2+x*Math.cos(r)-y*Math.sin(r),o.y+o.height/2+x*Math.sin(r)+y*Math.cos(r)]};
 expect(scenes).toHaveLength(2);for(let s=0;s<2;s++){expect(scenes[s].objects).toHaveLength(8);for(let i=0;i<8;i++){const a=source[s].objects[i],b=scenes[s].objects[i];expect(b.src).toBe(a.src);expect(b.opacity).toBe(a.opacity);for(const [u,v]of [[0,0],[0,1],[1,0],[1,1]]){const p=point(a,u,v),q=point(b,u,v);expect(Math.hypot(p[0]-q[0],p[1]-q[1])).toBeLessThan(.3)}}}expect(scenes[0].objects[0].group).toBeTruthy();expect(scenes[0].objects[0].group).toBe(scenes[0].objects[1].group);
 await page.locator('#closeDialog').click();let columnCount=Number(await page.locator('#docCount').textContent());await open(page,'docs/fixtures/odt-thin-pictures/three-column-input.odt');await expect(page.locator('#docCount')).toHaveText(String(columnCount+1));await expect(page.locator('#document-content .forge-design')).toHaveCount(1);await menu(page,'File','export');await page.locator('#odtNativeDesigns').check();await page.locator('#odtExport').click();const columnFile=await download(page,testInfo,'odt'),columnParts=unzipSync(new Uint8Array(await fs.readFile(columnFile)));expect(strFromU8(columnParts['content.xml'])).toContain('fo:column-count="3"');expect((strFromU8(columnParts['content.xml']).match(/<draw:frame /g)||[]).length).toBe(1);await page.locator('#closeDialog').click();columnCount=Number(await page.locator('#docCount').textContent());await open(page,columnFile);await expect(page.locator('#docCount')).toHaveText(String(columnCount+1));await expect(page.locator('#document-content .forge-design')).toHaveCount(1);

});

test('static GIF and WebP native pictures survive download, reopening and saved reload',async({page},testInfo)=>{
 await start(page);const source=JSON.parse(await fs.readFile('test/fixtures/odt-static-pictures/source.json','utf8')),input=testInfo.outputPath('static-pictures.html');await fs.writeFile(input,exportHTMLDocument('<div data-forge-design="'+encodeScene(source)+'"></div>',{},'Static pictures'));await open(page,input);await expect(page.locator('#document-content .forge-design')).toHaveCount(1);
 await menu(page,'File','export');await expect(page.locator('#dialog')).toContainText('static PNG/JPEG/GIF/WebP');await page.locator('#odtNativeDesigns').check();await page.locator('#odtExport').click();const file=await download(page,testInfo,'odt'),files=unzipSync(new Uint8Array(await fs.readFile(file)));expect(Object.keys(files).filter(n=>n.endsWith('.png'))).toHaveLength(4);expect(Object.keys(files).filter(n=>n.endsWith('.gif'))).toHaveLength(2);expect(Object.keys(files).some(n=>n.startsWith('SlateForge/'))).toBe(false);
 await page.locator('#closeDialog').click();const count=Number(await page.locator('#docCount').textContent());await open(page,file);await expect(page.locator('#docCount')).toHaveText(String(count+1));await menu(page,'File','saveNow');await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);await expect(page.locator('#docCount')).toHaveText(String(count+1));await menu(page,'File','export');await page.locator('#htmlExport').click();const html=await fs.readFile(await download(page,testInfo,'html'),'utf8'),scene=decodeScene(html.match(/data-forge-design="([^"]+)"/)[1]);expect(scene.objects).toHaveLength(6);expect(scene.objects.filter(o=>o.src.startsWith('data:image/png;'))).toHaveLength(4);expect(scene.objects.filter(o=>o.src.startsWith('data:image/gif;'))).toHaveLength(2);expect(scene.objects.map(o=>o.zoom)).toEqual([150,150,150,150,150,150]);expect(scene.objects[0].group).toBe(scene.objects[1].group);expect(scene.objects[0].group).toBeTruthy();
});

test('retained ODT row history survives download/reload and external edits use the current native document',async({page},testInfo)=>{
 await start(page);await open(page,'docs/fixtures/odt-review-history/row-delete.odt');await expect(page.locator('#document-content [data-forge-row-change]')).toHaveCount(1);await expect(page.locator('#document-content tr')).toHaveCount(3);
 await menu(page,'File','export');await expect(page.locator('#odtRetainReview')).not.toBeChecked();await page.locator('#odtRetainReview').check();await expect(page.locator('#dialog')).toContainText('Includes deleted content');await page.locator('#odtExport').click();const file=await download(page,testInfo,'odt'),files=unzipSync(new Uint8Array(await fs.readFile(file)));expect(files['SlateForge/review.json']).toBeDefined();expect(strFromU8(files['content.xml'])).not.toContain('Changed');await page.locator('#closeDialog').click();const count=Number(await page.locator('#docCount').textContent());await open(page,file);await expect(page.locator('#docCount')).toHaveText(String(count+1));await expect(page.locator('#document-content [data-forge-row-change]')).toHaveCount(1);
 await menu(page,'File','saveNow');await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);await expect(page.locator('#docCount')).toHaveText(String(count+1));await expect(page.locator('#document-content [data-forge-row-change]')).toHaveCount(1);await menu(page,'Review','reviewTools');await page.locator('#acceptAllBlocks').click();await page.locator('#confirmBlockChanges').click();await page.locator('#closeDialog').click();await expect(page.locator('#document-content tr')).toHaveCount(2);await expect(page.locator('#document-content')).not.toContainText('Changed');await page.locator('#document-content').press('ControlOrMeta+z');await expect(page.locator('#document-content [data-forge-row-change]')).toHaveCount(1);
 await menu(page,'Review','reviewTools');await page.locator('#rejectAllBlocks').click();await page.locator('#confirmBlockChanges').click();await page.locator('#closeDialog').click();await expect(page.locator('#document-content tr')).toHaveCount(3);await expect(page.locator('#document-content [data-forge-row-change]')).toHaveCount(0);
 files['content.xml']=strToU8(strFromU8(files['content.xml']).replace('First','External First'));const edited=testInfo.outputPath('external-current.odt');await fs.writeFile(edited,zipSync(files));await open(page,edited);await expect(page.locator('#document-content')).toContainText('External First');await expect(page.locator('#document-content [data-forge-row-change]')).toHaveCount(0);await expect(page.locator('#document-content tr')).toHaveCount(2);await expect(page.locator('#document-content')).not.toContainText('Changed');
});

test('rigid bordered contours retain editable paint through native download, reopen and saved reload',async({page},testInfo)=>{
 await start(page);await open(page,'docs/fixtures/odt-rigid-bordered-contours/raw-input.odt');await expect(page.locator('#document-content .forge-design')).toHaveCount(1);await menu(page,'File','export');await page.locator('#odtNativeDesigns').check();await page.locator('#odtExport').click();const file=await download(page,testInfo,'odt'),parts=unzipSync(new Uint8Array(await fs.readFile(file))),xml=strFromU8(parts['content.xml']);expect((xml.match(/<draw:path /g)||[]).length).toBe(8);expect(xml).not.toContain('draw:transform=');expect(Object.keys(parts).some(n=>n.startsWith('Pictures/')||n.startsWith('SlateForge/'))).toBe(false);
 await page.locator('#closeDialog').click();const count=Number(await page.locator('#docCount').textContent());await open(page,file);await expect(page.locator('#docCount')).toHaveText(String(count+1));await menu(page,'File','saveNow');await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);await expect(page.locator('#docCount')).toHaveText(String(count+1));await expect(page.locator('#document-content .forge-design')).toHaveCount(1);await menu(page,'File','export');await page.locator('#htmlExport').click();const html=await fs.readFile(await download(page,testInfo,'html'),'utf8'),scenes=[...html.matchAll(/data-forge-design="([^"]+)"/g)].map(m=>decodeScene(m[1])),source=JSON.parse(await fs.readFile('test/fixtures/odt-rigid-bordered-contours/source.json','utf8'));
 const points=o=>o.outlines.flatMap(loop=>loop.map(([u,v])=>{const x=(u-.5)*o.width*(o.flipX?-1:1),y=(v-.5)*o.height*(o.flipY?-1:1),a=o.rotation*Math.PI/180;return[o.x+o.width/2+x*Math.cos(a)-y*Math.sin(a),o.y+o.height/2+x*Math.sin(a)+y*Math.cos(a)]}));expect(scenes).toHaveLength(1);const scene=scenes[0];expect(scene.objects).toHaveLength(8);for(let i=0;i<8;i++){const a=source.objects[i],b=scene.objects[i];expect(b.type).toBe('path');for(const key of ['fill','stroke','opacity'])expect(b[key]).toBe(a[key]);expect(Math.abs(b.strokeWidth-a.strokeWidth)).toBeLessThan(.15);expect(b.outlines).toHaveLength(a.outlines.length);const actual=points(b),expected=points(a);expect(actual).toHaveLength(expected.length);for(const p of expected)expect(Math.min(...actual.map(q=>Math.hypot(p[0]-q[0],p[1]-q[1])))).toBeLessThan(.3)}expect(scene.objects[0].groupPath).toHaveLength(2);expect(scene.objects[0].groupPath).toEqual(scene.objects[1].groupPath);
});

test('ordinary ODT master-page switches preserve portrait and landscape pages through native download and saved reload',async({page},testInfo)=>{
 await start(page);await open(page,'docs/fixtures/odt-master-page-runs/orientation-raw-input.odt');await expect(page.locator('#document-content .forge-section')).toHaveCount(2);const designs=await page.locator('#document-content .forge-section').evaluateAll(items=>items.map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section')))));expect(designs.map(a=>a.orientation)).toEqual(['landscape','portrait']);expect(designs.every(a=>a.columns===1&&a.pageBreak&&a.header==='Common header'&&a.footer==='Common footer')).toBe(true);
 await expect(page.locator('#document-content > p').last()).toHaveText('');await menu(page,'View','pagePreview');await expect(page.locator('#printMeasuredPages')).toBeEnabled();await expect(page.locator('.preview-page')).toHaveCount(3);const orientation=await page.locator('.preview-page').evaluateAll(items=>items.map(n=>parseFloat(n.style.width)>parseFloat(n.style.height)));expect(orientation).toEqual([false,true,false]);await expect(page.locator('.preview-body').nth(1)).toContainText('Landscape middle');await expect(page.locator('.preview-body').nth(2)).toContainText('Portrait return');await page.locator('#closeDialog').click();await expect(page.locator('#document-content > p').last()).toHaveText('');
 await menu(page,'File','export');await page.locator('#odtExport').click();const file=await download(page,testInfo,'odt'),parts=unzipSync(new Uint8Array(await fs.readFile(file))),xml=strFromU8(parts['content.xml']);expect((xml.match(/<text:section /g)||[]).length).toBe(2);expect(xml).toContain('fo:margin-top="12pt"');expect(xml).toContain('fo:margin-bottom="6pt"');expect(Object.keys(parts).some(n=>n.startsWith('SlateForge/'))).toBe(false);await page.locator('#closeDialog').click();const count=Number(await page.locator('#docCount').textContent());await open(page,file);await expect(page.locator('#docCount')).toHaveText(String(count+1));await expect(page.locator('#document-content .forge-section')).toHaveCount(2);await menu(page,'File','saveNow');await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);await expect(page.locator('#docCount')).toHaveText(String(count+1));await expect(page.locator('#document-content .forge-section')).toHaveCount(2);await expect(page.locator('#document-content .forge-section').first().locator('ul li')).toContainText('Landscape list item');await menu(page,'File','export');await page.locator('#htmlExport').click();const html=await fs.readFile(await download(page,testInfo,'html'),'utf8'),restored=await page.evaluate(text=>[...new DOMParser().parseFromString(text,'text/html').querySelectorAll('section[data-forge-section]')].map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section')))),html);expect(restored).toEqual(designs);
});

test('sequential page columns retain native flow, measured preview and saved state',async({page},testInfo)=>{
 await start(page);await open(page,'docs/fixtures/odt-master-page-runs/columns-raw-input.odt');const sections=page.locator('#document-content .forge-section');await expect(sections).toHaveCount(3);const original=await sections.evaluateAll(items=>items.map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section')))));expect(original.map(a=>a.columns)).toEqual([2,3,2]);expect(original.every(a=>a.columnFlow==='sequential')).toBe(true);await menu(page,'View','pagePreview');await expect(page.locator('#printMeasuredPages')).toBeEnabled();await expect(page.locator('.preview-page')).toHaveCount(3);const modes=await page.locator('.preview-body').evaluateAll(items=>items.map(n=>[n.style.columnCount,n.style.columnFill]));expect(modes).toEqual([['2','auto'],['3','auto'],['2','auto']]);await expect(page.locator('.preview-object-columns,.preview-continuous-columns')).toHaveCount(0);await expect(page.locator('.preview-body').nth(1)).toContainText('Column layout preserves wrapped text.');await page.locator('#closeDialog').click();await menu(page,'File','export');await expect(page.locator('#docxExport')).toBeDisabled();await page.locator('#odtExport').click();const file=await download(page,testInfo,'odt'),parts=unzipSync(new Uint8Array(await fs.readFile(file)));expect((strFromU8(parts['content.xml']).match(/text:dont-balance-text-columns="true"/g)||[]).length).toBeGreaterThan(0);await page.locator('#closeDialog').click();const count=Number(await page.locator('#docCount').textContent());await open(page,file);await expect(page.locator('#docCount')).toHaveText(String(count+1));await menu(page,'File','saveNow');await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);await expect(page.locator('#document-content .forge-section')).toHaveCount(3);const restored=await page.locator('#document-content .forge-section').evaluateAll(items=>items.map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section')))));expect(restored).toEqual(original);await menu(page,'File','export');await page.locator('#htmlExport').click();const html=await fs.readFile(await download(page,testInfo,'html'),'utf8');expect(html).toContain(encodeURIComponent('"columnFlow":"sequential"'));
 await page.locator('#closeDialog').click();await menu(page,'Layout','productivity:insertColumnSection');await page.locator('#sectionColumnFlow').selectOption('sequential');await expect(page.locator('#sectionPageBreak')).toBeChecked();await expect(page.locator('#sectionPageBreak')).toBeDisabled();await page.locator('#sectionColumns').selectOption('1');await expect(page.locator('#sectionColumnFlow')).toBeDisabled();await expect(page.locator('#sectionColumnFlow')).toHaveValue('balance');await page.locator('#closeDialog').click();const longFile=testInfo.outputPath('sequential-long.html'),longAttrs=encodeURIComponent(JSON.stringify({columns:2,orientation:'portrait',pageBreak:false,columnFlow:'sequential'}));await fs.writeFile(longFile,exportHTMLDocument('<section data-forge-section="'+longAttrs+'"><div data-forge-section-content><p>'+('Sequential café 😀 text. '.repeat(350))+'</p></div></section>','Long sequential columns',{font:'Arial',line:'1.3'}));await open(page,longFile);await expect(page.locator('#document-content .forge-section')).toHaveCount(1);const expected=await page.locator('#document-content').textContent();await menu(page,'View','pagePreview');await expect(page.locator('#printMeasuredPages')).toBeEnabled();expect(await page.locator('.preview-page').count()).toBeGreaterThan(1);expect((await page.locator('.preview-body').allTextContents()).join('')).toBe(expected);expect(await page.locator('.preview-body').evaluateAll(items=>items.every(n=>n.style.columnCount==='2'&&n.style.columnFill==='auto'&&n.scrollWidth<=n.clientWidth+2&&n.scrollHeight<=n.clientHeight+2))).toBe(true);await expect(page.locator('.preview-scaled-block')).toHaveCount(0);
});

test('Word balanced columns reopen as editable sections and retain saved page flow',async({page},testInfo)=>{
 await start(page);const seed=testInfo.outputPath('word-sections.html');await fs.writeFile(seed,exportHTMLDocument([['portrait',2,'Portrait opening'],['landscape',3,'Landscape middle Column layout preserves wrapped text.'],['portrait',2,'Portrait return']].map(([orientation,columns,text],i)=>'<section data-forge-section="'+encodeURIComponent(JSON.stringify({orientation,columns,pageBreak:i>0}))+'"><div data-forge-section-content><p>'+text+'</p></div></section>').join(''),'Word sections',{}));await open(page,seed);await menu(page,'File','export');await expect(page.locator('#docxExport')).toBeEnabled();await page.locator('#docxExport').click();const file=await download(page,testInfo,'docx'),parts=unzipSync(new Uint8Array(await fs.readFile(file)));expect(strFromU8(parts['word/settings.xml'])).not.toContain('w:noColumnBalance');await page.locator('#closeDialog').click();const count=Number(await page.locator('#docCount').textContent());await open(page,file);await expect(page.locator('#docCount')).toHaveText(String(count+1));const sections=page.locator('#document-content .forge-section');await expect(sections).toHaveCount(3);const modes=await sections.evaluateAll(items=>items.map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section')))));expect(modes.map(a=>a.columns)).toEqual([2,3,2]);expect(modes.map(a=>a.orientation)).toEqual(['portrait','landscape','portrait']);expect(modes.every(a=>!a.columnFlow)).toBe(true);await expect(page.locator('#document-content')).toContainText('Column layout preserves wrapped text.');await menu(page,'File','saveNow');await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);await expect(page.locator('#document-content .forge-section')).toHaveCount(3);await menu(page,'View','pagePreview');await expect(page.locator('#printMeasuredPages')).toBeEnabled();await expect(page.locator('.preview-page')).toHaveCount(3);expect(await page.locator('.preview-body').evaluateAll(items=>items.every(n=>n.style.columnFill==='balance'))).toBe(true);
});

test('distinct and explicitly blank section furniture survives ODT, Word and device saving',async({page},testInfo)=>{
 await start(page);const seed=testInfo.outputPath('section-furniture.html'),attrs=a=>encodeURIComponent(JSON.stringify({columns:1,pageBreak:true,...a}));await fs.writeFile(seed,exportHTMLDocument('<p>Common page body</p><section data-forge-section="'+attrs({orientation:'landscape',header:'Wide header',footer:'Wide footer'})+'"><div data-forge-section-content><p>Wide page body</p></div></section><section data-forge-section="'+attrs({orientation:'portrait',blankHeader:true,blankFooter:true})+'"><div data-forge-section-content><p>Clear page body</p></div></section>','Section furniture',{header:'Common header',footer:'Common footer',pageNumbers:true}));await open(page,seed);
 for(const format of ['odt','docx']){await menu(page,'File','export');await page.locator('#'+format+'Export').click();const file=await download(page,testInfo,format);await page.locator('#closeDialog').click();const count=Number(await page.locator('#docCount').textContent());await open(page,file);await expect(page.locator('#docCount')).toHaveText(String(count+1));const last=await page.locator('#document-content .forge-section').last().getAttribute('data-forge-section'),blank=JSON.parse(decodeURIComponent(last));expect(blank.blankHeader).toBe(true);expect(blank.blankFooter).toBe(true);expect(blank.header).toBe('');expect(blank.footer).toBe('');await menu(page,'File','saveNow');await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);await menu(page,'View','pagePreview');await expect(page.locator('#printMeasuredPages')).toBeEnabled();await expect(page.locator('.preview-page')).toHaveCount(3);expect(await page.locator('.preview-header').allTextContents()).toEqual(['Common header','Wide header','']);expect((await page.locator('.preview-footer').allTextContents()).map(s=>s.replace(/\s/g,''))).toEqual(['Commonfooter1','Widefooter2','3']);await page.locator('#closeDialog').click();}
 await menu(page,'Layout','productivity:insertColumnSection');await page.locator('#sectionHeader').fill('Temporary header text');await page.locator('#sectionBlankHeader').check();await expect(page.locator('#sectionHeader')).toBeDisabled();await page.locator('#sectionFooter').fill('Temporary footer text');await page.locator('#sectionBlankFooter').check();await expect(page.locator('#sectionFooter')).toBeDisabled();await page.locator('#insertSection').click();const flags=await page.locator('#document-content .forge-section').evaluateAll(items=>items.map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section')))));expect(flags.some(a=>a.blankHeader&&a.blankFooter&&a.header===''&&a.footer==='')).toBe(true);await expect(page.locator('#document-content')).not.toContainText('Temporary header text');
});

test('mixed section paper and margins retain measured geometry through ODT, Word and saved reopening',async({page},testInfo)=>{
 await start(page);const seed=testInfo.outputPath('mixed-paper.html'),attrs=a=>encodeURIComponent(JSON.stringify({columns:1,pageBreak:true,...a}));await fs.writeFile(seed,exportHTMLDocument('<p>A4 opening</p><section data-forge-section="'+attrs({size:'Letter',margin:15,orientation:'landscape'})+'"><div data-forge-section-content><p>Letter landscape body</p></div></section><section data-forge-section="'+attrs({orientation:'portrait'})+'"><div data-forge-section-content><p>A4 return</p></div></section>','Mixed paper',{size:'A4',margin:22,header:'Common header',footer:'Common footer',pageNumbers:true}));await open(page,seed);
 for(const format of ['odt','docx']){await menu(page,'File','export');await page.locator('#'+format+'Export').click();const file=await download(page,testInfo,format);await page.locator('#closeDialog').click();const count=Number(await page.locator('#docCount').textContent());await open(page,file);await expect(page.locator('#docCount')).toHaveText(String(count+1));const sections=await page.locator('#document-content .forge-section').evaluateAll(items=>items.map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section')))));expect(sections.some(a=>a.size==='Letter'&&a.margin===15)).toBe(true);await menu(page,'File','saveNow');await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);await menu(page,'View','pagePreview');await expect(page.locator('#printMeasuredPages')).toBeEnabled();await expect(page.locator('.preview-page')).toHaveCount(3);const geometry=await page.locator('.preview-page').evaluateAll(items=>items.map(n=>[parseFloat(n.style.width),parseFloat(n.style.height),parseFloat(n.style.padding)]));expect(geometry[1][0]).toBeCloseTo(1056,1);expect(geometry[1][1]).toBeCloseTo(816,1);expect(geometry[1][2]).toBeCloseTo(15*96/25.4,1);expect(geometry[0]).toEqual(geometry[2]);await page.locator('#closeDialog').click();}
 await menu(page,'Layout','productivity:insertColumnSection');await page.locator('#sectionSize').selectOption('Letter');await page.locator('#sectionMargin').fill('30');await page.locator('#insertSection').click();const paper=await page.locator('#document-content .forge-section').evaluateAll(items=>items.map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section')))));expect(paper.some(a=>a.size==='Letter'&&a.margin===30)).toBe(true);
});

test('section page-number visibility survives native downloads and saved reopening without restarting counts',async({page},testInfo)=>{
 await start(page);const seed=testInfo.outputPath('section-numbers.html'),attrs=a=>encodeURIComponent(JSON.stringify({columns:1,orientation:'portrait',pageBreak:true,...a}));await fs.writeFile(seed,exportHTMLDocument('<p>Numbered opening</p><section data-forge-section="'+attrs({pageNumbers:false})+'"><div data-forge-section-content><p>Hidden middle</p></div></section><section data-forge-section="'+attrs({pageNumbers:true})+'"><div data-forge-section-content><p>Numbered return</p></div></section>','Section numbers',{header:'Header',footer:'Footer',pageNumbers:true}));await open(page,seed);
 for(const format of ['odt','docx']){await menu(page,'File','export');await page.locator('#'+format+'Export').click();const file=await download(page,testInfo,format);await page.locator('#closeDialog').click();const count=Number(await page.locator('#docCount').textContent());await open(page,file);await expect(page.locator('#docCount')).toHaveText(String(count+1));await expect(page.locator('#document-content')).toContainText('Hidden middle');const sections=await page.locator('#document-content .forge-section').evaluateAll(items=>items.map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section')))));expect(sections.some(a=>a.pageNumbers===false)).toBe(true);await menu(page,'File','saveNow');await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);await menu(page,'View','pagePreview');await expect(page.locator('#printMeasuredPages')).toBeEnabled();await expect(page.locator('.preview-page')).toHaveCount(3);await expect(page.locator('.preview-page-number')).toHaveText(['1','3']);await page.locator('#closeDialog').click();}
 await menu(page,'Layout','productivity:insertColumnSection');await page.locator('#sectionPageNumbers').selectOption('hide');await page.locator('#insertSection').click();const sections=await page.locator('#document-content .forge-section').evaluateAll(items=>items.map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section')))));expect(sections.filter(a=>a.pageNumbers===false).length).toBeGreaterThanOrEqual(2);
});

test('hidden restart at seven continues visibly at eight through native files and device reopening',async({page},testInfo)=>{
 await start(page);const seed=testInfo.outputPath('section-restarts.html'),attrs=a=>encodeURIComponent(JSON.stringify({columns:1,orientation:'portrait',pageBreak:true,...a}));await fs.writeFile(seed,exportHTMLDocument('<p>Opening</p><section data-forge-section="'+attrs({pageNumbers:false,pageStart:7})+'"><div data-forge-section-content><p>Hidden restart</p></div></section><section data-forge-section="'+attrs({pageNumbers:true})+'"><div data-forge-section-content><p>Visible continuation</p></div></section>','Restarts',{header:'Header',footer:'Footer',pageNumbers:true}));await open(page,seed);
 for(const format of ['odt','docx']){await menu(page,'File','export');await page.locator('#'+format+'Export').click();const file=await download(page,testInfo,format);await page.locator('#closeDialog').click();await open(page,file);await expect(page.locator('#document-content')).toContainText('Hidden restart');const sections=await page.locator('#document-content .forge-section').evaluateAll(items=>items.map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section')))));expect(sections.filter(a=>a.pageStart!==undefined).map(a=>a.pageStart)).toEqual([7]);await menu(page,'File','saveNow');await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);await menu(page,'View','pagePreview');await expect(page.locator('#printMeasuredPages')).toBeEnabled();await expect(page.locator('.preview-page')).toHaveCount(3);await expect(page.locator('.preview-page-number')).toHaveText(['1','8']);await expect(page.locator('.preview-page').first()).toHaveAttribute('aria-label','Page 1');await page.locator('#closeDialog').click();}
 await menu(page,'Layout','productivity:insertColumnSection');await page.locator('#sectionPageStart').fill('7');await expect(page.locator('#sectionPageBreak')).toBeChecked();await expect(page.locator('#sectionPageBreak')).toBeDisabled();await page.locator('#sectionPageStart').fill('0');await page.locator('#insertSection').click();await expect(page.locator('#sectionPageStart')).toBeVisible();await page.locator('#sectionPageStart').fill('7');await page.locator('#closeDialog').click();
});

test('Roman document numbers and alphabetic section labels survive native downloads and saved reopening',async({page},testInfo)=>{
 await start(page);const seed=testInfo.outputPath('page-styles.html'),attrs=a=>encodeURIComponent(JSON.stringify({columns:1,orientation:'portrait',pageBreak:true,...a}));await fs.writeFile(seed,exportHTMLDocument('<p>Roman opening</p><section data-forge-section="'+attrs({pageNumberStyle:'lowerRoman',pageStart:7,pageNumbers:false})+'"><div data-forge-section-content><p>Hidden seven</p></div></section><section data-forge-section="'+attrs({pageNumberStyle:'upperLetter',pageNumbers:true})+'"><div data-forge-section-content><p>Alphabetic eight</p></div></section>','Number styles',{header:'Header',footer:'Footer',pageNumbers:true,pageNumberStyle:'lowerRoman'}));await open(page,seed);await expect(page.locator('#title')).toHaveValue('Number styles');await menu(page,'Layout','layout');await expect(page.locator('#pageNumberStyle')).toHaveValue('lowerRoman');await page.locator('#pageNumberStyle').selectOption('upperRoman');await page.locator('#applyLayout').click();await page.locator('#closePanel').click();
 for(const format of ['odt','docx']){await menu(page,'File','export');await page.locator('#'+format+'Export').click();const file=await download(page,testInfo,format);await page.locator('#closeDialog').click();const count=Number(await page.locator('#docCount').textContent());await open(page,file);await expect(page.locator('#docCount')).toHaveText(String(count+1));await expect(page.locator('#document-content')).toContainText('Alphabetic eight');const sections=await page.locator('#document-content .forge-section').evaluateAll(items=>items.map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section')))));expect(sections.some(a=>a.pageNumberStyle==='upperLetter')).toBe(true);await menu(page,'File','saveNow');await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);await menu(page,'View','pagePreview');await expect(page.locator('#printMeasuredPages')).toBeEnabled();await expect(page.locator('.preview-page')).toHaveCount(3);await expect(page.locator('.preview-page-number')).toHaveText(['I','H']);await expect(page.locator('.preview-page').first()).toHaveAttribute('aria-label','Page 1');await page.locator('#closeDialog').click();}
 await menu(page,'Layout','productivity:insertColumnSection');await page.locator('#sectionPageNumberStyle').selectOption('lowerLetter');await page.locator('#insertSection').click();const values=await page.locator('#document-content .forge-section').evaluateAll(items=>items.map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section')))));expect(values.some(a=>a.pageNumberStyle==='lowerLetter')).toBe(true);
});

test('saved templates create independent documents and persist automatically',async({page})=>{
 await start(page);await page.locator('#title').fill('Original letter');await page.locator('#document-content').fill('Reusable letter text.');
 await page.locator('#backstageToggle').click();await page.locator('[data-save-template]').click();await expect(page.locator('#templateName')).toBeFocused();await page.locator('#templateName').fill('My letter');await page.locator('#saveDocumentTemplate').click();await expect(page.locator('#savedTemplates')).toContainText('My letter');await page.locator('#closeDialog').click();
 await page.locator('#backstageToggle').click();await expect(page.locator('#homeSavedTemplates')).toContainText('My letter');await expect(page.locator('[data-blank]')).toBeVisible();
 const beforeRename=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('document-studio.session.v1')).templates[0]);await page.getByRole('button',{name:'Rename template My letter',exact:true}).click();await page.getByRole('textbox',{name:'Rename template My letter',exact:true}).fill('Letter template');await page.getByRole('button',{name:'Save name',exact:true}).click();const afterRename=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('document-studio.session.v1')).templates[0]);expect(afterRename.content).toEqual(beforeRename.content);expect(afterRename.layout).toEqual(beforeRename.layout);await page.locator('#closeBackstage').click();
 await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);
 await page.locator('#backstageToggle').click();await page.locator('#homeSavedTemplates').getByRole('button',{name:'Letter template',exact:true}).click();await expect(page.locator('#document-content')).toHaveText('Reusable letter text.');await page.locator('#document-content').fill('Changed copy.');await expect(page.locator('#saveState')).toHaveText('Saved on this device');
 await menu(page,'Home','new');await page.locator('#savedTemplates').getByRole('button',{name:'Letter template',exact:true}).click();await expect(page.locator('#document-content')).toHaveText('Reusable letter text.');
 await page.locator('#backstageToggle').click();await page.locator('#homeDocumentList').getByRole('button',{name:/Original letter/}).click();await expect(page.locator('#document-content')).toHaveText('Reusable letter text.');
 await menu(page,'Home','new');await page.getByRole('button',{name:'Delete template Letter template',exact:true}).click();await expect(page.locator('#savedTemplates')).toHaveText('No saved templates yet.');await page.locator('#closeDialog').click();await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);await menu(page,'Home','new');await expect(page.locator('#savedTemplates')).toHaveText('No saved templates yet.');
});

test('ribbon dialog actions open their corresponding controls',async({page})=>{
 await start(page);
 for(const [tab,action,control] of [
  ['Home','new','#templateStyle'],['Home','fontSettings','#formatFont'],
  ['Review','writingTools','#nativeSpellcheck'],['Review','documentChecks','#dialogTitle'],
  ['Tools','productivity','#snippetName'],['Tools','productivity:openDesignTemplates','#templatePoster'],
  ['Tools','commands','#commandQuery'],['File','appearance','#uiTheme']
 ]){
  await menu(page,tab,action);if(action==='appearance'){
   await expect(page.locator('#workspaceHome')).toBeVisible();await expect(page.locator('#settingsHeading')).toHaveText('Appearance');
   await expect(page.locator(control)).toBeVisible();await page.locator('#closeBackstage').click();continue
  }
  await expect(page.locator('#dialog')).toBeVisible();
  if(action==='documentChecks')await expect(page.locator(control)).toHaveText('Document checks');
  else if(action==='productivity:openDesignTemplates')await expect(page.locator('#dialogTitle')).toHaveText('Design templates');
  else await expect(page.locator(control)).toBeVisible();
  await page.locator('#closeDialog').click();
 }
});

test('File output and backups have distinct destinations and preserve the document',async({page})=>{
 await start(page);await page.locator('#title').fill('Output navigation');await page.locator('#document-content').fill('Keep this original document.');
 await page.locator('#backstageToggle').click();await expect(page.locator('[data-home-action=export]')).toHaveCount(0);await page.locator('[data-home-destination=Print]').click();await expect(page.locator('#workspaceHome')).toBeVisible();await expect(page.locator('#workspaceHomeTitle')).toHaveText('Export and print');
 for(const action of ['export','pagePreview','redact','editableRedact'])await expect(page.locator('[data-home-action='+action+']')).toHaveCount(1);
 await page.locator('[data-home-action=export]').click();await expect(page.locator('#dialogTitle')).toHaveText('Export document');for(const id of ['docxExport','odtExport','htmlExport','txtExport'])await expect(page.locator('#'+id)).toBeVisible();await page.locator('#closeDialog').click();
 await page.locator('#backstageToggle').click();await page.locator('[data-home-page=Settings]').click();await expect(page.locator('[data-home-action=deviceStorage]')).toHaveCount(0);await page.locator('[data-home-page=Session]').click();await expect(page.locator('.home-action-danger [data-home-action=end]')).toBeVisible();await expect(page.locator('.home-action-danger [data-home-action=backup]')).toHaveCount(0);await page.locator('[data-home-action=deviceStorage]').click();await expect(page.locator('#dialog')).toBeHidden();await expect(page.locator('#workspaceHome')).toBeVisible();await expect(page.locator('#settingsHeading')).toHaveText('Device storage');await page.locator('#closeBackstage').click();
 await expect(page.locator('#title')).toHaveValue('Output navigation');await expect(page.locator('#document-content')).toHaveText('Keep this original document.');
});

test('File reports unavailable storage instead of claiming that the workspace is saved',async({page})=>{
 await page.addInitScript(()=>{Object.defineProperty(window,'indexedDB',{configurable:true,value:{open(){throw new DOMException('Storage is unavailable for this test.','InvalidStateError')}}})});
 await start(page);await page.locator('#document-content').fill('Keep this unsaved text available.');await expect(page.locator('#saveState')).toHaveText('Save problem — export a backup');await page.locator('#backstageToggle').click();await expect(page.locator('.home-save-notice')).toHaveAttribute('data-state','error');await expect(page.locator('[data-home-save-label]')).toHaveText('Save problem — export a backup');await expect(page.locator('[data-home-save-detail]')).not.toBeEmpty();await expect(page.locator('#workspaceHome')).not.toContainText('Saved in this browser');await page.locator('[data-home-save-help]').click();await expect(page.locator('#settingsHeading')).toHaveText('App status');await page.locator('#closeBackstage').click();await expect(page.locator('#document-content')).toHaveText('Keep this unsaved text available.');
});

test('ribbon view state and page availability follow mode, zoom, jumps and scrolling',async({page})=>{
 await start(page);const text='Ribbon controls should follow the current page. '.repeat(130),root=page.locator('#document-content');await root.fill(text);
 await page.getByRole('tab',{name:'View',exact:true}).click();const action=name=>page.locator('[data-menu-action="'+name+'"]');
 await expect(action('continuousEditing')).toHaveAttribute('aria-pressed','true');await action('pagedEditing').click();await expect(action('pagedEditing')).toHaveAttribute('aria-pressed','true');await expect(action('continuousEditing')).toHaveAttribute('aria-pressed','false');await expect.poll(()=>page.locator('.live-edit-sheet').count()).toBeGreaterThan(1);
 await action('goToPage').click();await page.locator('#pageNumber').fill('1');await page.locator('#goToPageForm').getByRole('button',{name:'Go to page',exact:true}).click();await expect(action('previousPage')).toBeDisabled();await expect(action('nextPage')).toBeEnabled();await action('nextPage').click();await expect(action('previousPage')).toBeEnabled();
 const total=Number((await page.locator('#pageNavigator').textContent()).split('/')[1].trim());await action('goToPage').click();await page.locator('#pageNumber').fill(String(total));await page.locator('#goToPageForm').getByRole('button',{name:'Go to page',exact:true}).click();await expect(action('nextPage')).toBeDisabled();await page.locator('.workbody .workspace').evaluate(node=>node.scrollTo({top:0,behavior:'instant'}));await expect(action('previousPage')).toBeDisabled();await expect(action('nextPage')).toBeEnabled();
 await action('zoomFit').click();await expect(action('zoomFit')).toHaveAttribute('aria-pressed','true');await expect(action('zoomReset')).toHaveAttribute('aria-pressed','false');await action('zoomReset').click();await expect(action('zoomReset')).toHaveAttribute('aria-pressed','true');await expect(action('zoomFit')).toHaveAttribute('aria-pressed','false');
 await action('focus').click();await expect(action('focus')).toHaveAttribute('aria-pressed','true');await page.keyboard.press('Escape');await expect(action('focus')).toHaveAttribute('aria-pressed','false');
 await action('continuousEditing').click();await expect(action('continuousEditing')).toHaveAttribute('aria-pressed','true');await expect(action('goToPage')).toBeDisabled();await expect(action('previousPage')).toBeDisabled();await expect(action('nextPage')).toBeDisabled();await expect(root).toHaveText(text.trim());
});

test('Link edits and removes existing targets without changing the label, then Review comments on that text',async({page})=>{
 await start(page);const root=page.locator('#document-content'),label='Read the report';await root.fill(label);await root.press('ControlOrMeta+a');await expectDocumentSelection(page,label);await menu(page,'Home','link');await expect(page.locator('#dialogTitle')).toHaveText('Add a link');await expect(page.locator('#removeLink')).toBeDisabled();await page.locator('#url').fill('https://example.test/original');await page.locator('#applyLink').click();await expect(root.locator('a')).toHaveAttribute('href','https://example.test/original');await expect(root).toHaveText(label);
 await root.locator('a').click({position:{x:20,y:8}});await expect.poll(()=>root.evaluate(el=>{const s=getSelection();return el.editor.state.selection.empty&&el.editor.isActive('link')&&!!s?.isCollapsed&&!!s.anchorNode?.parentElement?.closest('a')&&el.contains(s.anchorNode)})).toBe(true);await menu(page,'Home','link');await expect(page.locator('#dialogTitle')).toHaveText('Edit link');await expect(page.locator('#url')).toHaveValue('https://example.test/original');await expect(page.locator('#removeLink')).toBeEnabled();await page.locator('#url').fill('javascript:alert(1)');await page.locator('#applyLink').click();await expect(page.locator('#dialog')).toBeVisible();await expect(root.locator('a')).toHaveAttribute('href','https://example.test/original');await page.locator('#url').fill('https://example.test/updated');await page.locator('#applyLink').click();await expect(root.locator('a')).toHaveAttribute('href','https://example.test/updated');await expect(root).toHaveText(label);
 await root.locator('a').click({position:{x:20,y:8}});await expect.poll(()=>root.evaluate(el=>{const s=getSelection();return el.editor.state.selection.empty&&el.editor.isActive('link')&&!!s?.isCollapsed&&!!s.anchorNode?.parentElement?.closest('a')&&el.contains(s.anchorNode)})).toBe(true);await menu(page,'Home','link');await expect(page.locator('#dialogTitle')).toHaveText('Edit link');await page.locator('#removeLink').click();await expect(root.locator('a')).toHaveCount(0);await expect(root).toHaveText(label);
 await menu(page,'Review','reviewTools:addComment');await expect(page.locator('#dialogTitle')).toHaveText('Add comment');await page.locator('#commentBody').fill('Check the report reference.');await page.locator('#saveComment').click();await expect(root.locator('[data-forge-comment]')).toHaveText(label);await expect(root).toHaveText(label);
});

test('dialog keyboard actions submit once, preserve comment newlines and cancel drafts with Escape',async({page})=>{
 await start(page);const root=page.locator('#document-content'),label='Keyboard dialog test.';await root.fill(label);await menu(page,'Home','selectAll');await expectDocumentSelection(page,label);await menu(page,'Home','link');await page.locator('#url').fill('not an address');await page.locator('#url').press('Enter');await expect(page.locator('#linkError')).not.toBeEmpty();await expect(root.locator('a')).toHaveCount(0);await page.locator('#url').fill('https://example.test/keyboard');await page.locator('#url').press('Enter');await expect(page.locator('#dialog')).toBeHidden();await expect(root.locator('a')).toHaveAttribute('href','https://example.test/keyboard');await expect(root).toHaveText(label);
 await root.locator('a').click({position:{x:20,y:8}});await expect.poll(()=>root.evaluate(el=>el.editor.state.selection.empty&&el.editor.isActive('link'))).toBe(true);await menu(page,'Home','link');await page.locator('#url').fill('https://example.test/discard');await page.locator('#url').press('Escape');await expect(page.locator('#dialog')).toBeHidden();await expect(root.locator('a')).toHaveAttribute('href','https://example.test/keyboard');
 await page.locator('#backstageToggle').click();await page.locator('[data-save-template]').click();await page.locator('#templateName').press('Enter');await expect(page.locator('#templateSaveError')).toHaveText('Enter a template name.');await page.locator('#templateName').fill('Keyboard template');await page.locator('#templateName').press('Enter');await expect(page.locator('#savedTemplates .saved-template-row')).toHaveCount(1);await page.locator('#templateName').press('Enter');await expect(page.locator('#savedTemplates .saved-template-row')).toHaveCount(1);await page.locator('#templateName').press('Escape');await expect(page.locator('#dialog')).toBeHidden();
 await menu(page,'Home','selectAll');await menu(page,'Review','reviewTools:addComment');await expect(page.locator('#commentBody')).toBeFocused();await page.locator('#commentBody').press('ControlOrMeta+Enter');await expect(page.locator('#commentError')).toHaveText('Write a comment.');await page.locator('#commentBody').fill('First line');await page.locator('#commentBody').press('Enter');await page.locator('#commentBody').pressSequentially('Second line');await expect(page.locator('#commentBody')).toHaveValue('First line\nSecond line');await expect(page.locator('#dialog')).toBeVisible();await expect(root.locator('[data-forge-comment]')).toHaveCount(0);await page.locator('#commentBody').press('ControlOrMeta+Enter');await expect(page.locator('#dialog')).toBeHidden();await expect(root.locator('[data-forge-comment]')).toHaveCount(1);
 const body=()=>root.locator('[data-forge-comment]').evaluate(el=>JSON.parse(decodeURIComponent(el.getAttribute('data-forge-comment'))).body);expect(await body()).toBe('First line\nSecond line');
 await menu(page,'Review','reviewTools');await page.locator('#commentItems button').filter({hasText:'First line'}).click();await expect(page.locator('#editComment')).toBeFocused();await page.locator('#editComment').fill('Discard this draft');await page.locator('#editComment').press('Escape');await expect(page.locator('#dialog')).toBeHidden();expect(await body()).toBe('First line\nSecond line');
 await menu(page,'Review','reviewTools');await page.locator('#commentItems button').filter({hasText:'First line'}).click();await expect(page.locator('#editComment')).toHaveValue('First line\nSecond line');await page.locator('#editComment').fill('Updated\ncomment');await page.locator('#editComment').press('ControlOrMeta+Enter');await expect(page.locator('#dialog')).toBeHidden();expect(await body()).toBe('Updated\ncomment');await expect(root).toHaveText(label);await expect(root.locator('p')).toHaveCount(1);await expect(root.locator('a')).toHaveAttribute('href','https://example.test/keyboard');
});

test('Find keyboard navigation wraps, retains query focus and closes without replacement',async({page})=>{
 await start(page);const root=page.locator('#document-content'),label='Alpha beta Alpha gamma Alpha.';await root.fill(label);await menu(page,'Home','find');const query=page.locator('#findQuery');await expect(query).toBeFocused();await query.fill('Alpha');await expect(page.locator('#findCount')).toHaveText('1 of 3');
 const selected=()=>root.evaluate(el=>{const {from,to}=el.editor.state.selection;return {from,text:el.editor.state.doc.textBetween(from,to)}});
 expect(await selected()).toEqual({from:1,text:'Alpha'});await query.press('Enter');await expect(page.locator('#findCount')).toHaveText('2 of 3');expect(await selected()).toEqual({from:12,text:'Alpha'});await expect(query).toBeFocused();await query.press('Shift+Enter');expect(await selected()).toEqual({from:1,text:'Alpha'});await query.press('Shift+Enter');await expect(page.locator('#findCount')).toHaveText('3 of 3');expect(await selected()).toEqual({from:24,text:'Alpha'});await query.press('Enter');await expect(page.locator('#findCount')).toHaveText('1 of 3');await expect(query).toBeFocused();
 await query.fill('missing');await expect(page.locator('#findCount')).toHaveText('No matches');await query.press('Enter');await expect(query).toBeFocused();await expect(page.locator('#nextMatch')).toBeDisabled();await page.locator('#replaceQuery').fill('Do not replace');await page.locator('#replaceQuery').press('Escape');await expect(page.locator('#findbar')).toBeHidden();await expect(root).toBeFocused();await expect(root).toHaveText(label);
 await menu(page,'Home','find');await expect(query).toHaveValue('');await expect(page.locator('#replaceQuery')).toHaveValue('');await expect(page.locator('#findCount')).toHaveText('Type to search');await query.press('Escape');await expect(root).toBeFocused();await expect(root).toHaveText(label);
});

test('Font settings validates inline, submits by Enter and rejects stale or cancelled drafts',async({page})=>{
 await start(page);const root=page.locator('#document-content'),label='Font dialog selection.';await root.fill(label);await menu(page,'Home','selectAll');await expectDocumentSelection(page,label);await menu(page,'Home','fontSettings');await page.locator('#formatSize').fill('100');await page.locator('#formatSize').press('Enter');await expect(page.locator('#fontSettingsError')).toHaveText('Use a font size between 8 and 72 points.');await expect(page.locator('#formatSize')).toHaveAttribute('aria-invalid','true');await expect(page.locator('#dialog')).toBeVisible();expect(await root.evaluate(el=>el.editor.getAttributes('textStyle').fontSize||'')).toBe('');
 await page.locator('#formatSize').fill('18');await expect(page.locator('#fontSettingsError')).toBeEmpty();await page.locator('#formatSize').press('Enter');await expect(page.locator('#dialog')).toBeHidden();await expect(root).toHaveText(label);expect(await root.evaluate(el=>el.editor.getAttributes('textStyle').fontSize)).toBe('18pt');const snapshot=await root.evaluate(el=>el.editor.getJSON());
 await menu(page,'Home','fontSettings');await page.locator('#formatSize').fill('32');await page.locator('#formatSize').press('Escape');await expect(page.locator('#dialog')).toBeHidden();expect(await root.evaluate(el=>el.editor.getJSON())).toEqual(snapshot);
 await menu(page,'Home','fontSettings');await page.locator('#formatSize').fill('24');await root.evaluate(el=>el.editor.commands.insertContentAt(el.editor.state.doc.content.size-1,' Added elsewhere.'));const changed=await root.evaluate(el=>el.editor.getJSON());await page.locator('#applyFontSettings').click();await expect(page.locator('#fontSettingsError')).toHaveText('The document changed. Reopen Font settings to continue.');expect(await root.evaluate(el=>el.editor.getJSON())).toEqual(changed);await page.locator('#closeDialog').click();
 await menu(page,'Home','selectAll');await menu(page,'Home','fontSettings');await page.locator('#formatSize').fill('12.5');await page.locator('#formatDirection').selectOption('rtl');await page.locator('#applyFontSettings').click();await expect(page.locator('#dialog')).toBeHidden();expect(await root.evaluate(el=>el.editor.getAttributes('textStyle').fontSize)).toBe('12.5pt');expect(await root.evaluate(el=>el.editor.getAttributes('paragraph').textDirection)).toBe('rtl');await expect(root).toHaveText(label+' Added elsewhere.');
});

test('alignment buttons preserve selection, expose paragraph state and remain disabled in code blocks',async({page})=>{
 await start(page);const root=page.locator('#document-content'),label='Alignment controls.';await root.fill(label);await menu(page,'Home','selectAll');await expectDocumentSelection(page,label);await expect(page.locator('[data-align=left]')).toHaveAttribute('aria-pressed','true');
 for(const align of ['center','right','justify','left']){await page.locator('[data-align='+align+']').click();await expectDocumentSelection(page,label);expect(await root.evaluate(el=>el.editor.getAttributes('paragraph').textAlign||'left')).toBe(align);await expect(page.locator('[data-align='+align+']')).toHaveAttribute('aria-pressed','true');await expect(page.locator('[data-align][aria-pressed=true]')).toHaveCount(1)}
 await page.locator('#block').selectOption('code');await root.locator('pre').click({position:{x:30,y:15}});await expect.poll(()=>root.evaluate(el=>el.editor.isActive('codeBlock'))).toBe(true);for(const align of ['left','center','right','justify'])await expect(page.locator('[data-align='+align+']')).toBeDisabled();await expect(root).toHaveText(label);
});

test('font size shows rendered body, heading, fractional, typing and mixed sizes',async({page})=>{
 await start(page);const root=page.locator('#document-content'),size=page.locator('#fontSize');await root.fill('Actual size.');await menu(page,'Home','selectAll');const rendered=()=>root.locator('p,h1').first().evaluate(el=>Math.round(parseFloat(getComputedStyle(el).fontSize)*75)/100);await expect(size).toHaveValue((await rendered())+'pt');
 await page.locator('#block').selectOption('h1');await expect(size.locator('option:checked')).toHaveText('Mixed');await root.evaluate(el=>el.editor.commands.setTextSelection({from:1,to:el.editor.state.doc.firstChild.nodeSize-1}));expect(await root.evaluate(el=>el.editor.state.doc.textBetween(el.editor.state.selection.from,el.editor.state.selection.to))).toBe('Actual size.');await expect(size).toHaveValue((await rendered())+'pt');await menu(page,'Home','fontSettings');await page.locator('#formatSize').fill('12.5');await page.locator('#formatSize').press('Enter');await expect(size).toHaveValue('12.5pt');
 await root.evaluate(el=>{el.editor.commands.setContent('<p>Plain <span style="font-size:18pt">large</span></p>');el.editor.commands.selectAll()});await expect(size.locator('option:checked')).toHaveText('Mixed');await root.evaluate(el=>el.editor.commands.setTextSelection(2));await expect(size).toHaveValue((await rendered())+'pt');await size.selectOption('18pt');await expect(size).toHaveValue('18pt');await root.pressSequentially('X');expect(await root.evaluate(el=>el.editor.getAttributes('textStyle').fontSize)).toBe('18pt');
});

test('font family follows inherited styles, mixed selections, reset and pending typing',async({page})=>{
 await start(page);const root=page.locator('#document-content'),family=page.locator('#fontFamily');await root.fill('Font family text.');await menu(page,'Home','selectAll');await expect(family).toHaveValue('Arial');
 await menu(page,'Layout','layout');await page.locator('#documentStyle').selectOption('editorial');await page.locator('#font').selectOption('Arial');await page.locator('#applyLayout').click();await page.locator('#closePanel').click();await page.getByRole('tab',{name:'Home',exact:true}).click();await root.evaluate(el=>el.editor.commands.setContent('<h1>Heading</h1><p>Body</p>'));await root.evaluate(el=>el.editor.commands.setTextSelection(2));await expect(family).toHaveValue('Georgia');
 await root.evaluate(el=>{el.editor.commands.setContent('<p>Plain <span style="font-family:Verdana">custom</span></p>');el.editor.commands.selectAll()});await expect(family.locator('option:checked')).toHaveText('Mixed');await family.selectOption('Arial');await expect(family).toHaveValue('Arial');expect(await root.evaluate(el=>el.editor.getAttributes('textStyle').fontFamily)).toBe('Arial');
 await family.selectOption('');await expect(family).toHaveValue('Arial');expect(await root.evaluate(el=>el.editor.getJSON().content.flatMap(n=>n.content||[]).some(n=>n.marks?.some(m=>m.type==='textStyle'&&m.attrs.fontFamily)))).toBe(false);
 await root.evaluate(el=>el.editor.commands.setTextSelection(2));await family.selectOption('Verdana');await expect(family).toHaveValue('Verdana');await root.pressSequentially('X');expect(await root.evaluate(el=>el.editor.getAttributes('textStyle').fontFamily)).toBe('Verdana');await expect(root).toContainText('PXlain custom');
});

test('text color follows inherited and mixed text, applies colors and resets without clearing other formatting',async({page})=>{
 await start(page);const root=page.locator('#document-content'),color=page.locator('#textColor'),automatic=page.locator('#automaticTextColor');await root.fill('Color controls.');await menu(page,'Home','selectAll');const inherited=await root.locator('p').evaluate(el=>'#'+getComputedStyle(el).color.match(/\d+/g).slice(0,3).map(n=>Number(n).toString(16).padStart(2,'0')).join(''));await expect(color).toHaveValue(inherited);await expect(automatic).toBeDisabled();await color.fill('#b02030');await expect(color).toHaveValue('#b02030');await expect(color.locator('..')).toHaveCSS('border-bottom-color','rgb(176, 32, 48)');expect(await root.evaluate(el=>el.editor.getAttributes('textStyle').color)).toBe('#b02030');await expect(automatic).toBeEnabled();
 await root.evaluate(el=>{el.editor.commands.setContent('<p><strong><span style="color:#b02030">Red</span></strong> <span style="color:#2030b0">Blue</span></p>');el.editor.commands.selectAll()});await expect(color).toHaveAttribute('aria-label','Text color: mixed or transparent');await expect(color.locator('..')).toHaveClass(/mixed-color/);await expect(color.locator('..')).toHaveCSS('border-bottom-color','rgba(0, 0, 0, 0)');await automatic.click();await expect(root).toHaveText('Red Blue');await expect(root.locator('strong')).toHaveText('Red');expect(await root.evaluate(el=>el.editor.getJSON().content.flatMap(n=>n.content||[]).some(n=>n.marks?.some(m=>m.type==='textStyle'&&m.attrs.color)))).toBe(false);await expect(color).toHaveValue(inherited);await expect(automatic).toBeDisabled();
 await menu(page,'Layout','layout');await page.locator('#documentStyle').selectOption('editorial');await page.locator('#applyLayout').click();await page.locator('#closePanel').click();await page.getByRole('tab',{name:'Home',exact:true}).click();await root.evaluate(el=>el.editor.commands.setContent('<h1>Heading color</h1><p>Body</p>'));await root.locator('h1').click({position:{x:20,y:15}});await expect(root).toBeFocused();await root.evaluate(el=>el.editor.commands.setTextSelection(2));const caretReady=()=>root.evaluate(el=>{const view=el.editor.view,s=getSelection(),point=view.domAtPos(2);return view.hasFocus()&&el.editor.isActive('heading')&&el.editor.state.selection.from===2&&el.editor.state.selection.to===2&&!!s?.isCollapsed&&s.anchorNode===point.node&&s.anchorOffset===point.offset});await expect.poll(caretReady).toBe(true);const heading=await root.locator('h1').evaluate(el=>'#'+getComputedStyle(el).color.match(/\d+/g).slice(0,3).map(n=>Number(n).toString(16).padStart(2,'0')).join(''));await expect(color).toHaveValue(heading);await expect(automatic).toBeDisabled();await color.fill('#207040');await expect(color).toHaveValue('#207040');await expect.poll(caretReady).toBe(true);expect(await root.evaluate(el=>el.editor.getAttributes('textStyle').color)).toBe('#207040');await root.pressSequentially('X');expect(await root.evaluate(el=>el.editor.getAttributes('textStyle').color)).toBe('#207040');await expect(root.locator('h1')).toHaveText('HXeading color');
});

test('Word count goals validate inline, save with Enter, persist and reject a stale document dialog',async({page})=>{
 await start(page);const root=page.locator('#document-content'),goal=page.locator('#wordGoal'),progress=page.locator('#goalProgress');await page.locator('#title').fill('Goal original');await root.fill('One two three four.');await menu(page,'Home','stats');await expect(page.locator('#dialogTitle')).toHaveText('Word count');
 for(const value of ['-1','2.5','100001']){await goal.fill(value);await goal.press('Enter');await expect(page.locator('#wordGoalError')).toHaveText('Enter a whole number between 0 and 100,000.');await expect(goal).toHaveAttribute('aria-invalid','true');await expect(progress).toBeHidden()}
 await goal.fill('250');await expect(page.locator('#wordGoalError')).toBeEmpty();await goal.press('Enter');await expect(page.locator('#dialog')).toBeHidden();await expect(progress).toHaveAttribute('aria-valuemax','250');await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);await expect(progress).toHaveAttribute('aria-valuemax','250');await menu(page,'Home','stats');await expect(goal).toHaveValue('250');await goal.fill('500');await goal.press('Escape');await expect(page.locator('#dialog')).toBeHidden();await expect(progress).toHaveAttribute('aria-valuemax','250');
 await menu(page,'Home','new');await page.locator('[data-template=blank]').click();await page.locator('#title').fill('Goal other');await root.fill('Another document.');await menu(page,'Home','stats');await goal.fill('700');await page.locator('#documents button.doc').filter({hasText:'Goal original'}).evaluate(button=>button.click());await goal.press('Enter');await expect(page.locator('#wordGoalError')).toHaveText('The document changed. Reopen Word count to continue.');await expect(progress).toHaveAttribute('aria-valuemax','250');await page.locator('#closeDialog').click();await menu(page,'Home','stats');await expect(goal).toHaveValue('250');await goal.fill('0');await page.locator('#applyGoal').click();await expect(progress).toBeHidden();await expect(root).toHaveText('One two three four.');
 await page.locator('#shortcuts').click();await expect(page.locator('.shortcut-list p').filter({hasText:'Command search'})).toHaveCount(1);await page.locator('#closeBackstage').click();
});

test('design panel dismissal restores writing focus, discards drafts and lets dialogs handle Escape first',async({page})=>{
 await start(page);const root=page.locator('#document-content'),panel=page.locator('#inspector'),label='Panel keyboard test.';await root.fill(label);await menu(page,'Home','selectAll');await expectDocumentSelection(page,label);const content=await root.evaluate(el=>el.editor.getJSON()),layout=await page.evaluate(()=>{const s=JSON.parse(sessionStorage.getItem('document-studio.session.v1'));return s.docs.find(d=>d.id===s.active).layout});
 await menu(page,'Layout','layout');await expect(panel).toBeVisible();await page.locator('#headerText').fill('Discard this header');await page.locator('#headerText').press('Escape');await expect(panel).toBeHidden();await expect(root).toBeFocused();await expectDocumentSelection(page,label);expect(await page.evaluate(()=>{const s=JSON.parse(sessionStorage.getItem('document-studio.session.v1'));return s.docs.find(d=>d.id===s.active).layout})).toEqual(layout);
 await menu(page,'Layout','paragraph');await page.locator('#paragraphSpace').selectOption('24pt');await page.locator('#closePanel').click();await expect(panel).toBeHidden();await expect(root).toBeFocused();await expectDocumentSelection(page,label);expect(await root.evaluate(el=>el.editor.getJSON())).toEqual(content);
 await menu(page,'View','outline');await page.locator('#outlineSearch').fill('No heading');await page.locator('#outlineSearch').press('Escape');await expect(panel).toBeHidden();await expect(root).toBeFocused();
 await menu(page,'Layout','layout');await page.locator('#headerText').fill('Still unapplied');await page.locator('#headerText').press('ControlOrMeta+k');await expect(page.locator('#dialogTitle')).toHaveText('Command search');await page.locator('#commandQuery').press('Escape');await expect(page.locator('#dialog')).toBeHidden();await expect(panel).toBeVisible();await page.locator('#headerText').press('Escape');await expect(panel).toBeHidden();await expect(root).toBeFocused();expect(await root.evaluate(el=>el.editor.getJSON())).toEqual(content);await expect(root).toHaveText(label);
});

test('Paragraph actions retain their opening range and reject edits made after the panel snapshot',async({page})=>{
 await start(page);const root=page.locator('#document-content');await root.evaluate(el=>el.editor.commands.setContent('<p><strong>First</strong> paragraph.</p><p>Second paragraph.</p>'));await root.locator('p').first().click({position:{x:20,y:8}});await expect(root).toBeFocused();await root.evaluate(el=>el.editor.commands.setTextSelection({from:1,to:el.editor.state.doc.firstChild.nodeSize-1}));expect(await root.evaluate(el=>el.editor.state.doc.textBetween(el.editor.state.selection.from,el.editor.state.selection.to))).toBe('First paragraph.');await menu(page,'Layout','paragraph');await page.locator('#paragraphSpace').selectOption('24pt');await page.locator('#indentLevel').selectOption('2');
 await root.evaluate(el=>{el.editor.view.focus();el.editor.commands.setTextSelection(el.editor.state.doc.firstChild.nodeSize+1)});await page.locator('#applyParagraph').click();let attrs=await root.evaluate(el=>el.editor.getJSON().content.map(n=>n.attrs));expect(attrs[0].paragraphSpacing).toBe('24pt');expect(attrs[0].indent).toBe(2);expect(attrs[1].paragraphSpacing).toBeNull();await page.locator('#paragraphSpace').selectOption('6pt');await page.locator('#applyParagraph').click();expect(await root.evaluate(el=>el.editor.state.doc.firstChild.attrs.paragraphSpacing)).toBe('6pt');await page.locator('#clearFormat').click();await expect(root.locator('strong')).toHaveCount(0);await page.locator('#paragraphSpace').selectOption('8pt');await page.locator('#applyParagraph').click();expect(await root.evaluate(el=>el.editor.state.doc.firstChild.attrs.paragraphSpacing)).toBe('8pt');
 await page.locator('#paragraphSpace').selectOption('18pt');await root.evaluate(el=>el.editor.commands.insertContentAt(el.editor.state.doc.content.size-1,' Edited.'));const changed=await root.evaluate(el=>el.editor.getJSON());await page.locator('#applyParagraph').click();await expect(page.locator('#panelApplyError')).toHaveText('The document changed. Reopen Paragraph to continue.');expect(await root.evaluate(el=>el.editor.getJSON())).toEqual(changed);await page.locator('#clearFormat').click();await expect(page.locator('#panelApplyError')).toHaveText('The document changed. Reopen Paragraph to continue.');expect(await root.evaluate(el=>el.editor.getJSON())).toEqual(changed);
 await root.evaluate(el=>{el.editor.view.focus();el.editor.commands.setTextSelection(el.editor.state.doc.firstChild.nodeSize+1)});await page.locator('#paragraphTab').click();await page.locator('#paragraphSpace').selectOption('12pt');await page.locator('#applyParagraph').click();attrs=await root.evaluate(el=>el.editor.getJSON().content.map(n=>n.attrs));expect(attrs[0].paragraphSpacing).toBe('8pt');expect(attrs[1].paragraphSpacing).toBe('12pt');await expect(page.locator('#panelApplyError')).toBeEmpty();await expect(root).toHaveText('First paragraph.Second paragraph. Edited.');
});

test('Page design applies successive drafts, preserves unrelated settings and rejects history or document conflicts',async({page})=>{
 await start(page);const root=page.locator('#document-content'),readLayout=()=>page.evaluate(()=>{const s=JSON.parse(sessionStorage.getItem('document-studio.session.v1'));return s.docs.find(d=>d.id===s.active).layout});await page.locator('#title').fill('Page guard original');await root.fill('Page guard text.');await menu(page,'Layout','layout');await page.locator('#headerText').fill('First header');await page.locator('#applyLayout').click();expect((await readLayout()).header).toBe('First header');await root.evaluate(el=>el.editor.commands.insertContentAt(el.editor.state.doc.content.size-1,' More.'));await page.evaluate(()=>dispatchEvent(new Event('resize')));await page.locator('#headerText').fill('Second header');await page.locator('#applyLayout').click();expect((await readLayout()).header).toBe('Second header');await expect(root).toHaveText('Page guard text. More.');
 await menu(page,'Tools','productivity');await page.locator('#headingColor').fill('#314159');await page.locator('#saveHeadingColor').click();await page.locator('#closeDialog').click();await page.locator('#headerText').fill('Third header');await page.locator('#applyLayout').click();expect((await readLayout()).header).toBe('Third header');expect((await readLayout()).headingColor).toBe('#314159');await expect(page.locator('#panelApplyError')).toBeEmpty();
 const historicHeader=await page.evaluate(()=>{const s=JSON.parse(sessionStorage.getItem('document-studio.session.v1'));return s.docs.find(d=>d.id===s.active).history[0].layout.header});await page.locator('#headerText').fill('Unapplied conflict');await menu(page,'Tools','commands');await page.locator('#commandQuery').fill('Version history');await page.locator('[data-command-action="export:history"]').click();await page.locator('[data-restore="0"]').click();await expect(page.locator('#dialog')).toBeHidden();expect((await readLayout()).header).toBe(historicHeader);await expect(page.locator('#headerText')).toHaveValue('Unapplied conflict');await page.locator('#applyLayout').click();await expect(page.locator('#panelApplyError')).toHaveText('The page settings changed. Reopen Page design to continue.');expect((await readLayout()).header).toBe(historicHeader);await page.locator('#pageTab').click();await page.locator('#headerText').fill('After reopening');await page.locator('#applyLayout').click();expect((await readLayout()).header).toBe('After reopening');
 const oldApply=await page.locator('#applyLayout').elementHandle();await menu(page,'Home','new');await page.locator('[data-template=blank]').click();const before=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('document-studio.session.v1')).docs.map(d=>({id:d.id,layout:d.layout})));await oldApply.evaluate(button=>button.click());await oldApply.dispose();expect(await page.evaluate(()=>JSON.parse(sessionStorage.getItem('document-studio.session.v1')).docs.map(d=>({id:d.id,layout:d.layout})))).toEqual(before);await expect(root).toHaveText('');
});

test('Outline keyboard navigation jumps to current headings without editing content or using detached rows',async({page})=>{
 await start(page);const root=page.locator('#document-content'),query=page.locator('#outlineSearch'),rows=page.locator('#outlineList button');await root.evaluate(el=>el.editor.commands.setContent('<h1>Alpha</h1><p>Body one.</p><h2>Beta</h2><p>Body two.</p><h1>Gamma</h1><p>End.</p>'));let content=await root.evaluate(el=>el.editor.getJSON());
 const atHeading=title=>root.evaluate((el,title)=>{const s=el.editor.state.selection,n=getSelection(),anchor=n?.anchorNode,h=(anchor?.nodeType===1?anchor:anchor?.parentElement)?.closest('h1,h2');if(!s.empty||s.$from.parent.type.name!=='heading'||s.$from.parent.textContent!==title||s.$from.parentOffset!==0||!el.editor.view.hasFocus()||!n?.isCollapsed||h?.textContent!==title)return false;const r=document.createRange();r.selectNodeContents(h);r.setEnd(anchor,n.anchorOffset);return r.toString().length===0},title);
 await menu(page,'View','outline');await expect(query).toBeFocused();await expect(rows).toHaveCount(3);await query.press('ArrowDown');await expect(rows.nth(0)).toBeFocused();await rows.nth(0).press('ArrowDown');await expect(rows.nth(1)).toBeFocused();await rows.nth(1).press('End');await expect(rows.nth(2)).toBeFocused();await rows.nth(2).press('Home');await expect(rows.nth(0)).toBeFocused();await rows.nth(0).press('ArrowUp');await expect(rows.nth(2)).toBeFocused();await rows.nth(2).press('ArrowDown');await rows.nth(0).press('ArrowDown');await rows.nth(1).press('Enter');await expect.poll(()=>atHeading('Beta')).toBe(true);await expect(rows.nth(1)).toHaveAttribute('aria-current','location');expect(await root.evaluate(el=>el.editor.getJSON())).toEqual(content);if(page.viewportSize().width<=850)await expect(page.locator('#inspector')).toBeHidden();else await expect(page.locator('#inspector')).toBeVisible();
 await menu(page,'View','outline');await query.fill('Gamma');await query.press('Enter');await expect.poll(()=>atHeading('Gamma')).toBe(true);expect(await root.evaluate(el=>el.editor.getJSON())).toEqual(content);
 await menu(page,'View','outline');await query.fill('No matching section');await expect(rows).toHaveCount(0);const selection=await root.evaluate(el=>el.editor.state.selection.toJSON());await query.press('Enter');await query.press('ArrowDown');await expect(query).toBeFocused();expect(await root.evaluate(el=>el.editor.state.selection.toJSON())).toEqual(selection);expect(await root.evaluate(el=>el.editor.getJSON())).toEqual(content);await query.press('Escape');await expect(page.locator('#inspector')).toBeHidden();await expect(root).toBeFocused();
 await menu(page,'View','outline');const oldRow=await rows.first().elementHandle();await root.evaluate(el=>el.editor.commands.insertContentAt(0,'<p>New introduction.</p>'));content=await root.evaluate(el=>el.editor.getJSON());const afterEdit=await root.evaluate(el=>el.editor.state.selection.toJSON());await oldRow.evaluate(button=>button.click());await oldRow.dispose();expect(await root.evaluate(el=>el.editor.state.selection.toJSON())).toEqual(afterEdit);expect(await root.evaluate(el=>el.editor.getJSON())).toEqual(content);await query.press('Enter');await expect.poll(()=>atHeading('Alpha')).toBe(true);expect(await root.evaluate(el=>el.editor.getJSON())).toEqual(content);
});

test('Go to page validates inline, submits with Enter, cancels drafts and rejects stale dialogs',async({page})=>{
 await start(page);const root=page.locator('#document-content'),field=page.locator('#pageNumber'),dialog=page.locator('#dialog'),error=page.locator('#pageNumberError');await page.locator('#title').fill('Other navigation document');await root.fill('Keep the other document.');await menu(page,'Home','new');await page.locator('[data-template=blank]').click();await page.locator('#title').fill('Page entry document');await root.fill('Page entry keeps the original writing intact. '.repeat(130));await menu(page,'View','pagedEditing');await expect.poll(()=>page.locator('.live-edit-sheet').count()).toBeGreaterThan(1);let content=await root.evaluate(el=>el.editor.getJSON());await menu(page,'View','goToPage');await expect(field).toBeFocused();const total=Number(await field.getAttribute('max')),selection=await root.evaluate(el=>el.editor.state.selection.toJSON());
 for(const value of ['', '0', '-1', '1.5', String(total+1)]){await field.fill(value);await field.press('Enter');await expect(error).toHaveText('Enter a whole page number from 1 to '+total+'.');await expect(field).toHaveAttribute('aria-invalid','true');await expect(field).toBeFocused();await expect(dialog).toBeVisible();expect(await root.evaluate(el=>el.editor.state.selection.toJSON())).toEqual(selection);expect(await root.evaluate(el=>el.editor.getJSON())).toEqual(content)}
 await field.fill(String(total));await expect(error).toBeEmpty();await expect(field).not.toHaveAttribute('aria-invalid','true');await field.press('Enter');await expect(dialog).toBeHidden();await expect(page.locator('#pageNavigator')).toHaveText(total+' / '+total);await expect(root).toBeFocused();expect(await root.evaluate(el=>el.editor.getJSON())).toEqual(content);
 await menu(page,'View','goToPage');await root.evaluate(el=>el.editor.commands.setContent('<p>Reflowed writing stays intact.</p>'));await expect.poll(()=>page.locator('.live-edit-sheet').count()).toBe(1);content=await root.evaluate(el=>el.editor.getJSON());await field.fill(String(total));await field.press('Enter');await expect(error).toHaveText('Enter a whole page number from 1 to 1.');await expect(field).toHaveAttribute('max','1');await field.fill('1');await field.press('Enter');await expect(dialog).toBeHidden();await expect(page.locator('#pageNavigator')).toHaveText('1 / 1');expect(await root.evaluate(el=>el.editor.getJSON())).toEqual(content);
 await menu(page,'View','goToPage');const beforeCancel=await root.evaluate(el=>el.editor.state.selection.toJSON());await field.fill('1');const oldForm=await page.locator('#goToPageForm').elementHandle();await field.press('Escape');await expect(dialog).toBeHidden();expect(await root.evaluate(el=>el.editor.state.selection.toJSON())).toEqual(beforeCancel);await menu(page,'Home','stats');await oldForm.evaluate(form=>form.dispatchEvent(new SubmitEvent('submit',{bubbles:true,cancelable:true})));await oldForm.dispose();await expect(dialog).toBeVisible();await expect(page.locator('#dialogTitle')).toHaveText('Word count');await page.locator('#closeDialog').click();expect(await root.evaluate(el=>el.editor.getJSON())).toEqual(content);
 await menu(page,'View','goToPage');await field.fill('1');await page.locator('#documents button.doc').filter({hasText:'Other navigation document'}).evaluate(button=>button.click());const other=await root.evaluate(el=>({content:el.editor.getJSON(),selection:el.editor.state.selection.toJSON()}));await field.press('Enter');await expect(error).toHaveText('The document changed. Reopen Go to page to continue.');await expect(dialog).toBeVisible();expect(await root.evaluate(el=>({content:el.editor.getJSON(),selection:el.editor.state.selection.toJSON()}))).toEqual(other);await page.locator('#closeDialog').click();await expect(page.locator('#title')).toHaveValue('Other navigation document');await expect(root).toHaveText('Keep the other document.');
});

test('one-inch margins retain measured section geometry, native downloads and automatic saved page settings',async({page},testInfo)=>{
 await start(page);const root=page.locator('#document-content'),seed=testInfo.outputPath('one-inch-margins.html'),attrs=a=>encodeURIComponent(JSON.stringify({columns:1,pageBreak:true,...a}));await fs.writeFile(seed,exportHTMLDocument('<p>Opening at 22 mm</p><section data-forge-section="'+attrs({size:'Letter',margin:25.4,orientation:'landscape'})+'"><div data-forge-section-content><p>One inch section</p></div></section><section data-forge-section="'+attrs({orientation:'portrait'})+'"><div data-forge-section-content><p>Return at 22 mm</p></div></section>','One inch margins',{size:'A4',margin:22}));await open(page,seed);
 for(const format of ['odt','docx']){await menu(page,'File','export');await page.locator('#'+format+'Export').click();const file=await download(page,testInfo,format);await page.locator('#closeDialog').click();await open(page,file);const sections=await root.locator('.forge-section').evaluateAll(items=>items.map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section')))));expect(sections.some(a=>a.size==='Letter'&&a.margin===25.4)).toBe(true);await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);await menu(page,'View','pagePreview');await expect(page.locator('#printMeasuredPages')).toBeEnabled();await expect(page.locator('.preview-page')).toHaveCount(3);const geometry=await page.locator('.preview-page').evaluateAll(items=>items.map(n=>[parseFloat(n.style.width),parseFloat(n.style.height),parseFloat(n.style.padding)]));expect(geometry[1][0]).toBeCloseTo(1056,1);expect(geometry[1][1]).toBeCloseTo(816,1);expect(geometry[1][2]).toBeCloseTo(96,1);expect(geometry[0]).toEqual(geometry[2]);await page.locator('#closeDialog').click();}
 await menu(page,'Layout','layout');await page.locator('#margin').fill('25.4');await page.locator('#applyLayout').click();await page.locator('#closePanel').click();await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);await menu(page,'Layout','layout');await expect(page.locator('#margin')).toHaveValue('25.4');expect(await page.evaluate(()=>{const s=JSON.parse(sessionStorage.getItem('document-studio.session.v1'));return s.docs.find(d=>d.id===s.active).layout.margin})).toBe(25.4);await page.locator('#closePanel').click();await menu(page,'Layout','productivity:insertColumnSection');await page.locator('#sectionMargin').fill('25.4');await page.locator('#insertSection').click();expect(await root.locator('.forge-section').evaluateAll(items=>items.map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section')))).some(a=>a.margin===25.4))).toBe(true);await expect(root).toContainText('One inch section');
});

test('Legal paper retains native section geometry, measured pages and saved document and section controls',async({page},testInfo)=>{
 await start(page);const root=page.locator('#document-content'),seed=testInfo.outputPath('legal-paper.html'),attrs=a=>encodeURIComponent(JSON.stringify({columns:1,pageBreak:true,...a}));await fs.writeFile(seed,exportHTMLDocument('<p>A4 opening</p><section data-forge-section="'+attrs({size:'Legal',margin:25.4,orientation:'landscape'})+'"><div data-forge-section-content><p>Legal landscape body</p></div></section><section data-forge-section="'+attrs({orientation:'portrait'})+'"><div data-forge-section-content><p>A4 return</p></div></section>','Legal paper',{size:'A4',margin:22}));await open(page,seed);
 for(const format of ['odt','docx']){await menu(page,'File','export');await page.locator('#'+format+'Export').click();const file=await download(page,testInfo,format);await page.locator('#closeDialog').click();await open(page,file);const sections=await root.locator('.forge-section').evaluateAll(items=>items.map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section')))));expect(sections.some(a=>a.size==='Legal'&&a.margin===25.4&&a.orientation==='landscape')).toBe(true);await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);await menu(page,'View','pagePreview');await expect(page.locator('#printMeasuredPages')).toBeEnabled();await expect(page.locator('.preview-page')).toHaveCount(3);const geometry=await page.locator('.preview-page').evaluateAll(items=>items.map(n=>[parseFloat(n.style.width),parseFloat(n.style.height),parseFloat(n.style.padding)]));expect(geometry[1][0]).toBeCloseTo(1344,1);expect(geometry[1][1]).toBeCloseTo(816,1);expect(geometry[1][2]).toBeCloseTo(96,1);expect(geometry[0]).toEqual(geometry[2]);await page.locator('#closeDialog').click();}
 await menu(page,'Layout','layout');await page.locator('#size').selectOption('Legal');await page.locator('#applyLayout').click();await expect(page.locator('#pageLabel')).toHaveText('Legal · Portrait');expect(await page.locator('#print-style').textContent()).toContain('size:Legal portrait');await page.locator('#closePanel').click();await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);await menu(page,'Layout','layout');await expect(page.locator('#size')).toHaveValue('Legal');expect(await page.evaluate(()=>{const s=JSON.parse(sessionStorage.getItem('document-studio.session.v1'));return s.docs.find(d=>d.id===s.active).layout.size})).toBe('Legal');await page.locator('#closePanel').click();const before=await root.locator('.forge-section').count();await menu(page,'Layout','productivity:insertColumnSection');await page.locator('#sectionSize').selectOption('Legal');await page.locator('#insertSection').click();await expect(root.locator('.forge-section')).toHaveCount(before+1);expect(await root.locator('.forge-section').evaluateAll(items=>items.map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section')))).filter(a=>a.size==='Legal').length)).toBeGreaterThan(1);await expect(root).toContainText('Legal landscape body');
});

test('custom uniform margins retain native geometry and saving while page and section fields reject invalid drafts',async({page},testInfo)=>{
 await start(page);const root=page.locator('#document-content'),seed=testInfo.outputPath('custom-margins.html'),attrs=a=>encodeURIComponent(JSON.stringify({columns:1,pageBreak:true,...a})),savedMargin=()=>page.evaluate(()=>{const s=JSON.parse(sessionStorage.getItem('document-studio.session.v1'));return s.docs.find(d=>d.id===s.active).layout.margin});await fs.writeFile(seed,exportHTMLDocument('<p>Custom opening</p><section data-forge-section="'+attrs({size:'Letter',margin:31.75,orientation:'landscape'})+'"><div data-forge-section-content><p>Custom middle</p></div></section><section data-forge-section="'+attrs({orientation:'portrait'})+'"><div data-forge-section-content><p>Custom return</p></div></section>','Custom margins',{size:'A4',margin:20.5}));await open(page,seed);
 for(const format of ['odt','docx']){await menu(page,'File','export');await page.locator('#'+format+'Export').click();const file=await download(page,testInfo,format);await page.locator('#closeDialog').click();await open(page,file);expect(Math.abs(await savedMargin()-20.5)).toBeLessThan(.01);const sections=await root.locator('.forge-section').evaluateAll(items=>items.map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section')))));expect(sections.some(a=>a.margin===31.75)).toBe(true);await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);await menu(page,'View','pagePreview');await expect(page.locator('#printMeasuredPages')).toBeEnabled();await expect(page.locator('.preview-page')).toHaveCount(3);const margins=await page.locator('.preview-page').evaluateAll(items=>items.map(n=>parseFloat(n.style.padding)));expect(margins[0]).toBeCloseTo(20.5*96/25.4,1);expect(margins[1]).toBeCloseTo(120,1);expect(margins[0]).toEqual(margins[2]);await page.locator('#closeDialog').click();}
 await menu(page,'Layout','layout');const field=page.locator('#margin'),before=await root.evaluate(el=>el.editor.getJSON()),margin=await savedMargin();for(const value of ['','4.999','50.001']){await field.fill(value);await page.locator('#applyLayout').click();await expect(page.locator('#panelApplyError')).toHaveText('Enter a margin from 5 to 50 mm.');await expect(field).toHaveAttribute('aria-invalid','true');expect(await savedMargin()).toBe(margin);expect(await root.evaluate(el=>el.editor.getJSON())).toEqual(before)}await field.fill('20.123');await expect(page.locator('#panelApplyError')).toBeEmpty();await page.locator('#applyLayout').click();expect(await savedMargin()).toBe(20.123);await page.locator('#closePanel').click();await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);await menu(page,'Layout','layout');await expect(field).toHaveValue('20.123');await page.locator('#closePanel').click();
 const count=await root.locator('.forge-section').count(),inherited=await root.locator('.forge-section').evaluateAll(items=>items.map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section')))).filter(a=>a.margin==null).length);await menu(page,'Layout','productivity:insertColumnSection');const section=page.locator('#sectionMargin'),snapshot=await root.evaluate(el=>el.editor.getJSON());await section.fill('51');await page.locator('#insertSection').click();await expect(page.locator('#sectionMarginError')).toHaveText('Enter a margin from 5 to 50 mm, or leave it blank.');await expect(section).toHaveAttribute('aria-invalid','true');await expect(page.locator('#dialog')).toBeVisible();expect(await root.evaluate(el=>el.editor.getJSON())).toEqual(snapshot);await section.fill('');await expect(page.locator('#sectionMarginError')).toBeEmpty();await page.locator('#insertSection').click();await expect(root.locator('.forge-section')).toHaveCount(count+1);expect(await root.locator('.forge-section').evaluateAll(items=>items.map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section')))).filter(a=>a.margin==null).length)).toBe(inherited+1);await menu(page,'Layout','productivity:insertColumnSection');await section.fill('20.5');await page.locator('#insertSection').click();expect(await root.locator('.forge-section').evaluateAll(items=>items.map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section')))).some(a=>a.margin===20.5))).toBe(true);await expect(root).toContainText('Custom middle');
});

test('a rejected legacy backup cannot leak snippets into later saves and valid restores still merge independently',async({page},testInfo)=>{
 await start(page);const root=page.locator('#document-content'),paragraph=text=>({type:'doc',content:[{type:'paragraph',content:[{type:'text',text}]}]}),backup=(title,snippet,templates)=>({format:'document-studio-backup',version:1,docs:[{title,content:paragraph(title),layout:{margin:22},history:[]}],trash:[],snippets:[{name:snippet,text:snippet+' text'}],templates}),restore=async(name,data)=>{const file=testInfo.outputPath(name);await fs.writeFile(file,JSON.stringify(data));await open(page,file)},state=()=>page.evaluate(()=>{const s=JSON.parse(sessionStorage.getItem('document-studio.session.v1'));return {docs:s.docs.map(d=>({id:d.id,title:d.title,content:d.content,layout:d.layout})),trash:s.trash,snippets:s.snippets,templates:s.templates}});
 await page.locator('#title').fill('Original document');await root.fill('Original writing.');await restore('valid-before.json',backup('Earlier restored document','Existing snippet',[{title:'Existing template',content:paragraph('Existing template body'),layout:{margin:25.4}}]));await expect(root).toHaveText('Earlier restored document');await expect(page.locator('#saveState')).toHaveText('Saved on this device');const before=await state();expect(before.snippets.map(s=>s.name)).toEqual(['Existing snippet']);
 await restore('rejected.json',backup('Rejected document','Rejected snippet',[{title:'Malformed template',content:null}]));await expect(page.locator('#toast')).toContainText('Could not open file:');await expect(page.locator('#title')).toHaveValue('Earlier restored document');await expect(root).toHaveText('Earlier restored document');expect(await state()).toEqual(before);
 await root.fill('Writing after the rejected backup.');await expect(page.locator('#saveState')).toHaveText('Saved on this device');const after=await state();expect(after.snippets).toEqual(before.snippets);expect(after.templates).toEqual(before.templates);expect(after.docs.map(d=>({id:d.id,title:d.title}))).toEqual(before.docs.map(d=>({id:d.id,title:d.title})));expect(after.docs[0]).toEqual(before.docs[0]);await page.reload();await enterEditor(page);await expect(root).toHaveText('Writing after the rejected backup.');expect((await state()).snippets).toEqual(before.snippets);expect((await state()).templates).toEqual(before.templates);
 await restore('valid-after.json',backup('Later restored document','New snippet',[{title:'New template',content:paragraph('New template body'),layout:{margin:31.75}}]));await expect(root).toHaveText('Later restored document');await expect(page.locator('#saveState')).toHaveText('Saved on this device');const final=await state();expect(final.docs).toHaveLength(before.docs.length+1);expect(final.snippets.map(s=>s.name)).toEqual(['Existing snippet','New snippet']);expect(final.templates.map(t=>t.title)).toEqual(['Existing template','New template']);expect(final.docs[0]).toEqual(before.docs[0]);await page.reload();await enterEditor(page);await expect(root).toHaveText('Later restored document');expect((await state()).templates).toEqual(final.templates);
});


test('deletion stops at the Recently deleted limit and preserves saving, originals and complete backups',async({page},testInfo)=>{
 await start(page);const root=page.locator('#document-content'),paragraph=text=>({type:'doc',content:[{type:'paragraph',content:[{type:'text',text}]}]}),file=testInfo.outputPath('almost-full-trash.json');
 await page.locator('#title').fill('Keep this document');await root.fill('Original writing that must remain editable.');
 await fs.writeFile(file,JSON.stringify({format:'document-studio-backup',version:1,docs:[{title:'Last allowed deletion',content:paragraph('Delete this copy only.')}],trash:Array.from({length:199},(_,i)=>({title:'Deleted '+i,content:paragraph('Preserved deleted writing '+i),history:[]})),snippets:[],templates:[]}));await open(page,file);await expect(page.locator('#title')).toHaveValue('Last allowed deletion');await expect(page.locator('#saveState')).toHaveText('Saved on this device');
 const read=()=>page.evaluate(()=>{const s=JSON.parse(sessionStorage.getItem('document-studio.session.v1'));return {docs:s.docs,trash:s.trash,active:s.active}}),initial=await read();expect(initial.trash).toHaveLength(199);
 await menu(page,'File','export');await page.locator('#delete').click();await page.locator('#confirmDelete').click();await expect(page.locator('#title')).toHaveValue('Keep this document');await expect(page.locator('#saveState')).toHaveText('Saved on this device');const full=await read();expect(full.docs).toHaveLength(1);expect(full.trash).toHaveLength(200);expect(full.trash.slice(0,199)).toEqual(initial.trash);expect(full.trash.at(-1).title).toBe('Last allowed deletion');
 await menu(page,'File','export');await page.locator('#delete').click();await page.locator('#confirmDelete').click();await expect(page.locator('#toast')).toContainText('Recently deleted holds up to 200 documents.');await expect(page.locator('#confirmDelete')).toBeVisible();expect(await read()).toEqual(full);await page.locator('#closeDialog').click();await expect(root).toHaveText('Original writing that must remain editable.');
 await root.fill('Writing still saves after deletion was refused.');await menu(page,'File','saveNow');await page.reload();await enterEditor(page);await expect(root).toHaveText('Writing still saves after deletion was refused.');expect((await read()).trash).toEqual(full.trash);
 await menu(page,'File','backup');const downloaded=await download(page,testInfo,'zip'),backup=readWorkspaceBackup(new Uint8Array(await fs.readFile(downloaded)));expect(backup.workspace.docs).toHaveLength(1);expect(backup.workspace.trash).toEqual(full.trash);expect(backup.workspace.docs[0].content.content[0].content[0].text).toBe('Writing still saves after deletion was refused.');
});


test('Compare reports a page-number style change with identical writing and clears it after restoring decimal',async({page})=>{
 await start(page);await page.locator('#title').fill('Numbering comparison');await page.locator('#document-content').fill('The writing is identical in both documents.');await menu(page,'Layout','layout');await page.locator('#pageNumbers').check();await page.locator('#applyLayout').click();await page.locator('#closePanel').click();
 await menu(page,'File','export');await page.locator('#duplicate').click();await expect(page.locator('#title')).toHaveValue('Numbering comparison (copy)');await menu(page,'Layout','layout');await page.locator('#pageNumberStyle').selectOption('upperRoman');await page.locator('#applyLayout').click();await page.locator('#closePanel').click();await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await enterEditor(page);
 await menu(page,'Review','reviewTools:compareDocs');await page.locator('#runCompare').click();await expect(page.locator('#compareSummary')).toContainText('No text differences');await expect(page.locator('#compareDesignSummary')).toContainText('0 structure, 0 formatting, 0 object and 1 page-design differences.');await expect(page.locator('#compareDesignDetails')).toHaveText('Page design · Page-number style changed');await page.locator('#closeDialog').click();
 await menu(page,'Layout','layout');await page.locator('#pageNumberStyle').selectOption('decimal');await page.locator('#applyLayout').click();await page.locator('#closePanel').click();await menu(page,'Review','reviewTools:compareDocs');await page.locator('#runCompare').click();await expect(page.locator('#compareDesignSummary')).toContainText('0 structure, 0 formatting, 0 object and 0 page-design differences.');await expect(page.locator('#compareDesignDetails')).toBeEmpty();
});

test('deleted review rows stay out of Find, metrics and outline through reload, Reject and undo without losing retained content',async({page},testInfo)=>{
 await start(page);const change=encodeURIComponent(JSON.stringify({id:'removed-row',kind:'delete',author:'Reviewer',date:'2026-12-10T00:00:00Z'})),file=testInfo.outputPath('review-table.html');await fs.writeFile(file,exportHTMLDocument('<h1>Visible heading</h1><table><tbody><tr><td><p>Public words</p></td></tr><tr data-forge-row-change="'+change+'"><td><h2>Deleted heading</h2><p>Private words</p></td></tr></tbody></table>','Review table',{}));await open(page,file);const root=page.locator('#document-content');await expect(root.locator('[data-forge-row-change]')).toHaveCount(1);await menu(page,'File','saveNow');await page.reload();await enterEditor(page);await expect(page.locator('#stats')).toContainText('4 words');await expect(root).toContainText('Private words');const retained=await root.evaluate(node=>node.editor.getJSON());
 await menu(page,'Home','find');await page.locator('#findQuery').fill('Private');await expect(page.locator('#findCount')).toHaveText('No matches');await page.locator('#closeFind').click();await menu(page,'View','outline');await expect(page.locator('#outlineResults')).toHaveText('1 of 1 headings');await expect(page.locator('#outlineList')).toContainText('Visible heading');await expect(page.locator('#outlineList')).not.toContainText('Deleted heading');await page.locator('#closePanel').click();expect(await root.evaluate(node=>node.editor.getJSON())).toEqual(retained);
 await menu(page,'Review','reviewTools');await page.locator('#rejectAllBlocks').click();await page.locator('#confirmBlockChanges').click();await page.locator('#closeDialog').click();await expect(root.locator('[data-forge-row-change]')).toHaveCount(0);await expect(page.locator('#stats')).toContainText('8 words');await menu(page,'Home','find');await page.locator('#findQuery').fill('Private');await expect(page.locator('#findCount')).toHaveText('1 of 1');await page.locator('#closeFind').click();await root.press('ControlOrMeta+z');await expect(root.locator('[data-forge-row-change]')).toHaveCount(1);await expect(page.locator('#stats')).toContainText('4 words');await expect(root).toContainText('Private words');await menu(page,'Home','find');await page.locator('#findQuery').fill('Private');await expect(page.locator('#findCount')).toHaveText('No matches');
});

test('Document checks ignore pending deleted rows and inline text, then track Reject and undo without changing originals',async({page},testInfo)=>{
 await start(page);const attrs=(id,kind)=>encodeURIComponent(JSON.stringify({id,kind,author:'Reviewer',date:'2026-12-11T00:00:00Z'})),file=testInfo.outputPath('review-aware-checks.html');await fs.writeFile(file,exportHTMLDocument('<h1>Report</h1><p><span data-forge-change="'+attrs('inline-delete','delete')+'">FIXME</span></p><table><tbody><tr data-forge-row-change="'+attrs('row-delete','delete')+'"><td><h4>Discarded heading</h4><p>TODO</p></td></tr><tr><th><p>Ready text</p></th></tr></tbody></table>','Review checks',{}));await open(page,file);const root=page.locator('#document-content');await expect(root.locator('[data-forge-row-change]')).toHaveCount(1);await expect(root.locator('[data-forge-change]')).toHaveCount(1);await menu(page,'File','saveNow');await page.reload();await enterEditor(page);const retained=await root.evaluate(node=>node.editor.getJSON());
 await menu(page,'Review','documentChecks');await expect(page.locator('#checksSummary')).toHaveText('No issues found by these checks.');await expect(page.locator('#checksResults li')).toHaveCount(0);await page.locator('#closeDialog').click();expect(await root.evaluate(node=>node.editor.getJSON())).toEqual(retained);await expect(root).toContainText('TODO');await expect(root).toContainText('FIXME');
 await menu(page,'Review','reviewTools');await page.locator('#rejectAllBlocks').click();await page.locator('#confirmBlockChanges').click();await page.locator('#closeDialog').click();await menu(page,'Review','documentChecks');await expect(page.locator('#checksSummary')).toHaveText('3 suggestions · Images 0 · Structure 2 · Writing 1');await expect(page.locator('#checksResults')).toContainText('TODO');await expect(page.locator('#checksResults')).not.toContainText('FIXME');await page.locator('#closeDialog').click();await root.press('ControlOrMeta+z');await expect(root.locator('[data-forge-row-change]')).toHaveCount(1);await menu(page,'Review','documentChecks');await expect(page.locator('#checksSummary')).toHaveText('No issues found by these checks.');await page.locator('#closeDialog').click();
 await menu(page,'Review','reviewTools');await page.locator('#rejectAllChanges').click();await page.locator('#confirmAllChanges').click();await page.locator('#closeDialog').click();await menu(page,'Review','documentChecks');await expect(page.locator('#checksSummary')).toHaveText('1 suggestion · Images 0 · Structure 0 · Writing 1');await expect(page.locator('#checksResults')).toContainText('FIXME');await page.locator('#checksResults [data-category="writing"] button').click();expect(await root.evaluate(node=>{const s=node.editor.state;return s.doc.textBetween(s.selection.from,s.selection.to)})).toBe('FIXME');await expect(root.locator('[data-forge-row-change]')).toHaveCount(1);
});

test('live contents exclude removed heading text through save, reload, Reject, undo and downloaded HTML',async({page},testInfo)=>{
 await start(page);const change=kind=>encodeURIComponent(JSON.stringify({id:'heading-replacement',kind,author:'Reviewer',date:'2026-12-11T00:00:00Z'})),file=testInfo.outputPath('reviewed-contents.html');await fs.writeFile(file,exportHTMLDocument('<div data-forge-toc="true" data-toc-depth="3"></div><h1><span data-forge-change="'+change('delete')+'">Original heading</span><span data-forge-change="'+change('insert')+'">Current heading</span></h1>','Reviewed contents',{}));await open(page,file);const root=page.locator('#document-content'),entry=root.locator('.forge-toc li');await expect(entry).toHaveText('Current heading');await expect(root.locator('[data-forge-change]')).toHaveCount(2);await menu(page,'File','saveNow');await page.reload();await enterEditor(page);await expect(entry).toHaveText('Current heading');await root.locator('.forge-toc a').click();expect(await root.evaluate(node=>node.editor.state.selection.from)).toBe(2);
 await menu(page,'Review','reviewTools');await page.locator('#rejectAllChanges').click();await page.locator('#confirmAllChanges').click();await page.locator('#closeDialog').click();await expect(entry).toHaveText('Original heading');await root.press('ControlOrMeta+z');await expect(entry).toHaveText('Current heading');await expect(root.locator('[data-forge-change]')).toHaveCount(2);await menu(page,'File','export');await page.locator('#htmlExport').click();const html=await fs.readFile(await download(page,testInfo,'html'),'utf8');expect(await page.evaluate(source=>new DOMParser().parseFromString(source,'text/html').querySelector('.forge-toc li').textContent,html)).toBe('Current heading');expect(html).toContain('Original heading');
});

test('nested Word page sections restore parent paper, margins and furniture through download, native reopening and saved reload',async({page},testInfo)=>{
 await start(page);const a=value=>encodeURIComponent(JSON.stringify({columns:1,pageBreak:true,orientation:'portrait',...value})),file=testInfo.outputPath('nested-word-pages.html');await fs.writeFile(file,exportHTMLDocument('<p>Document opening</p><section data-forge-section="'+a({size:'Legal',margin:25.4,header:'Parent header'})+'"><div data-forge-section-content><p>Parent opening</p><section data-forge-section="'+a({size:'Letter',margin:15,orientation:'landscape',header:'Child header'})+'"><div data-forge-section-content><p>Child body</p></div></section><p>Parent return</p></div></section><p>Document return</p>','Nested page layout',{size:'A4',margin:22}));await open(page,file);const root=page.locator('#document-content');await expect(root.locator('.forge-section')).toHaveCount(2);await menu(page,'File','saveNow');await page.reload();await enterEditor(page);const original=await root.evaluate(node=>node.editor.getJSON()),id=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('document-studio.session.v1')).active);
 await menu(page,'View','pagePreview');await expect(page.locator('#printMeasuredPages')).toBeEnabled();await expect(page.locator('.preview-page')).toHaveCount(5);const geometry=await page.locator('.preview-page').evaluateAll(nodes=>nodes.map(n=>[parseFloat(n.style.width),parseFloat(n.style.height),parseFloat(n.style.padding)]));expect(geometry[0]).toEqual(geometry[4]);expect(geometry[1]).toEqual(geometry[3]);expect(geometry[1][1]).toBeCloseTo(1344,1);expect(geometry[1][2]).toBeCloseTo(96,1);expect(geometry[2][0]).toBeCloseTo(1056,1);expect(geometry[2][1]).toBeCloseTo(816,1);await page.locator('#closeDialog').click();
 await menu(page,'File','export');await expect(page.locator('#dialog')).toContainText('flat Word sections');await page.locator('#docxExport').click();const word=await download(page,testInfo,'docx');await page.locator('#closeDialog').click();await open(page,word);await expect(root.locator('.forge-section')).toHaveCount(5);await menu(page,'File','saveNow');await page.reload();await enterEditor(page);const sections=await root.locator('.forge-section').evaluateAll(nodes=>nodes.map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section')))));expect(sections.map(s=>s.size||'A4')).toEqual(['A4','Legal','Letter','Legal','A4']);expect(sections.map(s=>s.margin??22)).toEqual([22,25.4,15,25.4,22]);expect(sections.map(s=>s.header)).toEqual(['','Parent header','Child header','Parent header','']);expect(await page.evaluate(originalId=>JSON.parse(sessionStorage.getItem('document-studio.session.v1')).docs.find(d=>d.id===originalId).content,id)).toEqual(original);
});

test('compatible continuous nested Word columns stay on one preview page and reopen native continuous runs',async({page},testInfo)=>{
 await start(page);const a=value=>encodeURIComponent(JSON.stringify({columns:1,pageBreak:true,orientation:'portrait',...value})),file=testInfo.outputPath('continuous-nested-word.html');await fs.writeFile(file,exportHTMLDocument('<section data-forge-section="'+a({})+'"><div data-forge-section-content><p>Parent opening</p><section data-forge-section="'+a({columns:2,pageBreak:false})+'"><div data-forge-section-content><p>Continuous column text remains on this page.</p><ul><li><p>A list stays inside the columns.</p></li></ul></div></section><p>Parent return</p></div></section>','Continuous nested Word',{size:'A4',margin:22}));await open(page,file);const root=page.locator('#document-content');await expect(root.locator('.forge-section')).toHaveCount(2);await menu(page,'File','saveNow');await page.reload();await enterEditor(page);const original=await root.evaluate(n=>n.editor.getJSON()),id=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('document-studio.session.v1')).active);await menu(page,'View','pagePreview');await expect(page.locator('#printMeasuredPages')).toBeEnabled();await expect(page.locator('.preview-page')).toHaveCount(1);await expect(page.locator('.preview-page')).toContainText('Parent return');await page.locator('#closeDialog').click();await menu(page,'File','export');await page.locator('#docxExport').click();const word=await download(page,testInfo,'docx');await page.locator('#closeDialog').click();await open(page,word);await expect(root.locator('.forge-section')).toHaveCount(3);await menu(page,'File','saveNow');await page.reload();await enterEditor(page);const attrs=await root.locator('.forge-section').evaluateAll(nodes=>nodes.map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section')))));expect(attrs.map(a=>a.columns)).toEqual([1,2,1]);expect(attrs.map(a=>a.pageBreak)).toEqual([false,false,false]);await menu(page,'View','pagePreview');await expect(page.locator('#printMeasuredPages')).toBeEnabled();await expect(page.locator('.preview-page')).toHaveCount(1);await expect(page.locator('.preview-page')).toContainText('Parent return');expect(await page.evaluate(originalId=>JSON.parse(sessionStorage.getItem('document-studio.session.v1')).docs.find(d=>d.id===originalId).content,id)).toEqual(original);
});

test('nested Word furniture clears child text and fields then restores its parent through download and reload',async({page},testInfo)=>{
 await start(page);const a=value=>encodeURIComponent(JSON.stringify({columns:1,pageBreak:true,orientation:'portrait',...value})),file=testInfo.outputPath('nested-word-furniture.html');await fs.writeFile(file,exportHTMLDocument('<section data-forge-section="'+a({header:'Parent header',footer:'Parent footer',pageNumbers:true})+'"><div data-forge-section-content><p>Parent opening</p><section data-forge-section="'+a({blankHeader:true,blankFooter:true,pageNumbers:false})+'"><div data-forge-section-content><p>Child body</p></div></section><p>Parent return</p></div></section>','Nested furniture',{header:'Document header',footer:'Document footer',pageNumbers:true}));await open(page,file);const root=page.locator('#document-content');await expect(root.locator('.forge-section')).toHaveCount(2);await menu(page,'File','saveNow');await page.reload();await enterEditor(page);const original=await root.evaluate(n=>n.editor.getJSON()),id=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('document-studio.session.v1')).active);
 async function preview(){await menu(page,'View','pagePreview');await expect(page.locator('#printMeasuredPages')).toBeEnabled();await expect(page.locator('.preview-page')).toHaveCount(3);expect(await page.locator('.preview-header').allTextContents()).toEqual(['Parent header','','Parent header']);expect((await page.locator('.preview-footer').allTextContents()).map(s=>s.replace(/\s/g,''))).toEqual(['Parentfooter1','','Parentfooter3']);await expect(page.locator('.preview-page-number')).toHaveText(['1','3']);await page.locator('#closeDialog').click();}
 await preview();await menu(page,'File','export');await page.locator('#docxExport').click();const word=await download(page,testInfo,'docx');await page.locator('#closeDialog').click();await open(page,word);await expect(root.locator('.forge-section')).toHaveCount(3);await menu(page,'File','saveNow');await page.reload();await enterEditor(page);const attrs=await root.locator('.forge-section').evaluateAll(nodes=>nodes.map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section')))));expect(attrs.map(a=>a.header)).toEqual(['Parent header','','Parent header']);expect(attrs.map(a=>a.footer)).toEqual(['Parent footer','','Parent footer']);expect(attrs.map(a=>a.pageNumbers??true)).toEqual([true,false,true]);expect(attrs[1]).toMatchObject({blankHeader:true,blankFooter:true});await preview();expect(await page.evaluate(originalId=>JSON.parse(sessionStorage.getItem('document-studio.session.v1')).docs.find(d=>d.id===originalId).content,id)).toEqual(original);
});

test('nested Word number styles restore parent and document labels through native reopening and saved reload',async({page},testInfo)=>{
 await start(page);const a=value=>encodeURIComponent(JSON.stringify({columns:1,pageBreak:true,orientation:'portrait',...value})),file=testInfo.outputPath('nested-word-number-styles.html');await fs.writeFile(file,exportHTMLDocument('<section data-forge-section="'+a({pageNumberStyle:'decimal'})+'"><div data-forge-section-content><p>Parent opening</p><section data-forge-section="'+a({pageNumberStyle:'upperRoman'})+'"><div data-forge-section-content><p>Child body</p></div></section><p>Parent return</p></div></section><p>Document return</p>','Nested number styles',{pageNumbers:true,pageNumberStyle:'lowerRoman'}));await open(page,file);const root=page.locator('#document-content');await expect(root.locator('.forge-section')).toHaveCount(2);await menu(page,'File','saveNow');await page.reload();await enterEditor(page);const original=await root.evaluate(n=>n.editor.getJSON()),id=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('document-studio.session.v1')).active);
 async function preview(){await menu(page,'View','pagePreview');await expect(page.locator('#printMeasuredPages')).toBeEnabled();await expect(page.locator('.preview-page')).toHaveCount(4);await expect(page.locator('.preview-page-number')).toHaveText(['1','II','3','iv']);await expect(page.locator('.preview-page').last()).toHaveAttribute('aria-label','Page 4');await page.locator('#closeDialog').click();}
 await preview();await menu(page,'File','export');await page.locator('#docxExport').click();const word=await download(page,testInfo,'docx');await page.locator('#closeDialog').click();await open(page,word);await expect(root.locator('.forge-section')).toHaveCount(4);await menu(page,'File','saveNow');await page.reload();await enterEditor(page);const attrs=await root.locator('.forge-section').evaluateAll(nodes=>nodes.map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section')))));expect(attrs.map(a=>a.pageNumberStyle||'decimal')).toEqual(['decimal','upperRoman','decimal','lowerRoman']);expect(attrs.every(a=>a.pageStart==null)).toBe(true);await preview();expect(await page.evaluate(originalId=>JSON.parse(sessionStorage.getItem('document-studio.session.v1')).docs.find(d=>d.id===originalId).content,id)).toEqual(original);
});

test('nested Word restart counts hidden child pages and continues into the parent after native saved reload',async({page},testInfo)=>{
 await start(page);const a=value=>encodeURIComponent(JSON.stringify({columns:1,pageBreak:true,orientation:'portrait',...value})),file=testInfo.outputPath('nested-word-restarts.html');await fs.writeFile(file,exportHTMLDocument('<section data-forge-section="'+a({pageStart:49})+'"><div data-forge-section-content><p>Parent opening</p><section data-forge-section="'+a({pageStart:7,pageNumbers:false,pageNumberStyle:'upperRoman'})+'"><div data-forge-section-content><p>Hidden child</p></div></section><p>Parent return</p></div></section>','Nested restart',{pageNumbers:true}));await open(page,file);const root=page.locator('#document-content');await expect(root.locator('.forge-section')).toHaveCount(2);await menu(page,'File','saveNow');await page.reload();await enterEditor(page);const original=await root.evaluate(n=>n.editor.getJSON()),id=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('document-studio.session.v1')).active);
 async function preview(){await menu(page,'View','pagePreview');await expect(page.locator('#printMeasuredPages')).toBeEnabled();await expect(page.locator('.preview-page')).toHaveCount(3);await expect(page.locator('.preview-page-number')).toHaveText(['49','8']);await expect(page.locator('.preview-page').last()).toHaveAttribute('aria-label','Page 3');await page.locator('#closeDialog').click();}
 await preview();await menu(page,'File','export');await page.locator('#docxExport').click();const word=await download(page,testInfo,'docx');await page.locator('#closeDialog').click();await open(page,word);await expect(root.locator('.forge-section')).toHaveCount(3);await menu(page,'File','saveNow');await page.reload();await enterEditor(page);const attrs=await root.locator('.forge-section').evaluateAll(nodes=>nodes.map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section')))));expect(attrs.map(a=>a.pageStart??null)).toEqual([49,7,null]);expect(attrs.map(a=>a.pageNumbers??true)).toEqual([true,false,true]);await preview();expect(await page.evaluate(originalId=>JSON.parse(sessionStorage.getItem('document-studio.session.v1')).docs.find(d=>d.id===originalId).content,id)).toEqual(original);
});

test('nested ODT restarts retain scopes and hidden-page continuation through native saved reload',async({page},testInfo)=>{
 await start(page);const a=value=>encodeURIComponent(JSON.stringify({columns:1,pageBreak:true,orientation:'portrait',...value})),file=testInfo.outputPath('nested-odt-restarts.html');await fs.writeFile(file,exportHTMLDocument('<section data-forge-section="'+a({pageStart:49})+'"><div data-forge-section-content><p>Parent opening</p><section data-forge-section="'+a({pageStart:7,pageNumbers:false,pageNumberStyle:'upperRoman'})+'"><div data-forge-section-content><p>Hidden child</p></div></section><p>Parent return</p></div></section>','Nested ODT restart',{pageNumbers:true}));await open(page,file);const root=page.locator('#document-content');await expect(root.locator('.forge-section .forge-section')).toHaveCount(1);await menu(page,'File','saveNow');await page.reload();await enterEditor(page);const original=await root.evaluate(n=>n.editor.getJSON()),id=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('document-studio.session.v1')).active);
 async function preview(){await menu(page,'View','pagePreview');await expect(page.locator('#printMeasuredPages')).toBeEnabled();await expect(page.locator('.preview-page')).toHaveCount(3);await expect(page.locator('.preview-page-number')).toHaveText(['49','8']);await expect(page.locator('.preview-page').last()).toHaveAttribute('aria-label','Page 3');await page.locator('#closeDialog').click();}
 await preview();await menu(page,'File','export');await page.locator('#odtExport').click();const odt=await download(page,testInfo,'odt');await page.locator('#closeDialog').click();await open(page,odt);await expect(root.locator('.forge-section')).toHaveCount(2);await expect(root.locator('.forge-section .forge-section')).toHaveCount(1);await menu(page,'File','saveNow');await page.reload();await enterEditor(page);const attrs=await root.locator('.forge-section').evaluateAll(nodes=>nodes.map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section')))));expect(attrs.map(a=>a.pageStart??null)).toEqual([49,7]);expect(attrs[1]).toMatchObject({pageNumbers:false,pageNumberStyle:'upperRoman'});await preview();expect(await page.evaluate(originalId=>JSON.parse(sessionStorage.getItem('document-studio.session.v1')).docs.find(d=>d.id===originalId).content,id)).toEqual(original);
});

test('continuous nested Word tables stay on one page through download, native reopening and saved reload',async({page},testInfo)=>{
 await start(page);const a=value=>encodeURIComponent(JSON.stringify({columns:1,pageBreak:true,orientation:'portrait',...value})),file=testInfo.outputPath('continuous-nested-word-table.html');await fs.writeFile(file,exportHTMLDocument('<section data-forge-section="'+a({})+'"><div data-forge-section-content><p>Parent opening</p><section data-forge-section="'+a({columns:2,pageBreak:false})+'"><div data-forge-section-content><p>Column text</p><table><tbody><tr><th>Item</th><th>Value</th></tr><tr><td>Table row</td><td>One</td></tr></tbody></table></div></section><p>Parent return</p></div></section>','Continuous nested table',{}));await open(page,file);const root=page.locator('#document-content');await expect(root.locator('.forge-section .forge-section')).toHaveCount(1);await menu(page,'File','saveNow');await page.reload();await enterEditor(page);const original=await root.evaluate(n=>n.editor.getJSON()),id=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('document-studio.session.v1')).active);
 async function preview(){await menu(page,'View','pagePreview');await expect(page.locator('#printMeasuredPages')).toBeEnabled();await expect(page.locator('.preview-page')).toHaveCount(1);await expect(page.locator('.preview-page table')).toHaveCount(1);expect(await page.locator('.preview-page table').evaluate(t=>[...t.rows].map(r=>[...r.cells].map(c=>c.textContent)))).toEqual([['Item','Value'],['Table row','One']]);await expect(page.locator('.preview-page')).toContainText('Parent return');expect(await page.locator('.preview-body,.preview-object-columns').evaluateAll(nodes=>nodes.every(n=>n.scrollWidth<=n.clientWidth+2))).toBe(true);await page.locator('#closeDialog').click();}
 await preview();await menu(page,'File','export');await page.locator('#docxExport').click();const word=await download(page,testInfo,'docx');await page.locator('#closeDialog').click();await open(page,word);await expect(root.locator('.forge-section')).toHaveCount(3);await expect(root.locator('table')).toHaveCount(1);await menu(page,'File','saveNow');await page.reload();await enterEditor(page);const attrs=await root.locator('.forge-section').evaluateAll(nodes=>nodes.map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section')))));expect(attrs.map(a=>a.columns)).toEqual([1,2,1]);expect(attrs.map(a=>a.pageBreak)).toEqual([false,false,false]);await preview();expect(await page.evaluate(originalId=>JSON.parse(sessionStorage.getItem('document-studio.session.v1')).docs.find(d=>d.id===originalId).content,id)).toEqual(original);
});

test('continuous nested Word inline pictures retain one-page flow through native reopening and saved reload',async({page},testInfo)=>{
 await start(page);const a=value=>encodeURIComponent(JSON.stringify({columns:1,pageBreak:true,orientation:'portrait',...value})),src='data:image/png;base64,'+(await fs.readFile('test/fixtures/odt-pictures/quadrants.png')).toString('base64'),file=testInfo.outputPath('continuous-nested-word-picture.html');await fs.writeFile(file,exportHTMLDocument('<section data-forge-section="'+a({})+'"><div data-forge-section-content><p>Parent opening</p><section data-forge-section="'+a({columns:2,pageBreak:false})+'"><div data-forge-section-content><p>Column text</p><img src="'+src+'" alt="Quadrant picture" data-image-width="100" data-image-wrap="none" data-image-placement="flow"></div></section><p>Parent return</p></div></section>','Continuous nested picture',{}));await open(page,file);const root=page.locator('#document-content');await expect(root.locator('.forge-section .forge-section')).toHaveCount(1);await expect(root.locator('img')).toHaveCount(1);await menu(page,'File','saveNow');await page.reload();await enterEditor(page);const original=await root.evaluate(n=>n.editor.getJSON()),id=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('document-studio.session.v1')).active);
 async function preview(){await menu(page,'View','pagePreview');await expect(page.locator('#printMeasuredPages')).toBeEnabled();await expect(page.locator('.preview-page')).toHaveCount(1);await expect(page.locator('.preview-page img')).toHaveCount(1);expect(await page.locator('.preview-page img').evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);await expect(page.locator('.preview-page')).toContainText('Parent return');expect(await page.locator('.preview-body,.preview-object-columns').evaluateAll(nodes=>nodes.every(n=>n.scrollWidth<=n.clientWidth+2))).toBe(true);await page.locator('#closeDialog').click();}
 await preview();await menu(page,'File','export');await page.locator('#docxExport').click();const word=await download(page,testInfo,'docx');await page.locator('#closeDialog').click();await open(page,word);await expect(root.locator('.forge-section')).toHaveCount(3);await expect(root.locator('img')).toHaveCount(1);await menu(page,'File','saveNow');await page.reload();await enterEditor(page);const attrs=await root.locator('.forge-section').evaluateAll(nodes=>nodes.map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section')))));expect(attrs.map(a=>a.columns)).toEqual([1,2,1]);expect(attrs.map(a=>a.pageBreak)).toEqual([false,false,false]);await preview();expect(await page.evaluate(originalId=>JSON.parse(sessionStorage.getItem('document-studio.session.v1')).docs.find(d=>d.id===originalId).content,id)).toEqual(original);
});

async function continuousLayoutExchange(page,testInfo,{name,body,preview,current}){
 await start(page);const a=value=>encodeURIComponent(JSON.stringify({columns:1,pageBreak:true,orientation:'portrait',...value})),file=testInfo.outputPath(name+'.html');await fs.writeFile(file,exportHTMLDocument('<section data-forge-section="'+a({})+'"><div data-forge-section-content><p>Parent opening</p><section data-forge-section="'+a({columns:2,pageBreak:false})+'"><div data-forge-section-content>'+body+'</div></section><p>Parent return</p></div></section>',name,{notePlacement:'page'}));await open(page,file);const root=page.locator('#document-content');await expect(root.locator('.forge-section .forge-section')).toHaveCount(1);await menu(page,'File','saveNow');await page.reload();await enterEditor(page);const original=await root.evaluate(n=>n.editor.getJSON()),id=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('document-studio.session.v1')).active);
 async function measured(){await menu(page,'View','pagePreview');await expect(page.locator('#printMeasuredPages')).toBeEnabled();await preview(page);expect(await page.locator('.preview-body,.preview-object-columns').evaluateAll(nodes=>nodes.every(n=>n.scrollWidth<=n.clientWidth+2))).toBe(true);await page.locator('#closeDialog').click();}
 await measured();await menu(page,'File','export');await page.locator('#docxExport').click();const word=await download(page,testInfo,'docx');await page.locator('#closeDialog').click();await open(page,word);await expect(root.locator('.forge-section')).toHaveCount(3);await menu(page,'File','saveNow');await page.reload();await enterEditor(page);const attrs=await root.locator('.forge-section').evaluateAll(nodes=>nodes.map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section')))));expect(attrs.map(a=>a.columns)).toEqual([1,2,1]);expect(attrs.map(a=>a.pageBreak)).toEqual([false,false,false]);await current(root);await measured();expect(await page.evaluate(originalId=>JSON.parse(sessionStorage.getItem('document-studio.session.v1')).docs.find(d=>d.id===originalId).content,id)).toEqual(original);
}
test('continuous Word merged tables and direct keep settings survive native saved reload',async({page},testInfo)=>{
 const expected=[[[[2,1,'Tall'],[1,1,'Top']],[[1,1,'Bottom']]]];await continuousLayoutExchange(page,testInfo,{name:'Merged continuous columns',body:'<p data-keep-together="true" data-keep-next="true">Kept paragraph</p><p>Following paragraph</p><table><tbody><tr><td rowspan="2">Tall</td><td>Top</td></tr><tr><td>Bottom</td></tr></tbody></table>',preview:async page=>{await expect(page.locator('.preview-page')).toHaveCount(1);expect(await page.locator('.preview-page table').evaluateAll(tables=>tables.map(t=>[...t.rows].map(r=>[...r.cells].map(c=>[c.rowSpan,c.colSpan,c.textContent]))))).toEqual(expected)},current:async root=>{expect(await root.locator('table').evaluateAll(tables=>tables.map(t=>[...t.rows].map(r=>[...r.cells].map(c=>[c.rowSpan,c.colSpan,c.textContent]))))).toEqual(expected);const kept=root.locator('p').filter({hasText:/^Kept paragraph$/});await expect(kept).toHaveAttribute('data-keep-together','true');await expect(kept).toHaveAttribute('data-keep-next','true')}});
});
test('continuous Word hard and paragraph page breaks preserve three physical pages after native saved reload',async({page},testInfo)=>{
 await continuousLayoutExchange(page,testInfo,{name:'Direct continuous page breaks',body:'<p>Before direct break</p><div data-page-break="true"></div><p>After direct break</p><p data-break-before="true">After paragraph break</p>',preview:async page=>{await expect(page.locator('.preview-page')).toHaveCount(3);await expect(page.locator('.preview-page').nth(0)).toContainText('Before direct break');await expect(page.locator('.preview-page').nth(1)).toContainText('After direct break');await expect(page.locator('.preview-page').nth(2)).toContainText('After paragraph break');await expect(page.locator('.preview-page').nth(2)).toContainText('Parent return')},current:async root=>{await expect(root.locator('[data-page-break],[data-break-before="true"]')).toHaveCount(2)}});
 await open(page,'test/fixtures/office-probes/continuous-layout-evidence/page-breaks-resaved.docx');const root=page.locator('#document-content');await expect(root.locator('.forge-section')).toHaveCount(5);await menu(page,'File','saveNow');await page.reload();await enterEditor(page);const attrs=await root.locator('.forge-section').evaluateAll(nodes=>nodes.map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section')))));expect(attrs.map(a=>a.columns)).toEqual([1,2,2,2,1]);expect(attrs.map(a=>a.pageBreak)).toEqual([false,false,true,true,false]);await menu(page,'View','pagePreview');await expect(page.locator('#printMeasuredPages')).toBeEnabled();await expect(page.locator('.preview-page')).toHaveCount(3);for(const [index,marker]of [[0,'Before direct break'],[1,'After direct break'],[2,'After paragraph break'],[2,'Portrait return']])await expect(page.locator('.preview-page').nth(index)).toContainText(marker);await page.locator('#closeDialog').click();
});
test('continuous Word plain footnotes retain their text, order and page placement after native saved reload',async({page},testInfo)=>{
 await continuousLayoutExchange(page,testInfo,{name:'Continuous column footnotes',body:'<p>Column notes <sup data-forge-footnote="true" data-note-text="First%20column%20note">1</sup> and <sup data-forge-footnote="true" data-note-text="Second%20column%20note">2</sup></p>',preview:async page=>{await expect(page.locator('.preview-page')).toHaveCount(1);await expect(page.locator('.preview-page-notes .note-fragment')).toHaveText(['First column note','Second column note'])},current:async root=>{expect(await root.locator('[data-forge-footnote]').evaluateAll(nodes=>nodes.map(n=>decodeURIComponent(n.getAttribute('data-note-text'))))).toEqual(['First column note','Second column note'])}});
});

test('continuous Word heading spans both cells above a vertical merge through saved reopen',async({page},testInfo)=>{
 const expected=[[[1,2,'Merged heading']],[[2,1,'Tall'],[1,1,'Top']],[[1,1,'Bottom']]];
 async function checkTable(root){
  const grid=await root.locator('table').evaluate(table=>[...table.rows].map(row=>
   [...row.cells].map(cell=>[cell.rowSpan,cell.colSpan,cell.textContent])));
  expect(grid).toEqual(expected);
 }
 await continuousLayoutExchange(page,testInfo,{
  name:'Continuous merged heading',
  body:'<p>Column text</p><table><tbody><tr><td colspan="2">Merged heading</td></tr><tr><td rowspan="2">Tall</td><td>Top</td></tr><tr><td>Bottom</td></tr></tbody></table>',
  preview:async page=>{
   const preview=page.locator('.preview-page');
   await expect(preview).toHaveCount(1);
   await expect(preview).toContainText('Parent return');
   await checkTable(preview);
  },
  current:checkTable
 });
});

for(const [width,later] of [[2,true],[3,false],[3,true]]){
 const name='Continuous '+width+'-cell '+(later?'later':'first')+' group heading';
 test(name+' survives measured preview and saved DOCX reopen',async({page},testInfo)=>{
  const labels=width===2?['Left','Right']:['Left','Middle','Right'];
  const opening=width===2?['Start','End']:['Start','Center','End'];
  const dataRow=values=>'<tr>'+values.map(label=>'<td>'+label+'</td>').join('')+'</tr>';
  const body='<table><tbody>'+(later?dataRow(opening):'')+
   '<tr><td colspan="'+width+'">Group heading</td></tr>'+dataRow(labels)+'</tbody></table>';
  const cells=values=>values.map(label=>[1,1,label]);
  const expected=[[[1,width,'Group heading']],cells(labels)];
  if(later)expected.unshift(cells(opening));
  async function checkGrid(root){
   const grid=await root.locator('table').evaluate(table=>[...table.rows].map(row=>
    [...row.cells].map(cell=>[cell.rowSpan,cell.colSpan,cell.textContent])));
   expect(grid).toEqual(expected);
  }
  await continuousLayoutExchange(page,testInfo,{
   name,body:'<p>Column text</p>'+body,current:checkGrid,
   preview:async page=>{
    const preview=page.locator('.preview-page');
    await expect(preview).toHaveCount(1);
    await expect(preview).toContainText('Parent return');
    await checkGrid(preview);
   }
  });
 });
}

for(const width of [2,3]){
 const name='Continuous '+width+'-cell table with two merged group headings';
 test(name+' survives measured preview and saved DOCX reopen',async({page},testInfo)=>{
  const groups=['Alpha','Beta'];
  const top=width===3?'<td>Extra top</td>':'';
  const bottom=width===3?'<td>Extra bottom</td>':'';
  const table=groups.map(label=>'<tr><td colspan="'+width+'">Group '+label+'</td></tr>'+
   '<tr><td rowspan="2">'+label+' tall</td><td>'+label+' top</td>'+top+'</tr>'+
   '<tr><td>'+label+' bottom</td>'+bottom+'</tr>').join('');
  const expected=groups.flatMap(label=>[
   [[1,width,'Group '+label]],
   [[2,1,label+' tall'],[1,1,label+' top'],...(width===3?[[1,1,'Extra top']]:[])],
   [[1,1,label+' bottom'],...(width===3?[[1,1,'Extra bottom']]:[])]
  ]);
  async function checkGrid(root){
   const grid=await root.locator('table').evaluate(table=>[...table.rows].map(row=>
    [...row.cells].map(cell=>[cell.rowSpan,cell.colSpan,cell.textContent])));
   expect(grid).toEqual(expected);
  }
  await continuousLayoutExchange(page,testInfo,{
   name,body:'<p>Column text</p><table><tbody>'+table+'</tbody></table>',
   current:checkGrid,preview:async page=>{
    const preview=page.locator('.preview-page');
    await expect(preview).toHaveCount(1);
    await expect(preview).toContainText('Parent return');
    await checkGrid(preview);
   }
  });
 });
}

test('continuous Word partial first-row span preserves its adjacent cell after saved reload',async({page},testInfo)=>{
 const expected=[[[1,2,'Span label'],[1,1,'Adjacent value']],[[1,1,'Left data'],[1,1,'Middle data'],[1,1,'Right data']]];
 async function checkGrid(root){
  const grid=await root.locator('table').evaluate(table=>[...table.rows].map(row=>
   [...row.cells].map(cell=>[cell.rowSpan,cell.colSpan,cell.textContent])));
  expect(grid).toEqual(expected);
 }
 await continuousLayoutExchange(page,testInfo,{
  name:'Continuous partial span',
  body:'<p>Column text</p><table><tbody><tr><td colspan="2">Span label</td><td>Adjacent value</td></tr><tr><td>Left data</td><td>Middle data</td><td>Right data</td></tr></tbody></table>',
  current:checkGrid,preview:async page=>{
   const preview=page.locator('.preview-page');
   await expect(preview).toHaveCount(1);
   await expect(preview).toContainText('Parent return');
   await checkGrid(preview);
  }
 });
});

for(const placement of ['right first-row','left later-row','right later-row']){
 test('continuous Word '+placement+' span preserves its adjacent cell through saved reopen',async({page},testInfo)=>{
  const right=placement.startsWith('right ');
  const cells=right?[[1,1,'Adjacent value'],[1,2,'Span label']]:[[1,2,'Span label'],[1,1,'Adjacent value']];
  const grid=[cells,[[1,1,'Left data'],[1,1,'Middle data'],[1,1,'Right data']]];
  if(placement.endsWith('later-row'))grid.unshift([[1,1,'Opening left'],[1,1,'Opening middle'],[1,1,'Opening right']]);
  const rows=grid.map(row=>'<tr>'+row.map(([,span,text])=>'<td colspan="'+span+'">'+text+'</td>').join('')+'</tr>').join('');
  async function checkGrid(root){
   const actual=await root.locator('table').evaluate(table=>[...table.rows].map(row=>
    [...row.cells].map(cell=>[cell.rowSpan,cell.colSpan,cell.textContent])));
   expect(actual).toEqual(grid);
  }
  await continuousLayoutExchange(page,testInfo,{
   name:'Continuous '+placement+' span',
   body:'<p>Column text</p><table><tbody>'+rows+'</tbody></table>',
   current:checkGrid,preview:async page=>{
    const preview=page.locator('.preview-page');
    await expect(preview).toHaveCount(1);
    await expect(preview).toContainText('Parent return');
    await checkGrid(preview);
   }
  });
 });
}

for(const extension of ['png','jpg'])for(const alignment of ['left','center','right'])test('continuous Word 60% '+alignment+' '+extension+' picture keeps measured alignment and width through native saved reload',async({page},testInfo)=>{
 const src='data:image/'+(extension==='png'?'png':'jpeg')+';base64,'+(await fs.readFile('test/fixtures/odt-pictures/quadrants.'+extension)).toString('base64');
 await continuousLayoutExchange(page,testInfo,{
  name:'Inline grid '+alignment+' '+extension,
  body:'<p>Column text</p><img src="'+src+'" alt="Quadrant picture" data-image-width="60" data-image-align="'+alignment+'" data-image-wrap="none" data-image-placement="flow">',
  preview:async page=>{
   await expect(page.locator('.preview-page')).toHaveCount(1);
   await expect(page.locator('.preview-page')).toContainText('Parent return');
   const image=page.locator('.preview-object-columns img');
   await expect(image).toHaveAttribute('data-image-width','60');
   await expect(image).toHaveAttribute('data-image-align',alignment);
   const errors=await image.evaluate((img,alignment)=>{
    const group=img.closest('.preview-object-columns');
    if(!img.complete||!img.naturalWidth||!img.offsetWidth)return null;
    const groupRect=group.getBoundingClientRect(),rect=img.getBoundingClientRect();
    const gap=parseFloat(getComputedStyle(group).columnGap)*groupRect.width/group.clientWidth;
    const column=(groupRect.width-gap)/2, pictureWidth=column*.6;
    const factor={left:0,center:.5,right:1}[alignment];
    const first=groupRect.left+factor*(column-pictureWidth);
    const positionError=Math.min(Math.abs(rect.left-first),Math.abs(rect.left-first-column-gap));
    return [Math.abs(rect.width-pictureWidth),positionError];
   },alignment);
   expect(errors).not.toBeNull();
   for(const error of errors)expect(error).toBeLessThanOrEqual(1);
  },
  current:async root=>{
   const picture=root.locator('.forge-section').nth(1).locator('img');
   await expect(picture).toHaveAttribute('data-image-width','60');
   await expect(picture).toHaveAttribute('data-image-align',alignment);
  }
 });
});

for(const [format,header] of [['docx',''],['docx','Quarterly report'],['odt',''],['odt','Quarterly report']])test('cover number '+(header?'with running header ':'')+'stays hidden through measured preview, '+format+' download and saved reload',async({page},testInfo)=>{
 await start(page);
 const file=testInfo.outputPath('cover-number.html');
 await fs.writeFile(file,exportHTMLDocument('<p>Cover page</p><p data-break-before="true">Report body</p>','Report',{}));
 await open(page,file);
 const root=page.locator('#document-content');
 await menu(page,'Layout','layout');
 await page.locator('#pageNumbers').check();
 await page.locator('#hideFirstPageNumber').check();
 await page.locator('#headerText').fill(header);
 await page.locator('#applyLayout').click();
 await page.locator('#closePanel').click();
 await menu(page,'File','saveNow');
 const original=await page.evaluate(()=>{
  const state=JSON.parse(sessionStorage.getItem('document-studio.session.v1'));
  return state.docs.find(doc=>doc.id===state.active);
 });
 const preview=async()=>{
  await menu(page,'View','pagePreview');
  await expect(page.locator('#printMeasuredPages')).toBeEnabled();
  const pages=page.locator('.preview-page');
  await expect(pages).toHaveCount(2);
  await expect(pages.nth(0).locator('.preview-body')).toHaveText('Cover page');
  await expect(pages.nth(0).locator('.preview-footer')).toBeEmpty();
  await expect(pages.locator('.preview-header')).toHaveText([header,header]);
  await expect(pages.nth(1).locator('.preview-body')).toHaveText('Report body');
  await expect(pages.nth(1).locator('.preview-page-number')).toHaveText('2');
  await page.locator('#closeDialog').click();
 };
 await preview();
 await menu(page,'File','export');
 await page.locator('#'+format+'Export').click();
 const report=await download(page,testInfo,format);
 await page.locator('#closeDialog').click();
 await open(page,report);
 await expect(root).toContainText('Report body');
 await preview();
 await menu(page,'File','saveNow');
 await page.reload();
 await enterEditor(page);
 await preview();
 const reopened=await page.evaluate(id=>{
  const state=JSON.parse(sessionStorage.getItem('document-studio.session.v1'));
  return {layout:state.docs.find(doc=>doc.id===state.active).layout,
          original:state.docs.find(doc=>doc.id===id)};
 },original.id);
 expect(reopened.layout.hideFirstPageNumber).toBe(true);
 expect(reopened.layout.header).toBe(header);
 expect(reopened.original.layout).toEqual(original.layout);
 expect(reopened.original.content).toEqual(original.content);
});

test('native ODT middle bullet replacement survives download, save, accept, undo and reject',async({page},testInfo)=>{
 await start(page);
 const block=(kind,middle)=>{
  const attrs=encodeURIComponent(JSON.stringify({id:'bullet',kind,author:'Report editor',date:'2026-12-12T12:00:00.000Z'}));
  return '<div data-forge-block-change="'+attrs+'"><ul><li><p>Collect notes</p></li><li><p>'+middle+'</p></li><li><p>Send report</p></li></ul></div>';
 };
 const html=block('delete','Review draft')+block('insert','Approve draft');
 const file=testInfo.outputPath('list-replacement.html');
 await fs.writeFile(file,exportHTMLDocument(html,'List replacement',{}));
 await open(page,file);
 const root=page.locator('#document-content');
 await expect(root.locator('[data-forge-block-change]')).toHaveCount(2);
 const original=await root.evaluate(el=>el.editor.getJSON());
 await menu(page,'File','export');
 await expect(page.locator('#odtRetainReview')).not.toBeChecked();
 await page.locator('#odtExport').click();
 const odt=await download(page,testInfo,'odt');
 const parts=unzipSync(new Uint8Array(await fs.readFile(odt)));
 expect(parts['SlateForge/review.json']).toBeUndefined();
 await page.locator('#closeDialog').click();
 expect(await root.evaluate(el=>el.editor.getJSON())).toEqual(original);
 await open(page,odt);
 const changes=root.locator('[data-forge-change]');
 await expect(changes).toHaveText(['Review draft','Approve draft']);
 await menu(page,'File','saveNow');
 await expect(page.locator('#saveState')).toHaveText('Saved on this device');
 await page.reload();
 await enterEditor(page);
 await expect(changes).toHaveText(['Review draft','Approve draft']);
 for(const decision of ['accept','reject']){
  await menu(page,'Review','reviewTools');
  await page.locator('#'+decision+'AllChanges').click();
  await page.locator('#confirmAllChanges').click();
  await page.locator('#closeDialog').click();
  await expect(root.locator('ul > li')).toHaveText(['Collect notes',decision==='accept'?'Approve draft':'Review draft','Send report']);
  await expect(changes).toHaveCount(0);
  await root.press('ControlOrMeta+z');
  await expect(changes).toHaveText(['Review draft','Approve draft']);
 }
});

test('native ODT table-cell replacement survives download, save, accept, undo and reject',async({page},testInfo)=>{
 await start(page);
 const block=(kind,middle)=>{
  const attrs=encodeURIComponent(JSON.stringify({id:'cell',kind,author:'Report editor',date:'2026-12-12T12:00:00.000Z'}));
  return '<div data-forge-block-change="'+attrs+'"><p>'+middle+'</p></div>';
 };
 const html='<table><tbody><tr><td><p>Collect notes</p></td><td>'+
  block('delete','Review draft')+block('insert','Approve draft')+
  '</td></tr><tr><td><p>Check dates</p></td><td><p>Send report</p></td></tr></tbody></table>';
 const file=testInfo.outputPath('cell-replacement.html');
 await fs.writeFile(file,exportHTMLDocument(html,'Cell replacement',{}));
 await open(page,file);
 const root=page.locator('#document-content');
 await expect(root.locator('[data-forge-block-change]')).toHaveCount(2);
 const original=await root.evaluate(el=>el.editor.getJSON());
 const preview=async()=>{
  await menu(page,'View','pagePreview');
  await expect(page.locator('#printMeasuredPages')).toBeEnabled();
  await expect(page.locator('.preview-page')).toHaveCount(1);
  await expect(page.locator('.preview-page table td')).toHaveText(['Collect notes','Approve draft','Check dates','Send report']);
  await page.locator('#closeDialog').click();
 };
 await preview();
 await menu(page,'File','export');
 await expect(page.locator('#odtRetainReview')).not.toBeChecked();
 await page.locator('#odtExport').click();
 const odt=await download(page,testInfo,'odt');
 const parts=unzipSync(new Uint8Array(await fs.readFile(odt)));
 expect(parts['SlateForge/review.json']).toBeUndefined();
 await page.locator('#closeDialog').click();
 expect(await root.evaluate(el=>el.editor.getJSON())).toEqual(original);
 await open(page,odt);
 const changes=root.locator('[data-forge-change]');
 await expect(changes).toHaveText(['Review draft','Approve draft']);
 await menu(page,'File','saveNow');
 await expect(page.locator('#saveState')).toHaveText('Saved on this device');
 await page.reload();
 await enterEditor(page);
 await expect(changes).toHaveText(['Review draft','Approve draft']);
 await preview();
 for(const decision of ['accept','reject']){
  await menu(page,'Review','reviewTools');
  await page.locator('#'+decision+'AllChanges').click();
  await page.locator('#confirmAllChanges').click();
  await page.locator('#closeDialog').click();
  await expect(root.locator('table td')).toHaveText(['Collect notes',decision==='accept'?'Approve draft':'Review draft','Check dates','Send report']);
  await expect(changes).toHaveCount(0);
  await root.press('ControlOrMeta+z');
  await expect(changes).toHaveText(['Review draft','Approve draft']);
 }
});

test('File Settings previews, persists, and routes status and search without editing documents',async({page},testInfo)=>{
 await start(page);
 const file=page.locator('#backstageToggle'),heading=page.locator('#settingsHeading');
 const capture=async name=>{
  await page.locator('.workspace-home-layout').evaluate(el=>{el.scrollTop=0;el.scrollLeft=0});
  await expect.poll(()=>page.locator('#settingsPanel').evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  await page.screenshot({path:testInfo.outputPath('settings-'+name+'.png')});
 };
 await page.locator('#document-content').fill('Keep this document intact.');
 await file.focus();await file.press('Enter');
 const settings=page.locator('[data-home-page=Settings]');
 await expect(settings).toBeInViewport({ratio:0.99});await settings.click();
 await expect(heading).toHaveText('Appearance');await expect(page.locator('#dialog')).toBeHidden();
 expect(await page.locator('#homeContent').evaluate(panel=>panel.nextElementSibling.matches('.home-save-notice'))).toBe(true);
 await page.locator('#uiTheme').selectOption('white');await capture('light');
 await page.locator('#uiTheme').selectOption('midnight');
 await page.getByRole('button',{name:'Violet accent'}).click();
 await expect(page.locator('#uiAccent')).toHaveValue('#8550ca');
 await page.locator('#uiAccent').evaluate(input=>{input.value='#2266aa';input.dispatchEvent(new Event('input'))});
 await page.locator('#darkPageView').check();await page.locator('#defaultEditorView').selectOption('paged');
 await expect(page.locator('body')).toHaveAttribute('data-dark-page','true');
 await expect(page.locator('#appearanceStatus')).toContainText('saved');
 await capture('midnight');await page.keyboard.press('Escape');await expect(file).toBeFocused();
 await expect(page.locator('#document-content')).toHaveText('Keep this document intact.');
 await page.reload();await expect(page.locator('#workspaceHome')).toBeAttached();await expect(page.locator('#firstVisit')).toBeHidden();
 await enterEditor(page);await page.getByRole('tab',{name:'View',exact:true}).click();
 await expect(page.locator('[data-menu-action=pagedEditing]')).toHaveAttribute('aria-pressed','true');
 await page.locator('[data-menu-action=continuousEditing]').click();
 await menu(page,'Tools','commands');await page.locator('#commandQuery').fill('settings');
 await page.locator('[data-command-action=appearance]').click();await expect(heading).toHaveText('Appearance');
 await expect(page.locator('#uiTheme')).toHaveValue('midnight');await expect(page.locator('#darkPageView')).toBeChecked();
 await expect(page.locator('#uiAccent')).toHaveValue('#2266aa');await expect(page.locator('#defaultEditorView')).toHaveValue('paged');
 await settingsCategory(page,'installApp');await expect(page.locator('#installState')).not.toBeEmpty();
 await settingsCategory(page,'recovery');await expect(page.locator('#createRecovery')).toBeVisible();
 await page.locator('#openRecovery').click();await expect(page.locator('#settingsFeedback')).toContainText('Confirm replacing');
 await page.locator('#createRecovery').click();await expect(page.locator('#dialog')).toBeHidden();
 await expect(page.locator('#newRecoveryCode')).toBeFocused();await page.locator('#cancelRecovery').click();
 await expect(page.locator('#newRecoveryCode')).toHaveCount(0);
 await settingsCategory(page,'gettingStarted');await expect(page.getByRole('button',{name:'Replay first-time setup'})).toBeVisible();
 await page.locator('#closeBackstage').click();await page.locator('#connectionStatus').click();
 await expect(heading).toHaveText('App status');await expect(page.locator('#appSaveStatus')).not.toBeEmpty();
 await capture('status');await page.locator('#statusDeviceStorage').click();await expect(heading).toHaveText('Device storage');
 await settingsCategory(page,'appStatus');await page.locator('#statusBackup').click();
 await expect(page.locator('[data-home-action=backup]')).toBeVisible();
 await page.locator('[data-home-page=Settings]').click();
 await page.evaluate(()=>{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){
  if(key==='document-studio.appearance')throw new Error('blocked');
  return set.call(this,key,value);
 }});
 await page.locator('#uiTheme').selectOption('linen');await expect(page.locator('#appearanceStatus')).toContainText('unavailable');
 await expect(page.locator('body')).toHaveAttribute('data-ui-palette','linen');
 await page.locator('#closeBackstage').click();await expect(page.locator('#document-content')).toHaveText('Keep this document intact.');
});

test('ribbon modes keep everyday commands, keyboard access and specialist routes',async({page},testInfo)=>{
 await start(page);
 const mode=page.getByRole('combobox',{name:'Ribbon mode',exact:true});
 const collapse=page.locator('#menuToggle'),file=page.getByRole('button',{name:'File',exact:true});
 const tools=page.getByRole('tab',{name:'Tools',exact:true});
 const pdf=page.locator('[data-menu-action=pdfTools]');
 const editor=page.locator('#document-content');
 await editor.fill('Keep these words when switching modes.');
 await page.locator('#workspaceBrand').click();
 await expect(page.locator('#workspaceHome')).toBeHidden();
 await expect(mode).toHaveValue('essentials');
 await expect(mode).toBeInViewport({ratio:.99});
 await expect(collapse).toBeInViewport({ratio:.99});
 await expect(page.locator('[data-command=bold]')).toBeVisible();
 await page.screenshot({path:testInfo.outputPath('ribbon-modes-essentials.png')});
 await tools.click();await expect(pdf).toBeHidden();
 await page.locator('[data-menu-action=commands]').click();
 await page.locator('#commandQuery').fill('PDF forms');
 await page.locator('[data-command-action=pdfTools]').click();
 await expect(page.locator('#dialogTitle')).toHaveText('PDF & forms');
 await page.locator('#closeDialog').click();
 await mode.focus();await expect(mode).toBeFocused();
 await mode.selectOption('expanded');
 await expect(mode).toHaveValue('expanded');await expect(tools).toHaveAttribute('aria-selected','true');
 await expect(pdf).toBeVisible();
 await page.screenshot({path:testInfo.outputPath('ribbon-modes-expanded.png')});
 await collapse.focus();await collapse.press('Enter');await expect(collapse).toHaveAccessibleName('Expand ribbon');
 await mode.selectOption('essentials');await expect(collapse).toHaveAttribute('aria-expanded','false');
 await file.focus();await file.press('Enter');await page.locator('[data-home-page=Settings]').click();
 const preference=page.locator('#settingsRibbonMode');
 await expect(preference).toHaveValue('essentials');await preference.selectOption('expanded');
 await page.keyboard.press('Escape');await expect(file).toBeFocused();
 await expect(mode).toHaveValue('expanded');await expect(collapse).toHaveAttribute('aria-expanded','false');
 await page.reload();await enterEditor(page);
 await expect(mode).toHaveValue('expanded');await expect(collapse).toHaveAttribute('aria-expanded','false');
 await expect(editor).toHaveText('Keep these words when switching modes.');
});

test('first run previews shared preferences, starts writing and replays from Settings',async({page},testInfo)=>{
 await page.emulateMedia({colorScheme:'light',reducedMotion:'reduce'});
 await page.goto('./');
 const setup=page.locator('#firstVisit'),title=setup.locator('h1');
 const capture=async name=>{
  await expect.poll(()=>setup.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  await setup.evaluate(el=>{el.scrollTop=0});
  await page.screenshot({path:testInfo.outputPath('setup-'+name+'.png')});
 };
 await expect(title).toBeFocused();
 await expect(setup.locator('.setup-storage-note')).toBeVisible();
 await expect(setup.locator('.setup-storage-note')).toContainText('does not sync');
 await expect(setup.locator('.setup-storage-note')).toContainText('offline');
 await setup.getByRole('button',{name:'Personalize',exact:true}).press('Enter');
 await expect(title).toHaveText('Make it yours');await expect(title).toBeFocused();
 const mode=setup.getByRole('combobox',{name:'Ribbon mode'});
 const theme=setup.getByRole('combobox',{name:'Interface theme'});
 const preview=setup.locator('[data-interface-preview]');
 await expect(mode).toHaveValue('essentials');
 await expect(setup.locator('#setup-defaultEditorView')).toBeHidden();
 await capture('personalize-light');
 await theme.selectOption('midnight');
 await expect(preview.locator('.preview-paper p')).toHaveCSS('color','rgb(36, 52, 47)');
 await mode.selectOption('expanded');
 await expect(preview).toHaveAttribute('data-preview-mode','expanded');
 await expect(preview.locator('.preview-tools')).toContainText('PDF & forms');
 await setup.getByRole('button',{name:'Violet accent'}).click();
 await expect(setup.locator('#setup-uiAccent')).toHaveValue('#8550ca');
 await setup.getByText('More personalization',{exact:true}).click();
 await setup.getByRole('checkbox',{name:'Dark document page in dark themes'}).check();
 await setup.getByRole('combobox',{name:'Default editing view'}).selectOption('paged');
 await expect(preview).toHaveAttribute('data-preview-view','paged');
 await expect(preview.locator('.preview-paper')).toHaveCSS('background-color','rgb(34, 41, 38)');
 await capture('personalize-midnight');
 await setup.getByRole('button',{name:'Continue'}).click();
 await expect(title).toHaveText('Ready to write');await expect(page.locator('#workspaceTour')).toBeHidden();
 await expect(setup.locator('.setup-summary')).toContainText('Expanded');
 await capture('ready-midnight');
 await setup.getByRole('button',{name:'Back',exact:true}).click();
 await expect(theme).toHaveValue('midnight');await expect(mode).toHaveValue('expanded');
 await setup.getByRole('button',{name:'Continue'}).click();
 await setup.getByRole('button',{name:'Start writing'}).press('Enter');
 await expect(setup).toBeHidden();await expect(page.locator('#workspaceTour')).toBeHidden();
 await expect(page.locator('#ribbonMode')).toHaveValue('expanded');
 await page.getByRole('tab',{name:'View',exact:true}).click();
 await expect(page.locator('[data-menu-action=pagedEditing]')).toHaveAttribute('aria-pressed','true');
 await page.locator('#document-content').fill('This document survives setup replay.');
 await menu(page,'File','saveNow');
 await page.reload();await enterEditor(page);await expect(setup).toBeHidden();
 await menu(page,'File','appearance');
 await expect(page.locator('#uiTheme')).toHaveValue('midnight');
 await expect(page.locator('#uiAccent')).toHaveValue('#8550ca');
 await expect(page.locator('#darkPageView')).toBeChecked();
 await expect(page.locator('#defaultEditorView')).toHaveValue('paged');
 await settingsCategory(page,'gettingStarted');
 const replay=page.getByRole('button',{name:'Replay first-time setup'});
 await replay.focus();await replay.press('Enter');await expect(title).toHaveText('Welcome to Slate Forge');
 await setup.getByRole('button',{name:'Personalize',exact:true}).click();
 await expect(mode).toHaveValue('expanded');
 await page.keyboard.press('Escape');await expect(setup).toBeHidden();await expect(replay).toBeFocused();
 await page.locator('#closeBackstage').click();
 await expect(page.locator('#document-content')).toHaveText('This document survives setup replay.');
});

test('File Home and the full Documents library keep separate roles and restore focus',async({page},testInfo)=>{
 await start(page);
 const file=page.locator('#backstageToggle'),home=page.locator('#workspaceHome'),title=page.locator('#workspaceHomeTitle');
 const openFile=async()=>{await file.focus();await file.press('Enter');await expect(title).toHaveText('Home')};
 const shot=async name=>{await home.locator('.workspace-home-layout').evaluate(node=>{node.scrollTop=0});await page.screenshot({path:testInfo.outputPath('backstage-'+name+'.png')})};
 await openFile();
 await expect(home.locator('#closeBackstage')).toHaveAccessibleName('Close');
 await expect(home.locator('.home-start [data-blank]')).toBeVisible();
 await expect(home.locator('.home-start [data-home-action=import]')).toBeVisible();
 await expect(home.locator('#homeDocumentList .home-empty')).toBeVisible();
 await expect(home.locator('[data-starter=report] .starter-paper')).toContainText('Report title');
 await expect(home.locator('[data-home-page=Templates]')).toHaveCount(0);
 await shot('home-light');
 await home.locator('.home-start [data-home-action=import]').click();
 await expect(page.locator('#dialogTitle')).toHaveText('Open a document');
 await page.locator('#closeDialog').click();

 await openFile();await home.locator('[data-starter=report]').click();
 await expect(home).toBeHidden();
 const content=page.locator('#document-content');
 await expect(content.getByRole('heading',{name:'Findings'})).toBeVisible();
 await page.locator('#title').fill('Field report');
 await content.fill('Benchmark apricot!');
 await menu(page,'File','saveNow');
 await openFile();
 const recent=home.locator('#homeDocumentList').getByRole('button',{name:/Field report/});
 await expect(recent).toContainText('Benchmark apricot!');
 await expect(recent).toHaveAttribute('aria-current','true');
 await home.locator('[data-home-destination=Documents]').click();
 await expect(title).toHaveText('Documents');
 await expect(home.locator('#homeDocumentList')).toHaveCount(0);
 const query=home.getByRole('textbox',{name:'Find a document'});
 await expect(query).toBeFocused();await query.fill('apricot');
 await expect(home.locator('#documents .doc')).toHaveCount(1);
 await home.locator('#libraryScope').selectOption('title');
 await expect(home.locator('#documents .empty')).toBeVisible();
 await home.locator('#libraryScope').selectOption('all');
 await expect(home.locator('#documents .doc')).toHaveCount(1);
 await shot('documents-light');
 await home.locator('[data-home-action=trash]').click();
 await expect(page.locator('#dialogTitle')).toHaveText('Recently deleted');await page.locator('#closeDialog').click();

 await menu(page,'File','appearance');await page.locator('#uiTheme').selectOption('midnight');
 await shot('settings-midnight');
 await home.locator('[data-home-page=Home]').click();await shot('home-midnight');
 await home.getByRole('button',{name:'Close',exact:true}).press('Enter');
 await expect(file).toBeFocused();await expect(content).toHaveText('Benchmark apricot!');
 await openFile();
 await page.keyboard.press('ControlOrMeta+f');await expect(query).toBeFocused();
 await page.keyboard.press('Escape');await expect(file).toBeFocused();
});

test('File refuses an over-capacity restore without dropping saved items',async({page},testInfo)=>{
 await start(page);
 const doc={title:'Incoming',content:{type:'doc',content:[{type:'paragraph'}]},history:[]};
 const data={format:'document-studio-backup',version:1,docs:[doc],trash:[],templates:Array(20).fill(doc),snippets:Array(30).fill({name:'Example',text:'Example text'})};
 const zip=testInfo.outputPath('library.zip');
 await fs.writeFile(zip,createWorkspaceBackup(data));
 await open(page,zip);
 await expect(page.locator('#toast')).toContainText('Complete backup restored');
 await expect(page.locator('#docCount')).toHaveText('2');
 await open(page,zip);
 await expect(page.locator('#toast')).toContainText('Cannot restore 20 templates');
 const legacy=testInfo.outputPath('library.json');
 await fs.writeFile(legacy,JSON.stringify({...data,templates:[]}));
 await open(page,legacy);
 await expect(page.locator('#toast')).toContainText('Cannot restore 30 snippets');
 await expect(page.locator('#docCount')).toHaveText('2');
 await menu(page,'File','backup');
 const file=await download(page,testInfo,'zip'),{workspace}=readWorkspaceBackup(await fs.readFile(file));
 expect(workspace.templates).toHaveLength(20);
 expect(workspace.snippets).toHaveLength(30);
 expect(workspace.docs).toHaveLength(2);
});

test('File backup finishing after End session cannot publish the previous library',async({page})=>{
 await start(page);await write(page);
 await menu(page,'File','end');
 await page.evaluate(()=>{
  const get=IDBObjectStore.prototype.get;
  IDBObjectStore.prototype.get=function(...args){
   const request=get.apply(this,args);
   if(this.transaction.db.name==='slate-forge-ocr-drafts'&&this.transaction.mode==='readonly'){
    IDBObjectStore.prototype.get=get;
    request.addEventListener('success',event=>{
     event.stopImmediatePropagation();
     window.finishSnapshot=()=>request.onsuccess(event);
    });
   }
   return request;
  };
 });
 await page.locator('#backupBeforeEnd').click();
 await page.waitForFunction(()=>!!window.finishSnapshot);
 await page.locator('#confirmEnd').click();
 await expect(page.locator('#dialog')).not.toBeVisible();
 await expect(page.locator('#document-content')).not.toContainText('An independent backup');
 await page.evaluate(()=>window.finishSnapshot());
 await expect(page.locator('#downloadResult a')).toHaveCount(0);
 await menu(page,'File','backup');
 await expect(page.locator('#downloadResult a[download$=".zip"]')).toBeVisible();
});

test('File reports an incomplete restore when the device transaction fails',async({page},testInfo)=>{
 await start(page);await write(page);
 await expect(page.locator('#saveState')).toContainText('Saved on this device');
 const file=testInfo.outputPath('incoming.zip');
 await fs.writeFile(file,createWorkspaceBackup({docs:[{title:'Imported copy',content:{type:'doc',content:[{type:'paragraph'}]}}],trash:[]}));
 await page.evaluate(()=>{
  const put=IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put=function(record,...rest){
   if(this.transaction.db.name==='document-studio-device'&&record.state?.docs.length===2)
    throw new DOMException('Synthetic capacity limit','QuotaExceededError');
   return put.call(this,record,...rest);
  };
 });
 await open(page,file);
 await expect(page.locator('#dialog')).toContainText('Restore incomplete');
 await expect(page.locator('#dialog')).toContainText('Device storage is full');
 await expect(page.locator('#toast')).not.toContainText('Complete backup restored');
 await page.locator('#closeDialog').click();
 await expect(page.locator('#docCount')).toHaveText('2');
 await menu(page,'File','backup');
 const saved=await download(page,testInfo,'zip');
 expect(readWorkspaceBackup(await fs.readFile(saved)).workspace.docs.map(d=>d.title)).toEqual(['Release smoke document','Imported copy']);
});

test('File restores encrypted recovery and cancels a pending import for the same workspace ID',async({page},testInfo)=>{
 await start(page);await write(page);
 await menu(page,'File','recovery');
 await page.locator('#createRecovery').click();
 const code=await page.locator('#newRecoveryCode').inputValue();
 await page.locator('#savedRecoveryCode').check();
 await page.locator('#confirmRecovery').click();
 await expect(page.locator('#saveRecoveryNow')).toBeVisible();
 await menu(page,'File','end');
 await page.locator('#confirmEnd').click();
 await expect(page.locator('#dialog')).not.toBeVisible();
 await expect(page.locator('#document-content')).not.toContainText('An independent backup');
 await delayBackupRead(page,testInfo);
 await menu(page,'File','recovery');
 await page.locator('#recoveryCodeInput').fill(code);
 await page.locator('#replaceRecoveryWorkspace').check();
 await page.locator('#openRecovery').click();
 await expect(page.locator('#toast')).toContainText('Workspace recovered');
 await page.evaluate(()=>window.finishRead());
 await menu(page,'File','saveNow');
 await expect(page.locator('#toast')).toContainText('Workspace saved');
 await expect(page.locator('#docCount')).toHaveText('1');
 await expect(page.locator('#document-content')).toContainText('An independent backup');
 await expect(page.locator('#saveState')).toContainText('Saved on this device');
 await page.reload();await enterEditor(page);
 await expect(page.locator('#document-content')).toContainText('An independent backup');
});

async function recoveryRecord(page){
 return page.evaluate(()=>new Promise((resolve,reject)=>{
  const open=indexedDB.open('document-studio-recovery');
  open.onsuccess=()=>{
   const db=open.result,request=db.transaction('workspaces').objectStore('workspaces').getAll();
   request.onsuccess=()=>{db.close();const r=request.result[0];resolve({...r,iv:Array.from(new Uint8Array(r.iv)),data:Array.from(new Uint8Array(r.data))})};
   request.onerror=()=>reject(request.error);
  };
  open.onerror=()=>reject(open.error);
 }));
}

async function recoveryRevision(page){return (await recoveryRecord(page)).revision}

async function restoreFixture(testInfo){
 const file=testInfo.outputPath('mixed.zip'),pdf=await PDFDocument.create();
 pdf.addPage().drawText('Synthetic PDF');
 await fs.writeFile(file,createWorkspaceBackup({
  docs:[{title:'Staged text',content:{type:'doc',content:[{type:'paragraph'}]}}],trash:[]
 },[{name:'Synthetic.pdf',bytes:await pdf.save(),state:{}}],{text:'Staged OCR'}));
 return file;
}

test('A failed OCR restore keeps the previous encrypted recovery revision intact',async({page},testInfo)=>{
 await start(page);
 await open(page,await restoreFixture(testInfo));
 await expect(page.locator('#toast')).toContainText('Complete backup restored');
 await menu(page,'File','recovery');
 await page.locator('#createRecovery').click();
 const code=await page.locator('#newRecoveryCode').inputValue();
 await page.locator('#savedRecoveryCode').check();
 await page.locator('#confirmRecovery').click();
 await expect(page.locator('#saveRecoveryNow')).toBeVisible();
 await menu(page,'File','end');
 await page.locator('#confirmEnd').click();
 await expect(page.locator('#dialog')).not.toBeVisible();
 const revision=await recoveryRevision(page);
 await failOCRWrite(page);
 await menu(page,'File','recovery');
 await page.locator('#recoveryCodeInput').fill(code);
 await page.locator('#replaceRecoveryWorkspace').check();
 await page.locator('#openRecovery').click();
 await expect(page.locator('#dialog')).toContainText('Recovery incomplete');
 await page.locator('#closeDialog').click();
 await expect(page.locator('#title')).toHaveValue('Staged text');
 await menu(page,'File','saveNow');
 await expect(page.locator('#toast')).toContainText('Workspace saved');
 expect(await recoveryRevision(page)).toBe(revision);
 await menu(page,'File','backup');
 const staged=readWorkspaceBackup(await fs.readFile(await download(page,testInfo,'zip')));
 expect(staged.pdfs).toHaveLength(1);
 expect(staged.ocr).toBeNull();
});

for(const stage of ['pdf','text'])test('Restore interrupted after '+stage+' commit leaves prior work and reports progress on reopen',async({page,context},testInfo)=>{
 await start(page);await write(page);
 await menu(page,'File','saveNow');
 await expect(page.locator('#toast')).toContainText('Workspace saved');
 const file=await restoreFixture(testInfo);
 await page.evaluate(stage=>{
  // Interrupt the next transaction without notifying the page before
  // closure. Leave all preceding commits and navigation through File intact.
  const get=IDBObjectStore.prototype.get;
  IDBObjectStore.prototype.get=function(...args){
   const request=get.apply(this,args);
   const db=stage==='pdf'?'document-studio-device':'slate-forge-ocr-drafts';
   const key=Object.keys(localStorage).find(k=>k.startsWith('slate-forge.restore.v1.'));
   if(this.transaction.db.name===db&&key&&localStorage.getItem(key)===stage){
    request.addEventListener('success',event=>{
     event.stopImmediatePropagation();
     if(stage==='pdf'){
      // Without abort, an empty write transaction could still acknowledge.
      this.transaction.onabort=null;this.transaction.oncomplete=null;
      this.transaction.abort();
     }
     window.atBoundary=true;
    });
   }
   return request;
  };
 },stage);
 await open(page,file);
 await page.waitForFunction(()=>window.atBoundary===true);
 const phase=()=>Object.entries(localStorage).find(([k])=>k.startsWith('slate-forge.restore.v1.'))?.[1];
 expect(await page.evaluate(phase)).toBe(stage);
 const peer=await context.newPage();
 await peer.goto('./help.html');
 const canAcquire=()=>peer.evaluate(()=>{
  const key=Object.keys(localStorage).find(k=>k.startsWith('slate-forge.restore.v1.'));
  if(!key)throw Error('Missing restore marker');
  return navigator.locks.request(key,{ifAvailable:true},lock=>!!lock);
 });
 expect(await canAcquire()).toBe(false);
 await page.close({runBeforeUnload:false});
 await expect.poll(canAcquire).toBe(true);
 const reopened=await context.newPage();
 await reopened.goto('./');
 await expect(reopened.locator('#document-content')).toBeAttached();
 await expect(reopened.locator('#dialog')).toContainText('Restore interrupted');
 await expect(reopened.locator('#dialog')).toContainText(stage==='pdf'?'PDF batch was saved':'OCR draft was not confirmed');
 expect(await canAcquire()).toBe(false);
 await peer.close();
 await reopened.keyboard.press('Escape');
 await expect(reopened.locator('#dialog')).not.toBeVisible();
 // Merely opening a warning is not acknowledgment.
 expect(await reopened.evaluate(phase)).toBe(stage);
 await reopened.reload();
 await expect(reopened.locator('#dialog')).toContainText('Restore interrupted');
 await reopened.locator('#acknowledgeRestore').click();
 await expect.poll(()=>reopened.evaluate(phase)).toBeUndefined();
 await enterEditor(reopened);
 await menu(reopened,'File','backup');
 const saved=readWorkspaceBackup(await fs.readFile(await download(reopened,testInfo,'zip')));
 expect(saved.workspace.docs.map(d=>d.title)).toEqual(stage==='pdf'?['Release smoke document']:['Release smoke document','Staged text']);
 expect(JSON.stringify(saved.workspace.docs[0].content)).toContain('An independent backup');
 expect(saved.pdfs).toHaveLength(1);
 expect(saved.pdfs[0].bytes).toEqual(readWorkspaceBackup(await fs.readFile(file)).pdfs[0].bytes);
 expect(saved.ocr).toBeNull();
 await reopened.close();
});

async function delayBackupRead(page,testInfo){
 await page.evaluate(()=>{
  const read=File.prototype.arrayBuffer;
  File.prototype.arrayBuffer=async function(){
   const bytes=await read.call(this);
   if(this.name==='mixed.zip')await new Promise(resolve=>{window.finishRead=resolve});
   return bytes;
  };
 });
 await open(page,await restoreFixture(testInfo));
 await page.waitForFunction(()=>!!window.finishRead);
}

test('A pending restore cannot follow End session into a new workspace',async({page},testInfo)=>{
 await start(page);await write(page);
 await delayBackupRead(page,testInfo);
 await menu(page,'File','end');
 await page.locator('#confirmEnd').click();
 await expect(page.locator('#dialog')).not.toBeVisible();
 await page.evaluate(()=>window.finishRead());
 await menu(page,'File','backup');
 const saved=readWorkspaceBackup(await fs.readFile(await download(page,testInfo,'zip')));
 expect(saved.workspace.docs).toHaveLength(1);
 expect(saved.workspace.docs[0].title).not.toBe('Staged text');
 expect(saved.pdfs).toHaveLength(0);
 expect(saved.ocr).toBeNull();
});

async function failOCRWrite(page){
 await page.evaluate(()=>{
  const put=IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put=function(value,...args){
   if(this.transaction.db.name==='slate-forge-ocr-drafts'&&value.text==='Staged OCR'){
    this.transaction.abort();return;
   }
   return put.call(this,value,...args);
  };
 });
}

test('Failed append preserves active recovery until explicit reconciliation',async({page},testInfo)=>{
 await start(page);await write(page);
 await menu(page,'File','recovery');
 await page.locator('#createRecovery').click();
 const code=await page.locator('#newRecoveryCode').inputValue();
 await page.locator('#savedRecoveryCode').check();
 await page.locator('#confirmRecovery').click();
 await expect(page.locator('#saveRecoveryNow')).toBeVisible();
 await menu(page,'File','saveNow');
 await expect(page.locator('#toast')).toContainText('Workspace saved');
 await expect(page.locator('#toast')).toBeHidden();
 const revision=await recoveryRevision(page);
 await failOCRWrite(page);
 const file=await restoreFixture(testInfo);
 await open(page,file);
 await expect(page.locator('#dialog')).toContainText('Restore incomplete');
 await expect(page.locator('#dialog')).toContainText('The previous copy was kept');
 await page.keyboard.press('Escape');
 await menu(page,'File','saveNow');
 await expect(page.locator('#toast')).toContainText('Workspace saved');
 const record=await recoveryRecord(page);
 expect(record.revision).toBe(revision);
 const {openWorkspace}=await import('../src/recovery.mjs');
 const original=await openWorkspace({...record,data:Uint8Array.from(record.data)},code);
 expect(original.docs.map(d=>d.title)).toEqual(['Release smoke document']);
 expect(JSON.stringify(original.docs[0].content)).toContain('An independent backup');
 await open(page,file);
 await expect(page.locator('#dialog')).toContainText('Restore interrupted');
 await page.locator('#acknowledgeRestore').click();
 await expect(page.locator('#docCount')).toHaveText('2');
 expect(await recoveryRevision(page)).toBe(revision);
});

test('Successful append resumes recovery with the complete merged workspace',async({page},testInfo)=>{
 await start(page);await write(page);
 await menu(page,'File','recovery');
 await page.locator('#createRecovery').click();
 const code=await page.locator('#newRecoveryCode').inputValue();
 await page.locator('#savedRecoveryCode').check();
 await page.locator('#confirmRecovery').click();
 await expect(page.locator('#saveRecoveryNow')).toBeVisible();
 await open(page,await restoreFixture(testInfo));
 await expect(page.locator('#toast')).toContainText('Complete backup restored');
 await menu(page,'File','saveNow');
 await expect(page.locator('#toast')).toContainText('Workspace saved');
 const record=await recoveryRecord(page);
 const {openWorkspace}=await import('../src/recovery.mjs');
 const payload=await openWorkspace({...record,data:Uint8Array.from(record.data)},code);
 expect(payload.docs.map(d=>d.title)).toEqual(['Release smoke document','Staged text']);
 expect(payload.__recoveryOCR.text).toBe('Staged OCR');
 expect(payload.__recoveryPDFs).toHaveLength(1);
});
