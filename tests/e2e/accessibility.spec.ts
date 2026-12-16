import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

async function audit(page: Page, which: string) {
  await page.evaluate(() => document.fonts.ready)
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  const summary = violations.map((v) => ({
    id: v.id,
    impact: v.impact,
    nodes: v.nodes.slice(0, 3).map((n) => [n.target, n.failureSummary]),
  }))
  expect.soft(summary, which).toEqual([])
}
test('mobile accessibility for tabs, diary entry, profile and emergency information', async ({ page }) => {
  test.setTimeout(60_000)
  await page.goto('/')
  await page.locator('.journal-hero').waitFor()
  await audit(page, 'home')
  await page.getByRole('button', { name: '한 끼 기록하기' }).click()
  await audit(page, 'editor')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  for (const name of ['달력', '레시피', '식단']) {
    await page.getByRole('navigation').getByText(name, { exact: true }).click()
    await audit(page, name)
  }
  await page.getByRole('button', { name: '3일 식단 짜기' }).click()
  await audit(page, 'profile')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('button', { name: '응급 안내', exact: true }).click()
  await audit(page, 'emergency')
})

test('topping quantities and MYA setup remain accessible', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('navigation').getByText('레시피', { exact: true }).click()
  await page.getByRole('button', { name: '토핑 이유식', exact: true }).click()
  await page.locator('.recipes-page').getByText('소고기·애호박 토핑', { exact: true }).click()
  const panel = page.locator('dialog[open]').last()
  await panel.getByRole('button', { name: '마이쿠커', exact: true }).click()
  await panel.getByRole('button', { name: '쌀죽과 토핑 따로 조절' }).click()
  await panel.getByRole('button', { name: '토핑 큐브로 환산' }).click()
  await panel.getByRole('checkbox', { name: '재료마다 다른 큐브 무게 사용' }).check()
  await audit(page, 'topping recipe')
  await panel.getByRole('button', { name: '기기 안내와 소분 계산' }).click()
  await panel.getByRole('button', { name: '내 기기의 조리 메모' }).click()
  await audit(page, 'MYA setup')
  await panel.getByRole('button', { name: '닫기', exact: true }).click()
  await panel.getByRole('button', { name: '한 단계씩 조리하기' }).click()
  await audit(page, 'ingredients before cooking')
  await panel.getByRole('button', { name: '조리 시작' }).click()
  await expect(panel.locator('.cook-stage h3')).toHaveText('마이쿠커 준비')
  await audit(page, 'MYA step')
})
