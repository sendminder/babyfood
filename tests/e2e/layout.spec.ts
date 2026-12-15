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
    for(const name of ['달력','식단','레시피','오늘']){
      await page.getByRole('navigation').getByText(name,{exact:true}).click()
      await checkPage(page,name+width)
      if(width===390 && name!=='오늘')await page.screenshot({path:info.outputPath(name+'.png'),fullPage:true})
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
