import {createWorkspaceBackup,readWorkspaceBackup} from '../src/workspace-backup.mjs';
import fs from 'node:fs';import test from 'node:test';import assert from 'node:assert/strict';import {JSDOM} from 'jsdom';import {Packer} from 'docx';import {unzipSync,strFromU8} from 'fflate';import {getSchema} from '@tiptap/core';import StarterKit from '@tiptap/starter-kit';import {Table,TableRow,TableCell,TableHeader} from '@tiptap/extension-table';import {DOMParser as PMParser,DOMSerializer} from '@tiptap/pm/model';import createDOMPurify from 'dompurify';
import {ColumnSection,sectionAttrs} from '../src/sections.mjs';import {ParagraphDesign,PageBreak} from '../src/editor-extensions.mjs';import {FootnoteNode} from '../src/references.mjs';import {createSanitizer} from '../src/file-safety.mjs';import {continuousWordContent} from '../src/continuous-word-content.mjs';import {nestedWordSectionPlan} from '../src/word-section-plan.mjs';import {buildDocx} from '../src/docx-export.mjs';import {importDOCX} from '../src/docx-import.mjs';import {paginateDocument} from '../src/pagination.mjs';
const window=new JSDOM('').window,Parser=window.DOMParser,schema=getSchema([StarterKit,ColumnSection,ParagraphDesign,PageBreak,FootnoteNode,Table,TableRow,TableCell,TableHeader]),W='http://schemas.openxmlformats.org/wordprocessingml/2006/main',layout={notePlacement:'page'},p=(text,attrs={})=>({type:'paragraph',attrs,content:[{type:'text',text}]}),cell=(text,attrs={})=>({type:'tableCell',attrs,content:[p(text)]}),row=(...content)=>({type:'tableRow',content}),horizontal=()=>({type:'table',content:[row(cell('Merged heading',{colspan:2})),row(cell('Left'),cell('Right'))]}),vertical=()=>({type:'table',content:[row(cell('Tall',{rowspan:2}),cell('Top')),row(cell('Bottom'))]}),section=(content,attrs={})=>({type:'columnSection',attrs:sectionAttrs({columns:1,pageBreak:true,...attrs}),content}),source=content=>({type:'doc',content:[section([p('Parent opening'),section(content,{columns:2,pageBreak:false}),p('Parent return')])]}),notes=()=>({type:'paragraph',content:[{type:'text',text:'References '},{type:'footnote',attrs:{text:'First note café',number:1}},{type:'text',text:' and '},{type:'footnote',attrs:{text:'Second note',number:2}}]});
function reopen(bytes){return importDOCX(bytes,Parser).then(result=>{const host=window.document.createElement('div');host.innerHTML=createSanitizer(createDOMPurify(window))(result.html);return {...result,host,model:PMParser.fromSchema(schema).parse(host).toJSON()}})}
const spans=host=>[...host.querySelectorAll('table')].map(t=>[...t.rows].map(r=>[...r.cells].map(c=>[c.rowSpan,c.colSpan,c.textContent])));
test('continuous Word plans preserve merged grids, direct keep/break settings and inline notes without mutation',()=>{const model=source([p('Kept',{keepTogether:true,keepWithNext:true}),notes(),vertical(),{type:'pageBreak'},p('New page',{pageBreakBefore:true})]),before=JSON.stringify(model);assert.ok(continuousWordContent(model.content[0].content[1].content));const plan=nestedWordSectionPlan(model,layout);assert.deepEqual(plan.map(r=>r.attrs.columns),[1,2,1]);assert.deepEqual(plan.map(r=>r.attrs.pageBreak),[true,false,false]);assert.equal(JSON.stringify(model),before)});
test('vertical merged cells survive three sanitized continuous Word exchanges',async()=>{const model=source([p('Column text'),vertical()]),before=JSON.stringify(model);let current=model,settings=layout;for(let pass=0;pass<3;pass++){const result=await reopen(await Packer.toBuffer(buildDocx(current,settings,'Merged columns')));assert.deepEqual(result.warnings,[]);assert.deepEqual(spans(result.host),[[[[2,1,'Tall'],[1,1,'Top']],[[1,1,'Bottom']]]]);current=result.model;settings=result.layout}assert.equal(JSON.stringify(model),before)});
test('invalid merged grids, overlapping spans, custom widths and embedded tables still refuse without mutation',()=>{const invalid=[
 {type:'table',content:[row(cell('Left'),cell('Right')),row(cell('Later',{colspan:2}))]},
 {type:'table',content:[row(cell('Wide',{colspan:4})),row(cell('A'),cell('B'),cell('C'),cell('D'))]},
 {type:'table',content:[row(cell('A'),cell('B'),cell('C')),row(cell('A'),cell('Partial',{colspan:2})),row(cell('A'),cell('B'),cell('C'))]},
 {type:'table',content:[row(cell('Left span',{colspan:2}),cell('C')),row(cell('A'),cell('B'),cell('C')),row(cell('Left span',{colspan:2}),cell('C')),row(cell('A'),cell('B'),cell('C'))]},
 {type:'table',content:[row(cell('Left span',{colspan:2}),cell('Tall',{rowspan:2})),row(cell('A'),cell('B'))]},
 {type:'table',content:[horizontal().content[0],...horizontal().content]},
 {type:'table',content:[row(cell('No data',{colspan:2}))]}
 ];for(const attrs of [{colspan:0},{colspan:101},{rowspan:3},{colspan:1.5},{colwidth:[80]}]){const t=horizontal();t.content[0].content[0].attrs=attrs;invalid.push(t)}const ragged=horizontal();ragged.content[1].content.pop();invalid.push(ragged);const overlap={type:'table',content:[row(cell('A'),cell('B',{rowspan:2})),row(cell('C',{colspan:2}))]};invalid.push(overlap);for(const t of invalid){const model=source([t]),before=JSON.stringify(model);assert.throws(()=>buildDocx(model,layout,'Invalid'),/automatic cell widths/);assert.equal(JSON.stringify(model),before)}});
