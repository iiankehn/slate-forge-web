import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {JSDOM} from 'jsdom';import {applyThemeChrome,themeChromeColor} from '../src/theme-chrome.mjs';
test('root and browser chrome follow every theme and the colored accent',()=>{const dom=new JSDOM('<meta name="theme-color"><meta name="apple-mobile-web-app-status-bar-style"><body>'),d=dom.window.document;for(const [theme,color]of [['dark','#202923'],['white','#ffffff'],['grey','#e3e6e7'],['colored','#e3ebe9']]){applyThemeChrome(d,theme,'#286453');assert.equal(d.querySelector('meta[name="theme-color"]').content,color);assert.equal(d.documentElement.style.colorScheme,theme==='dark'?'dark':'light');assert.equal(d.documentElement.dataset.uiTheme,theme);assert.equal(d.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]').content,theme==='dark'?'black-translucent':'default')}assert.notEqual(themeChromeColor('colored','#ff0000'),themeChromeColor('colored','#0000ff'));dom.window.close()});
test('pre-paint chrome agrees with saved appearance before the application starts',()=>{const html=fs.readFileSync('dist/index.html','utf8');for(const preference of ['dark','white','grey','colored','system']){const dom=new JSDOM(html,{url:'https://example.test',runScripts:'outside-only'}),w=dom.window;w.matchMedia=()=>({matches:true});w.localStorage.setItem('document-studio.appearance',preference);w.localStorage.setItem('document-studio.preferences',JSON.stringify({accent:'#ff0000'}));w.eval(w.document.querySelector('head script:not([src])').textContent);assert.equal(w.document.querySelector('meta[name="theme-color"]').content,themeChromeColor(preference==='system'?'dark':preference,'#ff0000'));dom.window.close()}});
test('mobile zoom mitigation keeps user scaling available and is screen-only',()=>{const dom=new JSDOM(fs.readFileSync('dist/index.html','utf8')),viewport=dom.window.document.querySelector('meta[name="viewport"]').content,css=fs.readFileSync('dist/app.css','utf8');assert.ok(!/user-scalable\s*=\s*(no|0)|maximum-scale\s*=/i.test(viewport));assert.match(viewport,/viewport-fit=cover/);assert.match(css,/@supports \(-webkit-touch-callout:none\)\{@media screen and \(hover:none\) and \(pointer:coarse\)/);assert.match(css,/#editor \.tiptap\{font-size:16px!important\}/);dom.window.close()});

test('named light and dark palettes match pre-paint and preserve legacy preferences',async()=>{
 const {THEME_PRESETS,initAppearance}=await import('../src/appearance.mjs'),previous={document:globalThis.document,localStorage:globalThis.localStorage,matchMedia:globalThis.matchMedia};
 try{for(const [name,preset]of Object.entries(THEME_PRESETS).filter(([,value])=>value.colors)){
  const dom=new JSDOM(fs.readFileSync('dist/index.html','utf8'),{url:'https://example.test',runScripts:'outside-only'}),w=dom.window;w.matchMedia=()=>({matches:false,addEventListener(){}});w.localStorage.setItem('document-studio.appearance',name);w.localStorage.setItem('document-studio.preferences',JSON.stringify({accent:'#2855d4',darkPage:true}));w.eval(w.document.querySelector('head script:not([src])').textContent);assert.equal(w.document.querySelector('meta[name="theme-color"]').content,preset.colors.surface);
  Object.assign(globalThis,{document:w.document,localStorage:w.localStorage,matchMedia:w.matchMedia});const appearance=initAppearance();assert.equal(appearance.get(),name);assert.equal(appearance.options().accent,'#2855d4');assert.equal(w.document.body.dataset.uiTheme,preset.mode);assert.equal(w.document.body.dataset.darkPage,String(preset.mode==='dark'));assert.equal(w.document.body.style.getPropertyValue('--surface'),preset.colors.surface);appearance.set('white');assert.equal(w.document.body.style.getPropertyValue('--surface'),'');dom.window.close();
 }}finally{Object.assign(globalThis,previous)}
});

test('custom browser chrome matches the selected main shade independently of accent',async()=>{
 const {customPalette,DEFAULT_BASE}=await import('../src/appearance.mjs');
 const html=fs.readFileSync('dist/index.html','utf8');
 for(const dark of [false,true]){
  const dom=new JSDOM(html,{url:'https://example.test',runScripts:'outside-only'}),w=dom.window;
  w.matchMedia=()=>({matches:false});
  w.localStorage.setItem('document-studio.appearance',dark?'customDark':'customLight');
  for(const themeBase of ['#000000','#ffffff','#ff00ff','invalid']){
   w.localStorage.setItem('document-studio.preferences',JSON.stringify({themeBase,accent:'#00ffff'}));
   w.eval(w.document.querySelector('head script:not([src])').textContent);
   const expected=customPalette(themeBase==='invalid'?DEFAULT_BASE:themeBase,dark);
   assert.equal(w.document.querySelector('meta[name="theme-color"]').content,expected.surface);
  }
  dom.window.close();
 }
});
