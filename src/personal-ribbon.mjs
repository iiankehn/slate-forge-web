// Only accept current ribbon commands. File, tabs, the formatting toolbar,
// mode controls and command search always remain available.
const key='slate-forge.personal-ribbon.v1';
export function personalRibbon(tabs,storage=()=>globalThis.localStorage){
 const commands=new Map();
 for(const [tab,groups] of tabs)for(const [group,items] of groups)for(const [title,id] of items){
  if(id!=='commands'&&!commands.has(id))commands.set(id,{title,tab,group});
 }
 const clean=list=>Array.isArray(list)?[...new Set(list.filter(id=>commands.has(id)))]:[];
 let raw;
 try{raw=JSON.parse(storage().getItem(key))}catch{}
 let pins=clean(raw?.pins),hidden=clean(raw?.hidden).filter(id=>!pins.includes(id));
 const listeners=new Set();
 function change(action,id){
  if(action==='reset'){pins=[];hidden=[]}
  else if(commands.has(id)){
   const index=pins.indexOf(id);
   if(action==='pin'||action==='hide'||action==='restore'){
    pins=pins.filter(x=>x!==id);hidden=hidden.filter(x=>x!==id);
    if(action==='pin')pins.push(id);
    if(action==='hide')hidden.push(id);
   }else if(index>=0&&['up','down'].includes(action)){
    const next=index+(action==='up'?-1:1);
    if(next>=0&&next<pins.length)[pins[index],pins[next]]=[pins[next],pins[index]];
   }
  }
  let saved=true;
  try{storage().setItem(key,JSON.stringify({pins,hidden}))}catch{saved=false}
  for(const fn of listeners)fn();
  return saved;
 }
 return {commands,change,get:()=>({pins:[...pins],hidden:[...hidden]}),subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn)}};
}

export function mountPersonalRibbon(host,model){
 host.innerHTML=`<summary>Customize ribbon</summary>
 <p>Pin commands to the start of Home in both modes. Move pins up or down to change their order. Hidden commands stay in command search.</p>
 <p data-pins></p>
 <label>Ribbon command<select></select></label>
 <div class="personal-controls">
 <button data-change="pin">Pin to Home</button><button data-change="hide">Hide</button>
 <button data-change="restore">Restore command</button>
 <button data-change="up">Move up</button><button data-change="down">Move down</button>
 <button data-change="reset">Reset ribbon layout</button></div>
 <p role="status"></p>`;
 const picker=host.querySelector('select'),status=host.querySelector('[role=status]');
 function sync(){
  const selected=picker.value,{pins,hidden}=model.get();
  const list=host.querySelector('[data-pins]');
  list.hidden=!pins.length;
  list.textContent='Pinned on Home · '+pins.map(id=>model.commands.get(id).title).join(' → ');
  picker.replaceChildren();
  for(const id of [...pins,...[...model.commands.keys()].filter(id=>!pins.includes(id))]){
   const {title,tab}=model.commands.get(id),option=host.ownerDocument.createElement('option');
   option.value=id;option.textContent=(pins.includes(id)?'Pinned '+(pins.indexOf(id)+1):hidden.includes(id)?'Hidden':tab)+' · '+title;
   picker.append(option);
  }
  if(model.commands.has(selected))picker.value=selected;
  update();
 }
 function update(){
  const {pins,hidden}=model.get(),index=pins.indexOf(picker.value),off=hidden.includes(picker.value);
  const disabled={pin:index>=0,hide:off,restore:index<0&&!off,up:index<=0,down:index<0||index===pins.length-1,reset:!pins.length&&!hidden.length};
  for(const button of host.querySelectorAll('button'))button.disabled=disabled[button.dataset.change];
  status.textContent=picker.selectedOptions[0].textContent;
 }
 picker.onchange=update;
 for(const button of host.querySelectorAll('button'))button.onclick=()=>{
  const action=button.dataset.change,saved=model.change(action,picker.value);
  sync();
  if(action==='reset')status.textContent='Default command layout restored.';
  status.textContent+=saved?' Saved on this browser.':' Browser storage unavailable. Applied for now.';
  if(button.disabled)picker.focus();
 };
 sync();
}
