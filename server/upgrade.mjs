import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {closeSync,existsSync,fsyncSync,mkdtempSync,openSync,readFileSync,readdirSync,linkSync,rmSync,statSync,statfsSync} from 'node:fs';
import {join} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {blank,check,connect,hash,hasNotices} from './store.mjs';
import {format,validate,resourcesId} from './workspace.mjs';


function opened(c,path){
 for(const suffix of ['-journal','-wal','-shm'])
  check(!existsSync(path+suffix),409,'Stop the old server and use offline storage.');
 check(statSync(path).isFile(),409,'Expected a database file.');
 return connect({...c,path},true);
}

function compare(a,b,queries){
 for(const sql of queries){
  const left=a.db.prepare(sql).iterate(),right=b.db.prepare(sql).iterate();
  while(true){
   const next=left.next(),expected=right.next();
   check(next.done===expected.done&&isDeepStrictEqual(next.value,expected.value),409,'Backup does not match the stopped installation.');
   if(next.done)break;
  }
 }
}

export function splitStudio(row){
 const original=JSON.parse(row.body),legacy=original.type==='doc';
 if(!legacy)validate(original);
 const sourceId=legacy?'legacy-studio':original.state.id;
 check(typeof sourceId==='string'&&sourceId.length&&sourceId.length<=160,409,'Unsupported Studio workspace identity.');
 const docs=legacy?[{id:'shared',title:'Untitled document',content:original,history:[],layout:{font:'Arial'}}]:original.state.docs;
 const result=new Map();
 for(const doc of docs){
  check(typeof doc.id==='string'&&doc.id.length&&doc.id.length<=160,409,'Unsupported Studio document identity.');
  const id='studio-'+createHash('sha256').update(JSON.stringify([sourceId,doc.id])).digest('base64url');
  check(!result.has(id),409,'Duplicate Studio document identity.');
  result.set(id,{format,state:{id,active:doc.id,docs:[doc],templates:[],trash:[],snippets:[]},pdfs:[],ocr:null});
 }
 if(!legacy){
  const placeholder={id:resourcesId,title:'Studio resources',content:JSON.parse(blank),history:[],layout:{font:'Arial'}};
  // Preserve the original workspace ID used by PDFs and OCR records. Active
  // document bodies live only in their independently leased rows.
  result.set(resourcesId,{...original,state:{...original.state,active:placeholder.id,docs:[placeholder]}});
 }
 return result;
}

export function upgrade(c,sourcePath,backupPath){
 check(readdirSync(c.dir).length===0,409,'Use a separate, empty candidate data directory.');
 const source=opened(c,sourcePath);
 try{
  const backup=opened(c,backupPath);
  try{
   for(const s of [source,backup])
    check(s.get('PRAGMA user_version').user_version===1,409,'Expected earlier Forge Server storage version 1.');
   check(readFileSync(backupPath+'.sha256','utf8')===hash(readFileSync(backupPath)),409,'Backup checksum mismatch.');
   const all=['SELECT * FROM accounts ORDER BY name','SELECT * FROM settings ORDER BY id','SELECT * FROM docs ORDER BY id'];
   compare(source,backup,all);
   check(!source.get('SELECT 1 FROM docs WHERE expires>?',Date.now()),409,'Wait for old leases to expire while the old server is stopped.');
   const shared=source.get("SELECT * FROM docs WHERE id='shared' AND owner IS NULL");
   check(shared&&!source.get("SELECT 1 FROM docs WHERE owner IS NULL AND id<>'shared'"),409,'Unexpected legacy Studio records.');
   const docs=splitStudio(shared);
   const {bavail,blocks,bsize}=statfsSync(c.dir,{bigint:true});
   check(blocks>0n&&bavail*100n>5n*blocks&&bavail*bsize>3n*statSync(backupPath,{bigint:true}).size,507,'Insufficient free space for a separate candidate and its transaction journal.');
   const staging=mkdtempSync(join(c.dir,'.forge-upgrade-'));
   try{
    const path=join(staging,'candidate.sqlite');
    backup.run('VACUUM INTO ?',path);
    const db=new DatabaseSync(path);
    try{
     db.exec('PRAGMA synchronous=FULL; BEGIN IMMEDIATE');
     db.prepare("DELETE FROM docs WHERE id='shared'").run();
     const insert=db.prepare('INSERT INTO docs(id,rev,body) VALUES(?,?,?)');
     for(const [id,doc] of docs){
      validate(doc);
      const body=JSON.stringify(doc);
      check(body.length<=180000000,409,'A converted record exceeds the Server save limit.');
      insert.run(id,shared.rev,body);
     }
     db.exec('UPDATE docs SET lease=NULL,holder=NULL,expires=NULL; PRAGMA user_version=2; COMMIT');
    }finally{db.close()}
    const candidate=opened(c,path);
    try{
     compare(source,candidate,[...all.slice(0,2),...(hasNotices(source)?['SELECT * FROM notices ORDER BY id']:[]),"SELECT id,owner,rev,body,receipt FROM docs WHERE owner IS NOT NULL ORDER BY id"]);
     check(candidate.get('SELECT count(*) AS count FROM docs WHERE owner IS NULL').count===docs.size,409,'Incomplete Studio conversion.');
     for(const [id,expected] of docs){
      const row=candidate.get('SELECT body,rev,receipt FROM docs WHERE id=?',id);
      check(row?.body===JSON.stringify(expected)&&row.rev===shared.rev&&row.receipt===null,409,'Studio conversion verification failed.');
     }
    }finally{candidate.db.close()}
    compare(source,backup,all);
    linkSync(path,c.path);
    const dir=openSync(c.dir,'r');
    try{fsyncSync(dir)}finally{closeSync(dir)}
    return docs.size;
   }finally{rmSync(staging,{recursive:true,force:true})}
  }finally{backup.db.close()}
 }finally{source.db.close()}
}
