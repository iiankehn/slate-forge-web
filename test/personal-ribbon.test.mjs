import test from 'node:test';
import assert from 'node:assert/strict';
import {personalRibbon} from '../src/personal-ribbon.mjs';
import {RIBBON_TABS} from '../src/app-menus.mjs';
test('only known ribbon actions persist, search cannot be hidden and stale choices are ignored',()=>{
 let data='{"pins":["find","find",42,"removed"],"hidden":["commands","find","link","missing"]}';
 const read=()=>personalRibbon(RIBBON_TABS,()=>({getItem:()=>data,setItem:(_,value)=>data=value}));
 const model=read();
 assert.deepEqual(model.get(),{pins:['find'],hidden:['link']});
 model.change('pin','link');model.change('up','link');model.change('hide','commands');
 assert.deepEqual(read().get(),{pins:['link','find'],hidden:[]});
 model.change('hide','find');model.change('restore','find');model.change('reset');
 assert.deepEqual(read().get(),{pins:[],hidden:[]});
 data='invalid';assert.deepEqual(read().get(),{pins:[],hidden:[]});
});
test('blocked persistence still permits temporary customization',()=>{
 const model=personalRibbon(RIBBON_TABS,()=>{throw Error('blocked')});
 assert.equal(model.change('pin','stats'),false);
 assert.deepEqual(model.get().pins,['stats']);
});
