import {exportHTMLDocument,readHTMLDocument} from '../src/html-documents.mjs';
import {createWorkspaceBackup,readWorkspaceBackup} from '../src/workspace-backup.mjs';
import {readFileSync} from 'node:fs';
import {exportODT,importODTDocument} from '../src/odt.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import {JSDOM} from 'jsdom';import {Packer} from 'docx';import {unzipSync,zipSync,strFromU8,strToU8} from 'fflate';import {getSchema} from '@tiptap/core';import StarterKit from '@tiptap/starter-kit';import {DOMParser as PMParser} from '@tiptap/pm/model';import createDOMPurify from 'dompurify';
import {buildDocx,exportDocx} from '../src/docx-export.mjs';import {importDOCX} from '../src/docx-import.mjs';import {ColumnSection,sectionAttrs} from '../src/sections.mjs';import {ParagraphDesign} from '../src/editor-extensions.mjs';import {createSanitizer} from '../src/file-safety.mjs';import {prepareWordSections} from '../src/docx-sections.mjs';
const w=new JSDOM('').window,Parser=w.DOMParser,W='http://schemas.openxmlformats.org/wordprocessingml/2006/main',p=text=>({type:'paragraph',content:[{type:'text',text}]}),section=(columns,orientation,text,extra={})=>({type:'columnSection',attrs:sectionAttrs({columns,orientation,pageBreak:true,...extra}),content:[p(text)]}),source=()=>({type:'doc',content:[section(2,'portrait','Portrait columns',{pageBreak:false,columnFlow:null}),section(3,'landscape','Landscape columns',{columnFlow:null}),section(2,'portrait','Return columns',{columnFlow:null})]}),bytes=(doc=source(),layout={})=>Packer.toBuffer(buildDocx(doc,layout,'Word flow')),attrs=n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section'))),read=async data=>{const result=await importDOCX(data,Parser);return {...result,dom:new Parser().parseFromString(result.html,'text/html')}},parse=html=>{const host=w.document.createElement('div');host.innerHTML=createSanitizer(createDOMPurify(w))(html);return PMParser.fromSchema(getSchema([StarterKit,ColumnSection,ParagraphDesign])).parse(host).toJSON()};
function change(data,fn){const files=unzipSync(data),xml=new Parser().parseFromString(strFromU8(files['word/document.xml']),'application/xml');fn(xml,files);files['word/document.xml']=strToU8(xml.documentElement.outerHTML);return zipSync(files)}
test('balanced DOCX reopens native section order, orientation and columns through repeated editor exports',async()=>{const original=source(),before=JSON.stringify(original);let result=await read(await bytes(original));assert.deepEqual(result.warnings,[]);for(let i=0;i<3;i++){const sections=[...result.dom.querySelectorAll('section')];assert.deepEqual(sections.map(n=>attrs(n).columns),[2,3,2]);assert.deepEqual(sections.map(n=>attrs(n).orientation),['portrait','landscape','portrait']);assert.ok(sections.every(n=>!attrs(n).columnFlow));assert.equal(result.dom.body.textContent,'Portrait columnsLandscape columnsReturn columns');assert.equal(result.dom.querySelector('[data-forge-word-section]'),null);result=await read(await bytes(parse(result.html),result.layout));}assert.equal(JSON.stringify(original),before)});
test('balanced and continuous native sections retain current boundaries and external balancing changes are authoritative',async()=>{const doc={type:'doc',content:[p('Before'),section(2,'landscape','Balanced',{pageBreak:false}),p('After')]},data=await bytes(doc),result=await read(data);assert.deepEqual(result.warnings,[]);const sections=[...result.dom.querySelectorAll('section')];assert.deepEqual(sections.map(n=>attrs(n).columns),[1,2,1]);assert.equal(attrs(sections[1]).pageBreak,false);assert.ok(sections.every(n=>!attrs(n).columnFlow));assert.equal(result.dom.body.textContent,'BeforeBalancedAfter');const changed=change(new Uint8Array(readFileSync(new URL('./fixtures/docx-section-flow/initial-input.docx',import.meta.url))),(_xml,files)=>{files['word/settings.xml']=strToU8(strFromU8(files['word/settings.xml']).replace(/<w:noColumnBalance[^>]*\/>/,'<w:noColumnBalance w:val="0"/>'))});assert.ok([...(await read(changed)).dom.querySelectorAll('section')].every(n=>!attrs(n).columnFlow))});
test('default plain furniture and page-number fields survive section reopening with literal text escaping',async()=>{const data=await bytes(source(),{header:'Common <header>',footer:'Common & footer',pageNumbers:true}),result=await read(data);assert.deepEqual(result.warnings,[]);assert.equal(result.layout.header,'Common <header>');assert.equal(result.layout.footer,'Common & footer');assert.equal(result.layout.pageNumbers,true);for(const n of result.dom.querySelectorAll('section')){assert.equal(attrs(n).header,'Common <header>');assert.equal(attrs(n).footer,'Common & footer')}assert.equal(result.dom.querySelector('header,script'),null)});
test('unsupported section designs warn without introducing markers or discarding body text',async()=>{const data=await bytes();for(const mutate of [xml=>{const n=xml.createElementNS(W,'w:pgNumType');n.setAttributeNS(W,'w:fmt','ordinal');const s=xml.getElementsByTagNameNS(W,'sectPr')[0];for(const old of [...s.getElementsByTagNameNS(W,'pgNumType')])old.remove();s.append(n)},xml=>xml.getElementsByTagNameNS(W,'cols')[0].setAttributeNS(W,'w:num','4'),xml=>xml.getElementsByTagNameNS(W,'cols')[0].setAttributeNS(W,'w:sep','true'),xml=>xml.getElementsByTagNameNS(W,'pgMar')[0].setAttributeNS(W,'w:left','100'),xml=>{const type=xml.createElementNS(W,'w:type');type.setAttributeNS(W,'w:val','oddPage');xml.getElementsByTagNameNS(W,'sectPr')[0].append(type)},xml=>{const col=xml.createElementNS(W,'w:col');xml.getElementsByTagNameNS(W,'cols')[0].append(col)}]){const result=await read(change(data,mutate));assert.ok(result.warnings.some(s=>s.includes('DOCX sections use the document fallback')));assert.equal(result.dom.querySelector('section,[data-forge-word-section]'),null);assert.equal(result.dom.body.textContent,'Portrait columnsLandscape columnsReturn columns')}});
test('single-section imports keep their shape and a terminal section caret adds no DOCX page or mutation',async()=>{const ordinary=await read(await bytes({type:'doc',content:[p('Ordinary')]}));assert.equal(ordinary.dom.querySelector('section'),null);const doc=source();doc.content.push({type:'paragraph'});const before=JSON.stringify(doc),data=new Uint8Array(await (await exportDocx(doc,{},'Caret',new Map(),{editableDesigns:false})).arrayBuffer()),result=await read(data);assert.equal(result.dom.querySelectorAll('section').length,3);assert.equal(result.dom.body.textContent,'Portrait columnsLandscape columnsReturn columns');assert.equal(JSON.stringify(doc),before)});
test('section planning refuses excessive assignments before changing input XML',()=>{const xml=new Parser().parseFromString('<w:document xmlns:w="'+W+'"><w:body>'+('<w:p><w:pPr><w:sectPr/></w:pPr></w:p>'.repeat(101))+'</w:body></w:document>','application/xml'),before=xml.documentElement.outerHTML;assert.throws(()=>prepareWordSections(xml,{},Parser,[]),/100 sections/);assert.equal(xml.documentElement.outerHTML,before)});

