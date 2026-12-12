import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {JSDOM} from 'jsdom';import createDOMPurify from 'dompurify';import {getSchema} from '@tiptap/core';import StarterKit from '@tiptap/starter-kit';import {TableKit} from '@tiptap/extension-table';import {EditorState} from '@tiptap/pm/state';import {history,undo,redo} from '@tiptap/pm/history';import {zipSync,unzipSync,strToU8,strFromU8} from 'fflate';
import {exportODT,importODTDocument} from '../src/odt.mjs';import {odtEditorContent} from '../src/odt-editor-content.mjs';import {BlockRevision,blockReviewItems,decideBlocks} from '../src/block-review.mjs';import {ChangeMark,CommentMark,CommentAnchor,reviewItems} from '../src/review.mjs';import {ParagraphDesign} from '../src/editor-extensions.mjs';import {TableDesign} from '../src/object-design.mjs';import {createSanitizer} from '../src/file-safety.mjs';
const w=new JSDOM('').window,Parser=w.DOMParser,schema=getSchema([StarterKit,TableKit,TableDesign,ParagraphDesign,BlockRevision,ChangeMark,CommentMark,CommentAnchor]),TEXT='urn:oasis:names:tc:opendocument:xmlns:text:1.0';
const p=(text='',attrs={})=>({type:'paragraph',attrs,content:text?[{type:'text',text}]:[]}),doc=(...content)=>({type:'doc',content}),r=(kind,content,id='container')=>({type:'blockRevision',attrs:{id,kind,author:'Structure <Reviewer>',date:'2026-11-13T00:00:00.000Z'},content}),list=(ordered=false,start=1)=>({type:ordered?'orderedList':'bulletList',attrs:ordered?{start}:{},content:['One','Two'].map(s=>({type:'listItem',content:[p(s)]}))}),cell=(text,attrs={},header=false)=>({type:header?'tableHeader':'tableCell',attrs,content:[p(text)]}),row=(...content)=>({type:'tableRow',content}),table=()=>({type:'table',attrs:{tableStyle:'grid',tablePalette:'sage',tableDensity:'comfortable'},content:[row(cell('A'),cell('B')),row(cell('C'),cell('D'))]});
function read(bytes){const result=importODTDocument(bytes,Parser),value=odtEditorContent(result,schema,createSanitizer(createDOMPurify(w)),w.document);assert.equal(typeof value,'object');const document=schema.nodeFromJSON(value);document.check();return {...result,document}}
function decide(document,accept){let state=EditorState.create({schema,doc:document,plugins:[history()]});state=state.apply(decideBlocks(state,null,accept));state.doc.check();return state}
function view(node){const attrs={};for(const key of ['level','start','colspan','rowspan','indent','paragraphSpacing','keepTogether','widowControl','tableStyle','tablePalette','tableDensity'])if(node.attrs[key]!==undefined)attrs[key]=node.attrs[key];if(node.type.name==='heading'&&attrs.paragraphSpacing===null)attrs.paragraphSpacing='6pt';return {type:node.type.name,attrs,...(node.isText?{text:node.text}:{}),...(node.childCount?{content:node.content.content.map(view)}:{})}}
const expected=(source,accept)=>view(decide(schema.nodeFromJSON(source),accept).doc);
function modify(bytes,change){const files=unzipSync(bytes),xml=new Parser().parseFromString(strFromU8(files['content.xml']),'application/xml');change(xml);files['content.xml']=strToU8(xml.documentElement.outerHTML);return zipSync(files)}
const cases={};for(const kind of ['insert','delete'])for(const [name,block]of Object.entries({bullet:list(),numbered:list(true,3),table:table()}))cases[kind+'-'+name]=doc(p('Before'),r(kind,[block]),p('After'));
for(const kind of ['insert','delete']){const nested=list(true,5);nested.content[0].content.push(list());cases[kind+'-nestedList']=doc(p('Before'),r(kind,[nested]),p('After'));const merged=table();merged.content=[row(cell('Merged',{colspan:2,rowspan:2}),cell('Top')),row(cell('Bottom')),row(cell('Grid A'),cell('Grid B'),cell('Grid C'))];cases[kind+'-mergedTable']=doc(p('Before'),r(kind,[merged]),p('After'));const designed=table();designed.attrs={tableStyle:'striped',tablePalette:'ink',tableDensity:'compact'};designed.content[0].content.forEach(c=>c.type='tableHeader');cases[kind+'-designedTable']=doc(p('Before'),r(kind,[designed]),p('After'));cases[kind+'-multipleBlocks']=doc(p('Before'),r(kind,[list(true,4),p('Between'),table()]),p('After'));const spaced=list();spaced.content[0].content[0]=p(' Left  \tRight ');cases[kind+'-whitespace']=doc(p('Before'),r(kind,[spaced]),p('After'))}
for(const kind of ['insert','delete']){const rich=list();rich.content[0].content[0].content[0].marks=[{type:'bold'},{type:'comment',attrs:{id:'note',body:'Retained comment',author:'Reader'}}];rich.content[1].content[0].content[0].marks=[{type:'italic'},{type:'link',attrs:{href:'https://example.com/'}}];cases[kind+'-richList']=doc(p('Before'),r(kind,[rich]),p('After'));const design={indent:2,paragraphSpacing:'12pt',keepTogether:true,widowControl:false};cases[kind+'-paragraphDesign']=doc(p('Before',design),r(kind,[table()]),p('After',design));const blank=list();blank.content[0].content[0]=p();cases[kind+'-emptyItem']=doc(p('Before'),r(kind,[blank]),p('After'));const combined=table();combined.content[1].content[1].content.push(list(true,8));cases[kind+'-listInTable']=doc(p('Before'),r(kind,[combined]),p('After'));}
for(const [type,block]of Object.entries({list:list(true,3),table:table()})){for(const [edge,a,b]of [['left','','After'],['right','Before',''],['both','','']])cases['delete-'+type+'-empty-'+edge]=doc(p(a),r('delete',[block]),p(b));cases['insert-'+type+'-empty-anchor']=doc(p('Before'),r('insert',[block]),p())}
for(const kind of ['insert','delete'])cases[kind+'-headingAndList']=doc(p('Before'),r(kind,[{type:'heading',attrs:{level:2},content:[{type:'text',text:'Heading'}]},list()]),p('After'));
for(const kind of ['insert','delete']){const covered=table();covered.content=[row(cell('A',{rowspan:2}),cell('B',{rowspan:2})),row()];cases[kind+'-coveredRow']=doc(p('Before'),r(kind,[covered]),p('After'))}
cases.leadingInsert=doc(r('insert',[list(true,7)]),p('After'));
cases.independentChanges=doc(p('Before'),r('delete',[list()],'old'),p('Middle'),r('insert',[table()],'new'),p('After'));
cases.separateDeletions=doc(p('Before'),r('delete',[list()],'a'),p('Between'),r('delete',[table()],'b'),p('After'));

