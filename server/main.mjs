import {registeredOrigin} from './inline.mjs';
import {hash} from './store.mjs';
import {inventory} from './validate-save.mjs';
import {clientPeer} from './admission.mjs';
import {bodyReader,responseBudget} from './requests.mjs';
import {upgrade} from './upgrade.mjs';
import {staticSite} from './static.mjs';
import {createServer} from 'node:https';
import {readFileSync} from 'node:fs';
import {config,connect,initialize,snapshot,check} from './store.mjs';
import {service} from './service.mjs';
process.umask(0o077);
const c=config(),command=process.argv[2];
if(command==='init')console.log('Single-use steward invitation (24 hours)',initialize(c));
else if(command==='upgrade')console.log('Validated candidate created. Studio records:',upgrade(c,'/legacy/forge.sqlite','/backup/forge.sqlite'));
else if(['backup','restore'].includes(command))snapshot(c,'/backup/forge.sqlite',command==='restore',inventory);
else{
 check(command==='serve');
 const tls={cert:readFileSync('/tls/fullchain.pem'),key:readFileSync('/tls/key.pem'),minVersion:'TLSv1.2'};
 const verifyOnly=process.env.FORGE_VERIFY_ONLY==='1';
 const revision=process.env.FORGE_REVISION||'unrecorded';
 const client=registeredOrigin(process.env.FORGE_WEB_ORIGIN,c.origin);
 const store=connect(c,false,{prepareCandidate:verifyOnly,requireCurrent:true}),call=service(store,{revision,client}),host=new URL(c.origin).host;
 const serve=staticSite('public',client),read=bodyReader(),reserve=responseBudget();
 const server=createServer(tls,async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
  res.setHeader('Strict-Transport-Security','max-age=31536000');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  try{
   // The edge preserves Host and Origin. No forwarded identity is trusted.
   check(req.headers.host===host&&req.headersDistinct.host?.length===1);
   check(!Object.keys(req.headers).some(key=>key==='forwarded'||key==='x-real-ip'||key.startsWith('x-forwarded-')));
   check(!req.headersDistinct.origin||req.headersDistinct.origin.length===1);
   const peer=clientPeer(req,()=>readFileSync('/tls/edge.key'));
   if(req.method==='GET'&&req.url==='/health'){
    const storage=store.transaction(()=>store.get('PRAGMA user_version').user_version);
    res.setHeader('Content-Type','application/json');
    return res.end(JSON.stringify({storage,revision,maintenance:verifyOnly}));
   }
   if(req.method==='GET'&&serve(req,res))return;
   check(!verifyOnly,503,'Update verification is in progress.');
   check(req.method==='POST'&&req.headers.origin===c.origin&&req.headers['content-type']==='application/json'&&/^\/api\/[a-zA-Z]+$/.test(req.url));
   const auth=req.headers.authorization;
   if(auth)check(client&&/^Bearer [\w-]{43}$/.test(auth)&&!req.headers.cookie);
   const cookie=auth?'inline:'+hash(auth.slice(7)):req.headers.cookie?.match(/(?:^|; )__Host-forge=([\w-]+)/)?.[1];
   // Authenticate before buffering a large save. The actual save rechecks
   // the session, grant, document lease and revision inside its transaction.
   const writer=req.url==='/api/save'?call('saveReady',{},cookie).name:undefined;
   const input=await read(req,writer);
   let encoded;
   const result=await call(req.url.slice(5),input,cookie,peer,(name,value)=>{encoded=reserve(res,name,value)});
   if('cookie' in result){
    res.setHeader('Set-Cookie','__Host-forge='+result.cookie+'; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age='+(result.cookie?3600:0));
    delete result.cookie;
   }
   res.setHeader('Content-Type','application/json');
   res.end(encoded??JSON.stringify(result));
  }catch(error){
   if(!req.complete)res.setHeader('Connection','close');
   res.statusCode=error.status||503;
   res.end(JSON.stringify({error:error.status?error.message:'Unable to complete request. Check storage and document data.'}));
  }
 });
 server.requestTimeout=15000;
 server.listen(8443,'0.0.0.0');
}
