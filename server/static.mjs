import {readFileSync,readdirSync,statSync,createReadStream} from 'node:fs';
import {extname} from 'node:path';
const types={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon','.wasm':'application/wasm','.json':'application/json','.webmanifest':'application/manifest+json','.txt':'text/plain'};
export function staticSite(dir,client){
 const assets=new Map();
 function walk(path){
  for(const name of readdirSync(dir+path)){
   const file=path+name;
   if(statSync(dir+file).isDirectory())walk(file+'/');
   else assets.set(file,dir+file);
  }
 }
 walk('/');
 const hashes=JSON.parse(readFileSync('editor-hashes.json','utf8')).join(' ');
 return (req,res)=>{
  const path=decodeURIComponent(req.url.split('?')[0]);
  const file=assets.get(path.endsWith('/')?path+'index.html':path);
  if(!file)return false;
  if(path.startsWith('/editor/')){
   const ancestor=client&&req.url==='/editor/?inline'?client:"'none'";
   res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self' 'wasm-unsafe-eval' "+hashes+"; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' blob: data:; frame-src 'self' blob:; base-uri 'none'; frame-ancestors "+ancestor+"; form-action 'none'");
  }
  res.setHeader('Content-Type',types[extname(file)]||'application/octet-stream');
  const stream=createReadStream(file);
  stream.on('error',()=>res.destroy());
  res.on('close',()=>stream.destroy());
  stream.pipe(res);
  return true;
 };
}
