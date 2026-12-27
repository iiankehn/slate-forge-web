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
   try{return JSON.parse(text+decoder.decode())}
   catch{check(false,400,'Invalid JSON.')}
  }finally{
   clearTimeout(timer);
   if(saving){writers.delete(writer);reserved-=size}
   else small--;
  }
 };
}
