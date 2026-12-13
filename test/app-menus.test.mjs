import test from 'node:test';import assert from 'node:assert/strict';import {JSDOM} from 'jsdom';import fs from 'node:fs';import {APP_MENUS,RIBBON_TABS,EXPANDED_ACTIONS,initAppMenus} from '../src/app-menus.mjs';
function fixture(initialMode="essentials"){const dom=new JSDOM('<body><button id="menuToggle"></button><div id="menuMount"></div><div class="toolbar"><button data-command="bold">Bold</button></div><div id="document-content" tabindex="0"></div></body>',{url:'https://example.test/'}),previous=globalThis.document;globalThis.document=dom.window.document;const actions=[];let ribbonMode=initialMode,sync;
 const appearance={options:()=>({ribbonMode}),subscribe(callback){sync=callback},setRibbonMode(value){ribbonMode=value;sync();return true}};
 const menus=initAppMenus({appearance,onAction:a=>actions.push(a),isAvailable:a=>a!=='pdfTools'});return {dom,actions,menus,$:s=>document.querySelector(s),restore(){globalThis.document=previous;dom.window.close()}}}
test('ribbon groups everyday actions and moves original formatting controls without duplication',()=>{const f=fixture();try{assert.deepEqual(RIBBON_TABS.map(tab=>tab[0]),['Home','Insert','Layout','Review','View','Tools']);assert.equal(f.$('[role=tab][aria-selected=true]').textContent,'Home');assert.equal(document.querySelectorAll('.toolbar').length,1);assert.ok(f.$('#ribbon-panel-0 .toolbar'));f.$('#backstageToggle').click();assert.deepEqual(f.actions,['backstage']);assert.ok(APP_MENUS.some(([name])=>name==='File'))}finally{f.restore()}});
test('ribbon keyboard navigation uses a single tab stop and supports Home End and Escape',()=>{const f=fixture();try{const key=(node,name)=>node.dispatchEvent(new f.dom.window.KeyboardEvent('keydown',{key:name,bubbles:true,cancelable:true}));let tab=f.$('[role=tab]');tab.focus();key(tab,'ArrowRight');assert.equal(document.activeElement.textContent,'Insert');assert.equal(f.$('#ribbon-panel-1').hidden,false);assert.equal(f.$('#ribbon-panel-0').hidden,true);key(document.activeElement,'End');assert.equal(document.activeElement.textContent,'Tools');key(document.activeElement,'Home');assert.equal(document.activeElement.textContent,'Home');assert.equal(document.querySelectorAll('[role=tab][tabindex="0"]').length,1);key(document.activeElement,'Escape');assert.equal(document.activeElement.id,'document-content')}finally{f.restore()}});
test('commands preserve the selected ribbon and disabled actions cannot execute',()=>{const f=fixture('expanded');try{f.menus.select('Tools');const update=f.$('[data-menu-action=pdfTools]');assert.equal(update.disabled,true);update.click();assert.deepEqual(f.actions,[]);f.$('[data-menu-action=ocrTools]').click();assert.deepEqual(f.actions,['ocrTools']);assert.equal(f.menus.active,'Tools');f.$('#menuToggle').click();assert.ok(f.$('#applicationMenus').classList.contains('ribbon-collapsed'));f.menus.select('Home');assert.equal(f.$('#menuToggle').getAttribute('aria-expanded'),'true');assert.ok(!f.$('#applicationMenus').classList.contains('ribbon-collapsed'))}finally{f.restore()}});
test('canonical chrome retains unique IDs and original editor controls',()=>{const dom=new JSDOM(fs.readFileSync('dist/index.html','utf8')),d=dom.window.document;assert.equal(d.querySelectorAll('[role=toolbar]').length,1);for(const id of ['workspaceBrand','menuMount','fontFamily','fontSize','align','title','export','sidebarToggle'])assert.ok(d.getElementById(id));const ids=[...d.querySelectorAll('[id]')].map(el=>el.id);assert.equal(new Set(ids).size,ids.length);dom.window.close()});

