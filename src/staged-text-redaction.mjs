import {Extension} from '@tiptap/core';
import {Plugin, PluginKey, TextSelection} from '@tiptap/pm/state';
import {Decoration, DecorationSet} from '@tiptap/pm/view';

export const stagedRedactionKey = new PluginKey('stagedTextRedaction');
export const StagedTextRedaction = Extension.create({
 name: 'stagedTextRedaction',
 addProseMirrorPlugins() {
  return [new Plugin({
   key: stagedRedactionKey,
   state: {
    init: () => ({ranges: [], invalidated: false}),
    apply(transaction, previous) {
     // Positions belong to one immutable document revision. Do not guess how
     // an edit, undo, or replaced document should alter the intended target.
     if (transaction.docChanged) return {ranges: [], invalidated: previous.ranges.length > 0};
     return {ranges: transaction.getMeta(stagedRedactionKey) ?? previous.ranges, invalidated: false};
    },
   },
   props: {
    decorations(state) {
     const {ranges} = stagedRedactionKey.getState(state);
     return DecorationSet.create(state.doc, ranges.map(({from,to}) =>
      Decoration.inline(from,to,{class:'redaction-pending',title:'Marked for redaction in the sharing copy'})));
    },
   },
  })];
 },
});

export function selectedRedactionRange(state) {
 const {selection,doc} = state;
 if (!(selection instanceof TextSelection) || selection.empty || !selection.$from.sameParent(selection.$to)) return null;
 for (let depth = 1; depth <= selection.$from.depth; depth++) {
  const node = selection.$from.node(depth);
  if ((node.type.name === 'blockRevision' && node.attrs.kind === 'delete') || node.attrs.rowChange?.kind === 'delete') return null;
 }
 const {from,to} = selection;
 let supported = true;
 doc.nodesBetween(from,to,node => {
  if ((node.isInline && !node.isText) || node.marks.some(mark => mark.type.name === 'reviewChange' && mark.attrs.kind === 'delete')) supported = false;
 });
 return supported ? {from,to} : null;
}

export function stageRedaction(state, range) {
 const sorted = [...stagedRedactionKey.getState(state).ranges, range].sort((a,b) => a.from-b.from);
 const ranges = [];
 for (const item of sorted) {
  const last = ranges.at(-1);
  if (last && item.from <= last.to) last.to = Math.max(last.to,item.to);
  else ranges.push({...item});
 }
 return state.tr.setMeta(stagedRedactionKey,ranges);
}

export function redactedSnapshot(state) {
 const {ranges} = stagedRedactionKey.getState(state);
 const copy = state.tr;
 // Work on an undispatched transaction. The live editor, history and saved
 // origin never see these replacements. The existing copier sanitizes next.
 for (const {from,to} of [...ranges].reverse()) copy.replaceWith(from,to,state.schema.text('[REDACTED]'));
 return copy.doc.toJSON();
}
