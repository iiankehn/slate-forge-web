// Run against a fresh localhost HTTPS Compose installation. Supply the
// steward invitation on stdin and trust the fixture CA in both browsers.
import {chromium,webkit,devices,expect} from '@playwright/test';
import {TOTP} from 'otpauth';
import {randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const origin=process.env.ORIGIN;
assert.equal(new URL(origin).hostname,'localhost');
const seed=readFileSync(0,'utf8').trim().split(/\s+/).at(-1);
const chrome=await chromium.launch();
const safari=await webkit.launch({executablePath:webkit.executablePath()});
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
 await credentials();
 await page.getByText('Accept invitation').click();
 await page.locator('[name=invite]').fill(invite);
 await button(page,'Set up MFA').click();
 await page.locator('#secret').waitFor();
 const otp=new TOTP({secret:await page.locator('#secret').textContent()});
 await page.getByLabel('Saved code').fill((await page.locator('#codes').textContent()).split('\n')[0]);
 await page.getByLabel('New authenticator code').fill(otp.generate({timestamp:Date.now()-30000}));
 await button(page,'Confirm MFA').click();
 await credentials();
 await page.getByLabel('Authenticator or backup code').fill(otp.generate());
 await button(page,'Sign in').click();
 await expect(doc(page)).toBeVisible();
}
try{
 const admin=await chrome.newPage();
 await enroll(admin,'steward',seed);
 const initialURL=admin.url();
 // Hold the save request until the management view is closed. Backstage
 // navigation must leave the editor and its pending save in the same page.
 let release;
 const gate=new Promise(resolve=>{release=resolve});
 await admin.route('**/api/save',async route=>{await gate;await route.continue()},{times:1});
 try{
  await doc(admin).fill('Draft stays open during management.');
  await admin.locator('#backstageToggle').click();
  await button(admin,'Manage Server').click();
  await expect(panel(admin)).toBeVisible();
  await expect(admin).toHaveURL(initialURL);
  await admin.getByLabel('Writer account').fill('writer');
  await button(admin,'Invite writer').click();
  await expect(admin.locator('#invitation')).toHaveText(/^[a-zA-Z0-9_-]+$/);
  const invite=await admin.locator('#invitation').textContent();
  await button(admin,'Home').click();
  await expect(admin.locator('#workspaceHomeTitle')).toHaveText('Home');
  await button(admin,'Manage Server').click();
  await expect(admin.locator('#invitation')).toHaveText(invite);
  await admin.locator('#closeBackstage').click();
  await expect(doc(admin)).toHaveText('Draft stays open during management.');
 }finally{release()}
 await expect(admin.locator('#saveState')).toContainText('revision 1');
 await admin.reload();await expect(doc(admin)).toHaveText('Draft stays open during management.');
 await admin.locator('#backstageToggle').click();await button(admin,'Manage Server').click();
 await admin.getByLabel('Writer account').fill('reader');
 await button(admin,'Invite writer').click();
 await expect(admin.locator('[data-server-invite-label]')).toHaveText('Invitation for reader');
 const writer=await (await chrome.newContext()).newPage();
 await enroll(writer,'reader',await admin.locator('#invitation').textContent());
 await writer.locator('#backstageToggle').click();
 await expect(writer.locator('[data-home-page=ManageServer]')).toHaveCount(0);
 await expect(writer.getByLabel('Writer account')).toHaveCount(0);
 await writer.locator('#closeBackstage').click();
 const denied=await writer.context().newPage();
 await denied.goto(origin+'/editor/#manage');
 await expect(denied.locator('#status')).toContainText('available to stewards');
 await expect(denied.getByLabel('Writer account')).toHaveCount(0);

 // The private editor still holds its lease. A separate phone session can
 // manage Studio through the same Backstage page without opening a document.
 const mobile=await safari.newPage({...devices['iPhone 13'],storageState:await admin.context().storageState()});
 await mobile.goto(origin+'/?view=account');
 await button(mobile,'Manage Server').tap();
 await expect(panel(mobile)).toBeVisible();
 await expect(doc(mobile)).toHaveCount(0);
 assert(await panel(mobile).evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 await mobile.getByLabel('Writer account').fill('reader');
 await button(mobile,'Remove access').tap();
 await expect(feedback(mobile)).toContainText('Studio access removed.');
 await button(mobile,'Restore access').tap();
 await expect(feedback(mobile)).toContainText('Studio access restored.');
 await button(mobile,'Disable exports').tap();
 await expect(feedback(mobile)).toContainText('Exports disabled.');
 await button(mobile,'Enable exports').tap();
 await expect(feedback(mobile)).toContainText('Exports enabled.');
 await mobile.locator('#closeBackstage').tap();
 await expect(mobile.getByRole('heading',{name:'Server account'})).toBeVisible();
 await admin.locator('#closeBackstage').click();
 await expect(doc(admin)).toHaveText('Draft stays open during management.');
 await admin.locator('#connectionStatus').click();
 await expect(admin.getByRole('heading',{name:'Server account'})).toBeVisible();
 await button(mobile,'Back to Forge').tap();
 await expect(doc(mobile)).toHaveText('Draft stays open during management.');
 await mobile.locator('#backstageToggle').tap();
 await button(mobile,'Manage Server').tap();
 await expect(panel(mobile)).toBeVisible();
 await mobile.locator('#closeBackstage').tap();
 await expect(doc(mobile)).toHaveText('Draft stays open during management.');
 console.log('Embedded desktop and phone management, pending save, writer denial and lease-free management passed.');
}finally{await Promise.all([chrome.close(),safari.close()])}
