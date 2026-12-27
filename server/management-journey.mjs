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
const diagnostics=page=>panel(page).getByRole('region',{name:'Server diagnostics'});
const recent=page=>diagnostics(page).getByRole('list',{name:'Recent server activity'});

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
  await expect(diagnostics(admin).getByText('No administrative changes recorded.')).toBeVisible();
  await expect(diagnostics(admin).locator('[data-diagnostics-revision]')).toHaveText(process.env.EXPECT_REVISION??/^(?:[a-f0-9]{40}|Unrecorded)$/);
  await admin.getByLabel('Writer account').fill('writer');
  await button(admin,'Invite writer').click();
  await expect(admin.locator('#invitation')).toHaveText(/^[a-zA-Z0-9_-]+$/);
  const invite=await admin.locator('#invitation').textContent();
  await button(admin,'Refresh diagnostics').click();
  await expect(recent(admin).getByRole('listitem').first()).toContainText('Writer invitation created');
  await expect(recent(admin)).not.toContainText(invite);
  await expect(recent(admin)).not.toContainText('Draft stays open during management.');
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
 const signInAgain=await enroll(writer,'reader',await admin.locator('#invitation').textContent());
 await writer.locator('#document-content').fill('Private writer draft stays intact.');
 await expect(writer.locator('#saveState')).toContainText('revision 1');
 await writer.locator('#backstageToggle').click();
 await expect(writer.locator('[data-home-page=ManageServer]')).toHaveCount(0);
 await expect(writer.getByLabel('Writer account')).toHaveCount(0);
 await expect(writer.getByRole('heading',{name:'Server diagnostics'})).toHaveCount(0);
 const deniedDiagnostics=await writer.request.post(origin+'/api/serverDiagnostics',{headers:{Origin:origin},data:{}});
 assert.equal(deniedDiagnostics.status(),403);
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
 await expect(mobile.getByRole('listitem').filter({hasText:'reader'})).toContainText('Enrolled · Studio access: Granted');
 await expect(mobile.getByRole('listitem').filter({has:mobile.getByText('writer',{exact:true})})).toContainText('Invitation pending');
 await button(mobile,'Remove Studio access for reader').tap();
 await expect(mobile.locator('#serverConfirmText')).toContainText('private library will be kept');
 await button(mobile,'Cancel').tap();
 await expect(mobile.getByRole('listitem').filter({hasText:'reader'})).toContainText('Studio access: Granted');
 await button(mobile,'Remove Studio access for reader').tap();
 await writer.context().setOffline(true);
 await doc(writer).fill('Private writer offline draft stays intact.');
 await expect(writer.locator('#saveState')).toContainText('Private draft saved');
 await button(mobile,'Confirm removal of Studio access').tap();
 await expect(feedback(mobile)).toContainText('Studio access removed.');
 await expect(mobile.getByRole('listitem').filter({hasText:'reader'})).toContainText('Enrolled · Studio access: No access');
 await writer.context().setOffline(false);
 await writer.goto(origin);
 await expect(writer.getByRole('heading',{name:'Sign in'})).toBeVisible();
 await signInAgain();
 await expect(doc(writer)).toHaveText('Private writer offline draft stays intact.');
 await expect(writer.locator('#saveState')).toContainText('revision 2');
 await writer.locator('#backstageToggle').click();
 await expect(writer.getByRole('button',{name:'Studio documents'})).toHaveCount(0);
 await writer.locator('#closeBackstage').click();
 await button(mobile,'Grant Studio access for reader').tap();
 await expect(feedback(mobile)).toContainText('Studio access granted.');
 await writer.reload();
 await writer.locator('#backstageToggle').click();
 await expect(writer.getByRole('button',{name:'Studio documents'})).toBeVisible();
 await writer.locator('#closeBackstage').click();
 await button(mobile,'Disable exports').tap();
 await expect(feedback(mobile)).toContainText('Exports disabled.');
 await button(mobile,'Enable exports').tap();
 await expect(feedback(mobile)).toContainText('Exports enabled.');
 await button(mobile,'Refresh diagnostics').tap();
 await expect(recent(mobile).getByRole('listitem').first()).toContainText('Exports enabled');
 await expect(recent(mobile)).toContainText('Studio access removed');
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
 console.log('People and permission changes, pending saves, writer denial, private draft recovery, and lease-free phone management passed.');
}finally{await Promise.all([chrome.close(),safari.close()])}
