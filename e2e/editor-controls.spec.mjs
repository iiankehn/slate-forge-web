import {test,expect} from '@playwright/test';

test('footer zoom and selected text commands leave native contexts available',async({page,isMobile})=>{
 await page.goto('./');
 const root=page.locator('#document-content');
 await expect(root).toBeAttached();
 if(await page.locator('#firstVisit').isVisible())await page.locator('[data-skip]').click();
 if(await page.locator('#workspaceHome').isVisible())await page.locator('#closeBackstage').click();
 await root.focus();
 expect(await root.evaluate(el=>el.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2})))).toBe(true);
 await root.fill('Everyday writing');
 const stats=page.locator('#stats'),zoom=page.locator('#zoomLabel');
 await expect(stats).toContainText('2 words');
 for(const item of [stats,zoom])await expect(item).toBeInViewport({ratio:1});
 await stats.click();await expect(page.locator('#dialogTitle')).toHaveText('Word count');await page.locator('#closeDialog').click();
 if(isMobile)await zoom.tap();else await zoom.press('Enter');
 const options=page.locator('#zoomOptions');
 await options.locator('[data-step="10"]').click();
 await expect(zoom).toHaveText('110%');
 await options.locator('[data-fit]').click();await expect(zoom).toContainText('Fit');
 await options.locator('[data-step="0"]').click();await expect(zoom).toHaveText('100%');
 await page.keyboard.press('Escape');await expect(options).toBeHidden();
 await root.focus();await page.keyboard.press('ControlOrMeta+a');
 const menu=page.getByRole('menu',{name:'Writing commands'});
 const native=await root.evaluate(el=>{
  const rect=getSelection().getRangeAt(0).getBoundingClientRect();
  const check=(target,props)=>target.dispatchEvent(new PointerEvent('contextmenu',{bubbles:true,cancelable:true,button:2,clientX:rect.left+2,clientY:rect.top+2,...props}));
  return [check(el,{shiftKey:true}),check(el,{pointerType:'touch'}),check(document.querySelector('#title'),{})];
 });
 expect(native).toEqual([true,true,true]);
 if(!isMobile){
  const point=await root.evaluate(()=>{const r=getSelection().getRangeAt(0).getBoundingClientRect();return [r.left+5,r.top+5]});
  await page.mouse.click(...point,{button:'right'});
  await expect(menu).toBeVisible();await page.keyboard.press('Escape');
 }
 await root.press('Shift+F10');await expect(menu).toBeVisible();
 await page.keyboard.press('ArrowDown');await page.keyboard.press('ArrowDown');
 await expect(menu.getByText('Bold')).toBeFocused();await page.keyboard.press('Enter');
 await expect(root.locator('strong')).toHaveText('Everyday writing');
 await expect(menu).toHaveCount(0);await expect(root).toBeFocused();
});

test('floating controls fit a narrow phone without moving the manuscript',async({page})=>{
 await page.setViewportSize({width:320,height:640});
 await page.goto('./');
 const root=page.locator('#document-content'),area=page.locator('.workbody');
 await expect(root).toBeAttached();
 if(await page.locator('#firstVisit').isVisible())await page.locator('[data-skip]').click();
 if(await page.locator('#workspaceHome').isVisible())await page.locator('#closeBackstage').click();
 const fits=async(selector,before)=>{
  const bar=page.locator(selector);
  await expect(bar).toBeVisible();
  expect(await area.boundingBox()).toEqual(before);
  expect(await bar.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  for(const button of await bar.locator('button:visible').all())await expect(button).toBeInViewport({ratio:0.99});
 };
 await root.fill('Alpha beta Alpha');
 const before=await area.boundingBox();
 await page.locator('.ribbon-panel:not([hidden]) [data-menu-action=find]').click();
 const query=page.locator('#findQuery');
 await expect(query).toBeFocused();
 await query.fill('Alpha');
 await query.press('Enter');
 await expect(page.locator('#findCount')).toHaveText('2 of 2');
 await fits('#findbar',before);
 const match=await root.evaluate(el=>el.editor.view.coordsAtPos(el.editor.state.selection.from));
 expect(match.top).toBeGreaterThanOrEqual(before.y);
 expect(match.bottom).toBeLessThanOrEqual((await page.locator('#findbar').boundingBox()).y);
 await query.press('Tab');
 await expect(page.locator('#replaceQuery')).toBeFocused();
 await page.keyboard.press('Escape');
 await expect(root).toBeFocused();
 await page.getByRole('tab',{name:'Insert',exact:true}).click();
 const insert=await area.boundingBox();
 await page.locator('[data-menu-action="insert:table"]').click();
 await fits('#contextbar',insert);
 const rows=root.locator('tr'),count=await rows.count();
 await page.locator('#addRow').press('Enter');
 await expect(rows).toHaveCount(count+1);
});
