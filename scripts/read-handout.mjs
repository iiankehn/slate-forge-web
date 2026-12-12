import fs from 'node:fs';
import {JSDOM} from 'jsdom';
import {importDOCX} from '../src/docx-import.mjs';
const Parser=new JSDOM('').window.DOMParser;
const result=await importDOCX(new Uint8Array(fs.readFileSync(process.argv[2])),Parser);
const doc=new Parser().parseFromString(result.html,'text/html');
const sections=doc.querySelectorAll('section[data-forge-section]');
if(sections.length!==1)throw Error('Expected one native handout section');
const attrs=JSON.parse(decodeURIComponent(sections[0].getAttribute('data-forge-section')));
console.log(JSON.stringify({
 columns:attrs.columns,flow:attrs.columnFlow||'balance',warnings:result.warnings,
 text:[...sections[0].querySelectorAll('p')].map(p=>p.textContent)
}));
