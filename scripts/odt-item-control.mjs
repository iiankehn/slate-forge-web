import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {exportODT,importODTDocument} from '../src/odt.mjs';

const [file,mode,container]=process.argv.slice(2);
if(mode==='generate'){
 const revision=(kind,middle)=>({
  type:'blockRevision',attrs:{id:'item',kind,author:'Report editor',date:'2026-12-12T12:00:00.000Z'},
  content:[{type:'bulletList',content:['Collect notes',middle,'Send report'].map(text=>({
   type:'listItem',content:[{type:'paragraph',content:[{type:'text',text}]}]
  }))}]
 });
 const paragraph=text=>({type:'paragraph',content:[{type:'text',text}]});
 const cell=(...content)=>({type:'tableCell',content});
 const row=(...content)=>({type:'tableRow',content});
 const changed=['delete','insert'].map((kind,i)=>({
  type:'blockRevision',attrs:revision(kind,'').attrs,content:[paragraph(i?'Approve draft':'Review draft')]
 }));
 const table={type:'table',content:[
  row(cell(paragraph('Collect notes')),cell(...changed)),
  row(cell(paragraph('Check dates')),cell(paragraph('Send report')))
 ]};
 const model={type:'doc',content:container==='cell'?[table]:[revision('delete','Review draft'),revision('insert','Approve draft')]};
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
 if(container==='cell'){
  const tables=dom.querySelectorAll('table');
  assert.equal(tables.length,1);
  assert.deepEqual([...tables[0].rows].map(row=>[...row.cells].map(cell=>[cell.colSpan,cell.rowSpan,cell.textContent])),
   [[[1,1,'Collect notes'],[1,1,middle]],[[1,1,'Check dates'],[1,1,'Send report']]]);
 }else{
  assert.equal(dom.querySelectorAll('ul,ol').length,1);
  assert.deepEqual([...dom.querySelectorAll('ul > li')].map(n=>n.textContent),['Collect notes',middle,'Send report']);
 }
 const ranges=[...dom.querySelectorAll('[data-forge-change]')].map(n=>[JSON.parse(decodeURIComponent(n.dataset.forgeChange)).kind,n.textContent]);
 assert.deepEqual(ranges,mode==='pending'?[['delete','Review draft'],['insert','Approve draft']]:[]);
}
