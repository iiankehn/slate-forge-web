import {compareBackup} from './backup-check.mjs';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes,createHash} from 'node:crypto';
import {statSync,lstatSync,statfsSync,existsSync,readFileSync,readSync,writeFileSync,linkSync,unlinkSync,openSync,closeSync,fsyncSync,mkdtempSync,rmSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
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
const activityTable=`CREATE TABLE admin_activity(
 id INTEGER PRIMARY KEY,
 kind TEXT NOT NULL CHECK(kind IN ('invitationCreated','studioGranted','studioRemoved',
  'exportsEnabled','exportsDisabled','noticeCreated','noticeUpdated','noticeWithdrawn',
  'invitationRevoked','writerSuspended','writerReactivated','passwordReset')),
 at INTEGER NOT NULL CHECK(at BETWEEN 0 AND 8640000000000000)
) STRICT`;
const hasActivity=store=>!!store.get("SELECT 1 FROM sqlite_schema WHERE name='admin_activity' AND type='table'");
const accessTable=`CREATE TABLE account_access(
 name TEXT PRIMARY KEY NOT NULL REFERENCES accounts(name),
 state TEXT NOT NULL CHECK(state IN ('invitationRevoked','suspended'))
) STRICT`;
const hasAccountAccess=store=>!!store.get("SELECT 1 FROM sqlite_schema WHERE name='account_access' AND type='table'");
// Preserve inert legacy rows when comparing backups. New installations omit this table.
const hasIdentities=store=>!!store.get("SELECT 1 FROM sqlite_schema WHERE name='identities' AND type='table'");
const passkeysTable=`CREATE TABLE passkeys(
 id TEXT PRIMARY KEY,ref TEXT UNIQUE NOT NULL,name TEXT NOT NULL REFERENCES accounts(name),
 handle TEXT NOT NULL,label TEXT NOT NULL,publicKey BLOB NOT NULL,counter INTEGER NOT NULL,created INTEGER NOT NULL
) STRICT`;
const hasPasskeys=store=>!!store.get("SELECT 1 FROM sqlite_schema WHERE name='passkeys' AND type='table'");
export function optionalTableQueries(store){
 return [
  ...(hasNotices(store)?['SELECT * FROM notices ORDER BY id']:[]),
  ...(hasActivity(store)?['SELECT * FROM admin_activity ORDER BY id']:[]),
  ...(hasIdentities(store)?['SELECT * FROM identities ORDER BY provider,subject']:[]),
  ...(hasPasskeys(store)?['SELECT * FROM passkeys ORDER BY id']:[]),
  ...(hasAccountAccess(store)?['SELECT * FROM account_access ORDER BY name']:[]),
 ];
}

// A leftover journal belongs to a different database. Never pair it with
// a newly initialized or restored file, even when the main file is absent.
function checkDestination(path){
 for(const suffix of ['-wal','-journal','-shm']){
  check(!lstatSync(path+suffix,{throwIfNoEntry:false}),409,'SQLite sidecar present. Use an empty destination.');
 }
}
export function initialize(c){
 checkDestination(c.path);
 checkDestination(c.path+'.initial');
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
 ${activityTable};
 ${accessTable};
 ${passkeysTable};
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
export function connect(c,readonly=false,{prepareCandidate=false,requireCurrent=false}={}){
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
   if(requireCurrent){
    const activityExists=hasActivity({get}),accessExists=hasAccountAccess({get});
    const missing=[!hasNotices({get})&&noticesTable,!activityExists&&activityTable].filter(Boolean);
    if(!hasPasskeys({get}))missing.push(passkeysTable);
    if(!accessExists)missing.push(accessTable);
    // Expand the event allowlist only on the updater's separate candidate.
    if(activityExists&&!get("SELECT sql FROM sqlite_schema WHERE name='admin_activity'").sql.includes("'passwordReset'")){
     missing.push(
      'ALTER TABLE admin_activity RENAME TO earlier_admin_activity',activityTable,
      'INSERT INTO admin_activity(id,kind,at) SELECT id,kind,at FROM earlier_admin_activity',
      'DROP TABLE earlier_admin_activity');
    }
    if(missing.length){
     check(prepareCandidate,503,'Use the offline updater to prepare the candidate for this Server version.');
     db.exec('BEGIN IMMEDIATE; '+missing.join('; ')+'; COMMIT');
    }
   }
   db.exec('UPDATE docs SET lease=NULL,holder=NULL,expires=NULL');
  }
 }catch(e){db.close();throw e}
 function transaction(fn){
  guard();db.exec('BEGIN IMMEDIATE');
  try{const result=fn();guard();db.exec('COMMIT');return result}
  catch(e){
   // SQLite may already have rolled back on SQLITE_FULL.
   if(db.isTransaction)db.exec('ROLLBACK');
   if(e.errcode===13)check(false,507,'Server storage full. Retry after space is available.');
   throw e;
  }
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
 let checking;
 function checkBackup(){
  checking??=compareBackup('/backup/forge.sqlite').finally(()=>{checking=undefined});
  return checking;
 }
 return {db,get,run,transaction,capacity,space,checkBackup,backup:()=>backupPresence('/backup/forge.sqlite'),
         all:(sql,...args)=>db.prepare(sql).all(...args)};
}
export function hashFile(path){
 const file=openSync(path,'r'),hasher=createHash('sha256'),chunk=Buffer.allocUnsafe(1024*1024);
 try{
  for(let bytes;(bytes=readSync(file,chunk,0,chunk.length,null))>0;)hasher.update(chunk.subarray(0,bytes));
  return hasher.digest('hex');
 }finally{closeSync(file)}
}

export function syncPath(path){
 const file=openSync(path,'r');
 try{fsyncSync(file)}finally{closeSync(file)}
}

export function compareRecords(a,b,queries,message){
 for(const sql of queries){
  const left=a.db.prepare(sql).iterate(),right=b.db.prepare(sql).iterate();
  try{
   while(true){
    const next=left.next(),expected=right.next();
    check(next.done===expected.done&&isDeepStrictEqual(next.value,expected.value),409,message);
    if(next.done)break;
   }
  }finally{left.return();right.return()}
 }
}

export function snapshot(c,destination,restore=false,inspect){
 const source=restore?destination:c.path,target=restore?c.path:destination;
 checkDestination(target);
 check(!existsSync(target)&&(restore||!existsSync(target+'.sha256')),409,'Use an empty backup or restore destination.');
 for(const suffix of ['-wal','-journal','-shm'])
  check(!existsSync(source+suffix),409,'Stop the server before backup or restore.');
 const s=connect({...c,path:source},true);
 try{
  if(restore)check(readFileSync(source+'.sha256','utf8')===hashFile(source),409,'Checksum mismatch');
  const parent=dirname(target);
  const staging=mkdtempSync(join(parent,'.forge-snapshot-'));
  try{
   const tmp=join(staging,'forge.sqlite');
   s.run('VACUUM INTO ?',tmp);
   const verified=connect({...c,path:tmp},true);
   try{
    if(restore&&inspect)inspect(verified);
    const tables=['settings','accounts','docs'].map(table=>'SELECT * FROM '+table+' ORDER BY 1');
    compareRecords(s,verified,[...tables,...optionalTableQueries(s)],'Snapshot verification failed.');
   }finally{verified.db.close()}
   syncPath(tmp);
   if(!restore){
    const digest=tmp+'.sha256';
    writeFileSync(digest,hashFile(tmp),{flag:'wx',mode:0o600});
    syncPath(digest);
    // Publish the checksum first. An interruption leaves an incomplete
    // pair that the restore path will reject, never an unchecked database.
    linkSync(digest,target+'.sha256');
    try{linkSync(tmp,target)}
    catch(error){unlinkSync(target+'.sha256');throw error}
   }else linkSync(tmp,target);
   syncPath(parent);
  }finally{rmSync(staging,{recursive:true,force:true})}
 }finally{s.db.close()}
}
