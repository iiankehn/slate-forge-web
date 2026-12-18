import {isDeletedRevision} from './workspace-discovery.mjs';

// Walk from the document root even for a selection inside a deleted row.
// A sliced fragment can lose the ancestor that suppresses its text.
export function readingText({doc,selection},view){
 const selected=!selection.empty;
 if(selected&&selection.$anchorCell)return '';
 const from=selected?selection.from:0,to=selected?selection.to:doc.content.size;
 const parts=[];
 doc.nodesBetween(from,to,(node,pos)=>{
  if(isDeletedRevision(node)||node.attrs?.hidden||node.attrs?.suppressed)return false;
  if(view&&(node.isText||node.type.name==='redactionBar')){
   const dom=view.nodeDOM(pos);
   const el=dom?.nodeType===3?dom.parentElement:dom;
   if(!el||el.closest('[hidden],[aria-hidden=true],del,script,style'))return false;
   for(let parent=el;parent&&parent!==view.dom;parent=parent.parentElement){
    const style=parent.ownerDocument.defaultView.getComputedStyle(parent);
    if(style.display==='none'||style.visibility==='hidden'||style.visibility==='collapse'||style.opacity==='0')return false;
   }
  }
  if(node.isTextblock)parts.push('\n');
  switch(node.type.name){
   case 'text':parts.push(node.text.slice(Math.max(0,from-pos),to-pos));break;
   case 'hardBreak':parts.push('\n');break;
   case 'redactionBar':parts.push(' Redacted ');return false;
   case 'image':case 'footnote':case 'tableOfContents':case 'designCanvas':return false;
  }
 });
 return parts.join('').trim();
}

export function localVoices(api){
 try{return api.speechSynthesis.getVoices().filter(v=>v.localService===true&&v.name&&v.lang)}catch{return []}
}

// Keep each request short without splitting surrogate pairs or trimming words.
export function* passages(text){
 let buffer='';
 for(const ch of text){
  buffer+=ch;
  if(buffer.length>=220||buffer.length>=120&&/\s/.test(ch)){
   if(buffer.trim())yield buffer;
   buffer='';
  }
 }
 if(buffer.trim())yield buffer;
}

export function reader(api,report){
 let current=null,sequence=0,paused=false,timer;
 function stop(message='Stopped'){
  sequence++;clearTimeout(timer);paused=false;
  const active=current;current=null;
  if(active)try{api.speechSynthesis.cancel()}catch{}
  if(message)report('idle',message);
 }
 function fail(){stop('Reading failed. Check your device voice and try again.')}
 function play(text,voice){
  stop('');
  if(!text.trim()){report('idle','No readable text here.');return}
  const token=sequence,parts=passages(text);
  function next(){
   if(token!==sequence)return;
   const part=parts.next();
   if(part.done){stop('Finished reading.');return}
   try{
    if(!voice||voice.localService!==true||!localVoices(api).includes(voice)){
     stop('Local voice unavailable. Choose an installed device voice.');return;
    }
    const item=new api.SpeechSynthesisUtterance();
    item.voice=voice;
    if(item.voice!==voice||item.voice.localService!==true){fail();return}
    item.lang=voice.lang;item.text=part.value;
    current=item;
    const valid=()=>sequence===token&&item===current;
    item.onstart=()=>{if(valid())clearTimeout(timer)};
    item.onerror=()=>{if(valid())fail()};
    item.onend=()=>{
     if(!valid())return;
     clearTimeout(timer);current=null;
     if(paused){stop('Reading interrupted. Press Play to restart.');return}
     next();
    };
    timer=setTimeout(()=>{if(valid()&&!paused)fail()},15000);
    report('playing','Reading aloud');
    if(api.speechSynthesis.paused)api.speechSynthesis.resume();
    if(valid())api.speechSynthesis.speak(item);
   }catch{fail()}
  }
  next();
 }
 function toggle(){
  if(!current)return;
  try{
   paused=!paused;
   if(paused)api.speechSynthesis.pause();else api.speechSynthesis.resume();
   report(paused?'paused':'playing',paused?'Paused':'Reading aloud');
  }catch{fail()}
 }
 return {play,toggle,stop};
}

export function mountReader(host,state,view,api=window){
 host.innerHTML=`<p data-scope></p><label>Local device voice<select></select></label>
 <p role="status"></p><div class="tool-actions"><button class="primary" data-play>Play</button>
 <button data-pause>Pause</button><button data-stop>Stop</button></div>
 <p>Uses only installed voices marked local by your browser. Close to stop. Pictures, notes and generated contents are skipped.</p>`;
 const find=s=>host.querySelector(s),voice=find('select'),play=find('[data-play]'),pause=find('[data-pause]'),stop=find('[data-stop]'),status=find('[role=status]');
 find('[data-scope]').textContent=state.selection.empty?'Document text':'Selected text only';
 const text=readingText(state,view),language=view.dom.lang;
 let voices=[],active=false,disposed=false;
 function refresh(){
  if(active||disposed)return;
  const preferred=voices[voice.selectedIndex];
  voices=typeof api.SpeechSynthesisUtterance==='function'?localVoices(api):[];
  voice.replaceChildren(...voices.map(v=>new Option(v.name+' · '+v.lang)));
  const best=voices.find(v=>v===preferred)||voices.find(v=>v.lang===language)||voices.find(v=>v.lang.split('-')[0]===language?.split('-')[0])||voices[0];
  voice.selectedIndex=voices.indexOf(best);
  voice.disabled=play.disabled=!voices.length||!text;
  status.textContent=!text?'No readable text here.':!voices.length?'No local voice available. Install a device voice or try another browser.':'Ready to play.';
 }
 const control=reader(api,(mode,message)=>{
  const wasActive=active;
  active=mode!=='idle';
  if(disposed)return;
  if(!active)refresh();
  if(status.textContent!==message)status.textContent=message;
  pause.textContent=mode==='paused'?'Resume':'Pause';
  pause.disabled=stop.disabled=!active;
  if(active)play.disabled=voice.disabled=true;
  if(active&&!wasActive)pause.focus();
  if(!active&&wasActive&&!play.disabled)play.focus();
 });
 play.onclick=()=>control.play(text,voices[voice.selectedIndex]);
 pause.onclick=control.toggle;stop.onclick=()=>control.stop();
 pause.disabled=stop.disabled=true;
 api.speechSynthesis?.addEventListener?.('voiceschanged',refresh);
 refresh();
 (play.disabled?host.closest('dialog').querySelector('button'):play).focus();
 return ()=>{disposed=true;control.stop('');api.speechSynthesis?.removeEventListener?.('voiceschanged',refresh);play.onclick=pause.onclick=stop.onclick=null};
}