test('whole-list/table ODT revisions preserve ordered editable structure and both decisions across export/reimport',()=>{for(const [name,source]of Object.entries(cases)){const original=JSON.stringify(source),first=read(exportODT(source,{trackChanges:true}));assert.equal(blockReviewItems(first.document).length,new Set(source.content.filter(n=>n.type==='blockRevision').map(n=>n.attrs.id)).size,name);for(const current of [first,read(exportODT(first.document.toJSON()))])for(const accept of [true,false])assert.deepEqual(view(decide(current.document,accept).doc),expected(source,accept),name+' '+accept);assert.equal(JSON.stringify(source),original)}});
test('container decisions retain reviewer metadata and are undoable/redoable',()=>{const first=read(exportODT(cases['delete-table'])),item=blockReviewItems(first.document)[0];assert.equal(item.author,'Structure <Reviewer>');assert.equal(item.date,'2026-11-13T00:00:00.000Z');let state=decide(first.document,false);assert.ok(undo(state,tr=>state=state.apply(tr)));assert.deepEqual(state.doc.toJSON(),first.document.toJSON());assert.ok(redo(state,tr=>state=state.apply(tr)));assert.deepEqual(view(state.doc),expected(cases['delete-table'],false))});
test('unanchored changes, incomplete containers, nested revisions and objects refuse before producing a native copy',()=>{for(const source of [doc(r('delete',[list()]),p('After')),doc(p('Before'),r('delete',[table()])),doc(p('Before'),r('insert',[list()])),doc(p('Before'),r('insert',[{type:'table',content:[]}]),p('After')),doc(p('Before'),r('insert',[r('insert',[list()])]),p('After'))])assert.throws(()=>exportODT(source),/ODT|structural|anchor/);const nested=list();nested.content[0].content[0].content[0].marks=[{type:'reviewChange',attrs:{id:'nested',kind:'insert'}}];assert.throws(()=>exportODT(doc(p('Before'),r('insert',[nested]),p('After'))),/nested/)});
test('malformed container endpoints, fields and repeated table expansion cannot escape validation',()=>{const bytes=exportODT(cases['insert-table']);for(const mode of ['duplicate','field','missing','repeat'])assert.throws(()=>read(modify(bytes,xml=>{const start=xml.getElementsByTagNameNS(TEXT,'change-start')[0];if(mode==='duplicate')start.after(start.cloneNode(true));if(mode==='missing')start.remove();if(mode==='field')xml.getElementsByTagNameNS('urn:oasis:names:tc:opendocument:xmlns:table:1.0','table-cell')[0].firstElementChild.append(xml.createElementNS(TEXT,'text:page-number'));if(mode==='repeat')xml.getElementsByTagNameNS('urn:oasis:names:tc:opendocument:xmlns:table:1.0','table-row')[0].setAttributeNS('urn:oasis:names:tc:opendocument:xmlns:table:1.0','table:number-rows-repeated','1001')})),/ODT|revision|Overlapping/,mode)});

