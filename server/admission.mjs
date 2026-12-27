import {timingSafeEqual} from 'node:crypto';
import {isIP} from 'node:net';
import {check} from './store.mjs';

// Only the dedicated edge can attest its socket address. This value is
// exclusively a quota key. Never use it to authorize a request.
export function clientPeer(req,readKey){
 const values=req.headersDistinct['x-forge-edge'];
 if(!values)return req.socket.remoteAddress;
 check(values.length===1);
 const [proof,address,...extra]=values[0].split('/');
 check(!extra.length&&/^[a-f0-9]{64}$/.test(proof)&&isIP(address));
 let key;
 try{key=readKey()}catch{check(false)}
 check(key.length===64&&timingSafeEqual(Buffer.from(proof),key));
 return 'edge:'+address;
}

const slow='Wait before trying again';
export function admission({capacity=10000,perSource=90}={}){
 const sources=new Map(),known=new Map(),unknown=new Map();
 function forFlow(groups,flow){
  if(!groups.has(flow))groups.set(flow,new Map());
  return groups.get(flow);
 }
 function charge(pool,key,max,now,evict){
  let item=pool.get(key);
  if(!item||item.until<=now){
   if(!item&&pool.size>=capacity){
    if(evict)pool.delete(pool.keys().next().value);
    else{
     for(const [id,v] of pool)if(v.until<=now)pool.delete(id);
     check(pool.size<capacity,429,slow);
    }
   }
   item={count:0,until:now+300000};
   pool.set(key,item);
  }
  check(++item.count<=max,429,slow);
 }
 return {
  source(flow,peer,now){charge(forFlow(sources,flow),peer,perSource,now,true)},
  account(flow,name,exists,now){
   // Unknown names can never displace a real account's attempt counter.
   charge(forFlow(exists?known:unknown,flow),name,10,now,!exists);
  },
  success(name){
   for(const flow of ['login','recover','resetPassword','setup'])known.get(flow)?.delete(name);
  }
 };
}