test('Word default eight-point paragraph spacing survives sanitization, editor reconstruction and native ODT',async()=>{const data=await bytes({type:'doc',content:[p('Eight points')]}),result=await read(data);assert.deepEqual(result.warnings,[]);assert.equal(result.dom.querySelector('p').style.marginBottom,'8pt');const model=parse(result.html);assert.equal(model.content[0].attrs.paragraphSpacing,'8pt');const odt=importODTDocument(exportODT(model,result.layout,'Spacing'),Parser);assert.deepEqual(odt.warnings,[]);assert.equal(parse(odt.html).content[0].attrs.paragraphSpacing,'8pt')});

test('actual Writer loss of sequential setting remains authoritative while inactive furniture and eight-point spacing reopen',async()=>{for(const name of ['initial-input.docx','initial-writer-resaved.docx']){const result=await read(new Uint8Array(readFileSync(new URL('./fixtures/docx-section-flow/'+name,import.meta.url))));assert.deepEqual(result.warnings,[]);const sections=[...result.dom.querySelectorAll('section')];assert.deepEqual(sections.map(n=>attrs(n).columns),[2,3,2]);assert.ok(sections.every(n=>name==='initial-input.docx'?attrs(n).columnFlow==='sequential':!attrs(n).columnFlow));if(name==='initial-input.docx')assert.throws(()=>buildDocx(parse(result.html),result.layout,'Unreliable sequential Word'),/Sequential column flow/);assert.equal(result.layout.header,'Common header');assert.equal(result.layout.footer,'Common footer');assert.equal(result.layout.pageNumbers,true);assert.ok(result.dom.body.textContent.includes('Column layout preserves wrapped text.'));assert.equal(result.dom.body.textContent.includes('\uFFFC'),false)}});

