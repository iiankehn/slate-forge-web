// An explicit copy of the already prepared export. Never retain file handles
// or turn autosave into a write to the original source file.
export async function saveExportCopy({picker,file,current,authorize}){
 let writer;
 const check=()=>{if(!current())throw Error('The export is no longer current.')};
 try{
  check();
  const handle=await picker({suggestedName:file.name});
  check();
  await authorize();
  check();
  writer=await handle.createWritable();
  check();
  await writer.write(file);
  check();
  await authorize();
  check();
  await writer.close();
  return true;
 }catch(error){
  if(writer)await writer.abort().catch(()=>{});
  if(error.name==='AbortError'&&!writer)return false;
  throw error;
 }
}

export function offerExportCopy(panel,file,label,current,authorize=async()=>{}){
 if(!window.isSecureContext||window.top!==window||typeof window.showSaveFilePicker!=='function')return;
 const button=document.createElement('button');
 button.type='button';
 button.textContent='Save a copy as…';
 label.setAttribute('role','status');
 const valid=()=>button.isConnected&&current();
 button.onclick=async()=>{
  if(!valid()||button.disabled)return;
  button.disabled=true;
  try{
   const written=await saveExportCopy({picker:options=>window.showSaveFilePicker(options),file,current:valid,authorize});
   if(valid())label.textContent=written?'Exported copy saved.':'Save canceled. Your export is still available.';
  }catch{
   if(valid())label.textContent='Could not confirm the file save. Check the destination and export again.';
  }finally{button.disabled=false}
 };
 panel.append(button);
}
