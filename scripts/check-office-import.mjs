import {importDOCX} from '../src/docx-import.mjs';
import fs from 'node:fs';import {JSDOM} from 'jsdom';import {importODTDocument} from '../src/odt.mjs';
const [input,caseId]=process.argv.slice(2),manifest=JSON.parse(fs.readFileSync(new URL('../test/fixtures/office-probes/manifest.json',import.meta.url),'utf8')),spec=manifest[caseId];
if(!spec)throw Error('Unknown Office probe.');
const Parser=new JSDOM('').window.DOMParser,result=await (input.endsWith('.docx')?importDOCX(new Uint8Array(fs.readFileSync(input)),Parser):importODTDocument(new Uint8Array(fs.readFileSync(input)),Parser)),doc=new Parser().parseFromString(result.html,'text/html'),orientations=[...doc.querySelectorAll('section[data-forge-section]')].map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section'))).orientation);
if(spec.hide_first_page_number&&(!result.layout?.pageNumbers||result.layout.hideFirstPageNumber!==true||result.layout.pageNumberStyle))
 throw Error('Native first-page number suppression differs.');
if(spec.running_header&&result.layout?.header!==spec.running_header)
 throw Error('Native running header text differs.');
if(result.warnings.length)throw Error('Unexpected native import warnings: '+result.warnings.join('; '));
if(JSON.stringify(orientations)!==JSON.stringify(spec.sections))throw Error('Native section orientations differ.');
const sections=[...doc.querySelectorAll('section[data-forge-section]')].map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section'))));if(spec.columns&&JSON.stringify(sections.map(a=>a.columns))!==JSON.stringify(spec.columns))throw Error('Native column counts differ.');if(spec.flows&&JSON.stringify(sections.map(a=>a.columnFlow||'balance'))!==JSON.stringify(spec.flows))throw Error('Native column flow differs.');
for(const key of ['header','footer'])if(spec[key+'s']&&JSON.stringify(sections.map(a=>a[key]))!==JSON.stringify(spec[key+'s']))throw Error('Native '+key+' text differs.');if(spec.blanks&&JSON.stringify(sections.map(a=>[a.blankHeader===true,a.blankFooter===true]))!==JSON.stringify(spec.blanks))throw Error('Native blank furniture differs.');
if(spec.sizes&&JSON.stringify(sections.map(a=>a.size||result.layout.size))!==JSON.stringify(spec.sizes))throw Error('Native section paper differs.');if(spec.margins&&JSON.stringify(sections.map(a=>a.margin??result.layout.margin))!==JSON.stringify(spec.margins))throw Error('Native section margins differ.');
for(const marker of spec.markers)if(!doc.body.textContent.includes(marker))throw Error('Missing native content: '+marker);
console.log(JSON.stringify({sections:orientations,warnings:result.warnings,markers:spec.markers.length}));

if(spec.numbering&&JSON.stringify(sections.map(a=>typeof a.pageNumbers==='boolean'?a.pageNumbers:result.layout.pageNumbers))!==JSON.stringify(spec.numbering))throw Error('Native page-number visibility differs.');

if(spec.starts&&JSON.stringify(sections.map(a=>a.pageStart??null))!==JSON.stringify(spec.starts))throw Error('Native page-number starts differ.');

if(spec.styles&&JSON.stringify(sections.map(a=>a.pageNumberStyle||result.layout.pageNumberStyle||'decimal'))!==JSON.stringify(spec.styles))throw Error('Native page-number styles differ.');

if(spec.page_breaks&&JSON.stringify(sections.map(a=>a.pageBreak))!==JSON.stringify(spec.page_breaks))throw Error('Native section page-break policy differs.');

if(spec.table_shapes&&JSON.stringify([...doc.querySelectorAll('table')].map(table=>[...table.rows].map(row=>row.cells.length)))!==JSON.stringify(spec.table_shapes))throw Error('Native table shapes differ.');

if(spec.picture_count!==undefined&&doc.querySelectorAll('img').length!==spec.picture_count)throw Error('Native picture count differs.');
if(spec.inline_picture_width_percent!==undefined&&Number(doc.querySelector('img')?.getAttribute('data-image-width'))!==spec.inline_picture_width_percent)throw Error('Native inline picture width differs.');
if(spec.inline_picture_alignment!==undefined&&doc.querySelector('img')?.getAttribute('data-image-align')!==spec.inline_picture_alignment)throw Error('Native inline picture alignment differs.');

if(spec.table_spans&&JSON.stringify([...doc.querySelectorAll('table')].map(table=>[...table.rows].map(row=>[...row.cells].map(cell=>[cell.rowSpan,cell.colSpan]))))!==JSON.stringify(spec.table_spans))throw Error('Native merged table spans differ.');
if(spec.table_cell_text&&JSON.stringify([...doc.querySelectorAll('table')].map(table=>[...table.rows].map(row=>[...row.cells].map(cell=>cell.textContent.trim()))))!==JSON.stringify(spec.table_cell_text))throw Error('Native table cell text differs.');
for(const [marker,flags]of Object.entries(spec.paragraph_keeps||{})){const found=[...doc.querySelectorAll('p,h1,h2,h3,h4,h5,h6')].filter(p=>p.textContent===marker);if(found.length!==1||JSON.stringify(['data-keep-together','data-keep-next','data-break-before'].map(key=>found[0].getAttribute(key)==='true'))!==JSON.stringify(flags))throw Error('Native paragraph keep/break settings differ: '+marker);}
if(spec.break_count!==undefined&&doc.querySelectorAll('[data-page-break],[data-break-before="true"]').length!==spec.break_count)throw Error('Native explicit break count differs.');
if(spec.notes&&JSON.stringify([...doc.querySelectorAll('sup[data-forge-footnote]')].map(n=>decodeURIComponent(n.getAttribute('data-note-text'))))!==JSON.stringify(spec.notes))throw Error('Native footnote text or order differs.');
if(spec.note_placement&&result.layout.notePlacement!==spec.note_placement)throw Error('Native footnote placement differs.');
