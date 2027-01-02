import {test,expect} from '@playwright/test';

async function contrast(locator,property="color"){
 return locator.evaluate((el,key)=>{
  const luminance=rgb=>rgb.match(/\d+/g).slice(0,3).reduce((sum,v,i)=>{
   const x=v/255;
   return sum+[.2126,.7152,.0722][i]*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
  },0);
  let parent=el;
  while(parent&&getComputedStyle(parent).backgroundColor==='rgba(0, 0, 0, 0)')parent=parent.parentElement;
  const a=luminance(getComputedStyle(el)[key]),b=luminance(getComputedStyle(parent).backgroundColor);
  return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
 },property);
}

test('File Appearance keeps personal commands and accessible themes separate from writing',async({page,browserName})=>{
 await page.goto('./');
 const root=page.locator('#document-content'),file=page.locator('#backstageToggle'),home=page.locator('#workspaceHome');
 await expect(root).toBeAttached();
 if(await page.locator('#firstVisit').isVisible())await page.locator('[data-skip]').click();
 if(await home.isVisible())await page.locator('#closeBackstage').click();
 await root.fill('Keep this text');
 const paper=()=>root.evaluate(el=>[getComputedStyle(el).color,getComputedStyle(el.closest('#page')).backgroundColor]);
 const original=await paper();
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
 const bright=['sunrise','lagoon','orchid','guava','sky','spring'];
 const palettes=new Set();
 await expect(theme.locator('optgroup[label="Bright"] option')).toHaveCount(3);
 for(const group of ['High Contrast','Color-vision friendly'])await expect(theme.locator('optgroup[label="'+group+'"] option')).toHaveCount(6);
 for(const value of [...bright,'inkPaper','lemonInk','iceNavy','visionNight','plumNight','aquaDay','paperInk','nightIce','contrast','plumSand','aquaCopper','vision']){
  await theme.selectOption(value);
  await expect(page.locator('#uiAccent')).toBeEnabled({enabled:bright.includes(value)});
  const preview=page.locator('#settingsPanel .preview-chrome');
  expect(await contrast(preview)).toBeGreaterThanOrEqual(4.5);
  palettes.add(await preview.evaluate(el=>[el,el.parentElement.querySelector('.preview-desk')].map(node=>getComputedStyle(node).backgroundColor).join(' ')));
  expect(await page.locator('#settingsPanel').evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  await expect(page.locator('#uiAccent')).toHaveValue('#a13e16');
  expect(await contrast(theme)).toBeGreaterThanOrEqual(4.5);
  await theme.focus();await page.keyboard.press('Tab');
  await expect(page.locator('#settingsRibbonMode')).toBeFocused();
  await expect(page.locator('#settingsRibbonMode')).toHaveCSS('outline-style','solid');
  expect(await contrast(page.locator('#settingsRibbonMode'),'outlineColor')).toBeGreaterThanOrEqual(3);
  await page.locator('#closeBackstage').click();
  expect(await paper()).toEqual(original);
  if(browserName==='chromium'&&['sunrise','nightIce','plumSand'].includes(value)){
   await page.emulateMedia({media:'print'});
   expect(await paper()).toEqual(original);
   await page.emulateMedia({media:'screen'});
  }
  const active=page.locator('#applicationMenus [aria-selected=true]'),disabled=page.locator('[data-menu-action="clipboard:cut"]');
  await expect(active).toHaveCSS('text-decoration-line','underline');
  await expect(disabled).toBeDisabled();
  await expect(disabled).toHaveCSS('outline-style','dashed');
  for(const el of [active,disabled])expect(await contrast(el)).toBeGreaterThanOrEqual(4.5);
  await settings();
 }
 expect(palettes.size).toBe(18);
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
 const main=page.getByLabel('Main color',{exact:true}),accent=page.getByLabel('Accent color',{exact:true});
 const setColor=(picker,color)=>picker.evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input'))},color);
 await setColor(main,'#ffff00');
 await expect(theme).toHaveValue('customLight');
 await expect(accent).toHaveValue('#a13e16');
 for(const [base,highlight] of [['#ffffff','#ffffff'],['#000000','#010101'],['#ff00ff','#00ff00'],['#1358cc','#1358cc']]){
  await setColor(main,base);await setColor(accent,highlight);
  for(const mode of ['customLight','customDark']){
   await theme.selectOption(mode);
   await expect(main).toHaveValue(base);await expect(accent).toHaveValue(highlight);
   const badge=page.locator('#settingsPanel .preview-mode');
   expect(await contrast(badge)).toBeGreaterThanOrEqual(4.5);
   expect(await contrast(page.locator('#settingsPanel .preview-chrome'))).toBeGreaterThanOrEqual(4.5);
   await expect(badge).toHaveCSS('background-color','rgb('+highlight.slice(1).match(/../g).map(v=>parseInt(v,16)).join(', ')+')');
  }
 }
 await page.reload();await expect(root).toBeAttached();await settings();
 await expect(theme).toHaveValue('customDark');
 await expect(main).toHaveValue('#1358cc');await expect(accent).toHaveValue('#1358cc');
 await page.locator('[data-reset-base]').click();await expect(main).toHaveValue('#3986ed');
 await expect(accent).toHaveValue('#1358cc');
 await page.locator('[data-reset-accent]').click();await expect(accent).toHaveValue('#286453');
 await theme.selectOption('system');
 await details.locator('summary').click();await change('reset');
 await expect(pinned).toHaveCount(0);
 await page.locator('#closeBackstage').click();
 await expect(page.locator('[data-menu-action=find]')).toBeVisible();
 await expect(root).toHaveText('Keep this text');
});

test('Connect keeps its label and direct fallback readable across themes',async({page,isMobile})=>{
 await page.addInitScript(()=>Object.defineProperty(navigator,'locks',{value:undefined}));
 await page.goto('./');
 const doc=page.locator('#document-content'),home=page.locator('#workspaceHome');
 await expect(doc).toBeAttached();
 if(await page.locator('#firstVisit').isVisible())await page.locator('[data-skip]').click();
 if(await home.isVisible())await page.locator('#closeBackstage').click();
 await doc.fill('Local manuscript');
 await page.locator('#backstageToggle').click();
 await page.locator('[data-home-page=Settings]').click();
 const trigger=home.getByRole('button',{name:'Connect to Server'});
 const dialog=page.getByRole('dialog',{name:'Forge Server connection'});
 const connect=dialog.getByRole('button',{name:'Connect',exact:true});
 for(const [theme,base,accent] of [['white'],['dark'],['contrast'],['vision'],['customLight','#ffffff','#ffffff'],['customDark','#000000','#000000'],['customDark','#ff00ff','#00ff00']]){
  if(base)for(const [name,value] of [['Main color',base],['Accent color',accent]]){
   await page.getByLabel(name,{exact:true}).evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input'))},value);
  }
  await page.locator('#uiTheme').selectOption(theme);
  await trigger.click();
  const input=dialog.getByLabel('Server HTTPS address');
  await expect(input).toBeFocused();
  await input.fill('https://server.test');
  await input.press('Tab');await expect(connect).toBeFocused();
  const normal=await contrast(connect);
  const fill=await connect.evaluate(el=>getComputedStyle(el).backgroundColor);
  if(isMobile)await connect.tap();else{await connect.hover();await connect.click()}
  const link=dialog.getByRole('link');
  await expect(link).toHaveAttribute('href','https://server.test');
  await expect(dialog.locator('iframe')).toHaveCount(0);
  await expect(connect).toHaveCSS("background-color",fill);
  for(const ratio of [normal,await contrast(connect),await contrast(link)])expect(ratio,theme).toBeGreaterThanOrEqual(4.5);
  await link.focus();await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
 }
 await page.locator('#closeBackstage').click();
 await expect(doc).toHaveText('Local manuscript');
});
