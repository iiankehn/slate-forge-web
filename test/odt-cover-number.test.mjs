import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {unzipSync,zipSync,strToU8,strFromU8} from 'fflate';
import {importODTDocument} from '../src/odt.mjs';

const Parser=new JSDOM('').window.DOMParser;
const fixture=name=>readFileSync(new URL('./fixtures/odt-cover-number/'+name+'.odt',import.meta.url));
for(const name of ['source','resaved'])test('native cover successor in '+name,()=>{
 const {layout,html,warnings}=importODTDocument(fixture(name),Parser);
 assert.equal(layout.pageNumbers,true);
 assert.equal(layout.hideFirstPageNumber,true,JSON.stringify(warnings));
 assert.equal(layout.pageNumberStyle,undefined);
 assert.deepEqual([layout.size,layout.margin,layout.orientation],['A4',22,'portrait']);
 assert.match(html,/Cover page.*data-break-before="true".*Report body/s);
 assert.doesNotMatch(html,/data-forge-section/);
 assert.doesNotMatch(warnings.join(' '),/master|furniture|restart/i);
});

function change(file,from,to){
 const parts=unzipSync(fixture('source')),key=file+'.xml',xml=strFromU8(parts[key]);
 assert.ok(xml.includes(from));
 parts[key]=strToU8(xml.replace(from,to));
 return importODTDocument(zipSync(parts),Parser).layout;
}
test('recognize inherited assignment only with a single unambiguous decimal chain',()=>{
 assert.ok(change('content','style:master-page-name="Cover"','style:parent-style-name="Start"/><style:style style:name="Start" style:family="paragraph" style:master-page-name="Cover"').hideFirstPageNumber);
 for(const [from,to] of [
  ['style:next-style-name="Standard"','style:next-style-name="Cover"'],
  ['<text:p/>','<text:p>Private</text:p>'],
  ['<style:footer>','<style:header/><style:footer>'],
  ['<text:page-number','Prefix <text:page-number'],
  ['<text:page-number','<text:page-number style:num-format="i"'],
  ['text:select-page="current"','text:select-page="previous"'],
  ['<style:page-layout-properties','<style:page-layout-properties style:first-page-number="4"'],
  ['<text:page-number','<text:page-number text:page-adjust="1"'],
  ['fo:margin="22mm"','fo:margin="60mm"'],
  ['style:page-layout-name="ForgePage"','style:page-layout-name="Another"']
 ])assert.ok(!change('styles',from,to).hideFirstPageNumber,to);
 for(const [from,to] of [
  ['style:master-page-name="Cover"',''],
  ['style:name="Forge1"','style:name="Forge1" style:master-page-name="Standard"'],
  ['fo:break-before="page"','fo:break-before="page" style:page-number="3"']
 ])assert.ok(!change('content',from,to).hideFirstPageNumber,to);
});

test('require identical plain ODT running headers on both masters',()=>{
 const data=fixture('header-control');
 const layout=importODTDocument(data,Parser).layout;
 assert.equal(layout.hideFirstPageNumber,true);
 assert.equal(layout.header,'Quarterly report');
 for(const header of [
  '',
  '<style:header><text:p>Cover only</text:p></style:header>',
  '<style:header><text:p><text:span>Quarterly report</text:span></text:p></style:header>',
  '<style:header-left><text:p>Quarterly report</text:p></style:header-left>',
  '<style:header><text:p text:style-name="Missing">Quarterly report</text:p></style:header>'
 ]){
  const parts=unzipSync(data);
  parts['styles.xml']=strToU8(strFromU8(parts['styles.xml']).replace(
   '<style:header><text:p>Quarterly report</text:p></style:header>',header));
  assert.equal(importODTDocument(zipSync(parts),Parser).layout.hideFirstPageNumber,undefined);
 }
});
