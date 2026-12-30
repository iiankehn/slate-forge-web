import {test,expect} from '@playwright/test';
test('Reset settings, recovery deletion and ordinary workspace removal are separate',async({page})=>{
 await page.addInitScript(()=>{
  if(localStorage.getItem('slate-forge.onboarding.v1'))return;
  localStorage.setItem('slate-forge.onboarding.v1','1');
  localStorage.setItem('slate-forge.editor-zoom',JSON.stringify({mode:'manual',percent:125}));
  localStorage.setItem('slate-forge.ribbon-preferences',JSON.stringify({compact:true,collapsed:true}));
 });
 await page.goto('./');
 const button=name=>page.getByRole('button',{name,exact:true});
 const category=async id=>{
  const picker=page.locator('#settingsCategory');
  if(await picker.isVisible())await picker.selectOption(id);
  else await page.locator('[data-setting="'+id+'"]').click();
 };
 await page.locator('#closeBackstage').click();
 await page.locator('#document-content').fill('Synthetic personal draft');
 await page.locator('#backstageToggle').click();
 await page.locator('[data-home-page=Settings]').click();
 await page.locator('#settingsRibbonMode').selectOption('expanded');
 await page.locator('#uiTheme').selectOption('dark');
 await page.getByText('Reset settings',{exact:true}).click();
 await button('Restore default settings').click();
 await expect(page.locator('#zoomLabel')).toHaveText('100%');
 await expect(page.locator('.ribbon-compact,.ribbon-collapsed')).toHaveCount(0);
 await expect(page.locator('#uiTheme')).toHaveValue('system');
 await expect(page.locator('#settingsRibbonMode')).toHaveValue('essentials');
 await expect(page.locator('#document-content')).toHaveText('Synthetic personal draft');
 await category('recovery');
 await page.locator('#createRecovery').click();
 const code=await page.locator('#newRecoveryCode').inputValue();
 await page.locator('#savedRecoveryCode').check();
 await page.locator('#confirmRecovery').click();
 await expect(page.locator('#saveRecoveryNow')).toBeVisible();
 await category('deviceStorage');
 await page.getByText('Clear my data',{exact:true}).click();
 await page.locator('[data-confirm-code]').check();
 await page.locator('[data-remove-code]').fill('incorrect');
 await page.locator('[data-clear-code]').click();
 await expect(page.getByText(/Enter the complete recovery code/)).toBeVisible();
 await page.locator('[data-remove-code]').fill(code);
 await page.locator('[data-clear-code]').click();
 await expect(page.getByText(/Encrypted copy removed/)).toBeVisible();
 await page.locator('[data-clear-local]').click();
 await expect(page.getByText('Type CLEAR first.')).toBeVisible();
 await expect(page.locator('#document-content')).toHaveText('Synthetic personal draft');
 await page.locator('[data-confirm-local]').fill('CLEAR');
 await page.locator('[data-clear-local]').click();
 await expect(page.locator('#document-content')).toHaveText('');
 await page.reload();
 await expect(page.locator('#document-content')).toHaveText('');
 expect(await page.evaluate(async()=>{
  for(const name of ['document-studio-device','document-studio-recovery']){
   const db=await new Promise(resolve=>{const r=indexedDB.open(name);r.onsuccess=()=>resolve(r.result)});
   const rows=await new Promise(resolve=>{const r=db.transaction('workspaces').objectStore('workspaces').getAll();r.onsuccess=()=>resolve(r.result)});
   db.close();
   if(rows.some(row=>row.data||JSON.stringify(row.state??'').includes('Synthetic personal draft')))return false;
  }
  return true;
 })).toBe(true);
});
