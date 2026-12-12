import test from 'node:test';import {readFileSync} from 'node:fs';import assert from 'node:assert/strict';import {JSDOM} from 'jsdom';import {getSchema} from '@tiptap/core';import StarterKit from '@tiptap/starter-kit';import {DOMParser as PMParser} from '@tiptap/pm/model';import {EditorState} from '@tiptap/pm/state';import {history,undo,redo} from '@tiptap/pm/history';import {zipSync,unzipSync,strFromU8,strToU8} from 'fflate';import createDOMPurify from 'dompurify';
import {exportODT,importODTDocument} from '../src/odt.mjs';import {ChangeMark,CommentMark,CommentAnchor,reviewAttrs,reviewItems,decideChange,finalDocumentJSON} from '../src/review.mjs';import {createSanitizer} from '../src/file-safety.mjs';
import {buildDocx} from '../src/docx-export.mjs';import {importDOCX} from '../src/docx-import.mjs';import {Packer} from 'docx';
const window=new JSDOM('').window,Parser=window.DOMParser,TEXT='urn:oasis:names:tc:opendocument:xmlns:text:1.0',schema=getSchema([StarterKit,ChangeMark,CommentMark,CommentAnchor]),date='2026-11-03T22:00:00.000Z',attrs=(id,kind)=>({id,kind,author:'Reviewer <&>',date}),mark=(id,kind)=>({type:'reviewChange',attrs:attrs(id,kind)}),t=(text,...marks)=>({type:'text',text,marks}),p=(...content)=>({type:'paragraph',content}),doc=(...content)=>({type:'doc',content});
const source=()=>doc(p(t('Before '),t('old',mark('replace','delete'),{type:'bold'}),t('new',mark('replace','insert')),t(' after')));
function reopen(bytes){const result=importODTDocument(bytes,Parser),host=window.document.createElement('div');host.innerHTML=createSanitizer(createDOMPurify(window))(result.html);const document=PMParser.fromSchema(schema).parse(host);return {...result,host,document,items:reviewItems(document,'reviewChange')}}
function modify(bytes,edit){const files=unzipSync(bytes),xml=new Parser().parseFromString(strFromU8(files['content.xml']),'application/xml');edit(xml);files['content.xml']=strToU8(xml.documentElement.outerHTML);return zipSync(files)}
function decide(document,accept){let state=EditorState.create({schema,doc:document,plugins:[history()]});for(const item of reviewItems(state.doc,'reviewChange'))state=state.apply(decideChange(state,item.id,accept));return state}
test('ODT native insertion/deletion regions retain metadata, formatting and grouped accept/reject after a sanitized second round trip',()=>{
 const bytes=exportODT(source()),xml=strFromU8(unzipSync(bytes)['content.xml']);assert.match(xml,/<text:tracked-changes/);assert.match(xml,/<text:insertion>/);assert.match(xml,/<text:deletion>/);assert.match(xml,/<text:change text:change-id=/);const first=reopen(bytes);assert.equal(first.document.textContent,'Before oldnew after');assert.equal(first.items.length,1);assert.equal(first.items[0].author,'Reviewer <&>');assert.equal(first.items[0].date,date);assert.equal(first.document.firstChild.child(1).marks.some(mark=>mark.type.name==='bold'),true);assert.deepEqual(first.warnings,[]);
 for(const document of [first.document,reopen(exportODT(first.document.toJSON())).document]){assert.equal(decide(document,true).doc.textContent,'Before new after');assert.equal(decide(document,false).doc.textContent,'Before old after');assert.equal(schema.nodeFromJSON(finalDocumentJSON(document.toJSON())).textContent,'Before new after')}
});
test('separate paragraphs and discontinuous ranges retain one decision group without marking intervening ordinary text',()=>{
 const first=reopen(exportODT(doc(p(t('A',mark('group','insert')),t(' plain '),t('B',mark('group','insert'))),p(t('C',mark('group','insert')),t(' tail')))));assert.equal(first.items.length,1);assert.equal(first.items[0].text,'ABC');assert.equal(decide(first.document,false).doc.textContent,' plain  tail');assert.equal(first.document.firstChild.child(1).marks.length,0);
});
test('ODT revision decisions remain undoable and redoable',()=>{
 let state=decide(reopen(exportODT(source())).document,true);assert.equal(state.doc.textContent,'Before new after');assert.equal(undo(state,tr=>{state=state.apply(tr)}),true);assert.equal(state.doc.textContent,'Before oldnew after');assert.equal(redo(state,tr=>{state=state.apply(tr)}),true);assert.equal(state.doc.textContent,'Before new after');assert.equal(reviewItems(state.doc,'reviewChange').length,0);
});
test('ODT suggestions survive conversion through native DOCX and back with accept/reject semantics intact',async()=>{
 const odt=reopen(exportODT(source())),word=await Packer.toBuffer(buildDocx(odt.document.toJSON(),{},'ODT to Word')),xml=strFromU8(unzipSync(word)['word/document.xml']);assert.match(xml,/<w:ins\b/);assert.match(xml,/<w:del\b/);const imported=await importDOCX(word,Parser),host=window.document.createElement('div');host.innerHTML=createSanitizer(createDOMPurify(window))(imported.html);const document=PMParser.fromSchema(schema).parse(host),second=reopen(exportODT(document.toJSON()));for(const current of [document,second.document]){assert.equal(decide(current,true).doc.textContent,'Before new after');assert.equal(decide(current,false).doc.textContent,'Before old after');assert.ok(reviewItems(current,'reviewChange').every(item=>item.author==='Reviewer <&>'))}
});
test('ODT preserves recording on/off independently of pending revision history, including an empty revision store',()=>{
 for(const trackChanges of [false,true])for(const [content,expected]of [[source(),1],[doc(p(t('No pending changes'))),0]]){const bytes=exportODT(content,{trackChanges}),result=reopen(bytes);assert.equal(result.layout.trackChanges,trackChanges);assert.equal(result.items.length,expected);if(trackChanges)assert.match(strFromU8(unzipSync(bytes)['content.xml']),/text:track-changes="true"/)}
});
test('native ODT namespace aliases and non-Slate change IDs import as independent editable decisions',()=>{
 const files=unzipSync(exportODT(source()));let xml=strFromU8(files['content.xml']);xml=xml.replaceAll('ForgeTextChange_1_1_delete','externalDelete').replaceAll('ForgeTextChange_1_2_insert','externalInsert');for(const prefix of ['office','text','dc'])xml=xml.replace(new RegExp('(<\\/?)'+prefix+':','g'),'$1alias_'+prefix+':').replace(new RegExp(' '+prefix+':','g'),' alias_'+prefix+':').replace('xmlns:'+prefix+'=','xmlns:alias_'+prefix+'=');files['content.xml']=strToU8(xml);const first=reopen(zipSync(files));assert.equal(first.items.length,2);assert.equal(decide(first.document,true).doc.textContent,'Before new after');assert.equal(decide(first.document,false).doc.textContent,'Before old after');
});
test('long native-looking group IDs cannot collapse independent decisions into the same internal ID',()=>{
 const bytes=exportODT(doc(p(t('A',mark('a','insert')),t(' plain '),t('B',mark('b','insert'))))),changed=modify(bytes,xml=>{for(const [index,region]of [...xml.getElementsByTagNameNS(TEXT,'changed-region')].entries()){const previous=region.getAttribute('text:id'),next='ForgeTextChange_'+String(index+1).repeat(100)+'_'+(index+1)+'_insert';region.setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:id',next);region.setAttribute('text:id',next);for(const marker of [...xml.getElementsByTagNameNS(TEXT,'change-start'),...xml.getElementsByTagNameNS(TEXT,'change-end')])if(marker.getAttribute('text:change-id')===previous)marker.setAttribute('text:change-id',next)}}),first=reopen(changed);assert.equal(first.items.length,2);let state=EditorState.create({schema,doc:first.document});state=state.apply(decideChange(state,first.items[0].id,false));assert.equal(state.doc.textContent,' plain B');assert.equal(reviewItems(state.doc,'reviewChange').length,1);
});
test('ODT insertion comments and cursor anchors coexist with revision decisions without executing literal metadata',()=>{
 const comment=reviewAttrs({id:'comment',author:'Reader',body:'<script>alert(1)</script>',date}),first=reopen(exportODT(doc(p(t('new',mark('insert','insert'),{type:'comment',attrs:comment}),{type:'commentAnchor',attrs:{...comment,id:'point'}},t(' tail')))));assert.equal(first.items.length,1);assert.equal(reviewItems(first.document,'comment').length,2);assert.equal(first.host.querySelector('script'),null);const accepted=decide(first.document,true);assert.equal(reviewItems(accepted.doc,'comment').length,2);assert.equal(reviewItems(accepted.doc,'comment')[0].body,comment.body);
});
test('native deleted text inherits the surrounding paragraph font properties when its stored paragraph has no style',()=>{
 const bytes=exportODT(doc(p(t('old',mark('replace','delete')),t('new',mark('replace','insert'))))),changed=modify(bytes,xml=>{const style=xml.getElementsByTagNameNS('urn:oasis:names:tc:opendocument:xmlns:style:1.0','style')[0],properties=xml.createElementNS('urn:oasis:names:tc:opendocument:xmlns:style:1.0','style:text-properties');properties.setAttributeNS('urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0','fo:font-weight','bold');style.append(properties)}),first=reopen(changed);assert.equal(first.document.firstChild.child(0).marks.some(mark=>mark.type.name==='bold'),true);assert.equal(first.document.firstChild.child(1).marks.some(mark=>mark.type.name==='bold'),true);
});
test('ODT rejects ambiguous and unbalanced revision metadata before returning imported content',()=>{
 const bytes=exportODT(source());for(const kind of ['duplicate-id','missing-definition','missing-end','repeated-point','conflicting-id']){const changed=modify(bytes,xml=>{const regions=[...xml.getElementsByTagNameNS(TEXT,'changed-region')],point=xml.getElementsByTagNameNS(TEXT,'change')[0];if(kind==='duplicate-id')regions[0].parentNode.append(regions[0].cloneNode(true));if(kind==='missing-definition')regions[0].remove();if(kind==='missing-end')xml.getElementsByTagNameNS(TEXT,'change-end')[0].remove();if(kind==='repeated-point')point.parentNode.insertBefore(point.cloneNode(true),point);if(kind==='conflicting-id')regions[0].setAttribute('text:id','different')});assert.throws(()=>reopen(changed),/ODT|revision/i,kind)}
});
test('ODT refuses overlapping/cross-paragraph insertions, object deletions and unrepresentable line-break revisions',()=>{
 const bytes=exportODT(source());assert.throws(()=>reopen(modify(bytes,xml=>{const end=xml.getElementsByTagNameNS(TEXT,'change-end')[0],paragraph=xml.createElementNS(TEXT,'text:p');end.parentNode.parentNode.append(paragraph);paragraph.append(end)})),/one paragraph/);
 assert.throws(()=>reopen(modify(bytes,xml=>{const paragraph=xml.getElementsByTagNameNS(TEXT,'deletion')[0].getElementsByTagNameNS(TEXT,'p')[0];paragraph.append(xml.createElementNS('urn:oasis:names:tc:opendocument:xmlns:drawing:1.0','draw:frame'))})),/unsupported objects/);
 assert.throws(()=>exportODT(doc(p(t('a\nb',mark('lines','insert'))))),/line breaks/);assert.throws(()=>exportODT(doc(p(t('style',{type:'formatChange',attrs:{}})))),/formatting revisions/);
 assert.throws(()=>exportODT(doc(p({type:'hardBreak',marks:[mark('line','insert')]}))),/line-break revisions/);
 assert.throws(()=>reopen(modify(bytes,xml=>{const end=xml.getElementsByTagNameNS(TEXT,'change-end')[0],field=xml.createElementNS(TEXT,'text:page-number');field.textContent='1';end.parentNode.insertBefore(field,end)})),/fields/);
 const separate=exportODT(doc(p(t('A',mark('a','insert')),t(' plain '),t('B',mark('b','insert')))));assert.throws(()=>reopen(modify(separate,xml=>{const start=xml.getElementsByTagNameNS(TEXT,'change-start')[1],end=xml.getElementsByTagNameNS(TEXT,'change-end')[0];end.parentNode.insertBefore(start,end)})),/Overlapping/);
});
test('ODT refuses empty/structural deletions and native formatting revisions instead of discarding decisions',()=>{
 const bytes=exportODT(source());assert.throws(()=>reopen(modify(bytes,xml=>{xml.getElementsByTagNameNS(TEXT,'deletion')[0].getElementsByTagNameNS(TEXT,'p')[0].replaceChildren()})),/Empty or structural/);
 assert.throws(()=>reopen(modify(bytes,xml=>{const insertion=xml.getElementsByTagNameNS(TEXT,'insertion')[0],region=insertion.parentNode,id=region.getAttribute('text:id'),replacement=xml.createElementNS(TEXT,'text:format-change');for(const child of [...insertion.childNodes])replacement.append(child);insertion.replaceWith(replacement);region.setAttribute('text:id','externalFormat');region.setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:id','externalFormat');for(const node of [...xml.getElementsByTagNameNS(TEXT,'change-start'),...xml.getElementsByTagNameNS(TEXT,'change-end')])if(node.getAttribute('text:change-id')===id)node.setAttribute('text:change-id','externalFormat')})),/formatting revisions/);
});
test('ODT text-revision import and export enforce range and expanded-markup limits',()=>{
 assert.throws(()=>exportODT(doc(p(...Array.from({length:1001},(_,i)=>t('x',mark('c'+i,'insert')))))),/1,000/);
 const bytes=exportODT(doc(p(t('x',{type:'reviewChange',attrs:{...attrs('large','insert'),body:'a'.repeat(4000)}})))),files=unzipSync(bytes);files['content.xml']=strToU8(strFromU8(files['content.xml']).replace(/(<text:change-start[^>]*\/>)[\s\S]*?(<text:change-end[^>]*\/>)/,'$1'+'<text:span>x</text:span>'.repeat(6000)+'$2'));assert.throws(()=>reopen(zipSync(files)),/20 MB/);
});

test('LibreOffice-resaved ODT honors the ODF recording default while retaining comments, suggestions and a canvas image',()=>{
 const bytes=new Uint8Array(readFileSync(new URL('./fixtures/odt-libreoffice-resaved.odt',import.meta.url))),r=reopen(bytes);assert.equal(r.layout.trackChanges,true);assert.equal(r.document.textContent,'Before suggestion afterEnd of document');assert.equal(r.items.length,1);assert.equal(r.items[0].author,'Reviewer');assert.equal(reviewItems(r.document,'comment').length,1);assert.equal(r.host.querySelectorAll('img').length,1);assert.equal(r.host.querySelectorAll('[data-forge-design]').length,0);assert.equal(decide(r.document,false).doc.textContent,'Before  afterEnd of document');assert.deepEqual(r.warnings,[]);
 for(const [value,expected]of [['false',false],['0',false],['true',true],['1',true]])assert.equal(reopen(modify(bytes,xml=>xml.getElementsByTagNameNS(TEXT,'tracked-changes')[0].setAttributeNS(TEXT,'text:track-changes',value))).layout.trackChanges,expected);
 assert.equal(reopen(exportODT(doc(p(t('No tracked store'))))).layout.trackChanges,false);
});

import {createWorkspaceBackup,readWorkspaceBackup} from '../src/workspace-backup.mjs';
import {exportHTMLDocument,readHTMLDocument} from '../src/html-documents.mjs';

function itemReplacement(){
 const revision=(kind,middle)=>({
  type:'blockRevision',attrs:attrs('bullet',kind),
  content:[{type:'bulletList',content:['Collect notes',middle,'Send report'].map(text=>({
   type:'listItem',content:[p(t(text))]
  }))}]
 });
 return doc(revision('delete','Review draft'),revision('insert','Approve draft'));
}

test('native bulleted replacement preserves current wording, both decisions and original history',()=>{
 const model=itemReplacement(),original=structuredClone(model);
 const exported=exportODT(model,{trackChanges:true});
 assert.equal(unzipSync(exported)['SlateForge/review.json'],undefined);
 for(const input of [exported,...['item','resaved'].map(name=>readFileSync('test/fixtures/odt-item/'+name+'.odt'))]){
  let data=input;
  for(let pass=0;pass<3;pass++){
   const {document,html,items,warnings}=reopen(data);
   assert.deepEqual(warnings,[]);
   assert.equal(document.firstChild.type.name,'bulletList');
   assert.equal(document.childCount,1);
   assert.equal(items.length,input===exported?1:2);
   for(const accept of [true,false]){
    const result=decide(document,accept).doc;
    result.check();
    assert.deepEqual(result.firstChild.content.content.map(item=>item.textContent),
     ['Collect notes',accept?'Approve draft':'Review draft','Send report']);
   }
   const copy=readHTMLDocument(exportHTMLDocument(html,'List',{}),value=>value,Parser);
   assert.match(copy.content,/data-forge-change/);
   data=exportODT(document.toJSON());
  }
 }
 const edited=modify(exported,xml=>{
  xml.getElementsByTagNameNS(TEXT,'deletion')[0].getElementsByTagNameNS(TEXT,'p')[0].textContent='Revised original';
 });
 assert.equal(decide(reopen(edited).document,false).doc.firstChild.child(1).textContent,'Revised original');
 assert.deepEqual(model,original);
 const backup=createWorkspaceBackup({docs:[{content:model}],trash:[]});
 assert.deepEqual(readWorkspaceBackup(backup).workspace.docs[0].content,original);
});

test('multiple edits, nested items, numbering, changed design and unrelated decisions retain refusal',()=>{
 for(const edit of [
  (list)=>{list.content[0].content[0].content[0].text='Different'},
  (list)=>{list.content[1].content.push({type:'bulletList',content:[list.content[0]]})},
  (list)=>{list.type='orderedList'},
  (list)=>{list.content[1].content[0].attrs={indent:1}},
  (_,revision)=>{revision.attrs.id='different'}
 ]){
  const model=itemReplacement();
  edit(model.content[1].content[0],model.content[1]);
  assert.throws(()=>exportODT(model),/ODT|structural|anchor/);
 }
});
