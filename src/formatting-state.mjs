import {fontFamily,selectFont} from './font-families.mjs';
const rounded=value=>Math.round(value*100)/100;
function points(value){const match=String(value||'').match(/^([\d.]+)(pt|px)$/);if(!match)return null;const n=Number(match[1]);return Number.isFinite(n)&&n>0?rounded(n*(match[2]==='px'?.75:1)):null}
export function selectedFontSize(editor){
 const {state,view}=editor,{selection}=state,sizes=new Set();
 const read=node=>{const el=node?.nodeType===3?node.parentElement:node;if(el){const size=points(el.ownerDocument.defaultView.getComputedStyle(el).fontSize);if(size)sizes.add(size)}};
 if(selection.empty){const marks=state.storedMarks??selection.$from.marks(),explicit=points(marks.find(mark=>mark.type.name==='textStyle')?.attrs.fontSize);if(explicit)return explicit;for(let depth=selection.$from.depth;depth>0;depth--)if(selection.$from.node(depth).isTextblock){read(view.nodeDOM(selection.$from.before(depth)));break}}
 else state.doc.nodesBetween(selection.from,selection.to,(node,pos)=>{if(node.isText){const explicit=points(node.marks.find(mark=>mark.type.name==='textStyle')?.attrs.fontSize);if(explicit)sizes.add(explicit);else read(view.nodeDOM(pos))}else if(node.isTextblock&&!node.content.size)read(view.nodeDOM(pos));return sizes.size<2});
 return sizes.size===1?[...sizes][0]:null;
}
export function displayFontSize(select,size){
 select.querySelector('[data-current-size]')?.remove();
 if(size===null){const option=select.ownerDocument.createElement('option');option.value='mixed';option.textContent='Mixed';option.disabled=true;option.dataset.currentSize='';select.append(option);select.value='mixed';return}
 const value=size+'pt';if(![...select.options].some(option=>option.value===value)){const option=select.ownerDocument.createElement('option');option.value=value;option.textContent=size+' pt';option.dataset.currentSize='';select.append(option)}select.value=value;
}

export function selectedAlignment(editor){
 const {selection,doc}=editor.state,values=new Set();if(selection.empty)return selection.$from.parent.attrs.textAlign||'left';
 doc.nodesBetween(selection.from,selection.to,node=>{if(node.isTextblock)values.add(node.attrs.textAlign||'left')});return values.size===1?[...values][0]:null;
}

function computedFamily(node){const el=node?.nodeType===3?node.parentElement:node;if(!el)return null;const css=el.ownerDocument.defaultView.getComputedStyle(el).fontFamily,match=css.match(/^\s*(?:"([^"]+)"|'([^']+)'|([^,]+))/);return fontFamily(match?.[1]||match?.[2]||match?.[3])}
export function selectedFontFamily(editor){
 const {state,view}=editor,{selection}=state,families=new Map();
 const add=value=>{if(value)families.set(value.toLocaleLowerCase('en-US'),value)};
 if(selection.empty){const explicit=fontFamily((state.storedMarks??selection.$from.marks()).find(mark=>mark.type.name==='textStyle')?.attrs.fontFamily);if(explicit)return explicit;for(let depth=selection.$from.depth;depth>0;depth--)if(selection.$from.node(depth).isTextblock){add(computedFamily(view.nodeDOM(selection.$from.before(depth))));break}}
 else state.doc.nodesBetween(selection.from,selection.to,(node,pos)=>{if(node.isText)add(fontFamily(node.marks.find(mark=>mark.type.name==='textStyle')?.attrs.fontFamily)||computedFamily(view.nodeDOM(pos)));else if(node.isTextblock&&!node.content.size)add(computedFamily(view.nodeDOM(pos)));return families.size<2});
 return families.size===1?[...families.values()][0]:null;
}
export function displayFontFamily(select,value){
 select.querySelector('[data-current-family]')?.remove();
 if(value===null){const option=select.ownerDocument.createElement('option');option.value='mixed';option.textContent='Mixed';option.disabled=true;option.dataset.currentFamily='';select.append(option);select.value='mixed';return}
 selectFont(select,value);
}
