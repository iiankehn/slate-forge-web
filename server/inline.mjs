import {hash,token,check} from './store.mjs';
import {createHash} from 'node:crypto';

export function registeredOrigin(value,server){
 if(!value)return '';
 const url=new URL(value);
 check(/^[a-z0-9.-]+$/.test(url.hostname)&&url.protocol==='https:'&&url.origin===value&&server!==value);
 return value;
}

// Only the Server popup and Server frame see the authorization code and grant.
// Never accept a browser cookie as a delegated token or vice versa.
export function inlineAccess(client,sessions){
 const codes=new Map();
 const valid=s=>typeof s==='string'&&/^[\w-]{43}$/.test(s);
 const actions=new Set(['home','noticeFeed','saveReady','open','renew','save','authorizeExport','close','disconnect']);
 return function access(action,input,cookie,now){
  for(const [k,x] of codes)if(x.until<=now)codes.delete(k);
  if(action==='inlineExchange'){
   const record=codes.get(input.code);
   check(client&&record&&valid(input.verifier)&&input.client===client);
   codes.delete(input.code);
   const owner=sessions.get(record.parent);
   check(owner&&owner.until>now&&record.challenge===createHash('sha256').update(input.verifier).digest('base64url'));
   const grant=token();
   sessions.set('inline:'+hash(grant),{name:owner.name,parent:record.parent,until:Math.min(now+1800000,owner.until)});
   return {grant};
  }
  if(action==='inlineConsent'){
   const owner=sessions.get(cookie);
   check(client&&input.client===client&&owner&&!owner.parent&&input.name===owner.name&&valid(input.challenge));
   check(codes.size<256&&![...sessions.values()].some(s=>s.parent===cookie),409,'Disconnect the previous Web session first.');
   for(const [k,x] of codes)if(x.parent===cookie)codes.delete(k);
   const code=token();
   codes.set(code,{parent:cookie,challenge:input.challenge,until:now+60000});
   return {code};
  }
  if(cookie?.startsWith('inline:')){
   const session=sessions.get(cookie);
   check(client&&session&&session.until>now&&sessions.get(session.parent)?.until>now,401,'Reconnect to Forge Server.');
   check(actions.has(action));
   if(action==='home')return {name:session.name,shared:false,steward:false};
   if(!['noticeFeed','saveReady','disconnect'].includes(action))check(input.id==='private-'+session.name);
  }
 };
}
