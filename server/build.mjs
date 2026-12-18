import {build} from 'esbuild';
import {copyFileSync,mkdirSync} from 'node:fs';
mkdirSync('public',{recursive:true});
for(const file of ['index.html','style.css'])copyFileSync(file,'public/'+file);
await build({entryPoints:['client.mjs'],bundle:true,outfile:'public/client.js',minify:true});
await build({entryPoints:['main.mjs'],bundle:true,platform:'node',format:'cjs',outfile:'runtime.cjs'});
