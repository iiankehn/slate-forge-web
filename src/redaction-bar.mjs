import {Node} from '@tiptap/core';

// Fixed grayscale PNG: black interior and neutral one-pixel edge.
// Every generated bar uses these same bytes, independent of selected content.
const png='iVBORw0KGgoAAAANSUhEUgAAACQAAAAMCAAAAAAvlEAfAAAAF0lEQVR42mOoIwIw1DEQBKOKqKuICAAASHUtSWEjb9QAAAAASUVORK5CYII=';
export const REDACTION_BAR_LABEL='Redacted';
export const REDACTION_BAR_WIDTH=36;
export const REDACTION_BAR_HEIGHT=12;
export const redactionBarBytes=()=>Uint8Array.from(atob(png),char=>char.charCodeAt(0));
const src='data:image/png;base64,'+png;
const attributes={src,alt:REDACTION_BAR_LABEL,width:REDACTION_BAR_WIDTH,height:REDACTION_BAR_HEIGHT,class:'forge-redaction-bar'};

export const RedactionBar=Node.create({
 name:'redactionBar',
 priority:200,
 inline:true,
 group:'inline',
 atom:true,
 extendNodeSchema(extension){
  return extension.name==='redactionBar'?{leafText:()=>REDACTION_BAR_LABEL}:{};
 },
 parseHTML(){
  return [{tag:'img[alt="Redacted"]',getAttrs:element=>element.getAttribute('src')===src?{}:false}];
 },
 renderHTML(){return ['img',attributes]},
 renderText(){return REDACTION_BAR_LABEL},
});
