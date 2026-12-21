// Stage outside the tab cache and recovery snapshots until IndexedDB commits.
export async function commitTemplate({owner,source,content,layout=source.layout,copyTitle,writer,flush,valid}){
 const index=owner.templates.indexOf(source);
 const revision=JSON.stringify(source);
 const candidate=structuredClone({...source,content,layout});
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
 await writer.save({...owner,templates,modifiedAt},{stageDraft:false});
 // Only the initiating workspace receives the acknowledged change.
 owner.templates=templates;
 owner.modifiedAt=Math.max(owner.modifiedAt||0,modifiedAt);
 return candidate;
}
