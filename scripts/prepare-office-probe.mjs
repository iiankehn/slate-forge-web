import {nativePictureInfo} from '../src/odt-pictures.mjs';
import {exportDocx} from '../src/docx-export.mjs';
import fs from 'node:fs';import {JSDOM} from 'jsdom';import createDOMPurify from 'dompurify';import {getSchema} from '@tiptap/core';import StarterKit from '@tiptap/starter-kit';import {DOMParser as PMParser} from '@tiptap/pm/model';import {TextStyle,Color,FontSize} from '@tiptap/extension-text-style';
import {SafeFontFamily} from '../src/font-extension.mjs';import {sectionAttrs,sectionGeometry,sectionFurniture,sectionNumbering} from '../src/sections.mjs';import {normalizeLayout} from '../src/document-model.mjs';import {ColumnSection} from '../src/sections.mjs';import {ParagraphDesign,PageBreak} from '../src/editor-extensions.mjs';import {createSanitizer} from '../src/file-safety.mjs';import {exportODT,importODTDocument} from '../src/odt.mjs';
const [input,output,modelTransform]=process.argv.slice(2);if(!input||!output)throw Error('Expected source and output file.');
const window=new JSDOM('').window,Parser=window.DOMParser,result=importODTDocument(new Uint8Array(fs.readFileSync(input)),Parser);if(result.warnings.length)throw Error('Probe input warnings: '+result.warnings.join('; '));
const host=window.document.createElement('div');host.innerHTML=createSanitizer(createDOMPurify(window))(result.html);if(host.querySelector('table,img,svg,[data-forge-design],[data-forge-footnote],pre,blockquote'))throw Error('This normalization probe supports writing text and lists only.');
const schema=getSchema([StarterKit,ColumnSection,ParagraphDesign,PageBreak,TextStyle,Color,FontSize,SafeFontFamily]);let model=PMParser.fromSchema(schema).parse(host).toJSON();const images=new Map();
if(['first-page-numbering','first-page-running-header'].includes(modelTransform)){
 model={type:'doc',content:[
  {type:'paragraph',content:[{type:'text',text:'Cover page'}]},
  {type:'paragraph',attrs:{pageBreakBefore:true},content:[{type:'text',text:'Report body'}]}
 ]};
 result.layout=normalizeLayout({pageNumbers:true,hideFirstPageNumber:true,header:modelTransform==='first-page-running-header'?'Quarterly report':''});
}else if(modelTransform){if(!['nested-page-geometry','nested-continuous-columns','nested-continuous-table','nested-continuous-picture-width-center-png', 'nested-continuous-picture-width-center-jpeg', 'nested-continuous-picture-width-right-png', 'nested-continuous-picture-width-right-jpeg', 'nested-continuous-picture-width-png', 'nested-continuous-picture-width-jpeg', 'nested-continuous-picture-png','nested-continuous-picture-jpeg','nested-continuous-merged-later', 'nested-continuous-merged-three', 'nested-continuous-merged-later-three', 'nested-continuous-partial-span', 'nested-continuous-partial-span-right', 'nested-continuous-partial-span-later', 'nested-continuous-partial-span-right-later', 'nested-continuous-multiple-two', 'nested-continuous-multiple-three', 'nested-continuous-merged-combined', 'nested-continuous-merged-horizontal','nested-continuous-merged-vertical','nested-continuous-keeps','nested-continuous-page-breaks','nested-continuous-footnotes','nested-furniture','nested-page-styles','nested-restarts'].includes(modelTransform)||!output.endsWith('.docx'))throw Error('Unsupported probe model transform.');const runs=[];let buffer=[];function flush(){if(buffer.length){runs.push({attrs:{columns:1,orientation:result.layout.orientation},nodes:buffer});buffer=[]}}for(const node of model.content){if(node.type==='columnSection'){flush();runs.push({attrs:node.attrs,nodes:node.content})}else buffer.push(node)}flush();if(runs.length!==3)throw Error('Nested geometry control needs three source runs.');const effective=r=>normalizeLayout({...result.layout,...sectionGeometry(r.attrs,result.layout),...sectionFurniture(r.attrs,result.layout),...sectionNumbering(r.attrs,result.layout),orientation:r.attrs.orientation});if(JSON.stringify(effective(runs[0]))!==JSON.stringify(effective(runs[2]))||runs[0].attrs.columns!==runs[2].attrs.columns)throw Error('Nested control must return to its parent design.');const continuous=modelTransform.startsWith('nested-continuous-');function writing(nodes){return nodes.filter(n=>n.type!=='pageBreak').map(n=>({...n,...(['paragraph','heading'].includes(n.type)?{attrs:{...n.attrs,pageBreakBefore:false,keepTogether:false,keepWithNext:false}}:{}),...(n.content?{content:writing(n.content)}:{})}))}const parent=continuous?sectionAttrs({columns:1,orientation:result.layout.orientation,pageBreak:true}):sectionAttrs({...runs[0].attrs,columns:['nested-furniture','nested-page-styles','nested-restarts'].includes(modelTransform)?1:2}),child=continuous?sectionAttrs({columns:2,orientation:result.layout.orientation,pageBreak:false}):runs[1].attrs,contents=runs.map(r=>continuous?writing(r.nodes):r.nodes);if(modelTransform==='nested-continuous-table'){const cell=(type,text)=>({type,content:[{type:'paragraph',content:[{type:'text',text}]}]});contents[1].push({type:'table',content:[{type:'tableRow',content:[cell('tableHeader','Item'),cell('tableHeader','Value')]},{type:'tableRow',content:[cell('tableCell','Table row'),cell('tableCell','One')]}]})}if(modelTransform.startsWith('nested-continuous-picture-')){const extension=modelTransform.endsWith('-png')?'png':'jpg',data=new Uint8Array(fs.readFileSync(new URL('../test/fixtures/odt-pictures/quadrants.'+extension,import.meta.url))),info=nativePictureInfo(data),src='data:'+info.mime+';base64,'+Buffer.from(data).toString('base64');images.set(src,{type:info.mime==='image/png'?'png':'jpg',width:info.width,height:info.height,data});contents[1].push({type:'image',attrs:{src,alt:'Quadrant picture',imageWidth:modelTransform.includes('-width-')?60:100,imageWrap:'none',imagePlacement:'flow',imageAlign:modelTransform.includes('-center-')?'center':modelTransform.includes('-right-')?'right':'left',imageShape:'rectangle'}})}const paragraph=(text,attrs={})=>({type:'paragraph',attrs,content:[{type:'text',text}]}),cell=(text,attrs={})=>({type:'tableCell',attrs,content:[paragraph(text)]});
if(['nested-continuous-merged-later','nested-continuous-merged-three','nested-continuous-merged-later-three'].includes(modelTransform)){
 const wide=modelTransform.endsWith('-three');
 const dataRow=labels=>({type:'tableRow',content:labels.map(label=>cell(label))});
 const rows=[];
 if(modelTransform.includes('-later'))rows.push(dataRow(wide?['Start','Center','End']:['Start','End']));
 rows.push({type:'tableRow',content:[cell('Group heading',{colspan:wide?3:2})]});
 rows.push(dataRow(wide?['Left','Middle','Right']:['Left','Right']));
 contents[1].push({type:'table',content:rows});
}
if(['nested-continuous-partial-span','nested-continuous-partial-span-right','nested-continuous-partial-span-later','nested-continuous-partial-span-right-later'].includes(modelTransform)){
 const row=content=>({type:'tableRow',content});
 const merged=[cell('Span label',{colspan:2}),cell('Adjacent value')];
 if(modelTransform.includes('-right'))merged.reverse();
 const rows=[row(merged),row([cell('Left data'),cell('Middle data'),cell('Right data')])];
 if(modelTransform.endsWith('-later'))rows.unshift(row([cell('Opening left'),cell('Opening middle'),cell('Opening right')]));
 contents[1].push({type:'table',content:rows});
}
if(['nested-continuous-multiple-two','nested-continuous-multiple-three'].includes(modelTransform)){
 const width=modelTransform.endsWith('-three')?3:2;
 const row=content=>({type:'tableRow',content});
 const rows=['Alpha','Beta'].flatMap(label=>[
  row([cell('Group '+label,{colspan:width})]),
  row([cell('Tall '+label,{rowspan:2}),cell(label+' top'),...(width===3?[cell('Extra top')]:[])]),
  row([cell(label+' bottom'),...(width===3?[cell('Extra bottom')]:[])])
 ]);
 contents[1].push({type:'table',content:rows});
}
if(modelTransform==='nested-continuous-merged-combined'){
 contents[1].push({type:'table',content:[
  {type:'tableRow',content:[cell('Merged heading',{colspan:2})]},
  {type:'tableRow',content:[cell('Left value',{rowspan:2}),cell('Right value')]},
  {type:'tableRow',content:[cell('Bottom value')]}
 ]});
}
if(modelTransform==='nested-continuous-merged-horizontal')contents[1].push({type:'table',content:[{type:'tableRow',content:[cell('Merged heading',{colspan:2})]},{type:'tableRow',content:[cell('Left value'),cell('Right value')]}]});
if(modelTransform==='nested-continuous-merged-vertical')contents[1].push({type:'table',content:[{type:'tableRow',content:[cell('Tall cell',{rowspan:2}),cell('Top value')]},{type:'tableRow',content:[cell('Bottom value')]}]});
if(modelTransform==='nested-continuous-keeps')contents[1].push(paragraph('Kept paragraph',{keepTogether:true,keepWithNext:true}),paragraph('Following kept paragraph'));
if(modelTransform==='nested-continuous-page-breaks')contents[1].push(paragraph('Before direct break'),{type:'pageBreak'},paragraph('After direct break'),paragraph('After paragraph break',{pageBreakBefore:true}));
if(modelTransform==='nested-continuous-footnotes'){result.layout.notePlacement='page';contents[1].push({type:'paragraph',content:[{type:'text',text:'Column notes '},{type:'footnote',attrs:{text:'First column note',number:1}},{type:'text',text:' and '},{type:'footnote',attrs:{text:'Second column note',number:2}}]})}
model={type:'doc',content:[{type:'columnSection',attrs:parent,content:[...contents[0],{type:'columnSection',attrs:child,content:contents[1]},...contents[2]]}]};fs.writeFileSync(output+'.model.json',JSON.stringify(model,null,2));}
if(model.content?.at(-1)?.type==='columnSection')model.content.push({type:'paragraph'});const before=JSON.stringify(model),exportModel=output.endsWith('.docx')?{...model,content:model.content.map(node=>node.type==='columnSection'?{...node,attrs:{...node.attrs,columnFlow:null}}:node)}:model,bytes=output.endsWith('.docx')?new Uint8Array(await (await exportDocx(exportModel,result.layout,'Office normalization probe',images,{editableDesigns:false})).arrayBuffer()):exportODT(model,result.layout,'Office normalization probe');if(JSON.stringify(model)!==before)throw Error('Normalization mutated its editor input.');fs.writeFileSync(output,bytes);
console.log(JSON.stringify({normalization:'sanitized-editor-'+(output.endsWith('.docx')?'balanced-docx':'native-odt'),bytes:bytes.length}));
