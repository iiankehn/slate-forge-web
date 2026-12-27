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
 await page.getByRole('textbox',{name:'Authenticator code',exact:true}).fill(otp.generate());
 await click(page,'Sign in');
 await expect(doc(page)).toBeVisible();
}
try{
 const desktop=await chrome.newPage({colorScheme:'light'});
 await desktop.goto(origin);
 await expect(desktop.locator('#authTitle')).toBeVisible();
 await expect(button(desktop,'Sign in with a passkey')).toBeVisible();
 await expect(desktop.locator('header img')).toHaveJSProperty('currentSrc',origin+'/editor/brand/sf-wordmark-horizontal-on-light.svg');
 for(const cancel of [true,false]){
  await click(desktop,'Set up account');
  await click(desktop,'Use password instead');
  await credentials(desktop,password,true);
  await desktop.locator('[name=invite]').fill(seed);
  await click(desktop,'Set up MFA');
  if(cancel)await click(desktop,'Cancel');
 }
 const {otp,codes}=await confirm(desktop);
 await credentials(desktop,replacement);
 await click(desktop,'Continue');
 await expect(desktop.locator('#status')).toContainText('Access denied');
 await credentials(desktop,password);
 await click(desktop,'Continue');
 await expect(desktop.locator('#mfa')).toBeVisible();
 await click(desktop,'Back to sign in');
 await expect(desktop.locator('#signin [name=password]')).toHaveValue('');
 await click(desktop,'Use password instead');
 await signIn(desktop,password,otp);
 await doc(desktop).fill('Private draft survives both recovery paths.');
 await expect(desktop.locator('#saveState')).toContainText('revision 1');

 const phone=await chrome.newPage({colorScheme:'dark',viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await phone.goto(origin);
 await click(phone,'Use password instead');
 await click(phone,'Forgot password?');
 await expect(phone.locator('header img')).toHaveJSProperty('currentSrc',origin+'/editor/brand/sf-wordmark-horizontal-on-dark.svg');
 assert(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await credentials(phone,replacement,true);
 await phone.locator('#resetCode input').fill(otp.generate({timestamp:Date.now()+30000}));
 await phone.getByLabel('Recovery code').fill(codes[0]);
 await click(phone,'Reset password');
 await expect(phone.locator('#status')).toContainText('Check the account and both codes');
 await phone.getByLabel('Recovery code').fill(codes[1]);
 await click(phone,'Reset password');
 await expect(phone.locator('#status')).toContainText('Password reset');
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
 console.log('Desktop enrollment, sign-in, mobile password reset and authenticator replacement passed.');
}finally{await chrome.close()}
