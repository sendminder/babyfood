import { expect, test } from '@playwright/test'
import { recipes, toppingRecipes } from '../../src/data/food'
import { addDays } from '../../src/data/dates'
import { entry } from '../../src/data/planner'
import type { Meal, Observation } from '../../src/data/model'

test('a six-month diary can be browsed, searched by symptom and paged without loading every card', async ({
  page,
}, info) => {
  const date = '2026-12-16'
  await page.clock.setFixedTime(new Date(date + 'T10:30:00Z'))
  await page.goto('/')
  await page.locator('.journal-hero').waitFor()
  // Isolated synthetic history. No fixtures are included in the shipped app.
  const meals: Meal[] = Array.from({ length: 360 }, (_, i) => {
    const r = i % 2 === 0 ? toppingRecipes[Math.floor(i / 2) % 12] : recipes[Math.floor(i / 2) % 12]
    return {
      id: 'sample-' + i,
      date: addDays(date, -Math.floor(i / 2)),
      time: i % 2 ? '09:10' : '13:30',
      recipeId: r.id,
      name: r.name,
      foods: r.foods,
      eaten: r.foods,
      unsure: [],
      amount: i % 3 ? '다 먹음' : '반쯤',
      memo:
        i === 0
          ? '브로콜리를 한 입 더 먹었어요.'
          : i === 1
            ? '오늘도 기분 좋게 시작!'
            : i === 351
              ? '처음으로 숟가락을 잡았어요'
              : '',
      createdAt: 10000 - i,
    }
  })
  const observed = meals[307]
  const observation: Observation = {
    id: 'sample-o',
    mealId: observed.id,
    date: observed.date,
    time: '10:00',
    status: '이상 반응 의심',
    symptoms: ['피부 발진'],
    suspects: [],
    memo: '진료용 가상 기록',
  }
  const plans = [1, 2, 3].map((days) => entry(addDays(date, days), 0, toppingRecipes[days]))
  await page.evaluate(
    ({ meals, observation, plans }) =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('hanip-calendar')
        request.onerror = () => reject(request.error)
        request.onsuccess = () => {
          const db = request.result
          const tx = db.transaction(['meals', 'observations', 'plans'], 'readwrite')
          for (const row of meals) tx.objectStore('meals').add(row)
          for (const plan of plans) tx.objectStore('plans').add(plan)
          tx.objectStore('observations').add(observation)
          tx.oncomplete = () => {
            db.close()
            resolve()
          }
          tx.onabort = () => reject(tx.error)
        }
      }),
    { meals, observation, plans },
  )
  await page.reload()
  await page.getByRole('navigation').getByText('달력', { exact: true }).tap()
  await expect(page.locator('.day-panel .meal-card')).toHaveCount(2)
  await expect(page.locator('.month-grid .ingredient-art')).toHaveCount(16)
  await expect(page.locator('.month-grid .dish-art')).toHaveCount(3)
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: info.outputPath('calendar.png') })
  await page.getByRole('button', { name: '이전 달', exact: true }).tap()
  await expect(page.locator('.month-grid .ingredient-art')).toHaveCount(30)
  await page.getByRole('button', { name: '식사와 반응 기록 모아보기', exact: true }).tap()
  const panel = page.getByRole('dialog').last()
  const cards = panel.locator('.history-item')
  await expect(panel.getByText('360건')).toBeVisible()
  await expect(cards).toHaveCount(20)
  await panel.getByRole('button', { name: '이전 기록 더 보기' }).tap()
  await expect(cards).toHaveCount(40)
  const search = panel.getByRole('searchbox', { name: '기록 검색' })
  await search.fill('숟가락')
  await expect(cards).toHaveCount(1)
  await expect(cards).toContainText(meals[351].date)
  await search.fill('피부발진')
  await expect(cards).toHaveCount(1)
  await expect(cards).toContainText('진료용 가상 기록')
  await search.fill('')
  await expect(cards).toHaveCount(20)
  await panel.getByRole('button', { name: '반응 기록만' }).tap()
  await expect(cards).toHaveCount(1)
  await cards.getByRole('button').tap()
  await expect(panel.locator('.observation')).toContainText('피부 발진')
})
