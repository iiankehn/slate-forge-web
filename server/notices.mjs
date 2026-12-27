import {check,token} from './store.mjs';

const day=86400000, maxNotices=100;
export const isNoticeAction=action=>['noticeFeed','noticeList','noticeSave','noticeWithdraw'].includes(action);

function instant(text){
 check(typeof text==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00\.000Z$/.test(text),400,'Enter a date and time in UTC.');
 const time=Date.parse(text);
 check(Number.isFinite(time)&&new Date(time).toISOString()===text,400,'Enter a valid UTC date and time.');
 return time;
}
function state(row,now){
 return row.withdrawn?'Withdrawn':row.ends<=now?'Expired':row.starts>now?'Scheduled':'Active';
}

export function handleNotices(store,action,input,user,now){
 const {get,run,all}=store;
 if(action==='noticeFeed'){
  const rows=all(`SELECT id,kind,message,starts,ends FROM notices WHERE withdrawn=0 AND ends>?
    AND (starts<=? OR (kind='maintenance' AND starts<=?)) ORDER BY starts,id`,now,now,now+day);
  return {now,notices:rows.map(row=>({...row,upcoming:row.starts>now}))};
 }
 check(user.steward);
 if(action==='noticeList'){
  const rows=all('SELECT * FROM notices ORDER BY starts DESC, id');
  return {notices:rows.map(row=>({...row,state:state(row,now)}))};
 }
 check(store.space()>5,507,'Notice changes paused. Server storage is low.');
 const {id,revision}=input;
 if(id!==undefined){
  check(typeof id==='string'&&/^[\w-]{43}$/.test(id)&&Number.isSafeInteger(revision),400,'Invalid notice reference.');
  const previous=get('SELECT * FROM notices WHERE id=?',id);
  check(previous&&previous.revision===revision&&!previous.withdrawn&&previous.ends>now,409,'The notice changed or has ended. Refresh notices before editing.');
  if(action==='noticeWithdraw'){
   run('UPDATE notices SET withdrawn=1,revision=revision+1 WHERE id=?',id);
   return {};
  }
 }else check(action==='noticeSave',400,'Select a notice.');
 const {kind}=input;
 const message=typeof input.message==='string'?input.message.trim():'';
 check(['announcement','maintenance'].includes(kind)&&message.length>0&&message.length<=600,400,'Choose a notice type and enter up to 600 characters.');
 const starts=instant(input.starts),ends=instant(input.ends);
 check(ends>now&&ends>starts&&ends-starts<=30*day&&starts<=now+365*day,400,
       'Set a future end time after the start. Notices can last up to 30 days and start up to one year ahead.');
 if(id!==undefined)run('UPDATE notices SET kind=?,message=?,starts=?,ends=?,revision=revision+1 WHERE id=?',kind,message,starts,ends,id);
 else{
  if(get('SELECT count(*) AS count FROM notices').count>=maxNotices){
   const oldest=get('SELECT id FROM notices WHERE withdrawn=1 OR ends<=? ORDER BY ends,id LIMIT 1',now);
   check(oldest,409,'This server already has 100 active or scheduled notices.');
   run('DELETE FROM notices WHERE id=?',oldest.id);
  }
  run('INSERT INTO notices(id,kind,message,starts,ends) VALUES(?,?,?,?,?)',token(),kind,message,starts,ends);
 }
 return {};
}
