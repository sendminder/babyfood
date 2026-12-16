import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

async function audit(page:Page,which:string){
  await page.evaluate(()=>document.fonts.ready)
  const {violations}=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze()
  const summary=violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])}))
  expect.soft(summary,which).toEqual([])
}
test('mobile accessibility for tabs, diary entry, profile and emergency information',async({page})=>{
  test.setTimeout(60_000)
  await page.goto('/')
  await page.locator('.journal-hero').waitFor()
  await audit(page,'home')
  await page.getByRole('button',{name:'한 끼 기록하기'}).click()
  await audit(page,'editor')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  for(const name of ['달력','레시피','식단']) {
    await page.getByRole('navigation').getByText(name,{exact:true}).click()
    await audit(page,name)
  }
  await page.getByRole('button',{name:'3일 식단 짜기'}).click()
  await audit(page,'profile')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('button',{name:'응급 안내',exact:true}).click()
  await audit(page,'emergency')
})
