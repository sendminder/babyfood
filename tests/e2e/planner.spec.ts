import { expect, test, type Page, type Locator } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const btn = (root: Page | Locator, name: string) => root.getByRole('button', { name, exact: true })
const panel = (page: Page) => page.locator('dialog[open]').last()
const nav = (page: Page, name: string) => btn(page.getByRole('navigation'), name).tap()
const board = (page: Page) => page.locator('.planner-page')
const days = (page: Page) => board(page).locator('.plan-day')
const fixed = (page: Page, date: string) => page.clock.setFixedTime(new Date(date + 'T04:30:00Z'))

async function visit(page: Page) {
  await fixed(page, '2026-10-30')
  await page.goto('/')
  await nav(page, '식단')
}
async function setup(page: Page, birth = '2026-01-31', nickname = '하루', preview?: string) {
  await visit(page)
  const form = panel(page)
  await btn(board(page), '3일 식단 짜기').tap()
  await form.getByLabel('생년월일', { exact: true }).fill(birth)
  await form.getByPlaceholder('우리 아기').fill(nickname)
  await btn(form, '네').tap()
  await btn(form, '해당 사항이 없어요').tap()
  if (preview) {
    await form.locator('.sheet-content').evaluate((node) => node.scrollTo(0, 0))
    await page.screenshot({ path: preview })
  }
  await btn(form, '재료 선택하기').tap()
  for (const food of ['쌀', '소고기', '닭고기', '브로콜리', '애호박', '당근', '단호박', '두부'])
    await btn(form.locator('.food-grid'), food).tap()
  await form.getByRole('button', { name: /^저장/ }).tap()
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  await expect(board(page).locator('.plan-overview')).toContainText(nickname)
  const toast = page.locator('.toast')
  if (await toast.count()) await btn(toast, '알림 닫기').tap()
}

test('one birth date drives daily recommendations, distinct month boundaries, single and bulk add, undo and offline rollover', async ({
  page,
  context,
}, info) => {
  await setup(page, undefined, undefined, info.outputPath('birth-settings.png'))
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  const root = board(page)
  await expect(root.locator('.plan-overview')).toContainText('생후 8개월')
  await expect(root.locator('.plan-overview')).toContainText('자동 하루 2끼')
  await expect(root.locator('.proposed-meal')).toHaveCount(8)
  await expect(days(page).nth(0).locator('.proposed-meal')).toHaveCount(2)
  await expect(days(page).nth(1).locator('.stage-change')).toContainText('생후 9개월 · 확장기 · 하루 3끼')
  await expect(root.locator('.plan-line')).toHaveCount(0)
  await page.screenshot({ path: info.outputPath('recommendations.png') })
  const offered = root.locator('.proposed-meal')
  const before = await offered.locator('strong').allTextContents()
  await btn(root, '다시 추천').tap()
  await expect.poll(() => offered.locator('strong').allTextContents()).not.toEqual(before)
  const picked = await offered.first().locator('strong').innerText()
  await offered.first().tap()
  await expect(root.locator('.plan-line')).toHaveCount(1)
  await expect(root.locator('.plan-line')).toContainText(picked)
  await btn(root, '추천 7끼 담기').tap()
  await expect(root.locator('.plan-line')).toHaveCount(8)
  await expect(offered).toHaveCount(0)
  await expect(root.locator('.plan-line').first()).toContainText(picked)
  await btn(page, '실행 취소').tap()
  await expect(root.locator('.plan-line')).toHaveCount(1)
  await expect(offered).toHaveCount(7)
  await nav(page, '오늘')
  await expect(page.locator('.home-layout .meal-card:not(.plan-line)')).toHaveCount(0)
  await context.setOffline(true)
  await fixed(page, '2026-10-31')
  await page.reload()
  await nav(page, '식단')
  await expect(root.locator('.plan-overview')).toContainText('생후 9개월')
  await expect(root.locator('.plan-overview')).toContainText('자동 하루 3끼')
  await expect(root.locator('.proposed-meal')).toHaveCount(9)
  await btn(root, '3일 식단 짜기').tap()
  await expect(panel(page)).toContainText('시작 날짜')
  await expect(panel(page).getByLabel('생년월일')).toHaveCount(0)
})

