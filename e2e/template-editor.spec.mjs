import {test,expect} from '@playwright/test';

async function workspace(page){
 return page.evaluate(async()=>{
  const id=JSON.parse(sessionStorage.getItem('document-studio.session.v1')).id;
  return new Promise((resolve,reject)=>{
   const open=indexedDB.open('document-studio-device');
   open.onsuccess=()=>{
    const db=open.result,request=db.transaction('workspaces').objectStore('workspaces').get(id);
    request.onsuccess=()=>{resolve(request.result.state);db.close()};
    request.onerror=()=>reject(request.error);
   };
  });
 });
}
test('File edits only the selected saved template and keeps earlier documents intact',async({page})=>{
 await page.goto('./');
 await expect(page.locator('#document-content')).toBeAttached();
 if(await page.locator('#firstVisit').isVisible())await page.locator('[data-skip]').click();
 const home=page.locator('#workspaceHome'),file=page.locator('#backstageToggle');
 if(await home.isVisible())await page.locator('#closeBackstage').click();
 const doc=page.locator('#document-content'),draft=page.getByRole('textbox',{name:'Template content'});
 async function replaceDraft(before,after){
  await expect(draft).toBeFocused();
  await expect(draft).toHaveText(before);
  await draft.press('Control+a');
  await expect.poll(()=>page.evaluate(()=>getSelection().toString().trim())).toBe(before);
  await page.keyboard.insertText(after);
  await expect(draft).toHaveText(after);
 }
 const edit=home.getByRole('button',{name:'Edit template Work letter',exact:true});
 const use=page.locator('#homeSavedTemplates .saved-template-use').first();
 await doc.fill('Original');
 await file.click();
 await expect(home.locator('[data-built-in-templates]')).not.toContainText('Edit template');
 await page.locator('[data-save-template]').click();
 await page.locator('#templateName').fill('Work letter');
 await page.locator('#templateName').press('Enter');
 await expect(page.locator('#savedTemplates .saved-template-row')).toHaveCount(1);
 await page.locator('#closeDialog').click();
 await file.click();await use.click();
 await expect(doc).toHaveText('Original');
 await expect(page.locator('#saveState')).toHaveText('Saved on this device');
 await file.click();await edit.press('Enter');
 await expect(draft).toBeFocused();
 const before=await workspace(page);
 await replaceDraft('Original','Revision');
 await draft.press('Control+a');await expect.poll(()=>page.evaluate(()=>getSelection().toString().trim())).toBe('Revision');await page.locator('.template-editor').getByRole('button',{name:'Bold',exact:true}).click();
 await draft.press('Control+s');
 await expect(draft).toHaveCount(0);
 const revised=await workspace(page);
 expect(JSON.stringify(revised.docs)).toBe(JSON.stringify(before.docs));
 expect(revised.templates).toHaveLength(1);
 expect(revised.templates[0].layout).toEqual(before.templates[0].layout);
 expect(JSON.stringify(revised.templates[0].content)).toContain('"bold"');
 await edit.click();await expect(draft).toHaveText('Revision');
 await replaceDraft('Revision','Variant');
 await page.getByRole('button',{name:'Save as new template'}).click();
 await page.getByLabel('New template name').fill('Other letter');
 await page.getByLabel('New template name').press('Enter');
 await expect(draft).toHaveCount(0);
 const copied=await workspace(page);
 expect(copied.templates[0]).toEqual(revised.templates[0]);
 expect(JSON.stringify(copied.docs)).toBe(JSON.stringify(before.docs));
 await page.reload();await expect(doc).toBeAttached();
 if(!await home.isVisible())await file.click();
 await home.getByRole('button',{name:'Edit template Other letter'}).click();
 await expect(draft).toHaveText('Variant');
 await draft.press('Escape');await expect(draft).toHaveCount(0);
 await edit.click();await replaceDraft('Revision','Failed revision');
 await page.evaluate(()=>{
  const put=IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put=function(...args){
   if(this.name==='workspaces'&&JSON.stringify(args[0].state.templates).includes('Failed revision')){
    IDBObjectStore.prototype.put=put;throw new DOMException('Full','QuotaExceededError');
   }
   return put.apply(this,args);
  };
 });
 await page.getByRole('button',{name:'Save changes',exact:true}).click();
 await expect(page.locator('.template-editor [role=status]')).toContainText('Template not saved');
 await expect(draft).toHaveText('Failed revision');
 expect((await workspace(page)).templates).toEqual(copied.templates);
 page.once('dialog',dialog=>dialog.accept());
 await draft.press('Escape');await expect(draft).toHaveCount(0);
 await use.click();await expect(doc).toHaveText('Revision');
 await expect(doc.locator('strong')).toHaveText('Revision');
});