test('keep flags, direct page breaks and footnote contents survive three native exchanges',async()=>{const model=source([p('Kept',{keepTogether:true,keepWithNext:true}),notes(),{type:'pageBreak'},p('After direct break'),p('After paragraph break',{pageBreakBefore:true})]),before=JSON.stringify(model);let current=model,settings=layout;for(let pass=0;pass<3;pass++){const bytes=await Packer.toBuffer(buildDocx(current,settings,'Column pagination')),xml=new Parser().parseFromString(strFromU8(unzipSync(bytes)['word/document.xml']),'application/xml');assert.equal(xml.getElementsByTagNameNS(W,'footnoteReference').length,2);const props=[...xml.getElementsByTagNameNS(W,'sectPr')];assert.deepEqual(props.slice(1).map(n=>n.getElementsByTagNameNS(W,'type')[0]?.getAttributeNS(W,'val')),['continuous','continuous']);const result=await reopen(bytes);assert.deepEqual(result.warnings,[]);assert.equal(result.layout.notePlacement,'page');assert.deepEqual([...result.host.querySelectorAll('sup[data-forge-footnote]')].map(n=>decodeURIComponent(n.getAttribute('data-note-text'))),['First note café','Second note']);const kept=[...result.host.querySelectorAll('p')].find(n=>n.textContent==='Kept');assert.equal(kept.getAttribute('data-keep-together'),'true');assert.equal(kept.getAttribute('data-keep-next'),'true');assert.equal(result.host.querySelectorAll('[data-page-break],[data-break-before="true"]').length,2);current=result.model;settings=result.layout}assert.equal(JSON.stringify(model),before)});
test('ordinary Word documents retain their default note placement and actual footnotes reopen as page notes',async()=>{const plain=await reopen(await Packer.toBuffer(buildDocx({type:'doc',content:[p('Plain')]},{},'Plain')));assert.equal(plain.layout.notePlacement,'end');const native=await reopen(await Packer.toBuffer(buildDocx({type:'doc',content:[notes()]},{notePlacement:'end'},'Native footnotes')));assert.equal(native.layout.notePlacement,'page');assert.equal(native.host.querySelectorAll('[data-forge-footnote]').length,2)});
test('preview keeps direct continuous breaks on separate physical pages without creating a restoration page',async()=>{const dom=new JSDOM('<div id="pages"></div>'),saved={document:globalThis.document,DOMParser:globalThis.DOMParser};Object.assign(globalThis,{document:dom.window.document,DOMParser:dom.window.DOMParser});Object.defineProperties(dom.window.HTMLElement.prototype,{clientHeight:{configurable:true,get(){return 200}},scrollHeight:{configurable:true,get(){return 0}},clientWidth:{configurable:true,get(){return 1000}},scrollWidth:{configurable:true,get(){return 0}}});try{const model=source([p('Before direct break'),{type:'pageBreak'},p('After direct break'),p('After paragraph break',{pageBreakBefore:true})]),host=document.createElement('div');host.append(DOMSerializer.fromSchema(schema).serializeFragment(schema.nodeFromJSON(model).content,{document}));const root=document.getElementById('pages');await paginateDocument(root,host.innerHTML,layout);assert.equal(root.querySelectorAll('.preview-page').length,3);const bodies=[...root.querySelectorAll('.preview-body')].map(n=>n.textContent);assert.ok(bodies[0].includes('Before direct break'));assert.ok(bodies[1].includes('After direct break'));assert.ok(bodies[2].includes('After paragraph break'));assert.ok(bodies[2].includes('Parent return'))}finally{Object.assign(globalThis,saved);dom.window.close()}});
test('table-cell notes, embedded paragraph pagination and inner scopes retain explicit refusal',()=>{for(const content of [[{type:'footnote',attrs:{text:'Block note'}}],[{type:'bulletList',content:[{type:'listItem',content:[p('Embedded keep',{keepTogether:true})]}]}],[section([p('Inner')])]])assert.equal(continuousWordContent(content),false);const table=horizontal();table.content[0].content[0].content=[notes()];assert.equal(continuousWordContent([table]),false);const paged=horizontal();paged.content[0].content[0].content=[p('Embedded page',{pageBreakBefore:true})];assert.equal(continuousWordContent([paged]),false)});

