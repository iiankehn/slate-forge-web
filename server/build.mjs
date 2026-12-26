import {build} from 'esbuild';
import {copyFileSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {buildEditor} from './editor-build.mjs';
mkdirSync('public',{recursive:true});
buildEditor();
for(const file of ['index.html','style.css'])copyFileSync(file,'public/'+file);
await build({entryPoints:['client.mjs'],bundle:true,outfile:'public/client.js',minify:true});
await build({entryPoints:['start.mjs'],bundle:true,external:['./app.js','./manage-frame.js'],format:'esm',outfile:'public/editor/start.js',minify:true});
await build({entryPoints:['main.mjs'],bundle:true,platform:'node',format:'cjs',outfile:'runtime.cjs'});

// Include the license and copyright files for every locked Server dependency.
const notices=[];
for(const [dir,info] of Object.entries(JSON.parse(readFileSync('package-lock.json')).packages)){
 if(!dir)continue;
 const files=readdirSync(dir).filter(file=>/^(license|copyrightnotice|notice)(\.|$)/i.test(file));
 if(!files.length)throw Error('Missing license for '+dir);
 notices.push(dir+' '+info.version+' ('+info.license+')',...files.map(file=>readFileSync(dir+'/'+file,'utf8')));
}
writeFileSync('public/server-licenses.txt',notices.join('\n\n'));
