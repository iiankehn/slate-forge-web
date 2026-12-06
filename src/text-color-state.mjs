export function opaqueTextColor(value){
 const text=String(value||'').trim().toLowerCase();if(/^#[\da-f]{6}$/.test(text))return text;if(/^#[\da-f]{3}$/.test(text))return '#'+[...text.slice(1)].map(c=>c+c).join('');
 const match=text.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)$/);if(!match||match[4]!==undefined&&Number(match[4])!==1)return null;const values=match.slice(1,4).map(Number);return values.every(n=>n>=0&&n<=255)?'#'+values.map(n=>n.toString(16).padStart(2,'0')).join(''):null;
}
export function selectedTextColor(editor){
 const {state,view}=editor,{selection}=state,colors=new Set();
 const read=node=>{const el=node?.nodeType===3?node.parentElement:node;colors.add(el?opaqueTextColor(el.ownerDocument.defaultView.getComputedStyle(el).color):null)};
 if(selection.empty){const color=(state.storedMarks??selection.$from.marks()).find(mark=>mark.type.name==='textStyle')?.attrs.color;if(color)return opaqueTextColor(color);for(let depth=selection.$from.depth;depth>0;depth--)if(selection.$from.node(depth).isTextblock){read(view.nodeDOM(selection.$from.before(depth)));break}}
 else state.doc.nodesBetween(selection.from,selection.to,(node,pos)=>{if(node.isText||node.isTextblock&&!node.content.size)read(view.nodeDOM(pos));return colors.size<2});
 return colors.size===1?[...colors][0]:null;
}
export function hasTextColor(editor){const {selection,doc,storedMarks}=editor.state;if(selection.empty)return !!(storedMarks??selection.$from.marks()).find(mark=>mark.type.name==='textStyle')?.attrs.color;let found=false;doc.nodesBetween(selection.from,selection.to,node=>{if(node.isText&&node.marks.some(mark=>mark.type.name==='textStyle'&&mark.attrs.color))found=true;return !found});return found}
export function displayTextColor(input,color){const mixed=color===null,label=mixed?'Text color: mixed or transparent':'Text color: '+color;input.value=color||'#242d2c';input.setAttribute('aria-label',label);input.title=label;input.parentElement.title=label;input.parentElement.classList.toggle('mixed-color',mixed);input.parentElement.style.setProperty('--text-color',color||'currentColor')}
