let grant;
export function useGrant(value){grant=value}
export async function api(action,input={}){
 const res=await fetch('/api/'+action,{method:'POST',credentials:grant||action==='inlineExchange'?'omit':'same-origin',headers:{...(grant?{Authorization:'Bearer '+grant}:{}),'Content-Type':'application/json'},body:JSON.stringify(input),signal:AbortSignal.timeout(12000)});
 const data=await res.json().catch(()=>{
  throw Object.assign(Error(res.status===429?'Too many requests. Wait a few seconds and try again.':
   'Server unavailable. Check the connection and retry.'),{status:res.status});
 });
 if(!res.ok)throw Object.assign(Error(data.error),{status:res.status});
 return data;
}
