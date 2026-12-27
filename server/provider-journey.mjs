// Run against a fresh forge.test HTTPS runner installation. Supply the
// steward invitation on stdin and trust the fixture CA in Chromium.
import {chromium,expect} from '@playwright/test';
import {TOTP} from 'otpauth';
import {randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const origin=process.env.ORIGIN;
assert.equal(new URL(origin).hostname,'forge.test');
const seed=readFileSync(0,'utf8').trim().split(/\s+/).at(-1);
const chrome=await chromium.launch({args:['--host-resolver-rules=MAP forge.test 127.0.0.1']});
const doc=page=>page.locator('#document-content');
const button=(page,name)=>page.getByRole('button',{name,exact:true});

async function enroll(page,name,invite){
 await page.goto(origin);
 assert(await page.evaluate(()=>isSecureContext));
 const password=randomBytes(24).toString('hex');
 const credentials=async()=>{
  await page.getByLabel('Account',{exact:true}).fill(name);
  await page.getByLabel('Password',{exact:true}).fill(password);
 };
 await page.getByRole('button',{name:'Set up account'}).click();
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
 return {otp,password};
}
const brand=process.argv[2];
assert(['Apple','Google'].includes(brand));
const id=brand.toLowerCase();
try{
 const page=await chrome.newPage();
 // No external network or real identities. Follow a cross-site redirect
 // from the synthetic authorization page back to the exact return URL.
 let requests=0;
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.origin===origin)return route.continue();
  const endpoint=brand==='Apple'?'https://appleid.apple.com/auth/authorize':'https://accounts.google.com/o/oauth2/v2/auth';
  if(url.origin+url.pathname!==endpoint)return route.abort();
  requests++;
  const p=url.searchParams,redirect=new URL(p.get('redirect_uri'));
  assert.equal(redirect.href,origin+'/signin/'+id);
  redirect.searchParams.set('state',p.get('state'));
  redirect.searchParams.set('code',p.get('nonce')+'.'+p.get('code_challenge'));
  await route.fulfill({contentType:'text/html',body:'<a href="'+redirect.href+'">Allow test sign-in</a>'});
 });
 const allow=()=>page.getByRole('link',{name:'Allow test sign-in'}).click();
 const click=name=>button(page,name).click();
 const account=async()=>{
  await page.locator('#backstageToggle').click();
  await click('Server account');
 };
 const {otp}=await enroll(page,'steward',seed);
 await doc(page).fill('Private linked sign-in manuscript.');
 await expect(page.locator('#saveState')).toContainText('revision 1');
 await account();
 await click('Link '+brand);
 await allow();
 await expect(button(page,'Unlink '+brand)).toBeVisible();
 await click('Sign out');
 await click('Sign in with '+brand);
 await allow();
 await expect(page.locator('#mfa')).toBeVisible();
 assert.equal(new URL(page.url()).search,'');
 assert.equal(await page.evaluate(async()=>(await fetch('/api/home',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status),401);
 await page.getByRole('textbox',{name:'Authenticator code',exact:true}).fill(otp.generate({timestamp:Date.now()+30000}));
 await click('Sign in');
 await expect(doc(page)).toContainText('Private linked sign-in manuscript.');
 await account();
 page.once('dialog',dialog=>dialog.accept());
 await click('Unlink '+brand);
 await click('Sign in with '+brand);
 await allow();
 await expect(page.locator('#status')).toContainText('canceled or unavailable');
 await expect(page.locator('#signin')).toBeVisible();
 assert.equal(requests,3);
 console.log(brand,'synthetic link, callback, MFA boundary, document, unlink and unlinked denial passed.');
}finally{await chrome.close()}