test('invalid birth dates are not saved, and a saved ineligible profile is never reopened automatically', async ({
  page,
}, info) => {
  await visit(page)
  const form = panel(page)
  await btn(board(page), '3일 식단 짜기').tap()
  const date = form.getByLabel('생년월일', { exact: true })
  await date.fill('2026-11-01')
  await expect(btn(form, '재료 선택하기')).toBeDisabled()
  await date.fill('2026-06-01')
  await expect(form.locator('.age-summary')).toContainText('생후 4개월')
  await date.blur()
  await page.screenshot({ path: info.outputPath('before-start.png') })
  await btn(form, '아직이에요').tap()
  await btn(form, '해당 사항이 없어요').tap()
  await btn(form, '재료 선택하기').tap()
  await btn(form, '저장하기').tap()
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  await page.reload()
  await nav(page, '식단')
  await expect(board(page)).toContainText('생후 4개월')
  await expect(board(page).locator('.proposed-meal')).toHaveCount(0)
  await board(page)
    .getByText(/생후 6개월로 이동/)
    .tap()
  await expect(board(page)).toContainText('생후 6개월')
  await expect(board(page)).toContainText('목 가누기')
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  await btn(board(page), '한 끼 추가').first().tap()
  await expect(form.getByLabel('메뉴 이름')).toBeVisible()
  await expect(form.getByLabel('생년월일')).toHaveCount(0)
})

test('manual count stays fixed as the baby grows and automatic count can be restored without reentering ingredients', async ({
  page,
}) => {
  await setup(page)
  const form = panel(page)
  const root = board(page)
  await btn(root, '식단 설정').tap()
  await expect(form.getByLabel('생년월일')).toHaveValue('2026-01-31')
  await btn(form, '1끼').tap()
  await form.getByLabel('지금 익숙한 질감').selectOption({ label: '부드럽게 으깬 질감' })
  await btn(form, '저장하기').tap()
  await expect(root.locator('.proposed-meal')).toHaveCount(3)
  await fixed(page, '2026-10-31')
  await page.reload()
  await expect(page.locator('.shortcuts')).toContainText('생후 9개월 · 1끼')
  await nav(page, '식단')
  await expect(root.locator('.plan-overview')).toContainText('하루 1끼 · 부드럽게 으깬 질감')
  await expect(root.locator('.proposed-meal')).toHaveCount(3)
  await btn(root, '식단 설정').tap()
  await btn(form, '자동').tap()
  await btn(form, '저장하기').tap()
  await expect(root.locator('.proposed-meal')).toHaveCount(9)
  await expect(root.locator('.plan-overview')).toContainText('자동 하루 3끼 · 부드럽게 으깬 질감')
  await nav(page, '레시피')
  await page.locator('.recipes-page').getByText('소고기 애호박죽', { exact: true }).tap()
  await btn(form, '식단에 담기').tap()
  await expect(btn(form, '세 번째 끼')).toBeVisible()
})

async function audit(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect
    .soft(violations.map((v) => [v.id, v.nodes.slice(0, 2).map((n) => [n.target, n.failureSummary])]))
    .toEqual([])
}
async function layout(page: Page) {
  const errors = await page.evaluate(() => {
    const result: string[] = []
    if (document.documentElement.scrollWidth > innerWidth) result.push('window')
    for (const el of document.querySelectorAll(
      'button, .sheet-content, .plan-day, h3, .meal-date-select, .quick-meal, .plan-overview',
    )) {
      const box = el.getBoundingClientRect()
      if (!box.width) continue
      if (
        el.scrollWidth > el.clientWidth + 2 ||
        (el.tagName === 'BUTTON' && (box.width < 43.9 || box.height < 43.9))
      )
        result.push(
          el.className + ': ' + el.textContent?.slice(0, 24) + ' ' + [el.scrollWidth, box.width, box.height],
        )
    }
    return result
  })
  expect.soft(errors).toEqual([])
}

