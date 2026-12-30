import {applyThemeChrome} from './theme-chrome.mjs';
export const THEME_PRESETS={
 system:{label:'Match system'},white:{label:'Porcelain'},colored:{label:'Soft accent'},grey:{label:'Graphite light'},dark:{label:'Charcoal'},
 sunrise:{label:'Sunshine',group:'Bright',mode:'white',colors:{bg:'#ffd43b',surface:'#fff6b8',panel:'#ffeb79',ink:'#302200',muted:'#574112',line:'#846400',hover:'#ffe24a',selected:'#ffd127'}},
 lagoon:{label:'Lagoon',group:'Bright',mode:'white',colors:{bg:'#24d7dd',surface:'#c4ffff',panel:'#81f4f5',ink:'#002e38',muted:'#144954',line:'#006673',hover:'#61edec',selected:'#26d7db'}},
 orchid:{label:'Orchid',group:'Bright',mode:'white',colors:{bg:'#c18bff',surface:'#f3deff',panel:'#e9c3ff',ink:'#300d4e',muted:'#532467',line:'#743890',hover:'#e1a7ff',selected:'#d68dff'}},
 guava:{label:'Guava',group:'Bright',mode:'white',colors:{bg:'#ff808b',surface:'#ffe0df',panel:'#ffbac0',ink:'#45091e',muted:'#652238',line:'#96304d',hover:'#ffa6ad',selected:'#ff91a4'}},
 contrast:{label:'Black and yellow',group:'High Contrast',mode:'dark',fixed:'#ffea65',colors:{bg:'#000000',surface:'#000000',panel:'#101010',ink:'#ffffff',muted:'#eeeeee',line:'#dddddd',hover:'#282828',selected:'#303030'}},
 paperInk:{label:'White and ink',group:'High Contrast',mode:'white',fixed:'#001f62',colors:{bg:'#e7e7e7',surface:'#ffffff',panel:'#ffffff',ink:'#000000',muted:'#191919',line:'#111111',hover:'#e5e5e5',selected:'#b9dcff'}},
 nightIce:{label:'Navy and ice',group:'High Contrast',mode:'dark',fixed:'#80ffff',colors:{bg:'#000819',surface:'#001330',panel:'#001e44',ink:'#ffffff',muted:'#d7faff',line:'#cffaff',hover:'#092953',selected:'#0b3b66'}},
 vision:{label:'Blue and gold',group:'Color-vision friendly',mode:'white',fixed:'#003f83',colors:{bg:'#e3ebf6',surface:'#ffffff',panel:'#f3f7ff',ink:'#101b31',muted:'#354761',line:'#526580',hover:'#e4efff',selected:'#ffdf89'}},
 plumSand:{label:'Plum and sand',group:'Color-vision friendly',mode:'white',fixed:'#54206e',colors:{bg:'#eed9b4',surface:'#fffaf1',panel:'#f6e9d2',ink:'#241636',muted:'#493451',line:'#665676',hover:'#eadbf5',selected:'#d6b6ea'}},
 aquaCopper:{label:'Aqua and copper',group:'Color-vision friendly',mode:'dark',fixed:'#80f5ee',colors:{bg:'#0d1c20',surface:'#142b33',panel:'#17353b',ink:'#f6fafb',muted:'#c4dce4',line:'#95bfc5',hover:'#254248',selected:'#57402d'}},
 sky:{label:'Sky',group:'Bright',mode:'white',colors:{bg:'#47afff',surface:'#c3eaff',panel:'#88d5ff',ink:'#002952',muted:'#153e64',line:'#00548c',hover:'#75cdff',selected:'#53bcff'}},
 spring:{label:'Spring',group:'Bright',mode:'white',colors:{bg:'#4eda87',surface:'#cbffda',panel:'#8ff6ac',ink:'#002e1a',muted:'#184925',line:'#006033',hover:'#71ef9b',selected:'#49df89'}},
 lemonInk:{label:'Yellow and black',group:'High Contrast',mode:'white',fixed:'#191400',colors:{bg:'#ffdc27',surface:'#fff87a',panel:'#fff04b',ink:'#000000',muted:'#191500',line:'#171400',hover:'#ffe02c',selected:'#ffc900'}},
 inkPaper:{label:'Ink and white',group:'High Contrast',mode:'dark',fixed:'#ffffff',colors:{bg:'#121212',surface:'#171717',panel:'#202020',ink:'#ffffff',muted:'#f0f0f0',line:'#dedede',hover:'#303030',selected:'#404040'}},
 iceNavy:{label:'Ice and navy',group:'High Contrast',mode:'white',fixed:'#001c49',colors:{bg:'#8be1ff',surface:'#e1faff',panel:'#bbf6ff',ink:'#00051a',muted:'#00102d',line:'#001933',hover:'#98e5ff',selected:'#64dfff'}},
 visionNight:{label:'Blue and gold',group:'Color-vision friendly',mode:'dark',fixed:'#ffdb71',colors:{bg:'#081221',surface:'#11233b',panel:'#162e4d',ink:'#ffffff',muted:'#c3dffa',line:'#94bde8',hover:'#283e54',selected:'#624311'}},
 plumNight:{label:'Plum and sand',group:'Color-vision friendly',mode:'dark',fixed:'#ffd69a',colors:{bg:'#28162c',surface:'#311d3b',panel:'#41254e',ink:'#fdf6ff',muted:'#f2dced',line:'#e3afd9',hover:'#503456',selected:'#61442d'}},
 aquaDay:{label:'Aqua and copper',group:'Color-vision friendly',mode:'white',fixed:'#793600',colors:{bg:'#6dc6cb',surface:'#d4fbf9',panel:'#a5efec',ink:'#09282e',muted:'#19424a',line:'#276067',hover:'#90dfde',selected:'#ffcaa7'}},
 customLight:{label:'Custom color',group:'Custom',mode:'white'},
 customDark:{label:'Custom color',group:'Custom',mode:'dark'},
 terracotta:{label:'Terracotta',mode:'white',colors:{bg:'#f4ded1',surface:'#fff9f5',panel:'#ffece2',ink:'#411f1b',muted:'#714637',line:'#be8971'}},
 linen:{label:'Linen',mode:'white',colors:{bg:'#ece7df',surface:'#fffcf6',panel:'#f7f1e8',ink:'#342d29',muted:'#71645b',line:'#d6cbbd'}},
 mist:{label:'Mist',mode:'white',colors:{bg:'#e6edf1',surface:'#f9fcff',panel:'#edf4f8',ink:'#263845',muted:'#566e7d',line:'#c8d7e0'}},
 sage:{label:'Sage',mode:'white',colors:{bg:'#e4ebe3',surface:'#f9fcf6',panel:'#edf3e9',ink:'#2d3b2d',muted:'#4e624d',line:'#c9d6c4'}},
 midnight:{label:'Midnight',mode:'dark',colors:{bg:'#111b2b',surface:'#1b2a40',panel:'#172338',ink:'#e5edf8',muted:'#a7b8d0',line:'#344861'}},
 plum:{label:'Dusk',mode:'dark',colors:{bg:'#251d2b',surface:'#362b3e',panel:'#2e2535',ink:'#f3e9f4',muted:'#c3aec9',line:'#58445f'}},
 forest:{label:'Evergreen',mode:'dark',colors:{bg:'#12251f',surface:'#20392f',panel:'#193027',ink:'#e4f1e9',muted:'#abc5b5',line:'#3b5a49'}}
};
export const THEME_GROUPS={
 Standard:['system','white','colored','linen','mist','sage','terracotta'],
 Bright:['sunrise','lagoon','guava'],
 'Light and dark pairs':['grey','dark','sky','midnight','orchid','plum','spring','forest'],
 'High Contrast':['lemonInk','contrast','paperInk','inkPaper','iceNavy','nightIce'],
 'Color-vision friendly':['vision','visionNight','plumSand','plumNight','aquaDay','aquaCopper'],
 Custom:['customLight','customDark']
};
export const UI_THEMES=Object.keys(THEME_PRESETS);
export const normalizeUITheme=value=>UI_THEMES.includes(value)?value:'system';
export const resolveUITheme=(value,dark)=>normalizeUITheme(value)==='system'?(dark?'dark':'white'):(THEME_PRESETS[normalizeUITheme(value)].mode||normalizeUITheme(value));
export const normalizeAccent=value=>/^#[\da-f]{6}$/i.test(value||'')?value.toLowerCase():'#286453';
const rgb=hex=>hex.slice(1).match(/../g).map(n=>parseInt(n,16));
function luminance(hex){return rgb(hex).map(n=>{n/=255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4}).reduce((sum,n,i)=>sum+n*[.2126,.7152,.0722][i],0)}
export const DEFAULT_BASE='#3986ed';
export function customPalette(base,dark){
 const channels=rgb(normalizeAccent(base));
 // Bound each channel so even pure black/white inputs retain legible ink.
 const tint=amount=>'#'+channels.map(c=>Math.round(c*amount+(dark?0:255)*(1-amount)).toString(16).padStart(2,'0')).join('');
 return {bg:tint(dark ? .12:.64),surface:tint(dark ? .18:.32),panel:tint(dark ? .22:.44),
  hover:tint(dark ? .26:.48),selected:tint(dark ? .32:.55),ink:dark?'#ffffff':'#000000',
  muted:dark?'#e5e5e5':'#151515',line:dark?'#dddddd':'#282828'};
}
export function accentColors(value,dark,background=dark ? .034:1){const original=normalizeAccent(value);let channels=rgb(original),accent=original;const target=dark?1:0;for(let i=0;i<100;i++){let light=luminance(accent),ratio=dark?(light+.05)/(background+.05):(background+.05)/(light+.05);if(ratio>=4.5)break;channels=channels.map(n=>n+(target*255-n)*.06);accent='#'+channels.map(n=>Math.round(n).toString(16).padStart(2,'0')).join('')}return {accent,contrast:luminance(accent)>.179?'#102019':'#ffffff'}}
export const RIBBON_MODES=Object.freeze({essentials:'Essentials',expanded:'Expanded'});
const normalizeRibbonMode=value=>value==='expanded'?'expanded':'essentials';

