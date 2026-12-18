import {TextSelection} from '@tiptap/pm/state';

export function selectedRedactionRange(state) {
 const {selection,doc} = state;
 if (!(selection instanceof TextSelection) || selection.empty || !selection.$from.sameParent(selection.$to)) return null;
 for (let depth = 1; depth <= selection.$from.depth; depth++) {
  const node = selection.$from.node(depth);
  if ((node.type.name === 'blockRevision' && node.attrs.kind === 'delete') || node.attrs.rowChange?.kind === 'delete') return null;
 }
 if(!selection.$from.parent.type.contentMatch.matchType(state.schema.nodes.redactionBar))return null;
 const {from,to} = selection;
 let supported = true;
 doc.nodesBetween(from,to,node => {
  if ((node.isInline && !node.isText) || node.marks.some(mark => mark.type.name === 'reviewChange' && mark.attrs.kind === 'delete')) supported = false;
 });
 return supported ? {from,to} : null;
}

export function redactedSnapshot(state, {from,to}) {
 // Do not dispatch. Only the separate sharing copy receives this change.
 return state.tr.replaceWith(from,to,state.schema.nodes.redactionBar.create()).doc.toJSON();
}
