import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {config,connect,initialize,snapshot,token} from './store.mjs';
import {handleNotices} from './notices.mjs';

const now=Date.parse('2027-01-01T10:00:00.000Z');
const h=3600000, iso=ms=>new Date(ms).toISOString();
const steward={steward:1},writer={steward:0};
function temp(t){
 const root=mkdtempSync(join(tmpdir(),'forge-notices-'));
 t.after(()=>rmSync(root,{recursive:true,force:true}));
 return config({DATA:root,ORIGIN:'https://forge.example',INSTALLATION:token()});
}
test('validates UTC, boundaries, roles and concurrent changes',t=>{
 const c=temp(t);initialize(c);
 const db=connect(c);
 t.after(()=>db.db.close());
 const call=(action,input={},user=steward,time=now)=>handleNotices({...db,space:()=>20},action,input,user,time);
 const message='Write <b>as text</b>.';
 const notice={kind:'announcement',message,starts:iso(now),ends:iso(now+h)};
 const maintenance={kind:'maintenance',message:'Work planned',starts:iso(now+26*h),ends:iso(now+27*h)};
 assert.throws(()=>call('noticeSave',notice,writer),{status:403});
 assert.throws(()=>call('noticeList',{},writer),{status:403});
 assert.throws(()=>call('noticeSave',{...notice,starts:'2027-02-30T10:00:00.000Z'}),{status:400});
 assert.throws(()=>call('noticeSave',{...notice,starts:'2027-01-01T10:00:00-05:00'}),{status:400});
 assert.throws(()=>call('noticeSave',{...notice,ends:iso(now)}),{status:400});
 call('noticeSave',notice);
 call('noticeSave',maintenance);
 const active=call('noticeFeed',{},writer).notices;
 assert.equal(active.length,1);
 assert.equal(active[0].message,message);
 assert.equal(call('noticeFeed',{},writer,now+h).notices.length,0);
 assert.equal(call('noticeFeed',{},writer,now+2*h).notices[0].upcoming,true);
 assert.equal(call('noticeFeed',{},writer,now+26*h).notices[0].upcoming,false);
 assert.equal(call('noticeFeed',{},writer,now+27*h).notices.length,0);
 const {id,revision}=call('noticeList').notices.find(row=>row.id===active[0].id);
 call('noticeSave',{...notice,id,revision,message:'Edited'});
 assert.throws(()=>call('noticeWithdraw',{id,revision}),{status:409});
 assert.throws(()=>call('noticeWithdraw',{id,revision:revision+1},writer),{status:403});
 call('noticeWithdraw',{id,revision:revision+1});
 assert.equal(call('noticeFeed',{},writer).notices.length,0);
 assert.equal(call('noticeList').notices.find(row=>row.id===id).state,'Withdrawn');
});
test('prepares an older v2 candidate and verifies round-trip notices in backup',t=>{
 const source=temp(t);initialize(source);
 const previous=new DatabaseSync(source.path);
 previous.exec('DROP TABLE notices; DROP TABLE admin_activity');
 previous.close();
 const original=readFileSync(source.path);
 const backup=join(source.dir,'previous');
 snapshot(source,backup);
 const candidate={...source,path:join(source.dir,'candidate')};
 snapshot(candidate,backup,true);
 assert.throws(()=>connect(candidate,false,{requireCurrent:true}),/offline updater/);
 const store=connect(candidate,false,{requireCurrent:true,prepareCandidate:true});
 assert.deepEqual(readFileSync(source.path),original);
 handleNotices({...store,space:()=>20},'noticeSave',{kind:'maintenance',message:'Maintenance',starts:iso(now),ends:iso(now+h)},steward,now);
 const rows=store.all('SELECT * FROM notices');
 store.db.close();
 const newer=join(source.dir,'newer'),restored={...source,path:join(source.dir,'restored')};
 snapshot(candidate,newer);
 snapshot(restored,newer,true);
 const opened=connect(restored,false,{requireCurrent:true});
 assert.deepEqual(opened.all('SELECT * FROM notices'),rows);
 opened.db.close();
});

test('activity upgrade preserves existing v2 notices and leaves the prior database untouched',t=>{
 const source=temp(t);initialize(source);
 const previous=new DatabaseSync(source.path);
 previous.exec('DROP TABLE admin_activity');
 previous.prepare('INSERT INTO notices(id,kind,message,starts,ends) VALUES(?,?,?,?,?)')
  .run('earlier','announcement','Previously saved',now,now+h);
 previous.close();
 const original=readFileSync(source.path);
 const backup=join(source.dir,'previous'),candidate={...source,path:join(source.dir,'candidate')};
 snapshot(source,backup);
 snapshot(candidate,backup,true);
 assert.throws(()=>connect(candidate,false,{requireCurrent:true}),/offline updater/);
 const prepared=connect(candidate,false,{requireCurrent:true,prepareCandidate:true});
 assert.equal(prepared.get("SELECT message FROM notices WHERE id='earlier'").message,'Previously saved');
 assert.equal(prepared.get('SELECT count(*) AS count FROM admin_activity').count,0);
 prepared.db.close();
 const reopened=connect(candidate,false,{requireCurrent:true});
 assert.equal(reopened.get('SELECT count(*) AS count FROM admin_activity').count,0);
 reopened.db.close();
 assert.deepEqual(readFileSync(source.path),original);
});

for(const lifecycle of [false,true])test('preserves activity history upgrading '+(lifecycle?'with':'without')+' lifecycle controls',t=>{
 const source=temp(t);initialize(source);
 const previous=new DatabaseSync(source.path);
 previous.exec(`
  ${lifecycle?'':'DROP TABLE account_access;'}
  DROP TABLE admin_activity;
  CREATE TABLE admin_activity(id INTEGER PRIMARY KEY,kind TEXT NOT NULL CHECK(kind='invitationCreated'),at INTEGER NOT NULL) STRICT;
  INSERT INTO admin_activity VALUES(42,'invitationCreated',1234)`);
 previous.close();
 const original=readFileSync(source.path);
 const backup=join(source.dir,'previous'),candidate={...source,path:join(source.dir,'candidate')};
 snapshot(source,backup);
 snapshot(candidate,backup,true);
 assert.throws(()=>connect(candidate,false,{requireCurrent:true}),/offline updater/);
 const prepared=connect(candidate,false,{prepareCandidate:true,requireCurrent:true});
 assert.deepEqual({...prepared.get('SELECT * FROM admin_activity')},{id:42,kind:'invitationCreated',at:1234});
 prepared.run("INSERT INTO account_access VALUES('steward','suspended')");
 prepared.run("INSERT INTO admin_activity(kind,at) VALUES('writerSuspended',5678)");
 prepared.run("INSERT INTO admin_activity(kind,at) VALUES('passwordReset',9999)");
 prepared.db.close();
 const saved=join(source.dir,'next'),restored={...source,path:join(source.dir,'restored')};
 snapshot(candidate,saved);
 snapshot(restored,saved,true);
 const opened=connect(restored,false,{requireCurrent:true});
 assert.equal(opened.get('SELECT state FROM account_access').state,'suspended');
 assert.equal(opened.get('SELECT count(*) AS count FROM admin_activity').count,3);
 opened.db.close();
 assert.deepEqual(readFileSync(source.path),original);
});
