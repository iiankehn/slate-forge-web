// Native forms provide Enter submission for single-line inputs. Textareas keep
// their normal newlines; only the explicit modified-Enter shortcut submits them.
export function bindDialogForm(form,onSubmit,{modifiedEnter=false}={}){
 form.addEventListener('submit',event=>{event.preventDefault();onSubmit(event)});
 if(modifiedEnter)form.addEventListener('keydown',event=>{
  if(event.defaultPrevented||event.isComposing||event.repeat||event.altKey||event.key!=='Enter'||!(event.ctrlKey||event.metaKey))return;
  event.preventDefault();const button=form.querySelector('button[type="submit"]');if(button&&!button.disabled)form.requestSubmit(button);
 });
}
