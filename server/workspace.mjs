import {validateOCRBackup,restoreOCRBackup,collectOCRBackup} from '../src/ocr-backup.mjs';
import {validateWorkspaceCounts} from '../src/workspace-capacity.mjs';
import {PDF_FILE_LIMIT,PDF_WORKSPACE_LIMIT} from '../src/pdf-capacity.mjs';

export const format='forge-server-workspace-v1';
export const resourcesId='studio-resources';
export const isStudioId=id=>typeof id==='string'&&(id===resourcesId||/^studio-[A-Za-z0-9_-]{43}$/.test(id));
export function validate(value){
 const {state,pdfs}=value;
 validateOCRBackup(value.ocr);
 validateWorkspaceCounts(state,{requireDocuments:true});
 if(value.format!==format||!state.docs.some(doc=>doc.id===state.active)||
    !Array.isArray(state.templates)||!Array.isArray(state.trash)||!Array.isArray(state.snippets)||
    !Array.isArray(pdfs)||pdfs.length>100||state.recoveryId)throw Error('Invalid workspace');
 for(const item of [...state.docs,...state.trash,...state.templates]){
  if(item.content?.type!=='doc'||typeof item.title!=='string')throw Error('Invalid document');
 }
 let total=0;
 for(const pdf of pdfs){
  if(typeof pdf.bytes!=='string'||pdf.bytes.length%4||/[^a-zA-Z0-9+/=]/.test(pdf.bytes)||pdf.bytes.slice(0,-2).includes('=')||(pdf.bytes.at(-2)==='='&&!pdf.bytes.endsWith('='))||pdf.bytes.length>Math.ceil(PDF_FILE_LIMIT/3)*4||
     typeof pdf.id!=='string'||typeof pdf.name!=='string')throw Error('Invalid PDF record');
  total+=pdf.bytes.length;
 }
 if(total>Math.ceil(PDF_WORKSPACE_LIMIT/3)*4+400)throw Error('Workspace PDF limit exceeded');
}
function encode(bytes){
 let binary='';
 for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384));
 return btoa(binary);
}

// One lease covers the entire library. PDF and OCR edits join the same
// encrypted draft and conditional write as the document list and templates.
export async function library(body){
 const value=JSON.parse(body),legacy=value.type==='doc';
 if(!legacy)validate(value);
 const pdfs=new Map(),ocr={text:'',scan:null};
 const ocrDraftStore={
  async get(){return ocr.text},async getScan(){return ocr.scan},
  async snapshot(){return structuredClone(ocr)},
  async put(_,text){ocr.text=text},async putScan(_,scan){ocr.scan=scan},
  async restore(_,data){Object.assign(ocr,data)}
 };
 if(!legacy){
  await restoreOCRBackup(ocrDraftStore,value.state.id,value.ocr);
  for(const record of value.pdfs){
   // Keep validated wire bytes until the PDF tool actually requests a copy.
   pdfs.set(record.id,record);
  }
 }
 const toolStore={
  async list(){
   return [...pdfs.values()].map(record=>{
    const copy=structuredClone(record);
    const binary=atob(copy.bytes);
    copy.bytes=new Uint8Array(binary.length);
    for(let i=0;i<binary.length;i++)copy.bytes[i]=binary.charCodeAt(i);
    return copy;
   });
  },
  async put(record,revision=record.revision||0){
   if((pdfs.get(record.id)?.revision||0)!==revision)throw Error('PDF revision changed.');
   const {bytes,...metadata}=record;
   pdfs.set(record.id,{...structuredClone(metadata),bytes:encode(new Uint8Array(bytes)),revision:revision+1,updated:Date.now()});
   return revision+1;
  },
  async putMany(records){
   if(records.some(record=>pdfs.has(record.id)))throw Error('PDF already exists.');
   for(const record of records)await this.put(record,0);
  }
 };
 return {
  ocrDraftStore,toolStore,pdfDraftStore:{async stage(){},async acknowledge(){}},
  restore({fresh,blank,normalizeLayout,cleanJSON,schema}){
   if(legacy){
    const state=fresh(),doc=blank(undefined,cleanJSON(value));
    schema.nodeFromJSON(doc.content).check();
    state.docs.push(doc);state.active=doc.id;return state;
   }
   const {state}=value;
   for(const item of [...state.docs,...(state.active===resourcesId?[]:state.trash),...state.templates]){
    item.history??=[];
    for(const doc of [item,...item.history]){
     doc.content=cleanJSON(doc.content);
     schema.nodeFromJSON(doc.content).check();
     doc.layout=normalizeLayout(doc.layout);
    }
   }
   return state;
  },
  async pack(state){
   const records=[...pdfs.values()];
   const snapshot={format,state,pdfs:records,ocr:await collectOCRBackup(ocrDraftStore,state.id)};
   validate(snapshot);
   return JSON.stringify(snapshot);
  }
 };
}
