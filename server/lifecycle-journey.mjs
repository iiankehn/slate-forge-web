// Run against a fresh localhost HTTPS Compose installation. Supply the
// steward invitation on stdin and trust the fixture CA in Chromium.
import {chromium,expect} from '@playwright/test';
import {TOTP} from 'otpauth';
import {randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const origin=process.env.ORIGIN;
assert.equal(new URL(origin).hostname,'localhost');
const seed=readFileSync(0,'utf8').trim().split(/\s+/).at(-1);
const chrome=await chromium.launch();
const doc=page=>page.locator('#document-content');
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const feedback=page=>page.locator('[data-server-feedback]');
const panel=page=>page.locator('#workspaceHome [data-home-view=ManageServer]');

async function enroll(page,name,invite){
 await page.goto(origin);
 assert(await page.evaluate(()=>isSecureContext));
 const password=randomBytes(24).toString('hex');
 const credentials=async()=>{
  await page.getByLabel('Account',{exact:true}).fill(name);
  await page.getByLabel('Password',{exact:true}).fill(password);
 };
 await page.getByRole('button',{name:'Set up account'}).click();
 if(await page.locator('#setupPassword').isVisible())await page.locator('#setupPassword').click();
 await page.getByLabel('Account',{exact:true}).fill(name);
 await page.getByLabel('New password',{exact:true}).fill(password);
 await page.locator('[name=invite]').fill(invite);
 await button(page,'Set up MFA').click();
 await page.locator('#secret').waitFor();
 const otp=new TOTP({secret:await page.locator('#secret').textContent()});
 await page.getByLabel('Saved code').fill((await page.locator('#codes').textContent()).split('\n')[0]);
 await page.getByLabel('New authenticator code').fill(otp.generate({timestamp:Date.now()-30000}));
 await button(page,'Confirm MFA').click();
 await credentials();
 await page.getByRole('button',{name:'Continue',exact:true}).click();
 await page.getByRole('textbox',{name:'Authenticator code',exact:true}).fill(otp.generate());
 await button(page,'Sign in').click();
 await expect(doc(page)).toBeVisible();
 return async()=>{
  if(await page.locator('#usePassword').isVisible())await page.locator('#usePassword').click();
  await credentials();
  // The verifier accepts the next authenticator window. Use it here to
  // ensure the synthetic re-login does not repeat the first sign-in code.
  await page.getByRole('button',{name:'Continue',exact:true}).click();
  await page.getByRole('textbox',{name:'Authenticator code',exact:true}).fill(otp.generate({timestamp:Date.now()+30000}));
  await button(page,'Sign in').click();
  await expect(doc(page)).toBeVisible();
 };
}
async function management(page){
 await page.locator('#backstageToggle').click();
 await button(page,'Manage Server').click();
 await expect(panel(page).getByRole('heading',{name:'People and permissions'})).toBeVisible();
}
try{
 const admin=await chrome.newPage();
 await enroll(admin,'steward',seed);
 await doc(admin).fill('Steward manuscript stays open.');
 await expect(admin.locator('#saveState')).toContainText('revision 1');
 await management(admin);
 await admin.getByLabel('Writer account').fill('sample-writer');
 const studio=admin.getByRole('checkbox',{name:'Grant access to shared Studio documents'});
 await expect(studio).toBeChecked();
 await studio.uncheck();
 await button(admin,'Invite writer').click();
 const token=admin.locator('#invitation');
 await expect(token).toHaveText(/^[a-zA-Z0-9_-]+$/);
 const original=await token.textContent();
 await button(admin,'Revoke invitation for sample-writer').click();
 await button(admin,'Confirm invitation revocation').click();
 await expect(feedback(admin)).toContainText('Invitation revoked.');
 await expect(token).toBeHidden();
 await expect(button(admin,'Issue new invitation for sample-writer')).toBeVisible();
 const writer=await chrome.newPage();
 await writer.goto(origin);
 await writer.getByRole('button',{name:'Set up account'}).click();
 if(await writer.locator('#setupPassword').isVisible())await writer.locator('#setupPassword').click();
 await writer.getByLabel('Account',{exact:true}).fill('sample-writer');
 await writer.getByLabel('New password',{exact:true}).fill(randomBytes(24).toString('hex'));
 await writer.locator('[name=invite]').fill(original);
 await button(writer,'Set up MFA').click();
 await expect(writer.locator('#status')).toHaveText('Access denied');
 await button(admin,'Issue new invitation for sample-writer').click();
 await expect(token).toBeVisible();
 await expect(token).not.toHaveText(original);
 const signInAgain=await enroll(writer,'sample-writer',await token.textContent());
 await doc(writer).fill('Saved writer manuscript.');
 await expect(writer.locator('#saveState')).toContainText('revision 1');
 await writer.locator('#backstageToggle').click();
 await expect(button(writer,'Manage Server')).toHaveCount(0);
 await expect(button(writer,'Studio documents')).toHaveCount(0);
 await button(admin,'Grant Studio access for sample-writer').click();
 await expect(feedback(admin)).toHaveText('Studio access granted.');
 await writer.locator('#closeBackstage').click();
 const denied=await writer.evaluate(async()=> (await fetch('/api/setWriterSuspended',{
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'sample-writer',suspended:true})
 })).status);
 assert.equal(denied,403);
 await button(admin,'Refresh people').click();
 await button(admin,'Suspend writer for sample-writer').click();
 await button(admin,'Cancel').click();
 await expect(button(admin,'Suspend writer for sample-writer')).toBeFocused();
 await expect(doc(writer)).toBeEditable();
 await writer.context().setOffline(true);
 await doc(writer).fill('Unsent writer manuscript.');
 await expect(writer.locator('#saveState')).toContainText('Private draft saved');
 await button(admin,'Suspend writer for sample-writer').click();
 await button(admin,'Confirm writer suspension').click();
 await expect(feedback(admin)).toHaveText('Writer suspended.');
 await writer.context().setOffline(false);
 const ended=await writer.evaluate(async()=> (await fetch('/api/home',{
  method:'POST',headers:{'Content-Type':'application/json'},body:'{}'
 })).status);
 assert.equal(ended,401);
 await writer.goto(origin);
 await expect(writer.getByRole('heading',{name:'Sign in'})).toBeVisible();
 await button(admin,'Reactivate writer for sample-writer').click();
 await expect(feedback(admin)).toHaveText('Writer reactivated.');
 await signInAgain();
 await expect(doc(writer)).toHaveText('Unsent writer manuscript.');
 await expect(writer.locator('#saveState')).toContainText('revision 2');
 await writer.reload();
 await expect(doc(writer)).toHaveText('Unsent writer manuscript.');
 await writer.locator('#backstageToggle').click();
 await expect(button(writer,'Studio documents')).toBeVisible();
 await admin.locator('#closeBackstage').click();
 await expect(doc(admin)).toHaveText('Steward manuscript stays open.');
 console.log('Invitation revocation and replacement, confirmed suspension, role denial, and writer draft recovery passed.');
}finally{await chrome.close()}
