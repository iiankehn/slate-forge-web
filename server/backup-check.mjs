import {constants} from 'node:fs';
import {open,lstat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {dirname} from 'node:path';

// Fixed operator-managed paths only. Read through pinned descriptors, then
// verify that the same pair is still published before reporting a result.
const stamp=s=>[s.dev,s.ino,s.size,s.mtimeNs,s.ctimeNs].join('/');
const options={bigint:true};
const flags=constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK;
export async function compareBackup(path){
 const checksum=path+'.sha256',deadline=performance.now()+9000;
 let data,side;
 try{
  if(!(await lstat(dirname(path))).isDirectory())return 'unknown';
  data=await open(path,flags);
  side=await open(checksum,flags);
  const file=await data.stat(options),digest=await side.stat(options);
  if(!file.isFile()||!digest.isFile()||file.size===0n||digest.size!==64n)return 'invalid';
  const expected=Buffer.alloc(64);
  if((await side.read(expected)).bytesRead!==64||!/^[a-f0-9]{64}$/.test(expected.toString()))return 'invalid';
  const hash=createHash('sha256'),chunk=Buffer.allocUnsafe(256*1024);
  let size=0n;
  for(;;){
   if(performance.now()>deadline)return 'timeout';
   const {bytesRead}=await data.read(chunk);
   if(!bytesRead)break;
   size+=BigInt(bytesRead);
   hash.update(chunk.subarray(0,bytesRead));
  }
  if(size!==file.size||stamp(file)!==stamp(await lstat(path,options))||
     stamp(digest)!==stamp(await lstat(checksum,options)))return 'changed';
  return hash.digest('hex')===expected.toString()?'match':'mismatch';
 }catch{return 'unknown'}
 finally{await Promise.all([data?.close(),side?.close()])}
}