test('compact and collapsed preferences persist independently, with File discoverable',()=>{const f=fixture();try{assert.equal(f.$('#backstageToggle').textContent,'File');f.$('#menuToggle').click();f.$('.ribbon-density').click();assert.ok(f.$('#applicationMenus').classList.contains('ribbon-collapsed'));assert.ok(f.$('#applicationMenus').classList.contains('ribbon-compact'));assert.equal(f.$('.ribbon-density').getAttribute('aria-pressed'),'true');assert.deepEqual(JSON.parse(f.dom.window.localStorage.getItem('slate-forge.ribbon-preferences')),{collapsed:true,compact:true})}finally{f.restore()}});

test('every ribbon action has an icon and a readable accessible label',()=>{const f=fixture();try{for(const button of document.querySelectorAll('[data-menu-action]')){assert.ok(button.querySelector('svg[aria-hidden="true"]'),button.dataset.menuAction);assert.ok(button.querySelector('span')?.textContent.trim(),button.dataset.menuAction)}}finally{f.restore()}});

test('ribbon rechecks stale availability at activation and updates pressed state without replacing controls',()=>{const dom=new JSDOM('<div id="menuMount"></div>'),previous=globalThis.document;globalThis.document=dom.window.document;let available=true,paged=false;const actions=[];try{const menus=initAppMenus({onAction:a=>{actions.push(a);if(a==='pagedEditing')paged=true},isAvailable:a=>a!=='nextPage'||available,isPressed:a=>a==='pagedEditing'?paged:a==='continuousEditing'?!paged:undefined});menus.select('View');const next=document.querySelector('[data-menu-action=nextPage]'),mode=document.querySelector('[data-menu-action=pagedEditing]');mode.focus();assert.equal(mode.getAttribute('aria-pressed'),'false');mode.click();assert.equal(mode.getAttribute('aria-pressed'),'true');assert.equal(document.querySelector('[data-menu-action=continuousEditing]').getAttribute('aria-pressed'),'false');assert.equal(document.activeElement,mode);assert.equal(document.querySelector('[data-menu-action=goToPage]').hasAttribute('aria-pressed'),false);available=false;assert.equal(next.disabled,false);next.click();assert.deepEqual(actions,['pagedEditing']);assert.equal(next.disabled,true);assert.equal(document.querySelector('[data-menu-action=pagedEditing]'),mode)}finally{globalThis.document=previous;dom.window.close()}});
test('pointer use of ribbon tabs and commands preserves the writing selection while keyboard focus still works',()=>{const f=fixture();try{for(const button of [f.$('[role=tab]'),f.$('[data-menu-action=link]')]){const primary=new f.dom.window.MouseEvent('mousedown',{button:0,bubbles:true,cancelable:true});button.dispatchEvent(primary);assert.equal(primary.defaultPrevented,true);const secondary=new f.dom.window.MouseEvent('mousedown',{button:2,bubbles:true,cancelable:true});button.dispatchEvent(secondary);assert.equal(secondary.defaultPrevented,false);button.focus();assert.equal(document.activeElement,button)}}finally{f.restore()}});

test('Settings commands stay searchable without duplicate ribbon buttons',()=>{
 for(const id of ['appearance','appStatus','installApp','offlineTools']){
  assert.ok(APP_MENUS.flat(Infinity).includes(id),id);
  assert.ok(!RIBBON_TABS.flat(Infinity).includes(id),id);
 }
});

test('Essentials hides only specialist controls and each remains in command search',()=>{
 const f=fixture();
 try{
  for(const id of EXPANDED_ACTIONS){
   assert.ok(APP_MENUS.flat(Infinity).includes(id),id);
   assert.equal(f.$('[data-menu-action="'+id+'"]').hidden,true,id);
  }
  f.menus.select('Tools');
  assert.ok(!f.$('[data-menu-action=commands]').hidden);
  f.$('#menuToggle').click();
  const picker=f.$('#ribbonMode');picker.value='expanded';picker.onchange();
  assert.equal(f.menus.active,'Tools');
  assert.equal(f.$('#menuToggle').getAttribute('aria-expanded'),'false');
  for(const id of EXPANDED_ACTIONS)assert.equal(f.$('[data-menu-action="'+id+'"]').hidden,false,id);
 }finally{f.restore()}
});
