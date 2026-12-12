import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {exportODT,importODTDocument} from '../src/odt.mjs';

const [file,mode]=process.argv.slice(2);
if(mode==='generate'){
 const revision=(kind,middle)=>({
  type:'blockRevision',attrs:{id:'item',kind,author:'Report editor',date:'2026-12-12T12:00:00.000Z'},
  content:[{type:'bulletList',content:['Collect notes',middle,'Send report'].map(text=>({
   type:'listItem',content:[{type:'paragraph',content:[{type:'text',text}]}]
  }))}]
 });
 const model={type:'doc',content:[revision('delete','Review draft'),revision('insert','Approve draft')]};
 const original=structuredClone(model);
 writeFileSync(file,exportODT(model,{trackChanges:true}));
 assert.deepEqual(model,original);
}else{
 const Parser=new JSDOM('').window.DOMParser;
 const result=importODTDocument(new Uint8Array(readFileSync(file)),Parser);
 assert.deepEqual(result.warnings,[]);
 assert.ok(!result.retainedReview);
 const dom=new Parser().parseFromString(result.html,'text/html');
 const middle={pending:'Review draftApprove draft',AcceptAllTrackedChanges:'Approve draft',RejectAllTrackedChanges:'Review draft'}[mode];
 assert.equal(dom.querySelectorAll('ul,ol').length,1);
 assert.deepEqual([...dom.querySelectorAll('ul > li')].map(n=>n.textContent),['Collect notes',middle,'Send report']);
 const ranges=[...dom.querySelectorAll('[data-forge-change]')].map(n=>[JSON.parse(decodeURIComponent(n.dataset.forgeChange)).kind,n.textContent]);
 assert.deepEqual(ranges,mode==='pending'?[['delete','Review draft'],['insert','Approve draft']]:[]);
}
