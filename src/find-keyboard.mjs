export function bindFindKeyboard(bar,{navigate,close}){
 bar.addEventListener('keydown',event=>{
  if(event.defaultPrevented||event.isComposing||event.repeat||event.altKey||event.ctrlKey||event.metaKey)return;
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close();return}
  if(event.key==='Enter'&&event.target.id==='findQuery'){event.preventDefault();navigate(event.shiftKey?-1:1)}
 });
}