test('all 39 actual Writer resaves preserve lists, numbering, table cells/design and both native review outcomes',()=>{const sources=JSON.parse(readFileSync(new URL('./fixtures/odt-containers/source.json',import.meta.url),'utf8'));assert.equal(Object.keys(sources).length,39);const failures=[];for(const [name,source]of Object.entries(sources))try{const first=read(new Uint8Array(readFileSync(new URL('./fixtures/odt-containers/'+name+'.odt',import.meta.url))));assert.equal(blockReviewItems(first.document).length,new Set(source.content.filter(n=>n.type==='blockRevision').map(n=>n.attrs.id)).size,name);for(const current of [first,read(exportODT(first.document.toJSON()))])for(const accept of [true,false])assert.deepEqual(view(decide(current.document,accept).doc),expected(source,accept),name+' '+accept)}catch(error){failures.push(name+': '+error.message)}assert.equal(failures.length,0,failures.join('\n'))});
test('rich list contents retain emphasis, links and inserted comments; deleted comments remain omitted',()=>{for(const kind of ['insert','delete']){const first=read(new Uint8Array(readFileSync(new URL('./fixtures/odt-containers/'+kind+'-richList.odt',import.meta.url)))),change=first.document.child(1),list=change.firstChild;assert.equal(list.child(0).firstChild.firstChild.marks.some(m=>m.type.name==='bold'),true);assert.equal(list.child(1).firstChild.firstChild.marks.some(m=>m.type.name==='italic'),true);assert.equal(list.child(1).firstChild.firstChild.marks.some(m=>m.type.name==='link'),true);assert.equal(reviewItems(first.document,'comment').length,kind==='insert'?1:0)}});
test('revision-store order cannot reorder independent deleted list/table blocks',()=>{const first=read(modify(exportODT(cases.separateDeletions),xml=>{const store=xml.getElementsByTagNameNS(TEXT,'tracked-changes')[0];store.replaceChildren(...[...store.children].reverse())}));assert.deepEqual(view(decide(first.document,false).doc),expected(cases.separateDeletions,false))});

test('permanently hidden logical table columns refuse after the observed Writer canonicalization loss',()=>{const hidden=table();hidden.content=[row(cell('Merged',{colspan:2,rowspan:2}),cell('Top')),row(cell('Bottom'))];for(const kind of ['insert','delete'])assert.throws(()=>exportODT(doc(p('Before'),r(kind,[hidden]),p('After'))),/collapses a table column/)});

test('adjacent independently reviewed deletions refuse after Writer merged their histories and inserted a blank',()=>{assert.throws(()=>exportODT(doc(p('Before'),r('delete',[list()],'a'),r('delete',[table()],'b'),p('After'))),/separate paragraph anchor/)});

