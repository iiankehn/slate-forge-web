import {PDFDocument,PDFName,PDFRawStream,decodePDFRawStream} from 'pdf-lib';
import {redactionBarBytes} from '../src/redaction-bar.mjs';
import {test,expect} from '@playwright/test';import fs from 'node:fs/promises';import {crc32} from 'node:zlib';import {unzipSync,strFromU8} from 'fflate';import UPNG from '@pdf-lib/upng';import {encodeScene,decodeScene} from '../src/design-model.mjs';import {exportHTMLDocument} from '../src/html-documents.mjs';
async function start(page){await page.goto('./');await expect(page.locator('#document-content')).toBeAttached();await expect(page.locator('#workspaceHome')).toBeAttached();if(await page.locator('#firstVisit').isVisible())await page.locator('[data-skip]').click();if(await page.locator('#workspaceHome').isVisible())await page.locator('#closeBackstage').click();await expect(page.locator('#workspaceHome')).toBeHidden()}
async function menu(page,action){if(action==='saveNow'){await page.locator('#document-content').press('ControlOrMeta+s');return}await page.locator('#backstageToggle').click();if(action==='export')await page.locator('[data-home-page=Print]').click();await page.locator('[data-home-action="'+action+'"]').click()}
async function open(page,file){await menu(page,'import');await page.locator('#nativeFileInput').setInputFiles(file)}
async function ready(page){await expect(page.locator('#editableCopyStatus')).toContainText('Ready.',{timeout:45000});await expect(page.locator('#editableRedactSelection')).toBeEnabled()}
async function markText(page,value){await page.locator('#editableCopyDoc .tiptap').evaluate((el,value)=>{const editor=el.editor;let from;editor.state.doc.descendants((n,pos)=>{if(n.isText&&n.text.includes(value))from=pos+n.text.indexOf(value)});if(from===undefined)throw Error('Sharing text not found');editor.commands.setTextSelection({from,to:from+value.length})},value);await page.locator('#editableRedactSelection').click();await expect(page.locator('#editableCopyStatus')).toContainText('Selected content removed')}
async function download(page,testInfo,extension){const link=page.locator('.download-link[download$=".'+extension+'"]');await expect(link).toBeVisible({timeout:45000});const pending=page.waitForEvent('download');await link.click();const d=await pending,path=testInfo.outputPath(d.suggestedFilename());await d.saveAs(path);return {path,bytes:new Uint8Array(await fs.readFile(path))}}
function pngMetadata(bytes){const body=Buffer.from('Comment\0ORIGINAL_IMAGE_PRIVATE_METADATA'),chunk=Buffer.alloc(body.length+12);chunk.writeUInt32BE(body.length);chunk.write('tEXt',4);body.copy(chunk,8);chunk.writeUInt32BE(crc32(chunk.subarray(4,-4)),chunk.length-4);return Buffer.concat([bytes.subarray(0,bytes.length-12),chunk,bytes.subarray(bytes.length-12)])}
const PNG=UPNG.default||UPNG;
function cropPixels(bytes){const array=new Uint8Array(bytes),png=PNG.decode(array.buffer),rgba=new Uint8Array(PNG.toRGBA8(png)[0]);let red=0,blue=0,green=0;for(let i=0;i<rgba.length;i+=4){if(!rgba[i+3])continue;if(rgba[i]>180&&rgba[i+1]<90&&rgba[i+2]<90)red++;if(rgba[i+2]>180&&rgba[i]<90&&rgba[i+1]<90)blue++;if(rgba[i+1]>90&&rgba[i]<90&&rgba[i+2]<90)green++}expect(red).toBe(0);expect(blue).toBe(0);expect(green).toBeGreaterThan(50);expect(Buffer.from(bytes).includes(Buffer.from('ORIGINAL_IMAGE_PRIVATE_METADATA'))).toBe(false)}
test('editable sharing downloads retain prose, tables and native canvas vectors while removing marked content and original media sources',async({page},testInfo)=>{await start(page);const originalPng=pngMetadata(await fs.readFile('test/fixtures/odt-pictures/quadrants.png')),scene=encodeScene({id:'PRIVATE_SCENE_ID',title:'PRIVATE_CANVAS_TITLE',description:'PRIVATE_CANVAS_DESCRIPTION',height:600,objects:[{id:'PRIVATE_OBJECT_ID',type:'rect',x:40,y:40,width:160,height:100,fill:'#117733',group:'PRIVATE_GROUP_ID'},{type:'ellipse',x:100,y:80,width:150,height:110,fill:'#77aa33',group:'PRIVATE_GROUP_ID'},{type:'image',x:400,y:60,width:200,height:200,src:'data:image/png;base64,'+originalPng.toString('base64'),aspectRatio:1,zoom:200,cropX:100,cropY:50},{type:'text',x:80,y:350,width:700,height:100,text:'CANVAS_PRIVATE CANVAS_KEEP',fontSize:26},{type:'text',hidden:true,text:'HIDDEN_LAYER_PRIVATE'}]}),file=testInfo.outputPath('private-source.html');await fs.writeFile(file,exportHTMLDocument('<p>PUBLIC_BEFORE PRIVATE_BODY PUBLIC_AFTER</p><table><tr><td><p>TABLE_KEEP</p></td></tr></table><div data-forge-design="'+scene+'"></div>','SOURCE_TITLE_PRIVATE',{header:'HEADER_KEEP',footer:'FOOTER_KEEP',reviewAuthor:'REVIEW_AUTHOR_PRIVATE'}));await open(page,file);await expect(page.locator('#title')).toHaveValue('SOURCE_TITLE_PRIVATE');await expect(page.locator('#document-content')).toContainText('PRIVATE_BODY');const count=await page.locator('#docCount').textContent();await menu(page,'export');await page.locator('#editableRedactExportCopy').click();await ready(page);await markText(page,'PRIVATE_BODY');await page.getByText('Review or redact all canvas objects and text',{exact:true}).click();const field=page.getByLabel('Full canvas text',{exact:true});await field.evaluate(el=>{el.focus();el.setSelectionRange(0,'CANVAS_PRIVATE'.length)});await field.locator('..').locator('..').getByRole('button',{name:'Redact selected text',exact:true}).click();await page.locator('#editableCopyReviewed').check();
 for(const format of ['docx','odt','html']){await page.locator('[data-editable-export="'+format+'"]').click();const result=await download(page,testInfo,format);let serialized,images=[];if(format==='html'){serialized=Buffer.from(result.bytes).toString('utf8');const safeScene=decodeScene(serialized.match(/data-forge-design="([^"]+)"/)[1]);expect(safeScene.objects.some(o=>o.type==='rect')).toBe(true);expect(safeScene.objects.some(o=>o.type==='text'&&o.text.includes('CANVAS_KEEP'))).toBe(true);images=safeScene.objects.filter(o=>o.type==='image').map(o=>Buffer.from(o.src.split(',')[1],'base64'));expect(serialized).toContain('<table');expect(serialized).toContain('<p')}else{const files=unzipSync(result.bytes);expect(Object.keys(files).some(name=>name.startsWith('customXml/')||name.startsWith('SlateForge/'))).toBe(false);serialized=Object.entries(files).filter(([name])=>/\.(xml|rels)$/.test(name)).map(([,bytes])=>strFromU8(bytes)).join('\n');images=Object.entries(files).filter(([name])=>/\.png$/.test(name)).map(([,bytes])=>bytes);const marker=Buffer.from(redactionBarBytes());expect(images.some(bytes=>Buffer.from(bytes).equals(marker))).toBe(true);images=images.filter(bytes=>!Buffer.from(bytes).equals(marker));if(format==='docx'){expect(serialized).toContain('<w:t');expect(serialized).toContain('<w:tbl');expect(serialized).toContain('wpg:wgp')}else{expect(serialized).toContain('<text:p');expect(serialized).toContain('<table:table');expect(serialized).toContain('<draw:ellipse')}}for(const marker of ['PRIVATE_BODY','CANVAS_PRIVATE','HIDDEN_LAYER_PRIVATE','SOURCE_TITLE_PRIVATE','PRIVATE_CANVAS_TITLE','PRIVATE_CANVAS_DESCRIPTION','PRIVATE_OBJECT_ID','PRIVATE_GROUP_ID','PRIVATE_SCENE_ID','REVIEW_AUTHOR_PRIVATE'])expect(serialized).not.toContain(marker);for(const keep of ['PUBLIC_BEFORE','PUBLIC_AFTER','TABLE_KEEP','HEADER_KEEP','FOOTER_KEEP','CANVAS_KEEP'])expect(serialized).toContain(keep);expect(images.length).toBeGreaterThan(0);images.forEach(cropPixels)}await page.locator('#closeDialog').click();await expect(page.locator('#title')).toHaveValue('SOURCE_TITLE_PRIVATE');await expect(page.locator('#document-content')).toContainText('PRIVATE_BODY');await expect(page.locator('#document-content')).toContainText('CANVAS_PRIVATE');await expect(page.locator('#docCount')).toHaveText(count);
});
test('translucent editable ODT canvas groups are explicitly refused while sanitized HTML remains editable',async({page},testInfo)=>{await start(page);const scene=encodeScene({objects:[{type:'rect',x:60,y:50,width:200,height:120,opacity:70,group:'text-group'},{type:'text',x:60,y:250,width:600,height:100,text:'PUBLIC_CANVAS',fontSize:24,group:'text-group'}]}),file=testInfo.outputPath('unsupported-group.html');await fs.writeFile(file,exportHTMLDocument('<p>PRIVATE_REMOVE PUBLIC_KEEP</p><div data-forge-design="'+scene+'"></div>','Group source',{}));await open(page,file);await menu(page,'export');await page.locator('#editableRedactExportCopy').click();await ready(page);await markText(page,'PRIVATE_REMOVE');await page.locator('#editableCopyReviewed').check();await page.locator('[data-editable-export=odt]').click();await expect(page.locator('#editableCopyStatus')).toContainText('Editable export refused:');await expect(page.locator('.download-link')).toHaveCount(0);await page.locator('[data-editable-export=html]').click();const result=await download(page,testInfo,'html'),html=Buffer.from(result.bytes).toString('utf8');expect(html).toContain('PUBLIC_KEEP');expect(html).toContain('PUBLIC_CANVAS');expect(html).not.toContain('PRIVATE_REMOVE');expect(decodeScene(html.match(/data-forge-design="([^"]+)"/)[1]).objects[1].type).toBe('text')});
test('actual LibreOffice rectangle/ellipse/line group survives native download, reopen and saved reload',async({page},testInfo)=>{await start(page);await open(page,'test/fixtures/odt-opaque-shape-groups-libreoffice-resaved.odt');await expect(page.locator('#document-content .forge-design')).toHaveCount(1);await menu(page,'export');await page.locator('#odtNativeDesigns').check();await page.locator('#odtExport').click();const native=await download(page,testInfo,'odt'),xml=strFromU8(unzipSync(native.bytes)['content.xml']);expect((xml.match(/<draw:g /g)||[]).length).toBe(2);expect(xml).toContain('<draw:ellipse');await page.locator('#closeDialog').click();await open(page,native.path);await menu(page,'saveNow');await expect(page.locator('#saveState')).toHaveText('Saved on this device');await page.reload();await expect(page.locator('#workspaceHome')).toBeAttached();if(await page.locator('#workspaceHome').isVisible())await page.locator('#closeBackstage').click();await expect(page.locator('#workspaceHome')).toBeHidden();await menu(page,'export');await page.locator('#htmlExport').click();const saved=await download(page,testInfo,'html'),scene=decodeScene(Buffer.from(saved.bytes).toString('utf8').match(/data-forge-design="([^"]+)"/)[1]);expect(scene.objects.map(o=>o.type)).toEqual(['rect','ellipse','line','rect']);expect(scene.objects[0].group).toBeTruthy();expect(scene.objects[1].group).toBe(scene.objects[0].group);expect(scene.objects[2].group).toBe(scene.objects[0].group);expect(scene.objects[3].group).toBe('')});
test('actual heterogeneous ODT groups remain native editable content after browser download and reopen',async({page},testInfo)=>{await start(page);await open(page,'test/fixtures/odt-heterogeneous-baked-groups-libreoffice-resaved.odt');await expect(page.locator('#document-content .forge-design')).toHaveCount(1);await menu(page,'export');await page.locator('#odtNativeDesigns').check();await page.locator('#odtExport').click();const native=await download(page,testInfo,'odt'),files=unzipSync(native.bytes),xml=strFromU8(files['content.xml']);expect((xml.match(/<draw:g /g)||[]).length).toBe(5);expect(xml).toContain('<draw:text-box>');expect(xml).toContain('<draw:image');expect(xml).toContain('<draw:polyline');expect(Object.keys(files).some(p=>p.startsWith('SlateForge/'))).toBe(false);await page.locator('#closeDialog').click();await open(page,native.path);await menu(page,'export');await page.locator('#htmlExport').click();const copy=await download(page,testInfo,'html'),scene=decodeScene(Buffer.from(copy.bytes).toString('utf8').match(/data-forge-design="([^"]+)"/)[1]);expect(scene.objects).toHaveLength(24);expect(scene.objects.slice(0,7).map(o=>o.type)).toEqual(['rect','ellipse','text','image','image','path','line']);for(let i=0;i<3;i++){expect(scene.objects[i*7+2].text).toBe('Group '+String.fromCharCode(65+i)+' editable text');expect(scene.objects.slice(i*7,i*7+7).every(o=>o.group===scene.objects[i*7].group&&o.group)).toBe(true)}expect(scene.objects[23].group).toBe('');expect(scene.objects[16].rotation).toBeCloseTo(6.9,1)});

const selectionSecret='PRIVATE_SENTINEL_413';
const keepLine='Keep this line [REDACTED]';
async function selectSecondLine(editor){
 await editor.evaluate(el=>{
  const editor=el.editor;
  const start=editor.state.doc.child(0).nodeSize+1;
  editor.view.focus();
  editor.commands.setTextSelection({from:start,to:start+editor.state.doc.child(1).textContent.length});
 });
 await expect.poll(()=>editor.evaluate(el=>el.editor.state.doc.textBetween(el.editor.state.selection.from,el.editor.state.selection.to))).toBe(selectionSecret);
}
async function seedRedactionDocument(page){
 await start(page);
 const editor=page.locator('#document-content');
 // The source contains the same sentinel in its title and link metadata.
 await page.locator('#title').fill(selectionSecret);
 await editor.evaluate((el,secret)=>{
  el.editor.commands.setContent({type:'doc',content:[
   {type:'paragraph',content:[{type:'text',text:'Keep this line [REDACTED]',marks:[{type:'link',attrs:{href:'https://example.com/'+secret}}]}]},
   {type:'paragraph',content:[{type:'text',text:secret}]},
  ]});
  el.editor.commands.setTextSelection(1);
 },selectionSecret);
 await menu(page,'saveNow');
 await expect(page.locator('#toast')).toContainText('Workspace saved');
 await page.getByRole('tab',{name:'Review',exact:true}).click();
 return editor;
}
async function savedRedactionRecords(page){
 return await page.evaluate(()=>new Promise((resolve,reject)=>{
  const request=indexedDB.open('document-studio-device',1);
  request.onerror=()=>reject(request.error);
  request.onsuccess=()=>{
   const db=request.result;
   const read=db.transaction('workspaces').objectStore('workspaces').getAll();
   read.onsuccess=()=>{db.close();resolve(read.result.flatMap(record=>record.state?.docs??[]))};
   read.onerror=()=>{db.close();reject(read.error)};
  };
 }));
}

test('One Redact text activation saves and opens an editable redacted document without downloading',async({page},testInfo)=>{
 const editor=await seedRedactionDocument(page);
 const button=page.locator('[data-menu-action=redactSelection]');
 const dialog=page.locator('#dialog');
 const downloads=[];
 page.on('download',file=>downloads.push(file.suggestedFilename()));

 await button.click();
 await ready(page);
 await expect(page.locator('[data-editable-export=html]')).toBeDisabled();
 await page.locator('#closeDialog').click();

 await selectSecondLine(editor);
 if(testInfo.project.use.hasTouch)await button.tap();
 else await button.click();
 await expect(page.locator('#title')).toHaveValue('Redacted document');
 await expect(page.locator('#toast')).toContainText('The original is unchanged');
 await expect(dialog).toBeHidden();
 await expect(editor.locator('p')).toHaveText([keepLine,'']);
 await expect(editor).toHaveAttribute('contenteditable','true');
 await expect(editor.locator('a')).toHaveCount(0);
 const marker=editor.getByRole('img',{name:'Redacted',exact:true});
 await expect(marker).toHaveCount(1);
 await expect(marker).toHaveCSS('width','36px');
 await expect(marker).toHaveCSS('height','12px');
 await expect(marker).toHaveJSProperty('naturalWidth',36);
 await marker.screenshot({path:testInfo.outputPath('redaction-light.png')});
 await page.locator('#backstageToggle').click();
 await page.locator('[data-home-page=Settings]').click();
 await page.locator('#uiTheme').selectOption('midnight');
 await page.locator('#darkPageView').check();
 await expect(page.locator('body')).toHaveAttribute('data-dark-page','true');
 await page.locator('#closeBackstage').click();
 await expect(marker).toBeVisible();
 await marker.screenshot({path:testInfo.outputPath('redaction-midnight.png')});
 const records=await savedRedactionRecords(page);
 const copy=records.find(record=>record.title==='Redacted document');
 const original=records.find(record=>record.title===selectionSecret);
 expect(copy).toBeTruthy();
 expect(JSON.stringify(copy)).not.toContain(selectionSecret);
 expect(copy.history).toEqual([]);
 expect(copy.content.content[1].content).toEqual([{type:'redactionBar'}]);
 expect(JSON.stringify(original.history)).toContain(selectionSecret);
 expect(JSON.stringify(original.content)).toContain(selectionSecret);
 expect(downloads).toEqual([]);

 await editor.press('ControlOrMeta+z');
 await expect(editor.locator('p')).toHaveText([keepLine,'']);
 await page.evaluate(()=>sessionStorage.removeItem('document-studio.session.v1'));
 await page.reload();
 await expect(page.locator('#workspaceHome')).toBeAttached();
 if(await page.locator('#workspaceHome').isVisible())await page.locator('#closeBackstage').click();
 await expect(page.locator('#title')).toHaveValue('Redacted document');
 await expect(editor.locator('p')).toHaveText([keepLine,'']);
 expect(downloads).toEqual([]);
 await expect(marker).toBeVisible();

 await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
  writeText:async text=>{window.redactionTestClipboard=text},
 }}));
 await editor.evaluate(el=>{el.editor.view.focus();el.editor.commands.selectAll()});
 await page.getByRole('tab',{name:'Home',exact:true}).click();
 await page.locator('[data-menu-action="clipboard:copy"]').click();
 await expect.poll(()=>page.evaluate(()=>window.redactionTestClipboard)).toBe(keepLine+'\nRedacted');

 await page.locator('#backstageToggle').click();
 await page.locator('[data-home-page=Print]').click();
 await page.locator('[data-home-action=pagePreview]').click();
 const preview=page.locator('#previewPages').getByRole('img',{name:'Redacted',exact:true});
 await expect(preview).toBeVisible();
 await page.evaluate(()=>{window.print=()=>{}});
 await page.locator('#printMeasuredPages').click();
 const printBar=page.locator('#printPages img.forge-redaction-bar');
 await expect(printBar).toHaveAttribute('src',await marker.getAttribute('src'));
 if(testInfo.project.name==='desktop-chromium'){
  const pdf=await PDFDocument.load(await page.pdf({printBackground:false}));
  const images=pdf.context.enumerateIndirectObjects().map(([,obj])=>obj).filter(obj=>
   obj instanceof PDFRawStream&&obj.dict.get(PDFName.of('Subtype'))?.toString()==='/Image'&&
   obj.dict.get(PDFName.of('Width'))?.toString()==='36'&&obj.dict.get(PDFName.of('Height'))?.toString()==='12');
  expect(images.length).toBeGreaterThan(0);
  const pixels=decodePDFRawStream(images[0]).decode();
  expect(pixels.some(value=>value===0)).toBe(true);
 }
 await page.locator('#closeDialog').click();

 const exported=[];
 for(const format of ['html','docx','odt']){
  await menu(page,'export');
  await page.locator('#'+format+'Export').click();
  const {bytes,path}=await download(page,testInfo,format);
  const parts=format==='html'?{'html':bytes}:unzipSync(bytes);
  for(const part of Object.values(parts))expect(Buffer.from(part).includes(selectionSecret)).toBe(false);
  const body=strFromU8(parts[format==='docx'?'word/document.xml':format==='odt'?'content.xml':'html']);
  const png=Buffer.from(redactionBarBytes());
  if(format==='html')expect(body).toContain('src="data:image/png;base64,'+png.toString('base64')+'"');
  else expect(Object.entries(parts).some(([name,bytes])=>/\.png$/.test(name)&&Buffer.from(bytes).equals(png))).toBe(true);
  expect(body).toContain(format==='docx'?'descr="Redacted"':format==='odt'?'<svg:desc>Redacted</svg:desc>':'alt="Redacted"');
  expect(body).toContain('[REDACTED]'); // The original literal remains ordinary text.
  exported.push(path);
  await page.locator('#closeDialog').click();
 }
 for(const path of exported){
  // All copies have identical visible text. Wait for this import to replace
  // the previous editor before checking the marker or reopening the source.
  const count=Number(await page.locator('#docCount').textContent());
  const previous=await editor.elementHandle();
  await open(page,path);
  await expect(page.locator('#docCount')).toHaveText(String(count+1));
  await previous.waitForElementState('hidden');
  await previous.dispose();
  await expect(editor.locator('p')).toHaveText([keepLine,'']);
  await expect(marker).toBeVisible();
 }
 await page.locator('#backstageToggle').click();
 await page.locator('[data-home-page=Documents]').click();
 await page.locator('#documents .doc').filter({hasText:selectionSecret}).click();
 await expect(editor.locator('p')).toHaveText([keepLine,selectionSecret]);
});

test('Keyboard redaction reports an unsuccessful device commit and succeeds on retry',async({page})=>{
 const editor=await seedRedactionDocument(page);
 await page.evaluate(()=>{
  const put=IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put=function(value,...args){
   if(window.rejectRedactionWrite && value?.state?.docs?.some(record=>record.title==='Redacted document'))throw new DOMException('Test quota','QuotaExceededError');
   return put.call(this,value,...args);
  };
  window.rejectRedactionWrite=true;
 });
 const button=page.locator('[data-menu-action=redactSelection]');
 await selectSecondLine(editor);
 await button.press('Enter');
 await expect(page.locator('#toast')).toContainText('No redacted copy was saved');
 await expect(page.locator('#title')).toHaveValue(selectionSecret);
 await expect(editor.locator('p')).toHaveText([keepLine,selectionSecret]);
 expect((await savedRedactionRecords(page)).map(record=>record.title)).toEqual([selectionSecret]);
 await page.evaluate(()=>{window.rejectRedactionWrite=false});
 await selectSecondLine(editor);
 await button.press('Enter');
 await expect(page.locator('#title')).toHaveValue('Redacted document');
 await expect(editor.locator('p')).toHaveText([keepLine,'']);
 await expect(editor.getByRole('img',{name:'Redacted',exact:true})).toBeVisible();
});