test('a previous custom topping can be pinned and reused in two taps, with offline portions and accessible controls', async ({
  page,
  context,
}, info) => {
  await setup(page)
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  const root = board(page)
  const form = panel(page)
  const name = '소고기·브로콜리·당근 토핑'
  await audit(page)
  await nav(page, '레시피')
  await page.locator('.recipes-page').getByText(name, { exact: true }).tap()
  await btn(form, '쌀죽과 토핑 따로 조절').tap()
  await form.getByLabel('익힌 쌀죽 한 끼 (g)').fill('56')
  await form.getByLabel('익힌 소고기 한 끼 (g)').fill('15')
  await btn(form, '1회분 늘리기').tap()
  await btn(form, '식단에 담기').tap()
  await btn(form, '식단에 담기').tap()
  await expect(days(page).first().locator('.plan-line')).toHaveCount(1)
  await days(page).first().locator('.plan-line').tap()
  await btn(form, name + ' 자주 쓰는 끼니로 저장').tap()
  await expect(btn(form, name + ' 자주 쓰는 끼니에서 빼기')).toHaveAttribute('aria-pressed', 'true')
  await btn(form, '닫기').tap()
  await root.locator('.proposed-meal').first().tap()
  await expect(days(page).first().locator('.plan-line')).toHaveCount(2)
  await context.setOffline(true)
  await page.reload()
  await nav(page, '식단')
  await btn(root, '이전 끼니 다시 담기').tap()
  await expect(btn(form, '내일')).toHaveAttribute('aria-pressed', 'true')
  await expect(form.locator('.quick-entry').first()).toContainText(name)
  await expect(form.locator('.quick-entry').first()).toContainText('91 g')
  await expect(form.locator('.quick-entry').first()).toContainText('쌀죽 56')
  await page.screenshot({ path: info.outputPath('quick-menus.png') })
  await audit(page)
  for (const [w, h] of [
    [320, 568],
    [844, 390],
    [390, 844],
  ]) {
    await page.setViewportSize({ width: w, height: h })
    await layout(page)
  }
  const zoom = await page.addStyleTag({ content: ':root{font-size:200%!important}' })
  await layout(page)
  await zoom.evaluate((el) => el.parentNode?.removeChild(el))
  await form.locator('.quick-entry').first().tap()
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  await expect(days(page).nth(1).locator('.plan-line')).toContainText(name)
  await days(page).nth(1).locator('.plan-line').tap()
  await expect(form).toContainText('한 끼 준비량 · 91 g')
  await btn(form, '레시피와 분량 보기').tap()
  await expect(form.getByLabel('익힌 쌀죽 한 끼 (g)')).toHaveValue('56')
  await expect(form.getByLabel('익힌 소고기 한 끼 (g)')).toHaveValue('15')
  await expect(form.locator('.summary')).toContainText('91 g')
})

test('a handwritten meal reappears without any baby setup or copying a meal into the diary', async ({
  page,
}) => {
  await visit(page)
  const form = panel(page)
  await btn(days(page).first(), '한 끼 추가').tap()
  await form.getByLabel('메뉴 이름').fill('직접 만든 감자죽')
  await btn(form, '감자').tap()
  await btn(form, '직접 정한 메뉴 담기').tap()
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  await expect(days(page).first().locator('.plan-line')).toContainText('직접 만든 감자죽')
  await page.reload()
  await nav(page, '식단')
  await expect(days(page).first().locator('.plan-line')).toContainText('직접 만든 감자죽')
  await btn(days(page).nth(1), '한 끼 추가').tap()
  await expect(form.getByRole('heading', { name: '이전 끼니' })).toBeVisible()
  await form.locator('.quick-entry').filter({ hasText: '직접 만든 감자죽' }).tap()
  await expect(days(page).nth(1).locator('.plan-line')).toContainText('직접 만든 감자죽')
  await expect(days(page).first().locator('.plan-line')).toHaveCount(1)
  await expect(board(page).locator('.meal-card:not(.plan-line)')).toHaveCount(0)
  await btn(page, '실행 취소').tap()
  await expect(days(page).nth(1).locator('.plan-line')).toHaveCount(0)
})

