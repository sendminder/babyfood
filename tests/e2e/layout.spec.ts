import { test, expect, type Page } from '@playwright/test'

async function checkPage(page:Page, name:string) {
  await page.evaluate(()=>document.fonts.ready)
  const sizes=await page.evaluate(()=>({
    viewport:innerWidth, root:document.documentElement.scrollWidth,
    overflow:[...document.querySelectorAll('button, .sheet-content, .meal-card, label, h2, body')].filter(el=>
      el.getBoundingClientRect().width>0 && el.scrollWidth>el.clientWidth+2
    ).map(el=>[el.tagName,el.className,el.textContent?.slice(0,30),el.clientWidth,el.scrollWidth])
  }))
  expect(sizes.root,name).toBeLessThanOrEqual(sizes.viewport)
  expect(sizes.overflow, name).toEqual([])
}
test('small phone to desktop',async({page}, info)=>{
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto('/')
  await expect(page.getByRole('button',{name:'한 끼 기록하기'})).toBeVisible()
  for(const [width,height] of [[390,844],[320,568],[360,760],[375,667],[412,915],[430,932],[768,1024],[844,390],[1024,768],[1440,900]]) {
    await page.setViewportSize({width,height})
    await checkPage(page,'home '+width)
    if([390,320,1440,844].includes(width)) await page.screenshot({path:info.outputPath('home-'+width+'.png'),fullPage:true})
    if(width===390) await page.screenshot({path:info.outputPath('today.png')})
    for(const name of ['달력','식단','레시피','오늘']){
      await page.getByRole('navigation').getByText(name,{exact:true}).click()
      await checkPage(page,name+width)
      if(width===390 && name!=='오늘')await page.screenshot({path:info.outputPath(name+'.png')})
    }
    await page.getByRole('button',{name:'한 끼 기록하기'}).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await checkPage(page,'editor '+width)
    if(width===390||width===320) await page.screenshot({path:info.outputPath('record-'+width+'.png')})
    await page.getByRole('button',{name:'닫기',exact:true}).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
  expect(errors).toEqual([])
})
test('primary tap targets, text zoom and reduced height editor',async({page},info)=>{
  await page.setViewportSize({width:320,height:568})
  await page.goto('/')
  await page.locator('.journal-hero').waitFor()
  const smallTargets=async()=>page.evaluate(()=>[...document.querySelectorAll('button, a.primary, .photo-button')].filter(el=>{
    const box=el.getBoundingClientRect()
    return box.width>0 && (box.width<43.9||box.height<43.9)
  }).map(el=>[el.className,el.textContent?.slice(0,35),el.getBoundingClientRect().width,el.getBoundingClientRect().height]))
  for(const name of ['달력','식단','레시피','오늘']){
    await page.getByRole('navigation').getByText(name,{exact:true}).click()
    expect.soft(await smallTargets(),name+' targets').toEqual([])
  }
  await page.getByRole('button',{name:'한 끼 기록하기'}).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  expect.soft(await smallTargets(),'editor targets').toEqual([])
  const input=page.getByPlaceholder('예) 소고기 애호박죽')
  await input.fill('따뜻한 쌀죽')
  await page.setViewportSize({width:320,height:285})
  await expect(page.getByRole('button',{name:'기록하기',exact:true})).toBeInViewport({ratio:0.99})
  await expect(input).toBeInViewport()
  await page.screenshot({path:info.outputPath('short-editor.png')})
  await input.blur()
  await page.setViewportSize({width:390,height:844})
  await page.addStyleTag({content:':root {font-size: 200% !important;}'})
  await page.screenshot({path:info.outputPath('zoom-editor.png')})
  await checkPage(page,'200% editor')
  await page.getByRole('button',{name:'닫기',exact:true}).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  for(const name of ['오늘','달력','식단','레시피']){
    await page.getByRole('navigation').getByText(name,{exact:true}).click()
    await page.screenshot({path:info.outputPath('zoom-'+name+'.png')})
    await checkPage(page,'200% '+name)
  }
})
