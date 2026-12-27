import {check} from './store.mjs';

// Limit wire bytes in progress, not the decoded workspace's memory footprint.
// Unknown-length requests reserve a whole slot. Keep small auth requests
// independent so a slow upload can't consume the sign-in pool.
export function bodyReader({max=199999999,budget=256000000,slots=4,deadline=15000}={}){
 const writers=new Set();
 let reserved=0,small=0;
 return async function read(req,writer){
  const saving=writer!==undefined;
  const limit=saving?max:65535;
  const size=Number(req.headers['content-length']??limit);
  check(Number.isSafeInteger(size)&&size>0&&size<=limit,413,'Invalid request size.');
  if(saving){
   check(!writers.has(writer)&&writers.size<slots&&reserved+size<=budget,429,'Save capacity busy. Retry shortly.');
   writers.add(writer);
   reserved+=size;
  }else{
   check(small<64,429,'Server busy. Retry shortly.');
   small++;
  }
  const timer=setTimeout(()=>req.destroy(),deadline);
  try{
   const decoder=new TextDecoder('utf-8',{fatal:true});
   let bytes=0,text='';
   for await(const part of req){
    bytes+=part.length;
    check(bytes<=size,413,'Document too large');
    text+=decoder.decode(part,{stream:true});
   }
   check(req.complete&&(!req.headers['content-length']||bytes===size),400,'Incomplete request.');
   try{return boundedJSON(text+decoder.decode(),saving?128:4096)}
   catch(e){if(e.status)throw e;check(false,400,'Invalid JSON.')}
  }finally{
   clearTimeout(timer);
   if(saving){writers.delete(writer);reserved-=size}
   else small--;
  }
 };
}

// Count structure outside JSON strings before allocation. Long text and
// encoded attachments do not cost additional nodes.
export function boundedJSON(text,max=2000000){
 let quoted=false,depth=0;
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted&&c==='\\'){i++;continue}
  if(c==='"'){quoted=!quoted;continue}
  if(quoted)continue;
  if(c==='['||c==='{')check(++depth<=256,413,'Document nesting limit exceeded.');
  if(c===']'||c==='}')depth--;
  if(c===','||c==='['||c==='{')check(--max>=0,413,'Document structure limit exceeded.');
 }
 return JSON.parse(text);
}

// Reserve before committing an open lease. Keep the encoded body charged
// until the HTTP response finishes, disconnects or times out.
export function responseBudget({budget=256000000,slots=4,small=65536,deadline=120000}={}){
 const active=new Set();
 let bytes=0;
 return function prepare(res,writer,result){
  const busy='Download capacity busy. Retry shortly.';
  if(result.body.length>small)check(!active.has(writer)&&active.size<slots&&result.body.length<=budget-bytes,429,busy);
  const encoded=JSON.stringify(result),size=Buffer.byteLength(encoded);
  check(!res.destroyed,400,'Connection closed.');
  if(size<=small)return encoded;
  check(!active.has(writer)&&active.size<slots&&size<=budget-bytes,429,busy);
  active.add(writer);
  bytes+=size;
  const timer=setTimeout(()=>{res.destroy();release()},deadline);
  function release(){
   clearTimeout(timer);
   for(const event of events)res.off(event,release);
   active.delete(writer);
   bytes-=size;
  }
  const events=['finish','close','error'];
  for(const event of events)res.once(event,release);
  return encoded;
 };
}
