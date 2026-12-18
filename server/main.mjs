import {createServer} from 'node:https';
import {readFileSync} from 'node:fs';
import {config,connect,initialize,snapshot,check} from './store.mjs';
import {service} from './service.mjs';
process.umask(0o077);
const c=config(),command=process.argv[2];
if(command==='init')console.log('Single-use steward invitation (24 hours)',initialize(c));
else if(['backup','restore'].includes(command))snapshot(c,'/backup/forge.sqlite',command==='restore');
else{
 check(command==='serve');
 const tls={cert:readFileSync('/tls/fullchain.pem'),key:readFileSync('/tls/key.pem'),minVersion:'TLSv1.2'};
 const call=service(connect(c)),host=new URL(c.origin).host;
 const assets=new Map([['/', ['index.html','text/html']],['/client.js',['client.js','text/javascript']],['/style.css',['style.css','text/css']]]);
 const server=createServer(tls,async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
  res.setHeader('Strict-Transport-Security','max-age=31536000');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  try{
   check(req.headers.host===host);
   if(req.method==='GET'&&assets.has(req.url)){
    const [file,type]=assets.get(req.url);
    res.setHeader('Content-Type',type+'; charset=utf-8');
    return res.end(readFileSync('public/'+file));
   }
   check(req.method==='POST'&&req.headers.origin===c.origin&&req.headers['content-type']==='application/json'&&/^\/api\/[a-zA-Z]+$/.test(req.url));
   let bytes=0;const parts=[];
   for await(const part of req){bytes+=part.length;check(bytes<5000000,413,'Document too large');parts.push(part)}
   const cookie=req.headers.cookie?.match(/(?:^|; )__Host-forge=([\w-]+)/)?.[1];
   const result=call(req.url.slice(5),JSON.parse(Buffer.concat(parts)),cookie);
   if('cookie' in result){
    res.setHeader('Set-Cookie','__Host-forge='+result.cookie+'; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age='+(result.cookie?3600:0));
    delete result.cookie;
   }
   res.setHeader('Content-Type','application/json');
   res.end(JSON.stringify(result));
  }catch(error){
   res.statusCode=error.status||503;
   res.end(JSON.stringify({error:error.status?error.message:'Unable to complete request. Check storage and document data.'}));
  }
 });
 server.requestTimeout=15000;
 server.listen(8443,'0.0.0.0');
}
