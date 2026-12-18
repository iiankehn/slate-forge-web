import {test,expect} from '@playwright/test';

async function contrast(locator){
 return locator.evaluate(el=>{
  const luminance=rgb=>rgb.match(/\d+/g).slice(0,3).reduce((sum,v,i)=>{
   const x=v/255;
   return sum+[.2126,.7152,.0722][i]*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
  },0);
  let parent=el;
  while(parent&&getComputedStyle(parent).backgroundColor==='rgba(0, 0, 0, 0)')parent=parent.parentElement;
  const a=luminance(getComputedStyle(el).color),b=luminance(getComputedStyle(parent).backgroundColor);
  return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
 });
}

test('File Appearance keeps personal commands and accessible themes separate from writing',async({page})=>{
 await page.goto('./');
 const root=page.locator('#document-content'),file=page.locator('#backstageToggle'),home=page.locator('#workspaceHome');
 await expect(root).toBeAttached();
 if(await page.locator('#firstVisit').isVisible())await page.locator('[data-skip]').click();
 if(await home.isVisible())await page.locator('#closeBackstage').click();
 await root.fill('Keep this text');
 const content=await root.evaluate(el=>el.editor.getJSON());
 const settings=async()=>{
  if(!await home.isVisible())await file.click();
  await page.locator('[data-home-page=Settings]').click();
 };
 const theme=page.locator('#uiTheme'),details=page.locator('.personal-ribbon');
 const choose=id=>details.locator('select').selectOption(id);
 const change=id=>details.locator('[data-change="'+id+'"]').press('Enter');
 const pinned=page.locator('#applicationMenus [aria-label=Pinned] button');
 await expect(pinned).toHaveCount(0);
 await settings();
 await theme.selectOption('terracotta');
 await page.getByRole('button',{name:'Copper accent'}).click();
 for(const value of ['contrast','vision']){
  await theme.selectOption(value);
  await expect(page.locator('#uiAccent')).toBeDisabled();
  await expect(page.locator('#uiAccent')).toHaveValue('#a13e16');
  expect(await contrast(theme)).toBeGreaterThanOrEqual(4.5);
  await theme.focus();await page.keyboard.press('Tab');
  await expect(page.locator('#settingsRibbonMode')).toBeFocused();
  await expect(page.locator('#settingsRibbonMode')).toHaveCSS('outline-style','solid');
  await page.locator('#closeBackstage').click();
  const active=page.locator('#applicationMenus [aria-selected=true]'),disabled=page.locator('[data-menu-action="clipboard:cut"]');
  await expect(active).toHaveCSS('text-decoration-line','underline');
  await expect(disabled).toBeDisabled();
  await expect(disabled).toHaveCSS('outline-style','dashed');
  for(const el of [active,disabled])expect(await contrast(el)).toBeGreaterThanOrEqual(4.5);
  await settings();
 }
 await details.locator('summary').click();
 await choose('stats');await change('pin');
 await choose('insert:insertTOC');await change('pin');await change('up');
 await choose('find');await change('hide');
 await expect(pinned).toHaveText(['Contents','Word count']);
 await expect(page.locator('[data-menu-action=find]')).toHaveJSProperty('hidden',true);
 await expect(page.locator('#settingsPanel .preview-tools').locator('span').first()).toHaveText('Contents');
 expect(await root.evaluate(el=>el.editor.getJSON())).toEqual(content);
 await page.reload();await expect(root).toBeAttached();
 if(await home.isVisible())await page.locator('#closeBackstage').click();
 await expect(pinned).toHaveText(['Contents','Word count']);
 await pinned.last().click();await expect(page.locator('#dialogTitle')).toHaveText('Word count');
 await page.locator('#closeDialog').click();
 await root.press('ControlOrMeta+k');await page.locator('#commandQuery').fill('Find');
 await expect(page.locator('[data-command-action=find]')).toBeVisible();
 await page.locator('#closeDialog').click();await settings();
 await expect(theme).toHaveValue('vision');
 await theme.selectOption('system');await expect(page.locator('#uiAccent')).toHaveValue('#a13e16');
 await details.locator('summary').click();await change('reset');
 await expect(pinned).toHaveCount(0);
 await page.locator('#closeBackstage').click();
 await expect(page.locator('[data-menu-action=find]')).toBeVisible();
 await expect(root).toHaveText('Keep this text');
});