for(const header of ['','Quarterly report'])test('blank cover number '+(header?'with running header ':'')+'survives repeated native exchanges, editable HTML and workspace backup',async()=>{
 const report={type:'doc',content:[p('Cover page'),{...p('Report body'),attrs:{pageBreakBefore:true}}]};
 const layout={pageNumbers:true,hideFirstPageNumber:true,header};
 const original=structuredClone({content:report,layout});
 let model=report,settings=layout;
 for(let pass=0;pass<3;pass++){
  const result=await read(await bytes(model,settings));
  assert.deepEqual(result.warnings,[]);
  assert.equal(result.layout.pageNumbers,true);
  assert.equal(result.layout.hideFirstPageNumber,true);
  assert.equal(result.layout.header,header);
  model=parse(result.html);
  settings=result.layout;
  assert.equal(model.content[1].attrs.pageBreakBefore,true);
  assert.equal(result.dom.body.textContent,'Cover pageReport body');
  const reopened=readHTMLDocument(exportHTMLDocument(result.html,'Report',settings),value=>value,Parser);
  assert.equal(reopened.layout.hideFirstPageNumber,true);
  assert.equal(reopened.layout.header,header);
 }
 assert.deepEqual({content:report,layout},original);
 const backup=createWorkspaceBackup({docs:[original],trash:[]});
 assert.deepEqual(readWorkspaceBackup(backup).workspace.docs[0],original);
 assert.throws(()=>buildDocx(report,{...layout,pageNumberStyle:'upperRoman'},'Report'),/one section with decimal/);
 assert.throws(()=>buildDocx(source(),layout,'Report'),/one section with decimal/);
 {
  for(const unsupported of [{footer:'Report'},{pageNumberStyle:'upperRoman'},{trackChanges:true}])
   assert.throws(()=>exportODT(report,{...layout,...unsupported}),/DOCX or editable HTML/);
  assert.throws(()=>exportODT(source(),layout),/DOCX or editable HTML/);
  model=report;settings=layout;
  for(let pass=0;pass<3;pass++){
   const result=importODTDocument(exportODT(model,settings),Parser);
   assert.deepEqual(result.warnings,[]);
   assert.equal(result.layout.pageNumbers,true);
   assert.equal(result.layout.hideFirstPageNumber,true);
   assert.equal(result.layout.pageNumberStyle,undefined);
   assert.equal(result.layout.header,header);
   assert.equal(new Parser().parseFromString(result.html,'text/html').body.textContent,'Cover pageReport body');
   model=parse(result.html);
   settings=result.layout;
   assert.equal(model.content[1].attrs.pageBreakBefore,true);
   const editable=readHTMLDocument(exportHTMLDocument(result.html,'Report',settings),value=>value,Parser);
   assert.equal(editable.layout.hideFirstPageNumber,true);
   assert.equal(editable.layout.header,header);
   const doc={content:model,layout:settings};
   assert.deepEqual(readWorkspaceBackup(createWorkspaceBackup({docs:[doc],trash:[]})).workspace.docs[0],JSON.parse(JSON.stringify(doc)));
  }
  assert.deepEqual({content:report,layout},original);
 }
});