test('container note metadata and unsupported list starts/continuation refuse without losing the pending decision',()=>{const noted=cases['insert-bullet'];assert.throws(()=>exportODT({...noted,content:noted.content.map(n=>n.type==='blockRevision'?{...n,attrs:{...n.attrs,body:'Native change note'}}:n)}),/notes/);assert.throws(()=>exportODT(doc(p('Before'),r('insert',[list(true,101)]),p('After'))),/start values/);const bytes=exportODT(cases['insert-numbered']);assert.throws(()=>read(modify(bytes,xml=>{const item=xml.getElementsByTagNameNS(TEXT,'list-item')[0];item.setAttributeNS(TEXT,'text:start-value','101')})),/start values/);assert.throws(()=>read(modify(bytes,xml=>{const list=xml.getElementsByTagNameNS(TEXT,'list')[0];list.setAttributeNS(TEXT,'text:continue-numbering','true');list.firstElementChild.removeAttributeNS(TEXT,'start-value')})),/explicit start/)});

import {DOMParser as PMParser} from '@tiptap/pm/model';
import {decideAllChanges} from '../src/review.mjs';
import {createWorkspaceBackup,readWorkspaceBackup} from '../src/workspace-backup.mjs';
import {exportHTMLDocument,readHTMLDocument} from '../src/html-documents.mjs';

const cellSource=()=>doc({type:'table',content:[
 row(cell('Collect notes'),{type:'tableCell',content:[
  r('delete',[p('Review draft')],'cell'),r('insert',[p('Approve draft')],'cell')
 ]}),
 row(cell('Check dates'),cell('Send report'))
]});

function readInlineCell(bytes){
 const result=importODTDocument(bytes,Parser);
 const host=w.document.createElement('div');
 host.innerHTML=odtEditorContent(result,schema,createSanitizer(createDOMPurify(w)),w.document);
 const document=PMParser.fromSchema(schema).parse(host);
 document.check();
 return {...result,document};
}

test('native cell replacement preserves the editable grid, current history and original document',()=>{
 const model=cellSource(),original=structuredClone(model),exported=exportODT(model,{trackChanges:true});
 assert.equal(unzipSync(exported)['SlateForge/review.json'],undefined);
 for(const input of [exported,...['cell','resaved'].map(name=>readFileSync('test/fixtures/odt-cell/'+name+'.odt'))]){
  let data=input;
  for(let pass=0;pass<3;pass++){
   const {document,html,warnings}=readInlineCell(data);
   assert.deepEqual(warnings,[]);
   assert.equal(reviewItems(document,'reviewChange').length,input===exported?1:2);
   assert.equal(blockReviewItems(document).length,0);
   for(const accept of [true,false]){
    const state=EditorState.create({schema,doc:document});
    const result=state.apply(decideAllChanges(state,accept)).doc;
    result.check();
    assert.equal(result.firstChild.type.name,'table');
    assert.deepEqual(result.firstChild.content.content.map(row=>row.content.content.map(cell=>
     [cell.attrs.colspan,cell.attrs.rowspan,cell.textContent])),
     [[[1,1,'Collect notes'],[1,1,accept?'Approve draft':'Review draft']],[[1,1,'Check dates'],[1,1,'Send report']]]);
   }
   assert.match(readHTMLDocument(exportHTMLDocument(html,'Cell review',{}),value=>value,Parser).content,/data-forge-change/);
   data=exportODT(document.toJSON());
  }
 }
 const edited=modify(exported,xml=>{
  xml.getElementsByTagNameNS(TEXT,'deletion')[0].getElementsByTagNameNS(TEXT,'p')[0].textContent='Revised original';
 });
 const state=EditorState.create({schema,doc:readInlineCell(edited).document});
 assert.equal(state.apply(decideAllChanges(state,false)).doc.firstChild.firstChild.child(1).textContent,'Revised original');
 assert.deepEqual(model,original);
 assert.deepEqual(readWorkspaceBackup(createWorkspaceBackup({docs:[{content:model}],trash:[]})).workspace.docs[0].content,original);
});

test('cell projection keeps merged, fixed-width, conflicting and multiple decision histories outside its scope',()=>{
 for(const change of [
  rows=>{rows[0].content[0].attrs={colspan:2}},
  rows=>{rows[0].content[0].attrs={colwidth:[120]}},
  rows=>{rows[0].content[1].content[1].attrs.id='unrelated'},
  rows=>{rows[1].content[1]=structuredClone(rows[0].content[1])},
  rows=>{rows[0].content[1].content[1].content[0].attrs={indent:1}},
  rows=>{rows[1].attrs={rowChange:{kind:'insert'}}}
 ]){
  const model=cellSource();
  change(model.content[0].content);
  assert.throws(()=>exportODT(model),/ODT|structural|anchor/);
 }
});
