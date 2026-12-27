import {readFileSync,lstatSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createLocalJWKSet,importPKCS8,jwtVerify,SignJWT} from 'jose';
import {check,token} from './store.mjs';
import {relyingParty} from './passkeys.mjs';

const endpoints={
 apple:{issuer:'https://appleid.apple.com',authorization_endpoint:'https://appleid.apple.com/auth/authorize',
  token_endpoint:'https://appleid.apple.com/auth/token',jwks_uri:'https://appleid.apple.com/auth/keys'},
 google:{issuer:'https://accounts.google.com',authorization_endpoint:'https://accounts.google.com/o/oauth2/v2/auth',
  token_endpoint:'https://oauth2.googleapis.com/token',jwks_uri:'https://www.googleapis.com/oauth2/v3/certs'}
};
export function readProviders(){
 const path='/tls/providers.json';
 try{
  const file=lstatSync(path);
  check(file.isFile()&&!(file.mode&0o077)&&file.size<32768);
  return JSON.parse(readFileSync(path,'utf8'));
 }catch(e){
  if(e.code!=='ENOENT')console.warn('Check permissions and format of the private provider configuration.');
  return {};
 }
}
const failure='Unable to complete linked sign-in. Use a local sign-in method and check Server account.';
const deny=()=>check(false,403,failure);
const valid=s=>typeof s==='string'&&s.trim().length>0;
export function providerService(store,{sessions,access,revoke,challenge,config,request=fetch}){
 const {get,run,transaction}=store;
 const origin=get('SELECT origin FROM settings').origin;
 const host=relyingParty(origin);
 const providers=new Map(),flows=new Map();
 if(host&&host.includes('.')&&config?.origin===origin){
  for(const [id,meta] of Object.entries(endpoints)){
   const cfg=config[id];
   if(!valid(cfg?.clientId))continue;
   if(id==='apple'?![cfg.teamId,cfg.keyId,cfg.privateKey].every(valid):!valid(cfg.clientSecret))continue;
   providers.set(id,{...meta,cfg,redirect:origin+'/signin/'+id});
  }
 }
 function owner(cookie){
  const user=sessions.get(cookie);
  check(user&&user.until>Date.now()&&access(user.name)!=='suspended',401,'Sign in again.');
  check(user.verifiedAt+300000>Date.now(),403,'Sign out and sign in again to manage linked accounts.');
  return user.name;
 }
 function clear(name){
  for(const [state,flow] of flows)if(flow.name===name)flows.delete(state);
 }
 async function json(url,body){
  const response=await request(url,{redirect:'error',signal:AbortSignal.timeout(4500),
   ...(body?{method:'POST',body}:{})});
  if(!response.ok)deny();
  return response.json();
 }
 async function discover(p){
  if(p.discovered>Date.now())return;
  const data=await json(p.issuer+'/.well-known/openid-configuration');
  for(const field of ['issuer','authorization_endpoint','token_endpoint','jwks_uri'])if(data[field]!==p[field])deny();
  p.discovered=Date.now()+3600000;
 }
 async function exchange(p,flow,code){
  const {clientId,teamId,keyId,privateKey}=p.cfg;
  const secret=flow.id==='apple'?await new SignJWT({}).setProtectedHeader({alg:'ES256',kid:keyId})
   .setIssuer(teamId).setSubject(clientId).setAudience(p.issuer).setIssuedAt().setExpirationTime('5m')
   .sign(await importPKCS8(privateKey,'ES256')):p.cfg.clientSecret;
  const body=new URLSearchParams({grant_type:'authorization_code',client_id:clientId,client_secret:secret,
   redirect_uri:p.redirect,code});
  if(flow.verifier)body.set('code_verifier',flow.verifier);
  const result=await json(p.token_endpoint,body);
  if(!valid(result.id_token)||result.error)deny();
  const keys=createLocalJWKSet(await json(p.jwks_uri));
  const {payload}=await jwtVerify(result.id_token,keys,{algorithms:['RS256'],issuer:p.issuer,
   audience:clientId,requiredClaims:['sub','exp','iat','nonce'],maxTokenAge:'5m'});
  if(payload.nonce!==flow.nonce||!valid(payload.sub)||payload.sub.length>255||
    (payload.azp!==undefined&&payload.azp!==clientId)||
    (Array.isArray(payload.aud)&&payload.aud.length!==1))deny();
  return payload.sub;
 }
 let windowEnd=0,count=0;
 async function call(action,input,cookie){
  const now=Date.now();
  for(const [state,f] of flows)if(f.until<=now)flows.delete(state);
  if(action==='providerOptions')return {ids:[...providers.keys()]};
  if(action==='providerList')return transaction(()=>{
   const name=owner(cookie);
   const ids=[...providers.keys()];
   return {ids,linked:store.all('SELECT provider FROM identities WHERE name=?',name).map(row=>row.provider)};
  });
  const {id}=input,p=providers.get(id);
  if(action==='providerRemove'){
   let commit;
   transaction(()=>{
    const name=owner(cookie);
    check(typeof id==='string'&&run('DELETE FROM identities WHERE provider=? AND name=?',id,name).changes===1);
    run("UPDATE accounts SET notice='External sign-in unlinked. All sessions ended.' WHERE name=?",name);
    revoke(name,fn=>{commit=fn});
   });
   commit();
   return {cookie:''};
  }
  if(!p)deny();
  if(action==='providerStart'){
   if(now>=windowEnd){windowEnd=now+60000;count=0}
   check(++count<=40,429,'Wait before trying linked sign-in again.');
   const link=input.link===true;
   const name=link?transaction(()=>owner(cookie)):null;
   if(!link&&sessions.get(cookie)?.until>now)deny();
   await discover(p).catch(deny);
   const state=token(),binding=token(),nonce=token(),verifier=id==='google'?token():null;
   const params=new URLSearchParams({client_id:p.cfg.clientId,redirect_uri:p.redirect,response_type:'code',
    response_mode:'query',state,nonce});
   if(verifier){
    params.set('scope','openid');
    params.set('prompt','select_account');
    params.set('code_challenge_method','S256');
    params.set('code_challenge',createHash('sha256').update(verifier).digest('base64url'));
   }
   flows.set(state,{id,binding,nonce,verifier,name,cookie,until:now+180000});
   return {url:p.authorization_endpoint+'?'+params,binding};
  }
  const flow=flows.get(input.state);
  if(action!=='providerFinish'||!flow||flow.id!==id||flow.cookie!==cookie||flow.binding!==input.binding)deny();
  flows.delete(input.state);
  if(!valid(input.code)||input.code.length>4096)deny();
  const subject=await exchange(p,flow,input.code).catch(deny);
  let commit;
  const result=transaction(()=>{
   if(flow.until<=Date.now())deny();
   const existing=get('SELECT name,client FROM identities WHERE provider=? AND subject=?',id,subject);
   if(flow.name){
    if(owner(cookie)!==flow.name||existing||get('SELECT 1 FROM identities WHERE provider=? AND name=?',id,flow.name))deny();
    run('INSERT INTO identities(provider,client,subject,name) VALUES(?,?,?,?)',id,p.cfg.clientId,subject,flow.name);
    run('UPDATE accounts SET notice=? WHERE name=?',id==='apple'?'Apple linked.':'Google linked.',flow.name);
    return {linked:true};
   }
   if(!existing||existing.client!==p.cfg.clientId||access(existing.name)==='suspended')deny();
   const user=get('SELECT * FROM accounts WHERE name=?',existing.name);
   if(!user?.secret||!user.password)deny();
   return challenge(user,cookie,fn=>{commit=fn});
  });
  commit?.();
  return result;
 }
 return {call,clear};
}
