import {request} from 'node:https';
// Linux only. Run from server/ after build.mjs. This creates its own localhost
// installation and NSS profile. Never attach it to an operator's installation.
import assert from 'node:assert/strict';
import {execFileSync,spawn} from 'node:child_process';
import {once} from 'node:events';
import {cpSync,mkdirSync,mkdtempSync,readFileSync,rmSync,renameSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {randomBytes} from 'node:crypto';
import {build} from 'esbuild';
import {chromium,expect} from '@playwright/test';
import {TOTP} from 'otpauth';

process.umask(0o077);
const root=mkdtempSync(join(tmpdir(),'forge-restart-'));
const source=join(root,'first'),second=join(root,'second'),port=18443;
const origin='https://localhost:'+port;
const installation=randomBytes(16).toString('hex');
const runtime=join(root,'server.cjs');
const options=dir=>({cwd:dir,env:{DATA:join(dir,'data'),ORIGIN:origin,INSTALLATION:installation}});
const run=(dir,command)=>execFileSync(process.execPath,[runtime,command],options(dir));
let server,context;
async function start(dir){
 server=spawn(process.execPath,[runtime,'serve'],{...options(dir),stdio:'inherit'});
 await expect.poll(()=>{
  assert.equal(server.exitCode,null);
  try{
   return execFileSync('curl',['--noproxy','*','--silent','--fail','--max-time','1','--cacert',join(dir,'tls/fullchain.pem'),origin+'/health']).length>0;
  }catch{return false}
 }).toBe(true);
}
async function crash(){
 const ended=once(server,'exit');
 server.kill('SIGKILL');
 await ended;
 server=null;
}
const click=(p,name)=>p.getByRole('button',{name,exact:true}).click();
const doc=p=>p.locator('#document-content');
const saved=(p,n)=>expect(p.locator('#saveState')).toContainText('Saved on server · revision '+n);
async function browser(credential){
 const home=join(root,'browser');
 context=await chromium.launchPersistentContext(join(home,'profile'),{env:{...process.env,HOME:home,XDG_DATA_HOME:join(home,'.local/share'),XDG_CONFIG_HOME:join(home,'.config')}});
 const page=context.pages()[0];
 page.setDefaultTimeout(12000);
 const cdp=await context.newCDPSession(page);
 await cdp.send('WebAuthn.enable');
 const {authenticatorId}=await cdp.send('WebAuthn.addVirtualAuthenticator',{options:{
  protocol:'ctap2',transport:'internal',hasResidentKey:true,hasUserVerification:true,
  isUserVerified:true,automaticPresenceSimulation:true
 }});
 if(credential)await cdp.send('WebAuthn.addCredential',{authenticatorId,credential});
 await page.goto(origin);
 return {page,credential:async()=>(await cdp.send('WebAuthn.getCredentials',{authenticatorId})).credentials[0]};
}
try{
 for(const dir of [source,second]){
  for(const child of ['data','backup'])mkdirSync(join(dir,child),{recursive:true});
  for(const name of ['public','editor-hashes.json'])symlinkSync(resolve(name),join(dir,name));
 }
 // Redirect the container's absolute mounts to separate working directories.
 // Inject healthy capacity so this test can run on a nearly full test runner.
 const entry=readFileSync('main.mjs','utf8').replaceAll("'/tls/","'./tls/").replaceAll("'/backup/","'./backup/")
  .replace('service(store,{revision})','service({...store,space:()=>80},{revision})')
  .replace("server.listen(8443,'0.0.0.0')","server.listen("+port+",'127.0.0.1')");
 assert(entry.includes("server.listen(18443,'127.0.0.1')")&&!entry.includes('0.0.0.0'));
 await build({stdin:{contents:entry,resolveDir:process.cwd()},bundle:true,platform:'node',format:'cjs',outfile:runtime});
 execFileSync('python3',['-c',"import setup,sys; setup.certificate(setup.Path(sys.argv[1]),dict(host='localhost',mode='1'),False)",source]);
 for(const path of ['.pki/nssdb','.local/share/pki/nssdb']){
  const db=join(root,'browser',path);
  mkdirSync(db,{recursive:true});
  execFileSync('certutil',['-N','-d','sql:'+db,'--empty-password']);
  execFileSync('certutil',['-A','-d','sql:'+db,'-n','fixture','-t','P,,','-i',join(source,'tls/fullchain.pem')]);
 }
 const invite=run(source,'init').toString().trim().split(/\s+/).at(-1);
 await start(source);
 let client=await browser(),p=client.page;
 await click(p,'Set up account');
 await p.getByLabel('Account',{exact:true}).fill('steward');
 await p.locator('[name=invite]').fill(invite);
 await click(p,'Create passkey');
 await p.locator('#secret').waitFor();
 const otp=new TOTP({secret:await p.locator('#secret').textContent()});
 await p.getByLabel('Saved code').fill((await p.locator('#codes').textContent()).split('\n')[0]);
 await p.getByLabel('New authenticator code').fill(otp.generate());
 await click(p,'Confirm MFA');
 await click(p,'Sign in with a passkey');
 await doc(p).fill('Acknowledged');
 await saved(p,1);
 await p.route('**/api/save',async route=>{
  const posted=route.request();
  const headers=await posted.allHeaders();
  const result=await new Promise((accept,reject)=>{
   const req=request(origin+'/api/save',{method:'POST',ca:readFileSync(join(source,'tls/fullchain.pem')),
    headers:{cookie:headers.cookie,origin,'content-type':'application/json'}},reply=>{
     let body='';
     reply.on('data',part=>body+=part);
     reply.on('end',()=>accept(body));
   });
   req.on('error',reject);
   req.end(posted.postDataBuffer());
  });
  assert.equal(JSON.parse(result).base,2);
  await crash();
  await route.abort();
 },{times:1});
 await doc(p).fill('Committed but no response');
 await expect(p.locator('#saveState')).toContainText('Private draft saved');
 await start(source);
 await p.goto(origin);
 await click(p,'Sign in with a passkey');
 await expect(doc(p)).toHaveText('Committed but no response');
 await saved(p,2);
 console.log('Lost acknowledgement and process restart recovered exactly revision 2');
 await context.setOffline(true);
 await doc(p).fill('Offline text');
 await expect(p.locator('#saveState')).toContainText('Private draft saved');
 const key=await client.credential();
 await crash();
 await context.close();
 await start(source);
 client=await browser(key);
 p=client.page;
 await click(p,'Sign in with a passkey');
 await expect(doc(p)).toHaveText('Offline text');
 await saved(p,3);
 await p.locator('#backstageToggle').click();
 await click(p,'Manage Server');
 await expect(p.getByLabel('Writer account')).toBeVisible();
 console.log('Independent browser and server restarts recovered the encrypted draft and committed revision 3');
 await crash();
 run(source,'backup');
 for(const dir of ['tls','backup'])cpSync(join(source,dir),join(second,dir),{recursive:true});
 renameSync(source,source+'-offline');
 run(second,'restore');
 await start(second);
 await p.goto(origin);
 await click(p,'Sign in with a passkey');
 await expect(doc(p)).toHaveText('Offline text');
 await saved(p,3);
 await doc(p).fill('Restored service accepts new text');
 await saved(p,4);
 await p.reload();
 await expect(doc(p)).toHaveText('Restored service accepts new text');
 await saved(p,4);
 console.log('Separate service restored revision 3, retained passkey and reopened new revision 4');
}finally{
 if(server?.exitCode===null)await crash();
 await context?.close();
 rmSync(root,{recursive:true,force:true});
}
