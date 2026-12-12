import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {JSDOM} from 'jsdom';import {Packer} from 'docx';import {unzipSync,strFromU8} from 'fflate';import {getSchema} from '@tiptap/core';import StarterKit from '@tiptap/starter-kit';import {DOMParser as PMParser,DOMSerializer} from '@tiptap/pm/model';import createDOMPurify from 'dompurify';
import {ColumnSection,sectionAttrs} from '../src/sections.mjs';import {ParagraphDesign,PageBreak} from '../src/editor-extensions.mjs';import {DesignedImage} from '../src/object-design.mjs';import {nativePictureInfo} from '../src/odt-pictures.mjs';import {createSanitizer} from '../src/file-safety.mjs';import {nestedWordSectionPlan} from '../src/word-section-plan.mjs';import {buildDocx} from '../src/docx-export.mjs';import {importDOCX} from '../src/docx-import.mjs';
const window=new JSDOM('').window,Parser=window.DOMParser,schema=getSchema([StarterKit,ColumnSection,ParagraphDesign,PageBreak,DesignedImage.configure({allowBase64:true})]),W='http://schemas.openxmlformats.org/wordprocessingml/2006/main',WP='http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing',layout={size:'A4',margin:22},p=text=>({type:'paragraph',content:[{type:'text',text}]}),section=(content,attrs={})=>({type:'columnSection',attrs:sectionAttrs({columns:1,pageBreak:true,...attrs}),content});
function picture(extension='png'){const data=new Uint8Array(readFileSync(new URL('./fixtures/odt-pictures/quadrants.'+extension,import.meta.url))),info=nativePictureInfo(data);return {type:'image',attrs:{src:'data:'+info.mime+';base64,'+Buffer.from(data).toString('base64'),imageWidth:100,imageWrap:'none',imagePlacement:'flow',imageAlign:'left',imageShape:'rectangle',alt:'Quadrant picture'}}}
const source=(image=picture(),columns=2)=>({type:'doc',content:[section([p('Parent opening'),section([p('Column text'),image],{columns,pageBreak:false}),p('Parent return')])]});
function images(model){const result=new Map();function visit(node){if(node.type==='image'){const data=new Uint8Array(Buffer.from(node.attrs.src.split(',')[1],'base64')),info=nativePictureInfo(data);result.set(node.attrs.src,{type:info.mime==='image/png'?'png':'jpg',width:info.width,height:info.height,data})}for(const child of node.content||[])visit(child)}visit(model);return result}
test('continuous nested PNG/JPEG pictures preserve parent design and continuous boundaries without mutation',()=>{for(const extension of ['png','jpg'])for(const columns of [2,3]){const image=picture(extension),model=source(image,columns),before=JSON.stringify(model),plan=nestedWordSectionPlan(model,layout);assert.deepEqual(plan.map(r=>r.attrs.columns),[1,columns,1]);assert.deepEqual(plan.map(r=>r.attrs.pageBreak),[true,false,false]);assert.deepEqual(plan[1].nodes[1],image);assert.equal(JSON.stringify(model),before)}});
test('continuous nested inline pictures retain bytes and native extents through three sanitized Word exchanges',async()=>{for(const extension of ['png','jpg']){const model=source(picture(extension)),before=JSON.stringify(model),original=model.content[0].content[1].content[1].attrs.src;let current=model,settings=layout,extent;for(let pass=0;pass<3;pass++){const bytes=await Packer.toBuffer(buildDocx(current,settings,'Continuous picture',images(current))),files=unzipSync(bytes),xml=new Parser().parseFromString(strFromU8(files['word/document.xml']),'application/xml'),props=[...xml.getElementsByTagNameNS(W,'sectPr')];assert.equal(props.length,3);assert.deepEqual(props.slice(1).map(n=>n.getElementsByTagNameNS(W,'type')[0]?.getAttributeNS(W,'val')),['continuous','continuous']);assert.equal(xml.getElementsByTagNameNS(WP,'inline').length,1);assert.equal(xml.getElementsByTagNameNS(WP,'anchor').length,0);const size=[...xml.getElementsByTagNameNS(WP,'extent')].map(n=>[n.getAttribute('cx'),n.getAttribute('cy')]);if(pass===0)extent=size;else assert.deepEqual(size,extent);const media=Object.entries(files).filter(([name])=>name.startsWith('word/media/')&&!name.endsWith('.rels'));assert.ok(media.some(([,data])=>Buffer.from(data).equals(Buffer.from(original.split(',')[1],'base64'))));const result=await importDOCX(bytes,Parser);assert.deepEqual(result.warnings,[]);const host=window.document.createElement('div');host.innerHTML=createSanitizer(createDOMPurify(window))(result.html);assert.equal(host.querySelectorAll('img').length,1);assert.equal(host.querySelector('img').getAttribute('src'),original);const attrs=[...host.querySelectorAll('section')].map(n=>JSON.parse(decodeURIComponent(n.getAttribute('data-forge-section'))));assert.deepEqual(attrs.map(a=>a.columns),[1,2,1]);assert.deepEqual(attrs.map(a=>a.pageBreak),[false,false,false]);current=PMParser.fromSchema(schema).parse(host).toJSON();settings=result.layout}assert.equal(JSON.stringify(model),before)}});
test('floating, page-positioned, out-of-range, full-width non-left-aligned, shaped and embedded continuous pictures retain refusal',()=>{for(const attrs of [{imageWrap:'left'},{imagePlacement:'page'},{imageWidth:14},{imageWidth:101},{imageWidth:59.5},{imageAlign:'center'},{imageAlign:'right'},{imageShape:'ellipse'},{src:'data:image/gif;base64,AAAA'}]){const image=picture();Object.assign(image.attrs,attrs);const model=source(image),before=JSON.stringify(model);assert.throws(()=>buildDocx(model,layout,'Refused'),/rectangular inline PNG\/JPEG/);assert.equal(JSON.stringify(model),before)}const model=source();model.content[0].content[1].content[1]={type:'bulletList',content:[{type:'listItem',content:[p('Embedded'),picture()]}]};assert.throws(()=>buildDocx(model,layout,'Embedded'),/rectangular inline PNG\/JPEG/)});

