// Run against a fresh localhost HTTPS Compose installation. Supply the
// steward invitation on stdin and trust the fixture CA in Chromium.
import {webkit,expect} from '@playwright/test';
import {TOTP} from 'otpauth';
import {randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const origin=process.env.ORIGIN;
assert.equal(new URL(origin).hostname,'localhost');
const seed=readFileSync(0,'utf8').trim().split(/\s+/).at(-1);
const chrome=await webkit.launch();
const profile=process.argv[2];
const device=profile==='phone'?{viewport:{width:390,height:844},isMobile:true,hasTouch:true}:{};
console.log('Testing both recovery paths on WebKit',profile);
const doc=page=>page.locator('#document-content');
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const password=randomBytes(24).toString('hex'),replacement=randomBytes(24).toString('hex');
const click=(page,name)=>button(page,name).click();
async function credentials(page,value,fresh=false){
 await page.getByLabel('Account',{exact:true}).fill('steward');
 await page.getByLabel(fresh?'New password':'Password',{exact:true}).fill(value);
}
async function confirm(page){
 await page.locator('#secret').waitFor();
 const otp=new TOTP({secret:await page.locator('#secret').textContent()});
 const codes=(await page.locator('#codes').textContent()).split('\n');
 await page.getByLabel('Saved code').fill(codes[0]);
 await page.getByLabel('New authenticator code').fill(otp.generate({timestamp:Date.now()-30000}));
 await click(page,'Confirm MFA');
 await expect(page.locator('#status')).toContainText('MFA enrolled');
 return {otp,codes};
}
async function signIn(page,value,otp){
 await credentials(page,value);
 await click(page,'Continue');
 const field=page.getByRole('textbox',{name:'Authenticator code',exact:true});
 await field.fill(otp.generate({timestamp:Date.now()-30000}));
 await click(page,'Sign in');
 await expect(page.locator('#status')).toContainText('Check your authenticator');
 await field.fill(otp.generate());
 await click(page,'Sign in');
 await expect(page).toHaveURL(origin+'/editor/#privateDoc');
 await expect(doc(page)).toBeVisible();
}
try{
 const desktop=await chrome.newPage({...device,colorScheme:'light'});
 await desktop.goto(origin);
 await expect(desktop.locator('#authTitle')).toBeVisible();
 await expect(desktop.locator('#signin input:visible')).toHaveCount(2);
 await expect(desktop.locator('header img')).toHaveJSProperty('currentSrc',origin+'/editor/brand/sf-wordmark-horizontal-on-light.svg');
 for(const cancel of [true,false]){
  await click(desktop,'Set up account');
  await credentials(desktop,password,true);
  await desktop.locator('[name=invite]').fill(seed);
  await click(desktop,'Set up MFA');
  if(cancel)await click(desktop,'Cancel');
 }
 const {otp,codes}=await confirm(desktop);
 await credentials(desktop,replacement);
 await click(desktop,'Continue');
 await expect(desktop.locator('#status')).toContainText('Access denied');
 const denied=await desktop.locator('#status').innerText();
 await desktop.getByLabel('Account',{exact:true}).fill('unregistered');
 const failed=desktop.waitForResponse(origin+'/api/beginLogin');
 await click(desktop,'Continue');
 assert.equal((await failed).status(),403);
 await expect(desktop.locator('#status')).toHaveText(denied);
 await credentials(desktop,password);
 await click(desktop,'Continue');
 await expect(desktop.locator('#mfa')).toBeVisible();
 await click(desktop,'Back to sign in');
 await expect(desktop.locator('#signin [name=password]')).toHaveValue('');
 await signIn(desktop,password,otp);
 await doc(desktop).fill('Private draft survives both recovery paths.');
 await expect(desktop.locator('#saveState')).toContainText('revision 1');

 const phone=await chrome.newPage({...device,colorScheme:'dark'});
 await phone.goto(origin);
 await click(phone,'Forgot password?');
 await expect(phone.locator('header img')).toHaveJSProperty('currentSrc',origin+'/editor/brand/sf-wordmark-horizontal-on-dark.svg');
 assert(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await credentials(phone,replacement,true);
 await phone.locator('#resetCode input').fill(otp.generate({timestamp:Date.now()+30000}));
 await phone.getByLabel('Recovery code').fill(codes[0]);
 await click(phone,'Reset password');
 await expect(phone.locator('#status')).toContainText('Check the account and both codes');
 await phone.getByLabel('Recovery code').fill(codes[1]);
 // Model a duplicated submission on an unreliable connection.
 let duplicate;
 await phone.route('**/api/resetPassword',async route=>{
  const responses=await Promise.all([route.fetch(),route.fetch()]);
  duplicate=responses.map(r=>r.status()).sort();
  await route.fulfill({response:responses.find(r=>r.ok())||responses[0]});
 });
 await click(phone,'Reset password');
 await expect(phone.locator('#status')).toContainText('Password reset');
 assert.deepEqual(duplicate,[200,403]);
 assert.equal(await desktop.evaluate(async()=>(
  await fetch('/api/home',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})
 ).status),401);
 await click(phone,'Lost your authenticator?');
 await credentials(phone,replacement);
 await phone.getByLabel('Recovery code').fill(codes[2]);
 await click(phone,'Replace authenticator');
 const renewed=await confirm(phone);
 await signIn(phone,replacement,renewed.otp);
 await expect(doc(phone)).toContainText('Private draft survives both recovery paths.');
 console.log(profile,'passed enrollment, replay rejection, MFA, one reset commit, revocation, authenticator replacement and manuscript reopen');
}finally{await chrome.close()}
