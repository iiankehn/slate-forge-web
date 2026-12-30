import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {build} from 'esbuild';
import {JSDOM} from 'jsdom';
import {IDBFactory} from 'fake-indexeddb';
import {PDFDocument} from 'pdf-lib';

test('a slow PDF preview cannot discard typing into a premature field',async()=>{
 const pdf=await PDFDocument.create(),page=pdf.addPage([400,400]);
 for(const name of ['Name','Reference']){
  const field=pdf.getForm().createTextField(name);
  field.addToPage(page,{x:20,y:name==='Name'?100:200,width:200,height:30});
  if(name==='Reference')field.enableReadOnly();
 }
 const file=new File([await pdf.save()],'Example.pdf');
 const bundle=await build({stdin:{contents:"import {createPDFWorkspace} from './src/pdf-workspace.mjs';window.createPDFWorkspace=createPDFWorkspace;",resolveDir:process.cwd()},bundle:true,format:'iife',platform:'browser',target:'es2022',write:false,logLevel:'silent'});
 const w=new JSDOM('<main></main>',{url:'https://editor.example/',runScripts:'outside-only'}).window;
 Object.defineProperty(w,'crypto',{value:webcrypto});
 Object.assign(w,{indexedDB:new IDBFactory(),structuredClone,TextEncoder,TextDecoder,File,Blob,DOMMatrix:class{}});
 w.eval(bundle.outputFiles[0].text);
 const root=w.document.querySelector('main'),input=()=>root.querySelector('[data-pdf-field="Name"]');
 const ready=Promise.withResolvers(),release=Promise.withResolvers();
 let dispose;
 try{
  dispose=await w.createPDFWorkspace(root,{workspace:'slow',renderPage:async()=>{
   ready.resolve();
   await release.promise;
   return {canvas:w.document.createElement('canvas'),viewport:{width:400,height:400},count:1};
  }});
  const opening=root.querySelector('#pdfFile').onchange({target:{files:[file]}});
  await ready.promise;
  const apply=root.querySelector('#pdfApplyFields');
  assert.ok(input().matches(':disabled'));
  assert.ok(apply.matches(':disabled'));
  release.resolve();
  await opening;
  assert.ok(!input().matches(':disabled'));
  assert.ok(!apply.matches(':disabled'));
  assert.ok(root.querySelector('[data-pdf-field="Reference"]').matches(':disabled'));
 }finally{release.resolve();dispose?.();w.close()}
});
