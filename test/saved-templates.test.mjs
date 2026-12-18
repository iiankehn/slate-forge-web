import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {renderSavedTemplates} from '../src/saved-templates.mjs';
function fixture(){const dom=new JSDOM('<div id="list"></div>'),document=dom.window.document,template={title:'<img src=x onerror=alert(1)>',content:{type:'doc',content:[{type:'paragraph'}]},layout:{font:'Georgia'}},items=[template],created=[];renderSavedTemplates(document.querySelector('#list'),{templates:()=>items,onCreate:t=>created.push(structuredClone(t)),onRename:(t,name)=>{t.title=name;return true},onDelete:t=>{items.splice(items.indexOf(t),1);return true}});return {dom,document,template,items,created,button:label=>[...document.querySelectorAll('button')].find(b=>b.textContent===label),done(){dom.window.close()}}}
test('template names stay text, rename preserves content/layout and use receives the renamed template',()=>{const f=fixture();try{assert.equal(f.document.querySelector('img'),null);const original=structuredClone(f.template);f.button('Rename').click();const input=f.document.querySelector('input');assert.equal(f.document.activeElement,input);input.value='Letter';f.document.querySelector('form').dispatchEvent(new f.dom.window.Event('submit',{bubbles:true,cancelable:true}));assert.equal(f.template.title,'Letter');assert.deepEqual(f.template.content,original.content);assert.deepEqual(f.template.layout,original.layout);f.button('Letter').click();assert.equal(f.created[0].title,'Letter');assert.deepEqual(f.created[0].content,original.content);assert.equal(f.document.activeElement.textContent,'Rename')}finally{f.done()}});
test('Escape cancels only the rename and leaves the parent view open',()=>{const f=fixture();try{f.button('Rename').click();f.document.querySelector('input').value='Changed';let escaped=0;f.document.body.addEventListener('keydown',()=>escaped++);const event=new f.dom.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true});f.document.querySelector('input').dispatchEvent(event);assert.equal(event.defaultPrevented,true);assert.equal(escaped,0);assert.equal(f.template.title,'<img src=x onerror=alert(1)>');assert.equal(f.document.querySelector('form'),null)}finally{f.done()}});
test('deleting the final template retains keyboard focus on the empty list',()=>{const f=fixture();try{f.button('Delete').click();assert.equal(f.items.length,0);assert.equal(f.document.activeElement.textContent,'No saved templates yet.')}finally{f.done()}});
test('a rejected rename keeps the entered name available instead of silently discarding it',()=>{const dom=new JSDOM('<div></div>'),document=dom.window.document,template={title:'Letter'},container=document.querySelector('div');try{renderSavedTemplates(container,{templates:()=>[template],onCreate(){},onDelete(){return false},onRename(){return false}});[...container.querySelectorAll('button')].find(b=>b.textContent==='Rename').click();const input=container.querySelector('input');input.value='New name';container.querySelector('form').dispatchEvent(new dom.window.Event('submit',{cancelable:true}));assert.equal(container.querySelector('input'),input);assert.equal(input.value,'New name');assert.equal(template.title,'Letter')}finally{dom.window.close()}});

import {commitTemplate} from '../src/template-editor.mjs';
test('template commits bind to the original template and workspace across a pending flush',async()=>{
 const source={title:'Letter',layout:{font:'Georgia'},content:{type:'doc'}};
 const owner={templates:[source],docs:[{title:'Existing'}]},original=structuredClone(owner);
 let active=true,writes=0;
 const options={owner,source,content:{type:'doc',content:[]},writer:{save(){writes++}},valid:()=>active,flush:async()=>{active=false}};
 await assert.rejects(commitTemplate(options),/changed/);
 active=true;
 await assert.rejects(commitTemplate({...options,source:structuredClone(source),flush:async()=>{}}),/changed/);
 assert.equal(writes,0);assert.deepEqual(owner,original);
});
test('a template save snapshots the draft and publishes only after durable success',async()=>{
 const source={title:'Original',layout:{margin:12},content:{value:'old'}};
 const owner={templates:[source],docs:[{title:'Old document'}]},original=structuredClone(owner);
 const options={owner,source,content:{value:'new'},valid:()=>true,flush:async()=>{}};
 await assert.rejects(commitTemplate({...options,writer:{save:async()=>{throw Error('Failed')}}}),/Failed/);
 assert.deepEqual(owner,original);
 const pending=commitTemplate({...options,writer:{save:async snapshot=>{
  assert.deepEqual(owner,original);assert.equal(snapshot.templates[0].content.value,'new');
 }}});
 options.content.value='late';
 await pending;
 assert.equal(owner.templates[0].content.value,'new');assert.deepEqual(owner.docs,original.docs);
 assert.deepEqual(source,original.templates[0]);
});
