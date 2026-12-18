import {Editor} from '@tiptap/core';

// Stage outside the tab cache and recovery snapshots until IndexedDB commits.
export async function commitTemplate({owner,source,content,copyTitle,writer,flush,valid}){
 const index=owner.templates.indexOf(source);
 const revision=JSON.stringify(source);
 const candidate=structuredClone({...source,content});
 if(copyTitle!==undefined)candidate.title=copyTitle.trim().slice(0,80);
 if(!candidate.title)throw Error('Enter a template name.');
 if(!writer)throw Error('Device storage unavailable. Keep your edits open.');
 await flush();
 if(index<0||!valid()||owner.templates[index]!==source||JSON.stringify(source)!==revision)
  throw Error('The workspace or template changed. Your edits have not been saved.');
 const templates=owner.templates.slice();
 if(copyTitle!==undefined){
  if(templates.length>=20)throw Error('You can save up to 20 templates.');
  if(templates.some(t=>t.title===candidate.title))throw Error('Choose a different template name.');
  templates.push(candidate);
 }else templates[index]=candidate;
 const modifiedAt=Math.max(Date.now(),(owner.modifiedAt||0)+1);
 await writer.save({...owner,templates,modifiedAt});
 // Only the initiating workspace receives the acknowledged change.
 owner.templates=templates;
 owner.modifiedAt=Math.max(owner.modifiedAt||0,modifiedAt);
 return candidate;
}

export function editTemplate({source,extensions,commit,refresh}){
 const dialog=document.createElement('dialog');
 dialog.className='template-editor';
 dialog.setAttribute('aria-labelledby','templateHeading');
 dialog.innerHTML=`<h2 id="templateHeading"></h2>
 <p>Changes apply only to future documents.</p>
 <div class="template-actions" data-format></div>
 <div data-content></div>
 <p role="status" aria-live="polite">Editing a saved template</p>
 <div class="template-actions" data-actions>
  <button class="primary" data-save>Save changes</button>
  <button data-copy>Save as new template</button>
  <button data-close>Cancel</button>
 </div>
 <form hidden><label>New template name<input required maxlength="80"></label>
 <div class="template-actions"><button class="primary">Save as new template</button>
 <button type="button" data-back>Back</button></div></form>`;
 const find=selector=>dialog.querySelector(selector),status=find('[role=status]'),form=find('form'),name=find('input');
 find('h2').textContent='Edit template · '+source.title;
 let changed=false,busy=false;
 document.body.append(dialog);
 let draft;
 try{
  draft=new Editor({element:find('[data-content]'),extensions,content:structuredClone(source.content),enableContentCheck:true,
   onContentError:({error})=>{throw error},
   editorProps:{attributes:{role:'textbox','aria-label':'Template content','aria-multiline':'true'},handleKeyDown:(_,event)=>{
    if((event.ctrlKey||event.metaKey)&&!event.altKey&&!event.shiftKey&&event.key.toLowerCase()==='a'){
     event.preventDefault();return draft.commands.selectAll();
    }
    return false;
   },handleDrop:()=>true,handlePaste:(_,event)=>!!event.clipboardData?.files.length},
   onUpdate:()=>{changed=true;if(status.textContent!=='Unsaved template changes')status.textContent='Unsaved template changes'}});
 }catch{dialog.remove();throw Error('Cannot open this template safely. The original is unchanged.')}
 for(const [label,command] of [['Bold','toggleBold'],['Italic','toggleItalic'],['Underline','toggleUnderline'],['Undo','undo'],['Redo','redo']]){
  const button=document.createElement('button');button.textContent=label;
  button.onmousedown=e=>e.preventDefault();
  button.onclick=()=>draft.chain().focus()[command]().run();
  find('[data-format]').append(button);
 }
 const warn=e=>{if(changed||busy){e.preventDefault();e.returnValue=''}};
 window.addEventListener('beforeunload',warn);
 function finish(){
  window.removeEventListener('beforeunload',warn);
  dialog.close();draft.destroy();dialog.remove();
 }
 function cancel(){
  if(busy)return;
  if(!form.hidden){form.hidden=true;find('[data-actions]').hidden=false;find('[data-copy]').focus();return}
  if(!changed||window.confirm('Discard unsaved template changes?'))finish();
 }
 async function save(){
  if(busy||draft.view.composing)return;
  if(!form.hidden&&!name.value.trim()){status.textContent='Enter a template name.';name.focus();return}
  busy=true;status.textContent='Saving template…';
  const controls=dialog.querySelectorAll('button,input');
  controls.forEach(el=>el.disabled=true);draft.setEditable(false,false);
  let saved;
  try{saved=await commit(draft.getJSON(),form.hidden?undefined:name.value)}
  catch(error){
   busy=false;controls.forEach(el=>el.disabled=false);draft.setEditable(true,false);
   status.textContent='Template not saved. '+error.message;
   if(form.hidden)draft.commands.focus();else name.focus();
   return;
  }
  finish();refresh(saved);
 }
 dialog.oncancel=e=>{e.preventDefault();cancel()};
 dialog.onkeydown=e=>{
  e.stopPropagation();
  if(e.key==='Escape'&&!e.isComposing){e.preventDefault();cancel();return}
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='s'){e.preventDefault();if(!e.repeat)void save()}
 };
 find('[data-save]').onclick=save;
 find('[data-close]').onclick=find('[data-back]').onclick=cancel;
 find('[data-copy]').onclick=()=>{find('[data-actions]').hidden=true;form.hidden=false;name.focus()};
 form.onsubmit=e=>{e.preventDefault();void save()};
 // The initial selection already starts at the first editable position.
 // Focus now so a delayed focus command cannot reset a new selection.
 dialog.showModal();draft.view.focus();
}
