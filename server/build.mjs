import {build} from 'esbuild';
import {copyFileSync,mkdirSync} from 'node:fs';
import {buildEditor} from './editor-build.mjs';
mkdirSync('public',{recursive:true});
buildEditor();
for(const file of ['index.html','style.css'])copyFileSync(file,'public/'+file);
await build({entryPoints:['client.mjs'],bundle:true,outfile:'public/client.js',minify:true});
await build({entryPoints:['start.mjs'],bundle:true,external:['./app.js','./manage-frame.js'],format:'esm',outfile:'public/editor/start.js',minify:true});
await build({entryPoints:['main.mjs'],bundle:true,platform:'node',format:'cjs',outfile:'runtime.cjs'});
