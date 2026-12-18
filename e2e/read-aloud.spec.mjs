import {test,expect} from '@playwright/test';

test('keyboard journeys and explicit local Read Aloud preserve writing and selection',async({page,isMobile})=>{
 await page.addInitScript(()=>{
  const local={name:'Device',lang:'en-US',localService:true};
  const synth=Object.assign(new EventTarget(),{
   voices:[{name:'Remote',lang:'en-US',localService:false}],calls:[],
   getVoices(){return this.voices},
   install(){this.voices.push(local);this.dispatchEvent(new Event('voiceschanged'))},
   speak(item){this.calls.push([item.voice===local,item.text])},
   pause(){this.calls.push('pause')},resume(){this.calls.push('resume')},cancel(){this.calls.push('stop')}
  });
  Object.defineProperty(window,'speechSynthesis',{value:synth});
  Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class{}});
 });
 await page.goto('./');
 const doc=page.getByRole('textbox',{name:'Document content',exact:true});
 await expect(page.locator('#document-content')).toBeAttached();
 if(await page.locator('#firstVisit').isVisible())await page.locator('[data-skip]').click();
 if(await page.locator('#workspaceHome').isVisible())await page.locator('#closeBackstage').click();
 await page.locator('.skip-link').press('Enter');await expect(doc).toBeFocused();
 await expect(doc).toHaveAccessibleDescription(/F6/);
 await doc.fill('Public words');
 await expect.poll(()=>doc.evaluate(el=>el.editor.state.selection.from)).toBe(13);
 await doc.press('F6');await expect(page.getByRole('tab',{name:'Home',exact:true})).toBeFocused();
 await page.keyboard.press('F6');await expect(page.locator('#stats')).toBeFocused();
 await expect(page.locator('#stats')).toHaveAccessibleDescription(/Saved on this device/);
 await page.keyboard.press('F6');await expect(doc).toBeFocused();
 await page.keyboard.type('Z');await page.keyboard.press('Shift+ArrowLeft');
 await expect.poll(()=>page.evaluate(()=>getSelection().toString())).toBe('Z');
 const open=async()=>{
  await doc.press('ControlOrMeta+k');
  const query=page.getByRole('textbox',{name:'Find an action'});
  await query.fill('read aloud');await query.press('Enter');
  await expect(page.getByRole('dialog',{name:'Read Aloud'})).toBeVisible();
 };
 const calls=()=>page.evaluate(()=>speechSynthesis.calls);
 const reader=page.locator('#localReader'),play=reader.getByRole('button',{name:'Play'});
 const ribbon=page.locator('#applicationMenus');
 await expect(page.locator('#ribbonMode')).toHaveValue('essentials');
 const review=page.getByRole('tab',{name:'Review',exact:true});
 if(isMobile)await review.tap();else await review.press('Enter');
 const button=ribbon.getByRole('button',{name:'Read Aloud',exact:true});
 await expect(button).toBeInViewport({ratio:0.99});
 if(isMobile)await button.tap();else await button.press('Enter');
 await expect(reader).toContainText('Selected text only');
 await expect(play).toBeDisabled();await expect(reader).toContainText('No local voice');
 await page.evaluate(()=>speechSynthesis.install());
 await expect(play).toBeEnabled();expect(await calls()).toEqual([]);
 await play.press('Enter');await expect(reader.getByRole('button',{name:'Pause'})).toBeFocused();
 await page.keyboard.press('Enter');await expect(reader.getByRole('button',{name:'Resume'})).toBeFocused();
 await page.keyboard.press('Enter');await reader.getByRole('button',{name:'Stop'}).click();
 expect(await calls()).toEqual([[true,'Z'],'pause','resume','stop']);
 await page.keyboard.press('Escape');await expect(reader).toBeHidden();if(!isMobile)await expect(button).toBeFocused();
 await doc.click();await expect.poll(()=>doc.evaluate(el=>[getSelection().isCollapsed,el.editor.state.selection.empty])).toEqual([true,true]);await open();await play.click();
 await page.keyboard.press('Escape');
 await expect.poll(calls).toEqual([[true,'Z'],'pause','resume','stop',[true,'Public wordsZ'],'stop']);
 await expect(doc).toHaveText('Public wordsZ');
 // Simulate a document switch while the native modal otherwise blocks clicks.
 await page.locator('#backstageToggle').click();
 await page.locator('[data-blank]').click();
 await doc.fill('Different document');
 await open();await play.click();
 await page.locator('#documents .doc:not(.active)').first().evaluate(el=>el.click());
 await expect(doc).toHaveText('Public wordsZ');
 await expect(reader).toBeHidden();
 expect((await calls()).slice(-2)).toEqual([[true,'Different document'],'stop']);
});