test('actual Writer resave maps direct page breaks to five current native sections without losing markers',async()=>{const result=await reopen(new Uint8Array(fs.readFileSync(new URL('./fixtures/office-probes/continuous-layout-evidence/page-breaks-resaved.docx',import.meta.url))));assert.deepEqual(result.warnings,[]);const sections=[...result.host.querySelectorAll('section[data-forge-section]')],attrs=sections.map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section'))));assert.deepEqual(attrs.map(a=>a.columns),[1,2,2,2,1]);assert.deepEqual(attrs.map(a=>a.pageBreak),[false,false,true,true,false]);for(const [index,marker]of [[1,'Before direct break'],[2,'After direct break'],[3,'After paragraph break'],[4,'Portrait return']])assert.ok(sections[index].textContent.includes(marker));assert.equal(result.host.querySelectorAll('[data-page-break],[data-break-before="true"]').length,0)});

test('actual Writer explicit-break sections restore a flat single-column run on the third preview page',async()=>{const result=await reopen(new Uint8Array(fs.readFileSync(new URL('./fixtures/office-probes/continuous-layout-evidence/page-breaks-resaved.docx',import.meta.url)))),dom=new JSDOM('<div id="pages"></div>'),saved={document:globalThis.document,DOMParser:globalThis.DOMParser};Object.assign(globalThis,{document:dom.window.document,DOMParser:dom.window.DOMParser});Object.defineProperties(dom.window.HTMLElement.prototype,{clientHeight:{configurable:true,get(){return 200}},scrollHeight:{configurable:true,get(){return 0}},clientWidth:{configurable:true,get(){return 1000}},scrollWidth:{configurable:true,get(){return 0}}});try{const root=document.getElementById('pages'),preview=await paginateDocument(root,result.host.innerHTML,result.layout),bodies=[...root.querySelectorAll('.preview-body')].map(n=>n.textContent);assert.equal(preview.pages,3);for(const [index,marker]of [[0,'Before direct break'],[1,'After direct break'],[2,'After paragraph break'],[2,'Portrait return']])assert.ok(bodies[index].includes(marker));assert.deepEqual([...root.querySelectorAll('.preview-page-number')].map(n=>n.textContent),['1','2','3']);assert.deepEqual(preview.warnings,[])}finally{Object.assign(globalThis,saved);dom.window.close()}});

test('merged headings retain spans, parent restoration and the original HTML and backup model',async()=>{
 for(const columns of [1,3])assert.equal(continuousWordContent([horizontal()],columns),false);
 const combined=vertical();
 combined.content.unshift(horizontal().content[0]);
 const later=horizontal();
 later.content.unshift(row(cell('Start'),cell('End')));
 const wide={type:'table',content:[row(cell('Group heading',{colspan:3})),row(cell('Left'),cell('Middle'),cell('Right'))]};
 const laterWide=structuredClone(wide);
 laterWide.content.unshift(row(cell('Start'),cell('Center'),cell('End')));
 const multiple=[2,3].map(width=>({type:'table',content:['Alpha','Beta'].flatMap(label=>[
  row(cell('Group '+label,{colspan:width})),
  row(cell(label+' tall',{rowspan:2}),cell(label+' top'),...(width===3?[cell('Extra top')]:[])),
  row(cell(label+' bottom'),...(width===3?[cell('Extra bottom')]:[]))
 ])}));
 const partial={type:'table',content:[
  row(cell('Span label',{colspan:2}),cell('Adjacent value')),
  row(cell('Left data'),cell('Middle data'),cell('Right data'))
 ]};
 const rightPartial=structuredClone(partial);
 rightPartial.content[0].content.reverse();
 const laterPartial=structuredClone(partial);
 laterPartial.content.unshift(row(cell('Opening left'),cell('Opening middle'),cell('Opening right')));
 const rightLaterPartial=structuredClone(laterPartial);
 rightLaterPartial.content[1].content.reverse();

 const [opening,merged,following]=rightLaterPartial.content;
 const verticalStart=row(cell('Tall',{rowspan:2}),cell('Opening middle'),cell('Opening right'));
 const verticalEnd=row(cell('Next middle'),cell('Next right'));
 for(const rows of [[opening,merged],[opening,merged,following,merged,following],
                    [verticalStart,verticalEnd,merged,following]]){
  const original=source([{type:'table',content:rows}]),before=structuredClone(original);
  assert.throws(()=>buildDocx(original,layout,'Unsupported span'),/Continuous columns support/);
  assert.deepEqual(original,before);
 }

 for(const table of [horizontal(),combined,later,wide,laterWide,...multiple,partial,rightPartial,laterPartial,rightLaterPartial]){
  const original=source([p('Column text'),table]);
  const before=structuredClone(original);
  const host=window.document.createElement('div');
  const serializer=DOMSerializer.fromSchema(schema);
  host.append(serializer.serializeFragment(schema.nodeFromJSON(original).content,{document:window.document}));
  const originalHTML=host.innerHTML;
  const expected=spans(host);
  const headingIndex=table.content.findIndex(row=>row.content.some(cell=>cell.attrs?.colspan>1));
  const cellIndex=table.content[headingIndex].content.findIndex(cell=>cell.attrs?.colspan>1);
  const heading=table.content[headingIndex].content[cellIndex];
  assert.deepEqual(expected[0][headingIndex][cellIndex],[1,heading.attrs.colspan,heading.content[0].content[0].text]);
  assert.equal(host.querySelectorAll('section section').length,1);
  let current=original,settings=layout;
  for(let pass=0;pass<3;pass++){
   const bytes=await Packer.toBuffer(buildDocx(current,settings,'Heading'));
   const xml=new Parser().parseFromString(strFromU8(unzipSync(bytes)['word/document.xml']),'application/xml');
   const rows=[...xml.getElementsByTagNameNS(W,'tr')];
   const keeps=rows.map(row=>[...row.getElementsByTagNameNS(W,'keepNext')].some(flag=>!['false','0'].includes(flag.getAttributeNS(W,'val'))));
   assert.deepEqual(keeps,table.content.map(row=>row.content.some(cell=>cell.attrs?.colspan>1)));
   const result=await reopen(bytes);
   assert.deepEqual(result.warnings,[]);
   assert.deepEqual(spans(result.host),expected);
   const runs=result.model.content.filter(node=>node.type==='columnSection');
   assert.deepEqual(runs.map(run=>run.attrs.columns),[1,2,1]);
   assert.deepEqual(runs.map(run=>run.attrs.pageBreak),[false,false,false]);
   assert.match(result.host.textContent,/Parent return/);
   current=result.model;
   settings=result.layout;
  }
  assert.deepEqual(original,before);
  host.replaceChildren(serializer.serializeFragment(schema.nodeFromJSON(original).content,{document:window.document}));
  assert.equal(host.innerHTML,originalHTML);
  const backup=createWorkspaceBackup({docs:[{content:original}],trash:[]});
  assert.deepEqual(readWorkspaceBackup(backup).workspace.docs[0].content,before);
 }
});