test('active even furniture and nonempty first footer retain native import fallback',async()=>{
 const report={type:'doc',content:[p('Cover'),{...p('Body'),attrs:{pageBreakBefore:true}}]};
 const data=await bytes(report,{pageNumbers:true,hideFirstPageNumber:true});
 const entries=unzipSync(data);
 const xml=new Parser().parseFromString(strFromU8(entries['word/document.xml']),'application/xml');
 const first=[...xml.getElementsByTagNameNS(W,'footerReference')].find(n=>n.getAttributeNS(W,'type')==='first');
 const id=first.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');
 const rels=new Parser().parseFromString(strFromU8(entries['word/_rels/document.xml.rels']),'application/xml');
 const path='word/'+[...rels.getElementsByTagNameNS('*','Relationship')].find(n=>n.getAttribute('Id')===id).getAttribute('Target');
 const footer=new Parser().parseFromString(strFromU8(entries[path]),'application/xml');
 const run=footer.createElementNS(W,'w:r'),text=footer.createElementNS(W,'w:t');
 text.textContent='Distinct footer';
 run.append(text);
 footer.getElementsByTagNameNS(W,'p')[0].append(run);
 const complex=await read(zipSync({...entries,[path]:strToU8(new w.XMLSerializer().serializeToString(footer))}));
 assert.ok(complex.warnings.some(message=>message.includes('first-page furniture')));
 assert.equal(complex.layout?.hideFirstPageNumber,undefined);
 const settings=strFromU8(entries['word/settings.xml']).replace(/<w:evenAndOddHeaders[^>]*\/>/,'').replace('</w:settings>','<w:evenAndOddHeaders/></w:settings>');
 const even=await read(zipSync({...entries,'word/settings.xml':strToU8(settings)}));
 assert.ok(even.warnings.some(message=>message.includes('even-page furniture')));
 assert.equal(even.layout?.hideFirstPageNumber,undefined);
});


test('different first-page header text retains the DOCX import fallback',async()=>{
 const report={type:'doc',content:[p('Cover'),{...p('Body'),attrs:{pageBreakBefore:true}}]};
 const entries=unzipSync(await bytes(report,{pageNumbers:true,hideFirstPageNumber:true,header:'Quarterly report'}));
 const doc=new Parser().parseFromString(strFromU8(entries['word/document.xml']),'application/xml');
 const refs=[...doc.getElementsByTagNameNS(W,'headerReference')];
 const first=refs.find(n=>n.getAttributeNS(W,'type')==='first');
 const id=first.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');
 const rels=new Parser().parseFromString(strFromU8(entries['word/_rels/document.xml.rels']),'application/xml');
 const path='word/'+[...rels.getElementsByTagNameNS('*','Relationship')].find(n=>n.getAttribute('Id')===id).getAttribute('Target');
 entries[path]=strToU8(strFromU8(entries[path]).replace('Quarterly report','Cover-only header'));
 const result=await read(zipSync(entries));
 assert.ok(result.warnings.some(message=>message.includes('first-page header differs')));
 assert.equal(result.layout?.hideFirstPageNumber,undefined);
});
