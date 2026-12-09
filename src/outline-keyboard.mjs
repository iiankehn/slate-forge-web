export function bindOutlineKeyboard(input,list){
 const keys=event=>{
  if(event.defaultPrevented||event.isComposing||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
  const buttons=[...list.querySelectorAll('button:not(:disabled)')],index=buttons.indexOf(input.ownerDocument.activeElement);
  if(event.key==='Enter'&&(event.target===input||index>=0)){event.preventDefault();if(!event.repeat)buttons[index<0?0:index]?.click();return}
  if(!buttons.length)return;
  if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();const step=event.key==='ArrowDown'?1:-1;buttons[index<0?(step===1?0:buttons.length-1):(index+step+buttons.length)%buttons.length].focus()}
  else if(index>=0&&(event.key==='Home'||event.key==='End')){event.preventDefault();buttons[event.key==='Home'?0:buttons.length-1].focus()}
 };
 input.addEventListener('keydown',keys);list.addEventListener('keydown',keys);
}
