// Run only with a disposable localhost fixture. Use the authenticated private editor.
import {expect} from '@playwright/test';
import assert from 'node:assert/strict';

export async function clearFixture(page,name){
 assert.equal(new URL(page.url()).hostname,'localhost');
 const doc=page.locator('#document-content');
 const before=await doc.innerText();
 assert(before.trim());
 await page.locator('#backstageToggle').click();
 await page.locator('[data-home-page=Settings]').click();
 await page.locator('#settingsRibbonMode').selectOption('expanded');
 await page.getByText('Reset settings',{exact:true}).click();
 await page.locator('[data-reset-settings]').click();
 await expect(page.locator('#settingsRibbonMode')).toHaveValue('essentials');
 await expect(doc).toHaveText(before);
 const picker=page.locator('#settingsCategory');
 if(await picker.isVisible())await picker.selectOption('deviceStorage');
 else await page.locator('[data-setting=deviceStorage]').click();
 await page.getByText('Clear my data',{exact:true}).click();
 const clear=page.getByRole('button',{name:'Clear private Server library'});
 await clear.click();
 await expect(page.getByText('Type the confirmation exactly.')).toBeVisible();
 await expect(doc).toHaveText(before);
 await page.getByLabel('Type CLEAR '+name+' to confirm').fill('CLEAR '+name);
 await clear.click();
 await expect(page.locator('#status')).toHaveText('Private Server library cleared.');
 await page.locator('#privateDoc').click();
 await expect(doc).toHaveText('');
 await expect(page.locator('#documents .doc')).toHaveCount(1);
 await doc.fill('New library after reset');
 await expect(page.locator('#saveState')).toContainText('revision 3');
}

// Use a disposable, full private library with a home document already saved.
export async function checkTextImport(page,account){
 assert.equal(new URL(page.url()).hostname,'localhost');
 const open=async()=>{
  await page.locator('#backstageToggle').click();
  await page.locator('[data-home-action=import]').first().click();
  await page.locator('#nativeFileInput').setInputFiles({
   name:'Notes.txt',mimeType:'text/plain',buffer:Buffer.from('First\rSecond\r\nThird\nFourth')
  });
 };
 await expect(page.locator('#docCount')).toHaveText('200');
 await open();
 await expect(page.locator('#toast')).toContainText('holds up to 200');
 await expect(page.locator('#docCount')).toHaveText('200');
 await clearFixture(page,account);
 await open();
 const check=async()=>{
  await expect(page.locator('#title')).toHaveValue('Notes');
  await expect(page.locator('#document-content p')).toHaveText(['First','Second','Third','Fourth']);
  await expect(page.locator('#docCount')).toHaveText('2');
 };
 await check();
 await expect(page.locator('#saveState')).toContainText(/revision [4-9]/);
 await page.reload();
 await check();
}
