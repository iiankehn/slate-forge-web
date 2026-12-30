import {test,expect} from '@playwright/test';

async function seed(page){
 await page.addInitScript(()=>localStorage.setItem('slate-forge.onboarding.v1','1'));
 await page.goto('./');
 await page.locator('#closeBackstage').click();
 await page.locator('#document-content').fill('Workspace to end');
 await expect(page.locator('#saveState')).toHaveText('Saved on this device');
 const id=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('document-studio.session.v1')).id);
 await records(page,id,true);
 return id;
}
async function records(page,id,seed=false){
 return page.evaluate(async({id,seed})=>{
  const read=async(name,table,keyPath,rows)=>new Promise((resolve,reject)=>{
   const req=indexedDB.open(name,1);
   req.onupgradeneeded=()=>req.result.createObjectStore(table,{keyPath});
   req.onerror=()=>reject(req.error);
   req.onsuccess=()=>{
    const db=req.result,tx=db.transaction(table,seed?'readwrite':'readonly');
    const s=tx.objectStore(table);
    if(seed)for(const row of rows)s.put(row);
    const all=s.getAll();
    tx.oncomplete=()=>{db.close();resolve(all.result)};
    tx.onabort=()=>reject(tx.error);
   };
  });
  const keys=[id,'unrelated'];
  const docs=await read('document-studio-device','workspaces','id',[]);
  const scans=await read('slate-forge-ocr-drafts','drafts','workspace',keys.map(workspace=>({workspace,text:'scan'})));
  const files=await read('slate-forge-tools','items','id',keys.map(workspace=>({workspace,id:'file-'+workspace,name:'example.pdf',revision:1})));
  const drafts=await read('slate-forge-pdf-drafts','drafts','key',keys.map(workspace=>({workspace,key:'draft-'+workspace,record:{name:'pending'}})));
  const live=workspace=>[scans.some(x=>x.workspace===workspace&&(x.text??x.previous?.text)==='scan'),files.some(x=>x.workspace===workspace),drafts.some(x=>x.workspace===workspace)];
  return {title:docs.find(d=>d.id===id)?.state?.docs[0]?.title,ended:!!docs.find(d=>d.id===id)?.ended,
   current:live(id),other:live('unrelated')};
 },{id,seed});
}
async function end(page){
 await page.locator('#backstageToggle').click();
 await page.locator('[data-home-page=Session]').click();
 await page.locator('[data-home-action=end]').click();
}

test('a competing save after the initial read keeps every tool record',async({page})=>{
 const id=await seed(page);
 await end(page);
 await page.evaluate(id=>{
  const get=IDBObjectStore.prototype.get;
  IDBObjectStore.prototype.get=function(key){
   const req=get.call(this,key);
   if(this.transaction.db.name==='document-studio-device'&&key===id&&this.transaction.mode==='readonly'){
    IDBObjectStore.prototype.get=get;
    req.addEventListener('success',()=>{
     const row=structuredClone(req.result);
     row.revision++;
     row.state.docs[0].title='Concurrent revision';
     this.transaction.db.transaction('workspaces','readwrite').objectStore('workspaces').put(row);
    });
   }
   return req;
  };
 },id);
 await page.locator('#confirmEnd').click();
 await expect(page.locator('#endSessionStatus')).toBeVisible();
 expect(await records(page,id)).toEqual({title:'Concurrent revision',ended:false,current:[true,true,true],other:[true,true,true]});
});

for(const settings of [false,true])test('interrupted cleanup resumes only the ended workspace from '+(settings?'Settings':'End session'),async({page})=>{
 const id=await seed(page);
 if(settings){
  await page.locator('#backstageToggle').click();
  await page.locator('[data-home-page=Settings]').click();
  const picker=page.locator('#settingsCategory');
  if(await picker.isVisible())await picker.selectOption('deviceStorage');
  else await page.locator('[data-setting=deviceStorage]').click();
  await page.getByText('Clear my data',{exact:true}).click();
  await page.locator('[data-confirm-local]').fill('CLEAR');
 }else await end(page);
 await interruptScanCleanup(page);
 await page.locator(settings?'[data-clear-local]':'#confirmEnd').click();
 await expect(page.locator('#cleanupNotice')).toBeVisible();
 const partial=await records(page,id);
 expect(partial.ended).toBe(true);
 expect(partial.current).toEqual([true,false,false]);
 await expect(page.locator('#cleanupNotice')).toContainText('cleanup is incomplete');
 await page.getByRole('button',{name:'Reload and retry cleanup'}).click();
 await expect(page.locator('#document-content')).toHaveText('');
 await expect(page.locator('#cleanupNotice')).toContainText('finished');
 expect(await records(page,id)).toMatchObject({ended:true,current:[false,false,false],other:[true,true,true]});
});

async function interruptScanCleanup(page){
 await page.evaluate(()=>{
  const put=IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put=function(row,...args){
   if(this.transaction.db.name==='slate-forge-ocr-drafts'&&row.ended&&!row.text&&!row.cleanupHold){
    this.transaction.abort();return;
   }
   return put.call(this,row,...args);
  };
 });
}

test('a retry after another tab finishes cleanup cannot remove or adopt that tab’s newer writing',async({page,context})=>{
 const id=await seed(page);
 await end(page);
 await interruptScanCleanup(page);
 await page.locator('#confirmEnd').click();
 await expect(page.locator('#cleanupNotice')).toContainText('cleanup is incomplete');
 const key='document-studio.session.v1';
 expect(await page.evaluate(key=>JSON.parse(sessionStorage.getItem(key)),key))
  .toEqual({format:'slate-forge-device-pointer',version:1,id});
 const next=await context.newPage();
 await next.goto('./');
 await expect(next.locator('#cleanupNotice')).toContainText('finished');
 await next.locator('#closeBackstage').click();
 await next.locator('#document-content').fill('Newer writing');
 await expect(next.locator('#saveState')).toHaveText('Saved on this device');
 const newer=await next.evaluate(key=>JSON.parse(sessionStorage.getItem(key)).id,key);
 expect(newer).not.toBe(id);
 await records(next,newer,true);
 await page.getByRole('button',{name:'Reload and retry cleanup'}).click();
 await expect(page.locator('#document-content')).toHaveText('');
 expect(await page.evaluate(key=>JSON.parse(sessionStorage.getItem(key)).id,key)).not.toBe(newer);
 expect(await records(page,id)).toMatchObject({ended:true,current:[false,false,false]});
 expect(await records(page,newer)).toMatchObject({ended:false,current:[true,true,true]});
 await next.reload();
 await expect(next.locator('#document-content')).toHaveText('Newer writing');
});