test('tap several previous menus without reopening, inspect the targets, go back and save only the selected meals', async ({
  page,
  context,
}, info) => {
  await setup(page)
  const root = board(page)
  const form = panel(page)
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  // Seed one plan today and one on the following day. Both must be skipped.
  await days(page).first().locator('.proposed-meal').first().tap()
  await expect(root.locator('.plan-line')).toHaveCount(1)
  await days(page).nth(1).locator('.proposed-meal').nth(1).tap()
  await expect(root.locator('.plan-line')).toHaveCount(2)
  const baseline = await root.locator('.plan-line strong').allTextContents()
  await context.setOffline(true)
  await btn(root, '이전 끼니 다시 담기').tap()
  await btn(form, '여러 끼 연속으로 담기').tap()
  const target = form.locator('.sequence-target')
  await expect(target).toContainText('10월 30일 · 두 번째 끼')
  await expect(target).toContainText('0 / 6끼 선택')
  const first = form.locator('.quick-entry').first()
  const name = await first.locator('strong').innerText()
  await first.tap()
  await expect(target).toContainText('10월 31일 · 첫 끼')
  await expect(first.locator('strong')).toHaveText(name)
  await form.locator('.quick-entry').last().tap()
  await expect(target).toContainText('10월 31일 · 세 번째 끼')
  await form.locator('summary').tap()
  await expect(form.locator('.sequence-list li')).toHaveCount(2)
  await expect(form.locator('.sequence-list li').first()).toContainText(name)
  await page.screenshot({ path: info.outputPath('sequence.png') })
  await audit(page)
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height })
    await layout(page)
  }
  const zoom = await page.addStyleTag({ content: ':root{font-size:200%!important}' })
  await layout(page)
  await zoom.evaluate((el) => el.parentNode?.removeChild(el))
  await btn(form, '하나 빼기').tap()
  await expect(target).toContainText('10월 31일 · 첫 끼')
  await expect(root.locator('.plan-line')).toHaveCount(2)
  await btn(form, '닫기').tap()
  await expect(form).toHaveAttribute('aria-label', '한 끼 추가')
  await btn(form, '여러 끼 연속으로 담기').tap()
  await expect(target).toContainText('0 / 6끼 선택')
  await first.tap()
  await first.tap()
  await first.tap()
  await expect(target).toContainText('11월 1일 · 첫 끼')
  await btn(form, '3끼 담기').tap()
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  await expect(days(page).first().locator('.plan-line')).toHaveCount(2)
  await expect(days(page).nth(1).locator('.plan-line')).toHaveCount(3)
  await expect(days(page).nth(2).locator('.plan-line')).toHaveCount(0)
  await btn(page, '실행 취소').tap()
  await expect(root.locator('.plan-line strong')).toHaveText(baseline)
})

test('advanced planning defaults to empty slots and previews replacements only when explicitly selected', async ({
  page,
}) => {
  await setup(page)
  const root = board(page)
  const form = panel(page)
  await root.locator('.proposed-meal').first().tap()
  await expect(root.locator('.plan-line')).toHaveCount(1)
  const old = await root.locator('.plan-line strong').innerText()
  await btn(root, '3일 식단 짜기').tap()
  await expect(btn(form, '빈 끼니만')).toHaveAttribute('aria-pressed', 'true')
  await btn(form, '식단 미리보기').tap()
  await expect(form).toContainText('총 7끼')
  await expect(form).toContainText('1끼는 유지해요')
  await btn(form, '조건 변경').tap()
  await btn(form, '기존 메뉴도 교체').tap()
  await btn(form, '식단 미리보기').tap()
  await expect(form).toContainText('총 8끼')
  await expect(form).toContainText('기존 ' + old + ' 교체')
  await btn(form, '조건 변경').tap()
  await btn(form, '빈 끼니만').tap()
  await btn(form, '식단 미리보기').tap()
  await btn(form, '식단 적용').tap()
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  await expect(root.locator('.plan-line')).toHaveCount(8)
  await expect(root.locator('.plan-line strong').first()).toHaveText(old)
})

