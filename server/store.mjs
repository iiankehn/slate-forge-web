import {DatabaseSync} from 'node:sqlite';
import {randomBytes,createHash} from 'node:crypto';
import {statSync,lstatSync,statfsSync,existsSync,readFileSync,writeFileSync,linkSync,unlinkSync,openSync,closeSync} from 'node:fs';
import {dirname,join} from 'node:path';
export const token=()=>randomBytes(32).toString('base64url');
export const hash=value=>createHash('sha256').update(value).digest('hex');
export const blank=JSON.stringify({type:'doc',content:[{type:'paragraph'}]});
export function check(condition,status=403,message='Access denied'){
 if(!condition)throw Object.assign(new Error(message),{status});
}
export function config({DATA='/data',ORIGIN,INSTALLATION}=process.env){
 const url=new URL(ORIGIN);
 check(url.origin===ORIGIN&&url.protocol==='https:'&&/^[a-zA-Z0-9_-]{16,80}$/.test(INSTALLATION||''),503,'Invalid configuration');
 return {dir:DATA,path:join(DATA,'forge.sqlite'),origin:ORIGIN,id:INSTALLATION};
}
function identity(path){
 const {ino,dev}=statSync(path,{bigint:true});
 return dev+'-'+ino;
}
const noticesTable=`CREATE TABLE notices(
 id TEXT PRIMARY KEY, kind TEXT NOT NULL, message TEXT NOT NULL,
 starts INTEGER NOT NULL, ends INTEGER NOT NULL, withdrawn INTEGER NOT NULL DEFAULT 0, revision INTEGER NOT NULL DEFAULT 1
)`;
export const hasNotices=store=>!!store.get("SELECT 1 FROM sqlite_schema WHERE name='notices' AND type='table'");

export function initialize(c){
 check(!existsSync(c.path),409,'Already provisioned');
 const file=c.path+'.initial';
 closeSync(openSync(file,'wx',0o600));
 const db=new DatabaseSync(file),invite=token();
 db.exec(`BEGIN;
 CREATE TABLE settings(id TEXT PRIMARY KEY,origin TEXT,allowExport INTEGER);
 CREATE TABLE accounts(name TEXT PRIMARY KEY,steward INTEGER,granted INTEGER,invite TEXT,until INTEGER,
 salt TEXT,password TEXT,secret TEXT,step INTEGER,second TEXT,secondStep INTEGER,codes TEXT,draftKey TEXT,notice TEXT);
 CREATE TABLE docs(id TEXT PRIMARY KEY,owner TEXT REFERENCES accounts(name),rev INTEGER,body TEXT,
 lease TEXT,holder TEXT,expires INTEGER,receipt TEXT);
 ${noticesTable};
 PRAGMA user_version=2;`);
 db.prepare('INSERT INTO settings VALUES(?,?,1)').run(c.id,c.origin);
 db.prepare('INSERT INTO accounts(name,steward,granted,invite,until) VALUES(?,1,0,?,?)').run('steward',hash(invite),Date.now()+86400000);
 db.exec('COMMIT');
 db.close();
 linkSync(file,c.path);unlinkSync(file);
 return invite;
}
export function backupPresence(path){
 const fileExists=name=>{
  try{const file=lstatSync(name);return file.isFile()&&file.size>0}
  catch(error){if(error.code==='ENOENT')return false;throw error}
 };
 try{
  if(!lstatSync(dirname(path)).isDirectory())return 'unknown';
  const data=fileExists(path),digest=fileExists(path+'.sha256');
  return data&&digest?'present':data||digest?'incomplete':'missing';
 }catch{return 'unknown'}
}
export function connect(c,readonly=false,{prepareNotices=false,requireNotices=false}={}){
 const initial=identity(c.path);
 const db=new DatabaseSync(c.path,{readOnly:readonly});
 const get=(sql,...args)=>db.prepare(sql).get(...args);
 const run=(sql,...args)=>db.prepare(sql).run(...args);
 function guard(){
  const version=get('PRAGMA user_version').user_version;
  check(version===2||(readonly&&version===1),503,'Storage version requires a reviewed migration. Keep the existing instance and backup.');
  check(identity(c.path)===initial&&
   get('SELECT 1 FROM settings WHERE id=? AND origin=?',c.id,c.origin),503,'Storage mismatch');
 }
 try{
  guard();
  check(get('PRAGMA integrity_check').integrity_check==='ok'&&!get('PRAGMA foreign_key_check'),503,'Storage damaged');
  if(!readonly){
   db.exec('PRAGMA synchronous=FULL');
   if(requireNotices&&!hasNotices({get})){
    check(prepareNotices,503,'Use the offline updater to prepare the candidate for notices.');
    db.exec('BEGIN IMMEDIATE; '+noticesTable+'; COMMIT');
   }
   db.exec('UPDATE docs SET lease=NULL,holder=NULL,expires=NULL');
  }
 }catch(e){db.close();throw e}
 function transaction(fn){
  guard();db.exec('BEGIN IMMEDIATE');
  try{const result=fn();guard();db.exec('COMMIT');return result}
  catch(e){db.exec('ROLLBACK');throw e}
 }
 function capacity(){
  const {bavail,blocks,bsize}=statfsSync(c.path);
  check(blocks>0&&bsize>0,503,'Storage unavailable');
  return {availableBytes:bavail*bsize,totalBytes:blocks*bsize};
 }
 function space(){
  const {availableBytes,totalBytes}=capacity();
  return 100*availableBytes/totalBytes;
 }
 return {db,get,run,transaction,capacity,space,backup:()=>backupPresence('/backup/forge.sqlite'),
         all:(sql,...args)=>db.prepare(sql).all(...args)};
}
export function snapshot(c,destination,restore=false){
 const source=restore?destination:c.path,target=restore?c.path:destination;
 check(!existsSync(target)&&!existsSync(source+'-wal')&&!existsSync(source+'-journal'),409,'Use stopped storage and an empty destination');
 const copy={...c,path:source},s=connect(copy,true);
 try{
  const digest=hash(readFileSync(source));
  if(restore)check(readFileSync(source+'.sha256','utf8')===digest,409,'Checksum mismatch');
  const tmp=target+'.partial';
  s.run('VACUUM INTO ?',tmp);
  const verified=connect({...c,path:tmp},true);
  try{
   for(const table of ['settings','accounts','docs',...(hasNotices(s)?['notices']:[])]){
    const rows=db=>db.prepare('SELECT * FROM '+table+' ORDER BY 1').all();
    check(JSON.stringify(rows(s.db))===JSON.stringify(rows(verified.db)),500,'Verification failed');
   }
  }finally{verified.db.close()}
  if(!restore)writeFileSync(target+'.sha256',hash(readFileSync(tmp)),{flag:'wx',mode:0o600});
  linkSync(tmp,target);unlinkSync(tmp);
 }finally{s.db.close()}
}
