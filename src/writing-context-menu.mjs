export function writingSelectionContext(target,root,document){
 if(!root||document.querySelector('dialog[open]'))return false;
 if(target?.closest?.('input,textarea,select,[role=dialog]'))return false;
 const editable=target?.closest?.('[contenteditable="true"],[contenteditable=""],[contenteditable="plaintext-only"]');if(editable&&editable!==root)return false;
 return root.contains(target)||!!target?.closest?.('.workspace')||!!target?.closest?.('#applicationMenus,.toolbar,.app-header,.writing-context-menu')||target===document.body;
}
// Editor keymaps may prevent the native event before the document listener runs.
// The app's writing-wide selection policy still applies, excluding native fields/IME.
export function writingSelectAllIntent(event,root,document){
 return !event.isComposing&&!event.altKey&&(event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='a'&&writingSelectionContext(event.target,root,document);
}
// Only act on an existing text selection. Never move the caret on right-click.
export function initWritingContextMenu({getEditor,onAction,isAvailable,document=globalThis.document}){
 let menu;
 function close(){menu?.remove();menu=null}
 function open(event,keyboard){
  close();
  if(!isAvailable||event.defaultPrevented||event.isComposing||event.altKey||event.metaKey||event.ctrlKey)return;
  if(!keyboard&&(event.shiftKey||event.button!==2||event.pointerType&&event.pointerType!=='mouse'||event.sourceCapabilities?.firesTouchEvents))return;
  const editor=getEditor();
  if(!editor||editor.isDestroyed||!editor.isEditable||editor.view.composing)return;
  const root=editor.view.dom,target=event.target;
  if(!root.contains(target)||!writingSelectionContext(target,root,document)||target.closest('[contenteditable=false],a,img,button,video,audio'))return;
  const {selection,doc}=editor.state;
  if(selection.empty||selection.node||selection.$anchorCell||!doc.textBetween(selection.from,selection.to).trim())return;
  const native=document.getSelection();
  if(!native?.rangeCount||native.isCollapsed||!root.contains(native.anchorNode)||!root.contains(native.focusNode))return;
  const rects=[...native.getRangeAt(0).getClientRects()];
  const rect=keyboard?rects[0]:rects.find(r=>event.clientX>=r.left&&event.clientX<=r.right&&event.clientY>=r.top&&event.clientY<=r.bottom);
  if(!rect)return;
  const commands=[['Copy','clipboard:copy'],['Cut','clipboard:cut'],['Bold','command:bold'],['Italic','command:italic'],['Underline','command:underline']].filter(([,action])=>isAvailable(action));
  if(!commands.length)return;
  event.preventDefault();
  menu=document.createElement('div');menu.className='writing-context-menu';
  menu.setAttribute('role','menu');menu.setAttribute('aria-label','Writing commands');
  const current=()=>getEditor()===editor&&!editor.isDestroyed&&editor.state.doc===doc&&editor.state.selection.eq(selection)&&!document.querySelector('dialog[open]');
  for(const [label,action] of commands){
   const button=document.createElement('button');
   button.setAttribute('role','menuitem');button.textContent=label;button.tabIndex=-1;
   button.onmousedown=e=>e.preventDefault();
   button.onclick=()=>{
    close();if(!current()||!isAvailable(action))return;
    editor.view.focus();onAction(action);
   };
   menu.append(button);
  }
  const hint=document.createElement('small');hint.textContent='Shift + right-click for browser options';menu.append(hint);
  document.body.append(menu);
  const place=(value,limit)=>Math.max(4,Math.min(value,limit-4))+'px';
  menu.style.left=place(keyboard?rect.left:event.clientX,document.documentElement.clientWidth-menu.offsetWidth);
  menu.style.top=place(keyboard?rect.bottom:event.clientY,document.documentElement.clientHeight-menu.offsetHeight);
  menu.onkeydown=e=>{
   if(!menu)return;
   const items=[...menu.querySelectorAll('button')],i=items.indexOf(e.target);
   if(e.key==='Escape'||e.key==='Tab'){close();if(current())editor.view.focus();if(e.key==='Tab')return}
   else if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){
    const next=e.key==='Home'?0:e.key==='End'?items.length-1:(i+(e.key==='ArrowUp'?-1:1)+items.length)%items.length;
    items[next].focus();
   }else return;
   e.preventDefault();e.stopPropagation();
  };
  menu.firstChild.focus({preventScroll:true});
 }
 document.addEventListener('contextmenu',e=>open(e,false));
 document.addEventListener('keydown',e=>{if(e.shiftKey&&e.key==='F10')open(e,true)});
 const outside=e=>{if(menu&&!menu.contains(e.target))close()};
 for(const type of ['pointerdown','focusin','scroll'])document.addEventListener(type,outside,true);
 document.defaultView.addEventListener('resize',close);
 return {close};
}