import {createWorkspaceBackup,readWorkspaceBackup} from '../src/workspace-backup.mjs';
for(const extension of ['png','jpg'])test('custom '+extension+' width stays on the native grid over three exchanges',async()=>{
 for(const columns of [2,3])for(const percent of [15,60,99])for(const alignment of ['left','center','right']){
  const image=picture(extension);
  image.attrs.imageWidth=percent;
  image.attrs.imageAlign=alignment;
  const model=source(image,columns),before=structuredClone(model);
  const host=window.document.createElement('div');
  host.append(DOMSerializer.fromSchema(schema).serializeFragment(schema.nodeFromJSON(model).content,{document:window.document}));
  const original=host.innerHTML;
  const originalImage=host.querySelector('section section img');
  assert.equal(originalImage.getAttribute('data-image-width'),String(percent));
  assert.equal(originalImage.getAttribute('data-image-align'),alignment);
  const width=(166*36000-(columns-1)*360*635)/columns*percent/100;
  const expected=[width,width*2/3].map(value=>Math.round(value/635)*635);
  let current=model,settings=layout;
  for(let pass=0;pass<3;pass++){
   const bytes=await Packer.toBuffer(buildDocx(current,settings,'Inline grid',images(current)));
   const xml=new Parser().parseFromString(strFromU8(unzipSync(bytes)['word/document.xml']),'application/xml');
   const extents=xml.getElementsByTagNameNS(WP,'extent');
   assert.equal(extents.length,1);
   const paragraph=[...xml.getElementsByTagNameNS(W,'p')].find(node=>node.contains(extents[0]));
   assert.equal(paragraph.getElementsByTagNameNS(W,'jc')[0].getAttributeNS(W,'val'),alignment);
   assert.deepEqual(['cx','cy'].map(axis=>Number(extents[0].getAttribute(axis))),expected);
   const result=await importDOCX(bytes,Parser);
   assert.deepEqual(result.warnings,[]);
   const reopened=window.document.createElement('div');
   reopened.innerHTML=createSanitizer(createDOMPurify(window))(result.html);
   current=PMParser.fromSchema(schema).parse(reopened).toJSON();
   settings=result.layout;
   assert.deepEqual(current.content.map(n=>[n.attrs.columns,n.attrs.pageBreak]),[[1,false],[columns,false],[1,false]]);
   const restored=current.content[1].content.find(n=>n.type==='image');
   assert.equal(restored.attrs.imageWidth,percent);
   assert.equal(restored.attrs.imageAlign,alignment);
   assert.equal(restored.attrs.src,image.attrs.src);
   assert.equal(current.content[2].content[0].content[0].text,'Parent return');
  }
  assert.deepEqual(model,before);
  const after=window.document.createElement('div');
  after.append(DOMSerializer.fromSchema(schema).serializeFragment(schema.nodeFromJSON(model).content,{document:window.document}));
  assert.equal(after.innerHTML,original);
  assert.deepEqual(readWorkspaceBackup(createWorkspaceBackup({docs:[{content:model}],trash:[]})).workspace.docs[0].content,before);
 }
});