export function initAppearance(){const media=matchMedia('(prefers-color-scheme: dark)');const subscribers=new Set();
 let defaultView='continuous',ribbonMode='essentials',ribbonSaved=true;
 try{ribbonMode=normalizeRibbonMode(localStorage.getItem('slate-forge.ribbon-mode'))}catch{}
 try{if(localStorage.getItem('slate-forge.editor-view')==='paged')defaultView='paged'}catch{}
 let base=DEFAULT_BASE;
 let preference='system',accent='#286453',darkPage=false,saved=true,viewSaved=true;
 try{preference=normalizeUITheme(localStorage.getItem('document-studio.appearance'));const options=JSON.parse(localStorage.getItem('document-studio.preferences')||'{}');if(/^#[a-f0-9]{6}$/i.test(options?.themeBase))base=options.themeBase;accent=normalizeAccent(options?.accent);darkPage=options?.darkPage===true}catch{}
 function apply(){
  const theme=resolveUITheme(preference,media.matches),preset=THEME_PRESETS[preference],dark=theme==='dark';
  const palette=preset.group==='Custom'?customPalette(base,dark):preset.colors;
  const colors=preset.fixed?{accent:preset.fixed,contrast:dark?'#000000':'#ffffff'}:
   accentColors(accent,dark,preset.group?luminance(palette.panel):undefined);
  document.body.style.setProperty('--main-choice',base);
  document.body.style.setProperty('--highlight-ink',luminance(accent)>.179?'#000000':'#ffffff');
  document.body.dataset.themeGroup=preset.group||'Standard';
  document.body.dataset.uiTheme=theme;document.body.dataset.themePreference=preference;document.body.dataset.darkPage=String(darkPage&&theme==='dark');for(const [name,value] of Object.entries({'--accent':colors.accent,'--accent-contrast':colors.contrast,'--chosen-accent':preset.fixed||accent}))document.body.style.setProperty(name,value);applyThemeChrome(document,theme,accent);document.body.dataset.uiPalette=preference;for(const name of ['bg','surface','panel','ink','muted','line','hover','selected']){if(palette?.[name])document.body.style.setProperty('--'+name,palette[name]);else document.body.style.removeProperty('--'+name)}if(palette){document.documentElement.style.backgroundColor=palette.surface;document.querySelector('meta[name="theme-color"]')?.setAttribute('content',palette.surface)}for(const sync of subscribers)sync()}
 function persist(){saved=true;try{localStorage.setItem('document-studio.appearance',preference);localStorage.setItem('document-studio.preferences',JSON.stringify({accent,darkPage,...(base===DEFAULT_BASE?{}:{themeBase:base})}))}catch{saved=false}apply();return saved&&viewSaved&&ribbonSaved}
 media.addEventListener('change',apply);apply();return {get:()=>preference,getBase:()=>base,setBase(value){base=normalizeAccent(value);if(THEME_PRESETS[preference].group!=='Custom')preference=resolveUITheme(preference,media.matches)==='dark'?'customDark':'customLight';return persist()},options:()=>({accent,darkPage,saved:saved&&viewSaved&&ribbonSaved,defaultView,ribbonMode}),
 reset(){
  preference='system';base=DEFAULT_BASE;accent='#286453';darkPage=false;
  const ribbon=this.personalRibbon?.change('reset')??true;
  this.setDefaultView('continuous');
  this.setRibbonMode('essentials');
  const extra=this.resetEditorOptions?.()??true;
  return persist()&&ribbon&&extra;
 },
 subscribe(sync){subscribers.add(sync);return ()=>subscribers.delete(sync)},
 setRibbonMode(value){
  ribbonMode=normalizeRibbonMode(value);
  try{localStorage.setItem('slate-forge.ribbon-mode',ribbonMode);ribbonSaved=true}catch{ribbonSaved=false}
  for(const sync of subscribers)sync();
  return ribbonSaved;
 },
 setDefaultView(value){
  defaultView=value==='paged'?'paged':'continuous';
  try{localStorage.setItem('slate-forge.editor-view',defaultView);viewSaved=true}catch{viewSaved=false}
  apply();return saved&&viewSaved&&ribbonSaved
 },set(value){preference=normalizeUITheme(value);return persist()},setAccent(value){accent=normalizeAccent(value);return persist()},setDarkPage(value){darkPage=value===true;return persist()}}}
