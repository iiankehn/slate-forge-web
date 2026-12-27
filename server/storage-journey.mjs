// Synthetic localhost fixture with a simulated capacity reading only.
// The fixture's disk contents are never filled to trigger a threshold.
import {chromium,expect} from '@playwright/test';
import {TOTP} from 'otpauth';
import {randomBytes} from 'node:crypto';
import {readFileSync,writeFileSync,renameSync} from 'node:fs';
import assert from 'node:assert/strict';
const origin=process.env.ORIGIN, reading=process.env.FORGE_FIXTURE_READING;
assert.equal(new URL(origin).hostname,'localhost');
assert(reading);
const seed=readFileSync(0,'utf8').trim().split(/\s+/).at(-1);
const browser=await chromium.launch();
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const save=page=>page.locator('#saveState');
const editor=page=>page.locator('#document-content');
function setCapacity(percent){
 writeFileSync(reading+'.next',String(percent));
 renameSync(reading+'.next',reading);
}
async function enroll(name,invite){
 const page=await browser.newPage();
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
 await expect(editor(page)).toBeVisible();
 return page;
}
try{
 setCapacity(11);
 const admin=await enroll('steward',seed);
 await admin.locator('#backstageToggle').click();
 await button(admin,'Manage Server').click();
 const capacity=admin.locator('[data-server-capacity]');
 const state=admin.locator('[data-server-storage-state]');
 const refresh=()=>button(admin,'Refresh storage status').click();
 await expect(capacity).toContainText('11.0% free');
 await expect(admin.locator('[data-server-backup]')).toContainText('have not been checked');
 await button(admin,'Check backup checksum').click();
 await expect(admin.locator('[data-server-backup]')).toContainText('matches its saved SHA-256 checksum');
 await refresh();
 await expect(admin.locator('[data-server-backup]')).toContainText('have not been checked');
 await admin.getByLabel('Writer account').fill('writer');
 await button(admin,'Invite writer').click();
 const code=admin.locator('#invitation');
 await expect(code).not.toBeEmpty();
 const writer=await enroll('writer',await code.textContent());
 await writer.locator('#backstageToggle').click();
 await expect(writer.getByRole('heading',{name:'Storage & recovery'})).toHaveCount(0);
 await expect(button(writer,'Check backup checksum')).toHaveCount(0);
 assert.equal(await writer.evaluate(async()=> (await fetch('/api/checkBackup',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status),403);
 await writer.locator('#closeBackstage').click();
 await editor(writer).fill('First revision');
 await expect(save(writer)).toContainText('revision 1');

 setCapacity(10);await refresh();
 await expect(capacity).toContainText('10.0% free');
 await expect(state).toContainText('Low storage');
 await editor(writer).fill('Saved at the warning threshold');
 await expect(save(writer)).toContainText('revision 2');

 setCapacity(5);await refresh();
 await expect(state).toContainText('paused');
 await writer.reload();
 await expect(save(writer)).toContainText('Server saves paused');
 await editor(writer).fill('Private draft at the pause threshold');
 await expect(save(writer)).toContainText('Private draft saved');
 await writer.reload();
 await expect(editor(writer)).toHaveText('Private draft at the pause threshold');
 await expect(save(writer)).toContainText('Private draft saved');

 setCapacity(6);await refresh();
 await expect(state).toContainText('Server saves are available');
 // Bring up the same live session and let the normal reconnect handler flush.
 await writer.context().setOffline(true);
 await writer.context().setOffline(false);
 await expect(save(writer)).toContainText('revision 3');
 await writer.reload();
 await expect(editor(writer)).toHaveText('Private draft at the pause threshold');
 await expect(save(writer)).toContainText('revision 3');
 console.log('Warning and pause thresholds, browser draft recovery, and checked resume passed.');
}finally{await browser.close()}
