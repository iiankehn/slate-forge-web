import {test,expect} from '@playwright/test';

test('device reopen is read-only until an edit and a live owner keeps its workspace',async({page,context})=>{
 await page.addInitScript(()=>localStorage.setItem('slate-forge.onboarding.v1','1'));
 await page.goto('./');
 await page.locator('#closeBackstage').click();
 await page.locator('#document-content').fill('Reopen inventory');
 const snapshot=()=>page.evaluate(async()=>{
  const db=await new Promise(resolve=>{const r=indexedDB.open('document-studio-device');r.onsuccess=()=>resolve(r.result)});
  try{return await new Promise(resolve=>{
   const req=db.transaction('workspaces').objectStore('workspaces').getAll();
   req.onsuccess=()=>resolve(req.result.find(row=>JSON.stringify(row.state).includes('Reopen inventory'))?.revision);
  })}finally{db.close()}
 });
 await expect.poll(snapshot).toBeGreaterThan(0);
 const revision=await snapshot();
 await page.reload();
 await page.locator('#closeBackstage').click();
 await expect(page.locator('#document-content')).toHaveText('Reopen inventory');
 await expect(page.locator('#saveState')).toHaveText('Saved on this device');
 expect(await snapshot()).toBe(revision);
 await page.evaluate(()=>sessionStorage.removeItem('document-studio.session.v1'));
 await page.reload();
 await page.locator('#closeBackstage').click();
 await expect(page.locator('#document-content')).toHaveText('Reopen inventory');
 const second=await context.newPage();
 await second.goto('./');
 await second.locator('#document-content').waitFor({state:'attached'});
 await expect(second.locator('#document-content')).toHaveText('');
 expect(await snapshot()).toBe(revision);
 await second.close();
 await page.locator('#document-content').fill('Reopen inventory edited');
 await expect.poll(snapshot).toBeGreaterThan(revision);
 const beforeUnsentEdit=await snapshot();
 // Simulate a tab copy captured just before the device write, with a tied clock.
 await page.evaluate(()=>{
  const key='document-studio.session.v1',state=JSON.parse(sessionStorage.getItem(key));
  state.docs.find(doc=>doc.id===state.active).title='Retained tab title';
  sessionStorage.setItem(key,JSON.stringify(state));
 });
 await page.reload();
 await page.locator('#closeBackstage').click();
 await expect(page.locator('#title')).toHaveValue('Retained tab title');
 await expect.poll(snapshot).toBeGreaterThan(beforeUnsentEdit);
 await page.evaluate(()=>sessionStorage.removeItem('document-studio.session.v1'));
 await page.reload();
 await page.locator('#closeBackstage').click();
 await expect(page.locator('#title')).toHaveValue('Retained tab title');
});
