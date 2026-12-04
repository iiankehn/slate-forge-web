export function writingSelectionContext(target,root,document){
 if(!root||document.querySelector('dialog[open]'))return false;
 if(target?.closest?.('input,textarea,select,[role=dialog]'))return false;
 const editable=target?.closest?.('[contenteditable="true"],[contenteditable=""],[contenteditable="plaintext-only"]');if(editable&&editable!==root)return false;
 return root.contains(target)||!!target?.closest?.('.workspace')||!!target?.closest?.('#applicationMenus,.toolbar,.app-header,.writing-context-menu')||target===document.body;
}
// Keep the browser menu: spelling dictionaries and replacement suggestions are native UI.
// The close hook remains for callers that also close app-owned menus before dialogs.
export function initWritingContextMenu(){return {close(){}}}
