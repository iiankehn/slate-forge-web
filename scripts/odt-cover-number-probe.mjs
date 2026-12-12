import fs from 'node:fs';
import {JSDOM} from 'jsdom';
import {strFromU8,strToU8,unzipSync,zipSync} from 'fflate';
import {exportODT,importODTDocument} from '../src/odt.mjs';

const [mode,path]=process.argv.slice(2);
const Parser=new JSDOM('').window.DOMParser;
if(mode==='read'){
 const result=importODTDocument(new Uint8Array(fs.readFileSync(path)),Parser);
 const dom=new Parser().parseFromString(result.html,'text/html');
 console.log(JSON.stringify({layout:result.layout,warnings:result.warnings,body:dom.body.textContent}));
}else{
 const paragraph=(text,attrs={})=>({type:'paragraph',attrs,content:[{type:'text',text}]});
 const bytes=exportODT({type:'doc',content:[paragraph('Cover page'),paragraph('Report body',{pageBreakBefore:true})]},
   {pageNumbers:true},'Two-page report');
 const parts=unzipSync(bytes);
 const update=(name,from,to)=>{
  const current=strFromU8(parts[name]);
  if(!current.includes(from))throw Error('Expected native ODT markup is missing.');
  parts[name]=strToU8(current.replace(from,to));
 };
 update('styles.xml','<office:master-styles>','<office:master-styles>'+
   '<style:master-page style:name="Cover" style:page-layout-name="ForgePage" style:next-style-name="Standard">'+
   '<style:footer><text:p/></style:footer></style:master-page>');
 update('content.xml','<office:automatic-styles>','<office:automatic-styles>'+
   '<style:style style:name="CoverStart" style:family="paragraph" style:master-page-name="Cover"/>');
 const content=strFromU8(parts['content.xml']);
 const first=/<text:p(?: [^>]*)?>Cover page<\/text:p>/.exec(content);
 if(!first)throw Error('Cover paragraph could not be bound to its master.');
 update('content.xml',first[0],'<text:p text:style-name="CoverStart">Cover page</text:p>');
 fs.writeFileSync(path,zipSync(parts));
}