test('the first eligible day appears without an early suggestion, and a resumed tab updates on a birthday', async ({
  page,
}) => {
  await setup(page, '2026-05-01')
  const root = board(page)
  const heading = root.locator('.plan-overview')
  await expect(heading).toContainText('생후 5개월')
  await expect(heading).toContainText('생후 6개월이 되는 11월 1일부터')
  await expect(days(page).first().locator('.proposed-meal')).toHaveCount(0)
  await expect(days(page).nth(1).locator('.proposed-meal')).toHaveCount(0)
  await expect(days(page).nth(2).locator('.proposed-meal')).toHaveCount(1)
  const resume = async (date: string) => {
    await fixed(page, date)
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await expect(page.locator('dialog[open]')).toHaveCount(0)
  }
  await resume('2026-11-01')
  await expect(heading).toContainText('자동 하루 1끼')
  await expect(root.locator('.proposed-meal')).toHaveCount(3)
  await resume('2027-04-30')
  await expect(heading).toContainText('생후 11개월')
  await expect(root.locator('.proposed-meal')).toHaveCount(3)
  await resume('2027-05-01')
  await expect(heading).toContainText('생후 12개월')
  await expect(root.locator('.proposed-meal')).toHaveCount(0)
  await expect(btn(root, '한 끼 추가').first()).toBeEnabled()
})
test('manual age settings persist until changed and can adopt a birth date without losing preferences', async ({
  page,
}) => {
  await visit(page)
  const root = board(page)
  const form = panel(page)
  await btn(root, '식단 설정').tap()
  await btn(form, '월령만 선택').tap()
  await btn(form, '7~8개월').tap()
  await btn(form, '네').tap()
  await btn(form, '해당 사항이 없어요').tap()
  await btn(form, '2끼').tap()
  await btn(form, '재료 선택하기').tap()
  for (const food of ['쌀', '소고기', '애호박']) await btn(form.locator('.food-grid'), food).tap()
  await btn(form, '저장하기').tap()
  await expect(root.locator('.proposed-meal')).toHaveCount(6)
  await fixed(page, '2027-02-28')
  await page.reload()
  await nav(page, '식단')
  await expect(root.locator('.plan-overview')).toContainText('7~8개월')
  await expect(root.locator('.proposed-meal')).toHaveCount(6)
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  await btn(root, '식단 설정').tap()
  await btn(form, '생년월일로 자동 계산').tap()
  await form.getByLabel('생년월일', { exact: true }).fill('2026-04-30')
  await expect(form.locator('.age-summary')).toContainText('생후 10개월')
  await expect(btn(form, '2끼')).toHaveAttribute('aria-pressed', 'true')
  await btn(form, '자동').tap()
  await btn(form, '저장하기').tap()
  await expect(root.locator('.proposed-meal')).toHaveCount(9)
  await expect(root.locator('.plan-overview')).toContainText('생후 10개월')
})
test('search finds a reusable meal beyond the first three and offers the next free day after a full board', async ({
  page,
}) => {
  await setup(page)
  const root = board(page)
  const form = panel(page)
  await btn(root, '추천 8끼 담기').tap()
  await expect(root.locator('.plan-line')).toHaveCount(8)
  await btn(root, '이전 끼니 다시 담기').tap()
  await expect(form.getByLabel('먹을 날짜')).toHaveValue('2026-11-02')
  await expect(form.locator('.quick-entry')).toHaveCount(3)
  await form.getByRole('button', { name: /^전체 \d+개/ }).tap()
  const more = form.locator('.quick-entry').nth(3)
  const name = await more.locator('strong').innerText()
  const query = form.getByRole('searchbox')
  await query.fill('복숭아가 없어요')
  await expect(form).toContainText('일치하는 끼니가 없어요')
  await query.fill(name.replace(/\s/g, ''))
  await form.locator('.quick-entry').first().tap()
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  await expect(days(page).first().locator('.day-heading')).toContainText('11월 2일')
  await expect(days(page).first().locator('.plan-line')).toContainText(name)
})
