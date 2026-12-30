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
