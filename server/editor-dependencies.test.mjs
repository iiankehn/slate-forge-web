// Exercise the shared tests with the same dependency selection as Server's
// temporary editor build. Importing the original paths would test Web's pins.
import {after} from 'node:test';
import {cpSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {editorModules} from './editor-build.mjs';

const dir=mkdtempSync(join(tmpdir(),'forge-editor-check-'));
after(()=>rmSync(dir,{recursive:true,force:true}));
editorModules(dir);
cpSync('../src',join(dir,'src'),{recursive:true});
for(const name of ['file-safety','docx-import','pdf-signing','pdf-security']){
 const file='test/'+name+'.test.mjs';
 cpSync('../'+file,join(dir,file));
 await import(pathToFileURL(join(dir,file)));
}
