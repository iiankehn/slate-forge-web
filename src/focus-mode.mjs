// Escape must still leave Focus when an editor/ribbon handler prevented its default.
// Open dialogs and IME composition retain their own Escape behavior.
export function exitFocusOnEscape(event,{focused,dialogOpen,onExit}){
 if(event.key!=='Escape'||event.isComposing||!focused||dialogOpen)return false;
 event.preventDefault();onExit();return true;
}
