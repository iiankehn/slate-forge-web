export async function api(action,input={}){
 const res=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input),signal:AbortSignal.timeout(12000)});
 const data=await res.json();
 if(!res.ok)throw Object.assign(Error(data.error),{status:res.status});
 return data;
}
