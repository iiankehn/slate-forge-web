import {test,expect} from '@playwright/test';
import {Document,Packer,Paragraph,TextRun} from 'docx';

const key='document-studio.session.v1';
const fixture={name:'Notes.txt',mimeType:'text/plain',buffer:Buffer.from('First\rSecond\r\nThird\nFourth')};

async function choose(page,file){
 await page.locator('#backstageToggle').click();
 await page.locator('[data-home-action=import]').first().click();
 await page.locator('#nativeFileInput').setInputFiles(file);
}
test.beforeEach(async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('slate-forge.onboarding.v1','1'));
 await page.goto('./');
 await page.locator('#closeBackstage').click();
 await expect(page.locator('#saveState')).toHaveText('Saved on this device');
});

test('File preserves mixed line endings as separate paragraphs and suggests one text extension',async({page})=>{
 await choose(page,fixture);
 await expect(page.locator('#document-content p')).toHaveText(['First','Second','Third','Fourth']);
 await page.locator('#backstageToggle').click();
 await page.locator('[data-home-page=Print]').click();
 await page.locator('[data-home-action=export]').click();
 await page.locator('#txtExport').click();
 await expect(page.locator('#downloadResult a')).toHaveAttribute('download','Notes.txt');
});

test('File cannot announce an import that the full library rejected',async({page})=>{
 await page.evaluate(key=>{
  const state=JSON.parse(sessionStorage.getItem(key));
  state.docs=Array.from({length:200},(_,i)=>({...state.docs[0],id:'doc'+i,title:'Original '+i}));
  state.active='doc0';state.modifiedAt+=1000;
  sessionStorage.setItem(key,JSON.stringify(state));
 },key);
 await page.reload();
 await page.locator('#closeBackstage').click();
 await expect(page.locator('#docCount')).toHaveText('200');
 await choose(page,fixture);
 await expect(page.locator('#toast')).toContainText('holds up to 200',{timeout:3000});
 await expect(page.locator('#title')).toHaveValue('Original 0');
 await expect(page.locator('#docCount')).toHaveText('200');
});

test('DOCX letter survives File export to ODT and Word, reopen and saved reload',async({page})=>{
 const doc=page.locator('#document-content');
 const letter=await Packer.toBuffer(new Document({sections:[{children:[
  new Paragraph({children:[new TextRun({text:'Weekly update',bold:true})]}),
  new Paragraph('Café — 10:30'),new Paragraph('Thanks, Sam')
 ]}]}));
 await choose(page,{name:'Report.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer:letter});
 const verify=async()=>{
  await expect(doc.locator('p')).toHaveText(['Weekly update','Café — 10:30','Thanks, Sam']);
  await expect(doc.locator('strong')).toHaveText('Weekly update');
 };
 await verify();
 for(const format of ['odt','docx']){
  await page.locator('#backstageToggle').click();
  await page.locator('[data-home-page=Print]').click();
  await page.locator('[data-home-action=export]').click();
  await page.locator('#'+format+'Export').click();
  const link=page.locator('#downloadResult a');
  await expect(link).toHaveAttribute('download','Report.'+format);
  const pending=page.waitForEvent('download');
  await link.click();
  const download=await pending;
  const chunks=[];
  for await(const chunk of await download.createReadStream())chunks.push(chunk);
  await page.locator('#closeDialog').click();
  await choose(page,{name:download.suggestedFilename(),mimeType:'application/octet-stream',buffer:Buffer.concat(chunks)});
  await expect(page.locator('#docCount')).toHaveText(format==='odt'?'3':'4');
  await verify();
 }
 await expect(page.locator('#saveState')).toHaveText('Saved on this device');
 await page.reload();
 await page.locator('#closeBackstage').click();
 await verify();
});
