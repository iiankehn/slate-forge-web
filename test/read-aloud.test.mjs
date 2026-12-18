import test from 'node:test';
import assert from 'node:assert/strict';
import {Schema} from '@tiptap/pm/model';
import {localVoices,reader,readingText,passages} from '../src/read-aloud.mjs';

test('selection clips text at both ends and never exposes deleted ancestors, metadata or redaction content',()=>{
 const schema=new Schema({nodes:{
  doc:{content:'block*'},paragraph:{group:'block',content:'inline*'},text:{group:'inline'},
  blockRevision:{group:'block',content:'block*',attrs:{kind:{}}},
  tableRow:{group:'block',content:'block*',attrs:{rowChange:{}}},
  redactionBar:{group:'inline',inline:true,attrs:{secret:{}}},
  image:{group:'inline',inline:true,attrs:{alt:{}}}
 },marks:{reviewChange:{attrs:{kind:{}}}}});
 const p=(...items)=>schema.node('paragraph',null,items);
 const doc=schema.node('doc',null,[
  p(schema.text('First'),schema.text('secret',[schema.mark('reviewChange',{kind:'delete'})]),
    schema.node('image',{alt:'secret'}),schema.node('redactionBar',{secret:'secret'}),schema.text('Last')),
  schema.node('blockRevision',{kind:'delete'},p(schema.text('deleted'))),
  schema.node('tableRow',{rowChange:{kind:'delete'}},p(schema.text('old row')))
 ]);
 assert.equal(readingText({doc,selection:{empty:true}}),'First Redacted Last');
 assert.equal(readingText({doc,selection:{from:2,to:doc.child(0).nodeSize-2}}),'irst Redacted Las');
 doc.descendants((node,pos)=>{
  if(['deleted','old row','secret'].includes(node.text))assert.equal(readingText({doc,selection:{from:pos,to:pos+2}}),'');
 });
});
function fixture(){
 const local={name:'Device',lang:'en',localService:true},remote={name:'Network',lang:'en',localService:false};
 const spoken=[],events=[],voices=[remote,local,{...local,localService:undefined}];
 const api={SpeechSynthesisUtterance:class{},speechSynthesis:{getVoices:()=>voices,speak:item=>spoken.push(item),cancel:()=>events.push('cancel'),pause(){},resume(){}}};
 const control=reader(api,(state,label)=>events.push([state,label]));
 return {api,control,spoken,events,local,remote,voices};
}
test('no autoplay and no system default or remote fallback, including when a voice disappears',()=>{
 const {api,control,spoken,local,remote,voices}=fixture();
 assert.deepEqual(localVoices(api),[local]);
 control.play('private',remote);control.play('private',undefined);
 assert.equal(spoken.length,0);
 control.play('word '.repeat(90),local);
 assert.equal(spoken[0].voice,local);voices.splice(1);spoken[0].onend();
 assert.equal(spoken.length,1);
});
test('restart, pause, failure and late callbacks never advance an old session',()=>{
 const {control,spoken,events,local}=fixture();
 control.play('word '.repeat(90),local);
 control.toggle();assert.equal(events.at(-1)[0],'paused');control.toggle();
 control.play('new',local);
 spoken[0].onend();spoken[0].onerror();assert.equal(spoken.length,2);
 assert.equal(events.at(-1)[0],'playing');
 spoken[1].onerror();assert.match(events.at(-1)[1],/failed/);
 control.play('again',local);control.stop();spoken[2].onend();
 assert.equal(events.at(-1)[1],'Stopped');assert.equal(spoken.length,3);
});
test('passages keep emoji intact and complete in order',()=>{
 const text='a'.repeat(219)+'🌿'+'word '.repeat(100);
 const parts=[...passages(text)];
 assert.equal(parts.join(''),text);assert.ok(parts.every(part=>part.isWellFormed()));
});
