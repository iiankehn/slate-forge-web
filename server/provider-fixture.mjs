// Disposable test identities only. Never imported by the application build.
import {generateKeyPair,exportPKCS8,exportJWK,SignJWT,jwtVerify} from 'jose';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

export async function fixture(origin){
 const apple=await generateKeyPair('ES256',{extractable:true});
 const signer=await generateKeyPair('RS256');
 const config={origin,apple:{teamId:'team',keyId:'key',clientId:'service',privateKey:await exportPKCS8(apple.privateKey)},
  google:{clientId:'client',clientSecret:'synthetic'}};
 const google='https://accounts.google.com',ios='https://appleid.apple.com';
 const sets=[
  {issuer:ios,authorization_endpoint:ios+'/auth/authorize',token_endpoint:ios+'/auth/token',jwks_uri:ios+'/auth/keys'},
  {issuer:google,authorization_endpoint:google+'/o/oauth2/v2/auth',token_endpoint:'https://oauth2.googleapis.com/token',jwks_uri:'https://www.googleapis.com/oauth2/v3/certs'}
 ];
 const faults={};
 const request=async(url,{body,redirect})=>{
  assert.equal(redirect,'error');
  for(const [i,meta] of sets.entries()){
   if(url===meta.issuer+'/.well-known/openid-configuration')return Response.json({...meta,...faults.discovery});
   if(url===meta.jwks_uri)return Response.json({keys:[{...await exportJWK(signer.publicKey),kid:'fixture'}]});
   if(url!==meta.token_endpoint)continue;
   const id=i?'google':'apple',client=config[id].clientId;
   assert.equal(body.get('client_id'),client);
   assert.equal(body.get('redirect_uri'),origin+'/signin/'+id);
   const [nonce,pkce]=body.get('code').split('.');
   if(i){
    assert.equal(body.get('client_secret'),config.google.clientSecret);
    assert.equal(createHash('sha256').update(body.get('code_verifier')).digest('base64url'),pkce);
   }else{
    await jwtVerify(body.get('client_secret'),apple.publicKey,{algorithms:['ES256'],audience:ios,issuer:'team',subject:client});
   }
   const now=Math.floor(Date.now()/1000);
   const jwt=await new SignJWT({sub:'stable',nonce,iss:meta.issuer,aud:client,exp:now+90,iat:now,...faults.claims})
    .setProtectedHeader({alg:'RS256',kid:'fixture'}).sign(faults.key||signer.privateKey);
   return Response.json({id_token:jwt,access_token:'discard',refresh_token:'discard'});
  }
  throw Error('Unexpected provider endpoint');
 };
 return {config,request,faults};
}
