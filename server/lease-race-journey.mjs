// Use the disposable localhost fixture from the operator acceptance pass.
import {chromium,expect} from '@playwright/test';
import {TOTP} from 'otpauth';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const root=process.env.FORGE_FIXTURE, origin=process.env.ORIGIN;
assert.equal(new URL(origin).hostname,'localhost');
const {writer}=JSON.parse(readFileSync(root+'/synthetic.json','utf8'));
const browser=await chromium.launch({env:{...process.env,HOME:root+'/profile'}});
try{
 const page=await browser.newPage();
 await page.goto(origin);
 await page.locator('#authTitle').waitFor();
 if(await page.locator('#usePassword').isVisible())await page.locator('#usePassword').click();
 await page.getByLabel('Account',{exact:true}).fill(writer.name);
 await page.getByLabel('Password',{exact:true}).fill(writer.password);
 await page.getByRole('button',{name:'Continue',exact:true}).click();
 await page.getByRole('textbox',{name:'Authenticator code',exact:true}).fill(new TOTP({secret:writer.secret}).generate());
 await page.getByRole('button',{name:'Sign in',exact:true}).click();
 const editor=page.locator('#document-content'),status=page.locator('#saveState');
 await expect(editor).toHaveText('Private record already saved on the earlier preview.');
 await expect(status).toContainText('revision 1');
 let release,observe;
 const held=new Promise(resolve=>{release=resolve});
 const ready=new Promise(resolve=>{observe=resolve});
 await page.route('**/api/renew',async route=>{observe();await held;await route.continue()},{times:1});
 const oldResponse=page.waitForResponse(r=>r.url().endsWith('/api/renew'));
 await page.context().setOffline(true);
 await page.context().setOffline(false);
 await ready;
 try{
  await editor.fill('Saved while the earlier lease check was in flight.');
  await expect(status).toContainText('revision 2');
 }finally{release()}
 assert.equal((await oldResponse).status(),409);
 await editor.fill('The same editor can save again after that late response.');
 await expect(status).toContainText('revision 3');
 await page.context().setOffline(true);
 await editor.fill('Latest draft also survives reload.');
 await expect(status).toContainText('Private draft saved');
 await page.context().setOffline(false);
 await page.reload();
 await expect(editor).toHaveText('Latest draft also survives reload.');
 await expect(status).toContainText('revision 4');
 await page.locator('#connectionStatus').click();
 await expect(page.locator('#home')).toBeVisible();
 console.log('Late lease check returned 409, subsequent save and offline draft recovery passed.');
}finally{await browser.close()}
