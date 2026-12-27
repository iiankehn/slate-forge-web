// Use a fresh HTTPS Compose fixture. Pass its invitation privately on stdin.
import {chromium,webkit,devices,expect} from '@playwright/test';
import {TOTP} from 'otpauth';
import {randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const origin=process.env.ORIGIN;
assert.equal(new URL(origin).hostname,'localhost');
const seed=readFileSync(0,'utf8').trim().split(/\s+/).at(-1);
const [chrome,safari]=await Promise.all([
 chromium.launch(),
 webkit.launch({executablePath:webkit.executablePath()})
]);
const tap=(page,name)=>page.getByRole('button',{name,exact:true}).tap();
const editor=page=>page.locator('#document-content');
const status=page=>page.locator('#saveState');
const file=page=>page.locator('#backstageToggle').tap();
const viaFile=async(page,name)=>{await file(page);await tap(page,name)};

async function signIn(page,{name,password,otp}){
 await page.getByLabel('Account',{exact:true}).fill(name);
 await page.getByLabel('Password',{exact:true}).fill(password);
 await page.getByRole('button',{name:'Continue',exact:true}).click();
 await page.getByRole('textbox',{name:'Authenticator code',exact:true}).fill(otp.generate());
 await tap(page,'Sign in');
 await expect(page).toHaveURL(origin+'/editor/#privateDoc');
 await expect(editor(page)).toBeVisible();
}
async function enroll(engine,device,name,invite,scheme='light'){
 const page=await engine.newPage({...device,colorScheme:scheme});
 page.on('pageerror',error=>{throw error});
 await page.goto(origin);
 assert(await page.evaluate(()=>isSecureContext&&matchMedia('(pointer: coarse)').matches));
 await expect(page.locator('header img')).toBeVisible();
 assert(await page.locator('header img').evaluate(img=>img.complete&&img.naturalWidth>0));
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 const password=randomBytes(24).toString('hex');
 await page.getByRole('button',{name:'Set up account'}).tap();
 if(await page.locator('#setupPassword').isVisible())await page.locator('#setupPassword').tap();
 await page.getByLabel('Account',{exact:true}).fill(name);
 await page.getByLabel('New password',{exact:true}).fill(password);
 await page.locator('[name=invite]').fill(invite);
 await tap(page,'Set up MFA');
 await page.locator('#secret').waitFor();
 const otp=new TOTP({secret:await page.locator('#secret').textContent()});
 await page.getByLabel('Saved code').fill((await page.locator('#codes').textContent()).split('\n')[0]);
 await page.getByLabel('New authenticator code').fill(otp.generate({timestamp:Date.now()-30000}));
 await tap(page,'Confirm MFA');
 await signIn(page,{name,password,otp});
 return {page,name,password,otp};
}
const save=page=>expect(status(page)).toContainText('Saved on server');
async function create(page,title,body){
 await page.getByLabel('Document title').fill(title);
 await tap(page,'Create document');
 await editor(page).fill(body);
 await expect(status(page)).toContainText('revision 1');
}
async function close(page){
 await file(page);
 await page.locator('[data-home-page=Session]').tap();
 await page.locator('[data-home-action=end]').tap();
 await expect(page.locator('#studio')).toBeVisible();
}
async function offlineSave(page,text){
 await page.context().setOffline(true);
 await editor(page).fill(text);
 await expect(status(page)).toContainText('Private draft saved');
}
try{
 const {page:admin}=await enroll(chrome,devices['Pixel 7'],'steward',seed);
 await file(admin);
 await expect(admin.locator('[data-home-action=serverStudio]')).toHaveCount(0);
 await tap(admin,'Manage Server');
 await expect(admin.getByRole('heading',{name:'Manage Server'})).toBeVisible();
 async function invite(name){
  const previous=await admin.locator('#invitation').textContent();
  await admin.getByLabel('Writer account').fill(name);
  await tap(admin,'Invite writer');
  await expect(admin.locator('#invitation')).not.toHaveText(previous);
  return admin.locator('#invitation').textContent();
 }
 const alice=await invite('alice'),blair=await invite('blair');
 const a=await enroll(chrome,devices['Pixel 7'],'alice',alice);
 const b=await enroll(safari,devices['iPhone 13'],'blair',blair,'dark');
 const [x,y]=[a.page,b.page];
 await file(x);
 await expect(x.locator('[data-home-page=ManageServer]')).toHaveCount(0);
 await tap(x,'Studio documents');
 await create(x,'Studio X','Chromium original');
 await viaFile(y,'Studio documents');
 await tap(y,'Studio X');
 await expect(y.locator('#status')).toContainText('Already open');
 await expect(editor(y)).toHaveCount(0);
 await create(y,'Studio Y','WebKit original');
 await y.reload();await expect(editor(y)).toHaveText('WebKit original');

 await offlineSave(x,'Chromium offline');
 await x.context().setOffline(false);
 await save(x);
 await x.reload();await expect(editor(x)).toHaveText('Chromium offline');
 await offlineSave(y,'WebKit offline');
 await y.context().setOffline(false);
 await save(y);
 await y.reload();await expect(editor(y)).toHaveText('WebKit offline');
 console.log('Both mobile engines saved, recovered offline edits and reopened separate Studio documents.');

 await close(x);
 await close(y);
 await tap(y,'Studio X');
 await expect(editor(y)).toHaveText('Chromium offline');
 await offlineSave(y,'Stale WebKit draft');
 await x.waitForTimeout(92000); // Wait for the real lease time, without a production override.
 await tap(x,'Studio X');
 await editor(x).fill('Newer Chromium revision');
 await expect(status(x)).toContainText('revision 3');
 await close(x);
 await y.context().setOffline(false);
 await expect(y.locator('#storageWarning')).toContainText('Lease lost');
 await y.reload();
 await expect(y.locator('#status')).toContainText('later revision');
 await tap(x,'Studio X');
 await expect(editor(x)).toHaveText('Newer Chromium revision');
 await close(x);
 await tap(x,'Studio Y');
 await expect(editor(x)).toHaveText('WebKit offline');
 await close(x);

 await tap(admin,'Refresh people');
 await tap(admin,'Remove Studio access for '+b.name);
 await tap(admin,'Confirm removal of Studio access');
 await expect(admin.locator('[data-server-feedback]')).toContainText('Studio access removed.');
 await y.goto(origin);
 await expect(y.getByRole('heading',{name:'Sign in'})).toBeVisible();
 if(await y.locator('#usePassword').isVisible())await y.locator('#usePassword').tap();
 await signIn(y,b);
 await file(y);
 await expect(y.locator('[data-home-action=serverStudio]')).toHaveCount(0);
 await expect(y.locator('[data-home-page=ManageServer]')).toHaveCount(0);
 await y.goto(origin+'/?view=manage');
 await expect(y.locator('#status')).toContainText('available to stewards');
 await y.goto(origin);
 await expect(editor(y)).toBeVisible();
 console.log('Stale draft rejected, newer data intact, and a fresh MFA sign-in revalidated the withdrawn Studio grant.');
}finally{await Promise.all([chrome.close(),safari.close()])}
