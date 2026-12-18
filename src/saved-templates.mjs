import {savedTemplatePreview} from './workspace-cards.mjs';

// Both File and New document use this list. Template data keeps its legacy shape.
export function renderSavedTemplates(container,{templates,onCreate,onEdit,onRename,onDelete,cards=false}){
 const document=container.ownerDocument;
 container.classList.add('saved-template-list');
 if(cards)container.classList.add('home-saved-grid');
 function render(focusIndex=null){
  container.replaceChildren();const items=templates();
  if(!items.length){const empty=document.createElement('p');empty.textContent=cards?'Save a document as a template to reuse its content and layout.':'No saved templates yet.';container.append(empty);if(focusIndex!==null){empty.tabIndex=-1;empty.focus({preventScroll:true})}return}
  items.forEach((template,index)=>{
   const row=document.createElement('div');row.className='saved-template-row';row.setAttribute('role','group');row.setAttribute('aria-label','Saved template '+template.title);
   const create=document.createElement('button');create.type='button';create.className='saved-template-use';create.textContent=template.title;if(cards)create.prepend(savedTemplatePreview(document,template));create.onclick=()=>onCreate(template);
   const rename=document.createElement('button');rename.type='button';rename.textContent='Rename';rename.setAttribute('aria-label','Rename template '+template.title);
   const remove=document.createElement('button');remove.type='button';remove.textContent='Delete';remove.setAttribute('aria-label','Delete template '+template.title);remove.onclick=()=>{if(onDelete(template)!==false)render(Math.min(index,templates().length-1))};
   rename.onclick=()=>{
    const form=document.createElement('form');form.className='template-rename';const label=document.createElement('label'),input=document.createElement('input');label.textContent='Template name';input.setAttribute('aria-label','Rename template '+template.title);input.maxLength=80;input.required=true;input.value=template.title;label.append(input);
    const submit=document.createElement('button');submit.type='submit';submit.textContent='Save name';const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Cancel';cancel.onclick=()=>render(index);
    form.append(label,submit,cancel);form.onsubmit=event=>{event.preventDefault();const title=input.value.trim();if(!title){input.setCustomValidity('Enter a template name.');input.reportValidity();return}input.setCustomValidity('');if(onRename(template,title)!==false)render(index)};input.oninput=()=>input.setCustomValidity('');form.onkeydown=event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();render(index)}};row.replaceChildren(form);input.focus();input.select();
   };
   row.append(create);
   if(onEdit){
    create.title='Use template';create.setAttribute('aria-description','Use template to create a new document');
    const use=document.createElement('small');use.textContent='Use template';use.setAttribute('aria-hidden','true');create.append(use);
    const edit=document.createElement('button');edit.type='button';edit.textContent='Edit template';
    edit.setAttribute('aria-label','Edit template '+template.title);edit.onclick=()=>onEdit(template);
    row.append(edit);
   }
   row.append(rename,remove);container.append(row);if(index===focusIndex)rename.focus({preventScroll:true});
  });
 }
 render();return {refresh:render};
}
