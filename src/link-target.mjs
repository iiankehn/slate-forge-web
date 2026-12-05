import {getMarkRange} from '@tiptap/core';
// Resolve an existing hyperlink without changing the editor selection or document.
export function linkTarget(doc,selection,linkType){
 const selected={from:selection.from,to:selection.to};
 if(!linkType)return {...selected,href:'',editing:false,canRemove:false};
 const range=getMarkRange(selection.$from,linkType);
 if(range&&selected.from>=range.from&&selected.to<=range.to){
  const mark=doc.nodeAt(range.from)?.marks.find(mark=>mark.type===linkType);
  if(mark)return {...range,href:mark.attrs.href||'',editing:true,canRemove:true};
 }
 return {...selected,href:'',editing:false,canRemove:selected.from!==selected.to&&doc.rangeHasMark(selected.from,selected.to,linkType)};
}
