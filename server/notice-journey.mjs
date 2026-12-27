// Run only against a synthetic localhost fixture with a notice-only test clock.
import {chromium,expect} from '@playwright/test';
import {TOTP} from 'otpauth';
import {readFileSync,writeFileSync,renameSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import assert from 'node:assert/strict';
const origin=process.env.ORIGIN, clockFile=process.env.FORGE_NOTICE_CLOCK;
assert.equal(new URL(origin).hostname,'localhost');
assert(clockFile);
const seed=readFileSync(0,'utf8').trim().split(/\s+/).at(-1);
const browser=await chromium.launch();
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const editor=page=>page.locator('#document-content');
const region=page=>page.locator('#forgeServerNotices');
const noticeNow=Math.floor(Date.now()/60000)*60000;
const hour=3600000;
function setClock(time){
 writeFileSync(clockFile+'.next',String(time));
 renameSync(clockFile+'.next',clockFile);
}
async function enroll(name,invite){
 const page=await browser.newPage({timezoneId:'America/Chicago'});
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
const date=ms=>new Date(ms).toISOString().slice(0,16);
async function create(page,kind,message,starts,ends){
 await page.getByLabel('Notice type').selectOption(kind);
 await page.getByLabel('Message',{exact:true}).fill(message);
 await page.getByLabel('Start (UTC)',{exact:true}).fill(date(starts));
 await page.getByLabel('End (UTC)',{exact:true}).fill(date(ends));
 await expect(page.locator('[data-notice-local]')).toContainText('On this device:');
 await button(page,'Create notice').click();
 await expect(page.locator('[data-notice-feedback]')).toHaveText('Notice created.');
}
async function reconnect(page){
 await page.context().setOffline(true);
 await page.context().setOffline(false);
}
try{
 setClock(noticeNow);
 const admin=await enroll('steward',seed);
 await admin.locator('#backstageToggle').click();
 await button(admin,'Manage Server').click();
 await expect(admin.getByRole('heading',{name:'Notices and maintenance'})).toBeVisible();
 await admin.getByLabel('Writer account').fill('writer');
 await button(admin,'Invite writer').click();
 await expect(admin.locator('#invitation')).not.toBeEmpty();
 const raw='Bring <b>notes</b> to the review.';
 await create(admin,'announcement',raw,noticeNow,noticeNow+hour);
 await create(admin,'maintenance','Routine service window',noticeNow+2*hour,noticeNow+3*hour);
 await expect(admin.getByRole('listitem').filter({hasText:'Routine service window'})).toContainText('Scheduled');
 const writer=await enroll('writer',await admin.locator('#invitation').textContent());
 const editorUrl=writer.url();
 await expect(region(writer)).toContainText(raw);
 await expect(region(writer).locator('b')).toHaveCount(0);
 await expect(region(writer)).toContainText('Scheduled maintenance');
 await editor(writer).fill('Work continues through notices.');
 await expect(writer.locator('#saveState')).toContainText('revision 1');

 await admin.getByRole('listitem').filter({hasText:raw}).getByRole('button',{name:/Edit notice/}).click();
 await admin.getByLabel('Message',{exact:true}).fill('Updated review announcement');
 await button(admin,'Save notice changes').click();
 await expect(admin.locator('[data-notice-feedback]')).toHaveText('Notice updated.');
 await reconnect(writer);
 await expect(region(writer)).toContainText('Updated review announcement');
 await expect(writer).toHaveURL(editorUrl);
 await expect(editor(writer)).toBeFocused();
 await expect(editor(writer)).toHaveText('Work continues through notices.');

 setClock(noticeNow+2*hour);
 await reconnect(writer);
 await expect(region(writer)).toContainText('Maintenance window');
 await expect(region(writer)).not.toContainText('Updated review announcement');
 await button(admin,'Refresh notices').click();
 await expect(admin.getByRole('listitem').filter({hasText:'Routine service window'})).toContainText('Active');
 await expect(admin.getByRole('listitem').filter({hasText:'Updated review announcement'})).toContainText('Expired');
 await editor(writer).fill('Work saves during the scheduled window.');
 await expect(writer.locator('#saveState')).toContainText('revision 2');

 writer.once('pageerror',error=>{throw error});
 admin.once('dialog',dialog=>dialog.accept());
 await admin.getByRole('listitem').filter({hasText:'Routine service window'}).getByRole('button',{name:/Withdraw notice/}).click();
 await expect(admin.locator('[data-notice-feedback]')).toHaveText('Notice withdrawn.');
 await reconnect(writer);
 await expect(region(writer)).toBeHidden();
 await writer.reload();
 await expect(editor(writer)).toHaveText('Work saves during the scheduled window.');
 await writer.locator('#backstageToggle').click();
 await expect(writer.getByRole('button',{name:'Manage Server'})).toHaveCount(0);
 console.log('Live notices and timing, plain text, editing and saves, withdraw and writer restrictions passed.');
}finally{await browser.close()}
