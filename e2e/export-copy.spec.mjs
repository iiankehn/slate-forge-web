import {test,expect} from '@playwright/test';
test('File opens a dropped document and Save a copy as only writes after a fresh selection',async({page})=>{
 await page.addInitScript(()=>{
  localStorage.setItem('slate-forge.onboarding.v1','1');
  window.filesWritten=[];
  window.showSaveFilePicker=async options=>{
   if(!window.acceptPicker)throw new DOMException('Canceled','AbortError');
   return {createWritable:async()=>({
    async write(value){this.value=await value.text()},
    async close(){window.filesWritten.push([options.suggestedName,this.value])}
   })};
  };
 });
 await page.goto('./');
 await page.locator('[data-home-action=import]').first().click();
 const file=page.locator('#nativeFileInput');
 await expect(file).toHaveAccessibleName(/PDF 40 MB/);
 await file.evaluate(el=>{
  const dataTransfer=new DataTransfer();
  dataTransfer.items.add(new File(['Dropped manuscript'],'Draft.txt',{type:'text/plain'}));
  el.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer}));
 });
 await expect(page.locator('#document-content')).toHaveText('Dropped manuscript');
 await page.locator('#backstageToggle').click();
 await page.locator('[data-home-page=Print]').click();
 await page.locator('[data-home-action=export]').click();
 await page.locator('#txtExport').click();
 const copy=page.getByRole('button',{name:'Save a copy as…'});
 await copy.click();
 await expect(page.locator('#downloadResult')).toContainText('Save canceled');
 expect(await page.evaluate(()=>window.filesWritten)).toEqual([]);
 await page.evaluate(()=>window.acceptPicker=true);
 await copy.click();
 await expect(page.locator('#downloadResult')).toContainText('Exported copy saved');
 expect(await page.evaluate(()=>window.filesWritten)).toEqual([[expect.stringMatching(/\.txt$/),expect.stringContaining('Dropped manuscript')]]);
 await expect(page.locator('.download-link')).toBeVisible();
});

test('OS launch enters the editor and File opens DOCX and PDF across resize',async({page})=>{
 await page.addInitScript(()=>{
  localStorage.setItem('slate-forge.onboarding.v1','1');
  Object.defineProperty(window,'launchQueue',{configurable:true,value:{setConsumer(fn){window.dispatchLaunch=fn}}});
 });
 await page.goto('./');
 await page.waitForFunction(()=>typeof window.dispatchLaunch==='function');
 await page.evaluate(()=>window.dispatchLaunch({files:[{getFile:async()=>new File(['Synthetic handoff'],'Opening.txt',{type:'text/plain'})}]}));
 const doc=page.locator('#document-content');
 await expect(doc).toHaveText('Synthetic handoff');
 await doc.press('ControlOrMeta+End');
 await page.keyboard.type(' sample');
 await expect(doc).toContainText('sample');
 await doc.press('ControlOrMeta+z');
 await expect(doc).toHaveText('Synthetic handoff');
 await page.setViewportSize({width:430,height:740});
 const open=async data=>{
  await page.locator('#backstageToggle').click();
  await page.locator('[data-home-action=import]').first().click();
  await page.locator('#nativeFileInput').setInputFiles(data);
 };
 const {Document,Packer,Paragraph}=await import('docx');
 const buffer=await Packer.toBuffer(new Document({sections:[{children:[new Paragraph('Everyday letter')]}]}));
 await open({name:'Letter.docx',buffer,mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
 await expect(doc).toHaveText('Everyday letter');
 await page.setViewportSize({width:880,height:770});
 const {PDFDocument}=await import('pdf-lib');
 const pdf=await PDFDocument.create();
 pdf.addPage([350,450]).drawText('Page one',{x:15,y:380});
 await open({name:'Sample.pdf',buffer:Buffer.from(await pdf.save()),mimeType:'application/pdf'});
 await expect(page.locator('#pdfPage canvas')).toBeVisible();
 await page.locator('#closeDialog').click();
 await expect(doc).toHaveText('Everyday letter');
});
