// Fresh disposable fixture only. Provision through the normal invitation and MFA APIs.
import {chromium,firefox,webkit,expect} from '@playwright/test';
import {TOTP} from 'otpauth';
import {randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {ORIGIN:server,FORGE_WEB_ORIGIN:web}=process.env;
assert.equal(server,'https://localhost:8443');
assert.equal(web,'https://127.0.0.1:8444');
const engine={chromium,firefox,webkit}[process.env.ENGINE||'chromium'];
const browser=await engine.launch();
const click=(p,name)=>p.getByRole('button',{name,exact:true}).click();
const doc=p=>p.locator('#document-content');
async function checkStudioControls(frame){
 await frame.locator('#backstageToggle').click();
 await expect(frame.locator('#homeContent')).toContainText('Disconnect and open Studio');
 await expect(frame.locator('[data-blank]')).toBeHidden();
 await expect(frame.locator('[data-save-template]')).toBeVisible();
 await expect(frame.locator('[data-home-action=serverStudio]')).toHaveCount(0);
 await frame.locator('[data-home-page=Documents]').click();
 await expect(frame.locator('#documents')).toContainText('Server document');
 await expect(frame.locator('#libraryNew')).toBeHidden();
 await expect(frame.locator('[data-home-action=import]')).toBeHidden();
 await frame.locator('[data-home-page=Print]').click();
 await frame.locator('[data-home-action=export]').click();
 await expect(frame.locator('#history')).toBeVisible();
 await expect(frame.locator('#duplicate')).toBeHidden();
 await expect(frame.locator('#delete')).toBeHidden();
 await frame.locator('#closeDialog').click();
}
async function member(name,invite,existing){
 const ctx=existing??await browser.newContext();
 ctx.setDefaultTimeout(12000);
 const host=await ctx.newPage();
 await host.goto(server);
 await host.locator('#authTitle').waitFor();
 const api=(action,data)=>host.evaluate(async({action,data})=>{
  const res=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  if(!res.ok)throw Error(action+' failed '+res.status);
  return res.json();
 },{action,data});
 const password=randomBytes(24).toString('hex');
 const setup=await api('setup',{name,password,invite});
 const otp=new TOTP({secret:setup.secret});
 await api('confirm',{savedCode:setup.codes[0],code:otp.generate({timestamp:Date.now()-30000})});
 const {challenge}=await api('beginLogin',{name,password});
 await api('verifyLogin',{challenge,code:otp.generate()});
 if(name==='steward')return {api};
 const page=await ctx.newPage();
 await page.goto(web);
 await doc(page).waitFor({state:'attached'});
 if(await page.locator('#firstVisit').isVisible())await page.locator('[data-skip]').click();
 if(await page.locator('#workspaceHome').isVisible())await page.locator('#closeBackstage').click();
 await doc(page).fill('Local '+name);
 await page.locator('#backstageToggle').click();
 const selector='iframe[title="Forge Server workspace"]';
 const frame=page.frameLocator(selector);
 const gone=()=>expect(page.locator(selector)).toHaveCount(0);
 async function open(title,denial,recovery){
  await click(page,'Connect to Server');
  await page.getByLabel('Server HTTPS address').fill(server);
  await click(page,'Connect');
  const popup=ctx.waitForEvent('page');
  await click(frame,'Continue on Server');
  const signIn=await popup;
  await expect(signIn.locator('#consent')).toContainText(web);
  await signIn.getByLabel('Open in Web').selectOption({label:'Studio · '+title});
  const message=denial?page.waitForEvent('dialog').then(async d=>{const text=d.message();await d.accept();return text}):null;
  await click(signIn,'Connect Studio document');
  if(message){assert.match(await message,denial);await gone();return}
  if(recovery){
   await click(frame,recovery);
   if(recovery==='Keep draft and disconnect')return;
  }
  await expect(doc(frame)).toBeVisible();
 }
 async function write(value,revision){
  await doc(frame).fill(value);
  await expect(frame.locator('#saveState')).toContainText('revision '+revision);
 }
 async function leave(){await click(page,'Disconnect');await gone()}
 async function local(){
  await page.locator('#closeBackstage').click();
  await expect(doc(page)).toHaveText('Local '+name);
 }
 return {ctx,page,api,open,write,leave,local,frame,gone};
}
try{
 const admin=await member('steward',readFileSync(0,'utf8').trim().split(/\s+/).at(-1));
 const writer=async name=>member(name,(await admin.api('invite',{name})).invite);
 const a=await writer('alice'),b=await writer('bravo');
 for(const title of ['X','Y'])await a.api('studioCreate',{title});
 await a.open('X');
 await a.write('First acknowledged',1);
 await b.open('X',/Already open/);
 await b.open('Y');
 await b.write('Independent Y',1);
 await b.leave();
 await a.ctx.route('**/api/save',r=>r.abort());
 await doc(a.frame).fill('Unsent Alice');
 await expect(a.frame.locator('#saveState')).toContainText('Private draft saved');
 await click(a.page,'Disconnect');
 await click(a.frame,'Leave encrypted draft');
 await a.gone();
 await a.ctx.unroute('**/api/save');
 await b.open('X');
 await expect(doc(b.frame)).toHaveText('First acknowledged');
 await b.write('Later acknowledged',2);
 await b.leave();
 await a.open('X',/later revision/);
 await a.open('Y');
 await expect(doc(a.frame)).toHaveText('Independent Y');
 await admin.api('grant',{name:'alice',allow:false});
 await doc(a.frame).fill('Revoked edit');
 await expect(a.frame.locator('#saveState')).toContainText('Private draft saved');
 const message=a.page.waitForEvent('dialog').then(d=>d.accept());
 await click(a.page,'Disconnect');
 await click(a.frame,'Leave encrypted draft');
 await message;
 await a.gone();
 if(process.env.EXTRA_RECOVERY){
  // Reuse Alice's exact browser storage after revocation, including her pending Y draft.
  const c=await member('charlie',(await admin.api('invite',{name:'charlie'})).invite,a.ctx);
  await c.open('Y');
  await expect(doc(c.frame)).toHaveText('Independent Y');
  await c.ctx.route('**/api/save',r=>r.abort());
  await doc(c.frame).fill('Charlie recovery');
  await expect(c.frame.locator('#saveState')).toContainText('Private draft saved');
  await click(c.page,'Disconnect');
  await click(c.frame,'Leave encrypted draft');
  await c.gone();
  await c.ctx.unroute('**/api/save');
  const cancel=c.page.waitForEvent('dialog').then(d=>d.accept());
  await c.open('Y',null,'Keep draft and disconnect');
  await cancel;await c.gone();
  await c.open('Y',null,'Restore and sync');
  await expect(doc(c.frame)).toHaveText('Charlie recovery');
  await expect(c.frame.locator('#saveState')).toContainText('revision 2');
  await c.leave();await c.local();
 }
 await b.open('Y');
 await expect(doc(b.frame)).toHaveText(process.env.EXTRA_RECOVERY?'Charlie recovery':'Independent Y');
 await b.leave();
 await b.open('X');
 await checkStudioControls(b.frame);
 await expect(doc(b.frame)).toHaveText('Later acknowledged');
 await b.leave();
 await a.local();await b.local();
 console.log('Studio lease, independent saves, stale draft, live revocation and local isolation passed');
}finally{await browser.close()}
