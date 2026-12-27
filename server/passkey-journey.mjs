// Run against a fresh localhost HTTPS Compose installation. Supply the
// steward invitation on stdin and trust the fixture CA in Chromium.
import {chromium,expect} from '@playwright/test';
import {TOTP} from 'otpauth';
import {randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const origin=process.env.ORIGIN;
const host=new URL(origin).hostname;
assert(['forge.test','localhost','forge.home.arpa'].includes(host));
const seed=readFileSync(0,'utf8').trim().split(/\s+/).at(-1);
const chrome=await chromium.launch({args:['--host-resolver-rules=MAP '+host+' 127.0.0.1']});
const doc=page=>page.locator('#document-content');
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const feedback=page=>page.locator('[data-server-feedback]');

async function enroll(page,name,invite,key=false){
 await page.goto(origin);
 assert(await page.evaluate(()=>isSecureContext));
 const password=randomBytes(24).toString('hex');
 const credentials=async()=>{
  await page.getByLabel('Account',{exact:true}).fill(name);
  await page.getByLabel('Password',{exact:true}).fill(password);
 };
 await expect(button(page,'Sign in with a passkey')).toBeVisible();
 await expect(page.locator('#signin')).toBeHidden();
 await button(page,'Set up account').click();
 await expect(page.locator('[name=password]:visible')).toHaveCount(0);
 if(!key)await button(page,'Use password instead').click();
 await page.getByLabel('Account',{exact:true}).fill(name);
 if(!key)await page.getByLabel('New password',{exact:true}).fill(password);
 await page.locator('[name=invite]').fill(invite);
 await button(page,key?'Create passkey':'Set up MFA').click();
 await page.locator('#secret').waitFor();
 const otp=new TOTP({secret:await page.locator('#secret').textContent()});
 await page.getByLabel('Saved code').fill((await page.locator('#codes').textContent()).split('\n')[0]);
 await page.getByLabel('New authenticator code').fill(otp.generate({timestamp:Date.now()-30000}));
 await button(page,'Confirm MFA').click();
 if(key){
  await button(page,'Sign in with a passkey').click();
  await expect(doc(page)).toBeVisible();
  return {otp,password};
 }
 await credentials();
 await page.getByRole('button',{name:'Continue',exact:true}).click();
 await page.getByRole('textbox',{name:'Authenticator code',exact:true}).fill(otp.generate());
 await button(page,'Sign in').click();
 await expect(doc(page)).toBeVisible();
 return {otp,password};
}
async function account(page){
 await page.locator('#backstageToggle').click();
 await button(page,'Server account').click();
 await expect(page.getByLabel('Passkey name')).toBeVisible();
}
async function api(page,action,input={}){
 return page.evaluate(async({action,input})=>{
  const res=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)});
  return {status:res.status,data:await res.json()};
 },{action,input});
}
try{
 const admin=await chrome.newPage(),writer=await chrome.newPage();
 const cdp=await writer.context().newCDPSession(writer);
 await cdp.send('WebAuthn.enable');
 const {authenticatorId}=await cdp.send('WebAuthn.addVirtualAuthenticator',{options:{
  protocol:'ctap2',transport:'internal',hasResidentKey:true,hasUserVerification:true,
  isUserVerified:true,automaticPresenceSimulation:true
 }});
 await enroll(admin,'steward',seed);
 await admin.locator('#backstageToggle').click();
 await button(admin,'Manage Server').click();
 await admin.getByLabel('Writer account').fill('sample-writer');
 await button(admin,'Invite writer').click();
 const invite=admin.locator('#invitation');
 await expect(invite).toHaveText(/^[a-zA-Z0-9_-]+$/);
 const {password,otp}=await enroll(writer,'sample-writer',await invite.textContent(),true);
 await doc(writer).fill('Private passkey manuscript.');
 await expect(writer.locator('#saveState')).toContainText('revision 1');
 await account(writer);
 await expect(button(writer,'Remove First passkey')).toBeVisible();
 const {credentials}=await cdp.send('WebAuthn.getCredentials',{authenticatorId});
 assert.equal(credentials.length,1);
 assert.equal(credentials[0].rpId,host);
 const {keys}= (await api(writer,'passkeyList')).data;
 assert.equal(keys.length,1);
 assert.equal((await api(writer,'passkeyRemove',{ref:keys[0].ref})).status,409);
 assert.deepEqual((await api(admin,'passkeyList')).data.keys,[]);
 assert.equal((await api(admin,'passkeyRemove',{ref:keys[0].ref})).status,403);
 await button(writer,'Sign out').click();
 const login=button(writer,'Sign in with a passkey');
 await expect(login).toBeVisible();
 await cdp.send('WebAuthn.setUserVerified',{authenticatorId,isUserVerified:false});
 await login.click();
 await expect(writer.locator('#status')).toContainText(/Passkey/i);
 assert.equal((await api(writer,'home')).status,401);
 await cdp.send('WebAuthn.setUserVerified',{authenticatorId,isUserVerified:true});
 await button(admin,'Refresh people').click();
 await button(admin,'Suspend writer for sample-writer').click();
 await button(admin,'Confirm writer suspension').click();
 await expect(feedback(admin)).toHaveText('Writer suspended.');
 await login.click();
 await expect(writer.locator('#status')).toContainText('Passkey verification failed');
 assert.equal((await api(writer,'home')).status,401);
 await button(admin,'Reactivate writer for sample-writer').click();
 await expect(feedback(admin)).toHaveText('Writer reactivated.');
 const sent=writer.waitForRequest(origin+'/api/passkeyLogin');
 await login.click();
 await expect(doc(writer)).toContainText('Private passkey manuscript.');
 assert.equal((await api(writer,'passkeyLogin',(await sent).postDataJSON())).status,403);
 assert.equal((await api(writer,'serverDiagnostics')).status,403);
 await account(writer);
 await writer.getByLabel('Fallback password').fill(password);
 await button(writer,'Add fallback password').click();
 await expect(writer.locator('#status')).toContainText('Fallback password added');
 writer.once('dialog',dialog=>dialog.accept());
 await button(writer,'Remove First passkey').click();
 await expect(login).toBeVisible();
 await login.click();
 await expect(writer.locator('#status')).toContainText('Passkey verification failed');
 assert.equal((await api(writer,'home')).status,401);
 await button(writer,'Use password instead').click();
 await writer.getByLabel('Account',{exact:true}).fill('sample-writer');
 await writer.getByLabel('Password',{exact:true}).fill(password);
 await button(writer,'Continue').click();
 await writer.getByRole('textbox',{name:'Authenticator code',exact:true}).fill(otp.generate({timestamp:Date.now()+30000}));
 await button(writer,'Sign in').click();
 await expect(doc(writer)).toContainText('Private passkey manuscript.');
 console.log('Named HTTPS virtual passkey, isolation, UV denial, suspension, replay denial, removal and TOTP fallback passed.');
}finally{await chrome.close()}
