// Dialogs, native controls and composing input retain their own Escape behavior.
export function closeInspectorOnEscape(event,{open,dialogOpen,onClose}){
 if(!open||dialogOpen||event.defaultPrevented||event.isComposing||event.repeat||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||event.key!=='Escape')return false;
 event.preventDefault();onClose();return true;
}
