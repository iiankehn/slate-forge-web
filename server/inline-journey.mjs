// Disposable local HTTPS only, with the separate Web build registered.
import {chromium,expect} from '@playwright/test';
import {TOTP} from 'otpauth';
import {randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {ORIGIN:server,FORGE_WEB_ORIGIN:web}=process.env;
assert.equal(server,'https://localhost:8443');
assert.equal(web,'https://127.0.0.1:8444');
const seed=readFileSync(0,'utf8').trim().split(/\s+/).at(-1);
const browser=await chromium.launch();
const ctx=await browser.newContext();
ctx.setDefaultTimeout(8000);
const page=await ctx.newPage();
const click=(p,name)=>p.getByRole('button',{name,exact:true}).click();
const doc=p=>p.locator('#document-content');
const frame=page.frameLocator('iframe[title="Forge Server workspace"]');
async function connect(name,invite){
 await click(page,'Connect to Server');
 const url=page.getByLabel('Server HTTPS address');
 await url.fill('http://localhost');
 await click(page,'Connect');
 await expect(page.getByText(/Enter a trusted HTTPS/)).toBeVisible();
 await url.fill(server);
 await click(page,'Connect');
 const wait=ctx.waitForEvent('page');
 await click(frame,'Continue on Server');
 const popup=await wait;
 if(invite){
  const key=name==='writer'&&process.env.VIRTUAL_KEY==='1';
  if(key){
   const cdp=await ctx.newCDPSession(popup);
   await cdp.send('WebAuthn.enable');
   await cdp.send('WebAuthn.addVirtualAuthenticator',{options:{
    protocol:'ctap2',transport:'internal',hasResidentKey:true,hasUserVerification:true,
    isUserVerified:true,automaticPresenceSimulation:true
   }});
  }
  const password=randomBytes(24).toString('hex');
  await click(popup,'Set up account');
  await popup.locator('#inviteField').waitFor();
  if(!key&&await popup.locator('#setupPassword').isVisible())await click(popup,'Use password instead');
  await popup.locator('[name=name]').fill(name);
  await popup.locator('[name=invite]').fill(invite);
  if(!key)await popup.locator('#signin [name=password]').fill(password);
  await click(popup,key?'Create passkey':'Set up MFA');
  await popup.locator('#secret').waitFor();
  const otp=new TOTP({secret:await popup.locator('#secret').textContent()});
  await popup.locator('#verify [name=savedCode]').fill((await popup.locator('#codes').textContent()).split('\n')[0]);
  await popup.locator('#verify [name=code]').fill(otp.generate({timestamp:Date.now()-30000}));
  await click(popup,'Confirm MFA');
  if(key)await click(popup,'Sign in with a passkey');
  else{
  await popup.locator('[name=name]').fill(name);
  await popup.locator('#signin [name=password]').fill(password);
  await click(popup,'Continue');
  await popup.locator('#challenge [name=code]').fill(otp.generate());
  await click(popup,'Sign in');
  }
 }
 await expect(popup.locator('#consent')).toContainText(web);
 await expect(popup.locator('#consent')).toContainText(name);
 const token=name==='steward'&&invite?await popup.evaluate(async()=> (await (await fetch('/api/invite',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'writer'})})).json()).invite):null;
 await click(popup,'Connect private library');
 await expect(doc(frame)).toBeVisible();
 return token;
}
async function disconnect(){
 await click(page,'Disconnect');
 await expect(page.locator('iframe[title="Forge Server workspace"]')).toHaveCount(0);
}
try{
 await page.goto(web);
 await doc(page).waitFor({state:'attached'});
 if(await page.locator('#firstVisit').isVisible())await page.locator('[data-skip]').click();
 if(await page.locator('#workspaceHome').isVisible())await page.locator('#closeBackstage').click();
 await doc(page).fill('Local only');
 await page.locator('#backstageToggle').click();
 if(process.env.BLOCKED==='1'){
  await click(page,'Connect to Server');
  await page.getByLabel('Server HTTPS address').fill(server);
  const response=page.waitForResponse(r=>r.url().includes('/editor/?inline'));
  await click(page,'Connect');
  assert.match((await response).headers()['content-security-policy'],/frame-ancestors 'none'/);
  await expect(page.getByRole('link',{name:/Open Server directly/})).toHaveJSProperty('href',server+'/');
  await click(page,'Cancel');
  await page.locator('#closeBackstage').click();
  await expect(doc(page)).toHaveText('Local only');
  console.log('Disabled registration and direct fallback passed');
 }else if(process.env.LIFECYCLE==='1'){
  await connect('steward',seed);
  await doc(frame).fill('Saved before frame reload');
  await expect(frame.locator('#saveState')).toContainText('revision 1');
  const second=await ctx.newPage();
  await second.goto(web);
  await second.locator('#workspaceHome').waitFor({state:'attached'});
  if(!await second.locator('#workspaceHome').isVisible())await second.locator('#backstageToggle').click();
  async function begin(){
   await click(second,'Connect to Server');
   await second.getByLabel('Server HTTPS address').fill(server);
   await click(second,'Connect');
  }
  await begin();
  await expect(second.getByText('Disconnect Forge Server in the other tab first.')).toBeVisible();
  await click(second,'Cancel');
  const gone=()=>expect(page.locator('iframe[title="Forge Server workspace"]')).toHaveCount(0);
  page.once('dialog',d=>d.accept());
  await frame.locator('body').evaluate(()=>location.reload());
  await gone();
  await begin();
  const next=second.frameLocator('iframe[title="Forge Server workspace"]');
  const incoming=ctx.waitForEvent('page');
  await click(next,'Continue on Server');
  const popup=await incoming;
  await popup.locator('#consent').waitFor();
  second.once('dialog',d=>d.accept());
  await click(popup,'Cancel');
  await expect(second.locator('iframe[title="Forge Server workspace"]')).toHaveCount(0);
  await connect('steward');
  await expect(doc(frame)).toHaveText('Saved before frame reload');
  await disconnect();
  await page.locator('#closeBackstage').click();
  await expect(doc(page)).toHaveText('Local only');
  console.log('Second tab exclusion, reload, popup cancel and reconnect passed');
 }else{
 const token=await connect('steward',seed);
 assert(token);
 await doc(frame).fill('First private manuscript');
 await expect(frame.locator('#saveState')).toContainText('revision 1');
 await ctx.route('**/api/save',route=>route.abort());
 await doc(frame).fill('Pending private draft');
 await expect(frame.locator('#saveState')).toContainText('Private draft saved');
 await click(page,'Disconnect');
 await click(frame,'Leave encrypted draft');
 await expect(page.locator('iframe[title="Forge Server workspace"]')).toHaveCount(0);
 await ctx.unroute('**/api/save');
 await connect('steward');
 await expect(doc(frame)).toContainText('Pending private draft');
 await expect(frame.locator('#saveState')).toContainText('revision 2');
 await frame.locator('#backstageToggle').click();
 await click(frame,'Disconnect');
 await expect(page.locator('iframe[title="Forge Server workspace"]')).toHaveCount(0);
 const account=await ctx.newPage();
 await account.goto(server+'/?view=account');
 await click(account,'Sign out');
 await account.locator('#authTitle').waitFor();
 await connect('writer',token);
 await expect(doc(frame)).not.toContainText('Pending private draft');
 await doc(frame).fill('Second private manuscript');
 await expect(frame.locator('#saveState')).toContainText('revision 1');
 await disconnect();
 await page.locator('#closeBackstage').click();
 await expect(doc(page)).toHaveText('Local only');
 console.log('Two accounts, disconnect, reopen and local isolation passed');
 }
}finally{await browser.close()}
