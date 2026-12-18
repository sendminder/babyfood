import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ageBand, ageOn, monthsOn } from '../src/data/age'
import { addDays, shiftMonth, today } from '../src/data/dates'
import { initialProfile, profileSchema, type Diary, type Profile } from '../src/data/model'
import { buildDraft, checkPlan, eligibleNew, entry, eligibility } from '../src/data/planner'
import { recipes } from '../src/data/food'
import { upcomingSlots } from '../src/data/shortcuts'

const p: Profile = {
  ...initialProfile,
  birthDate: '2024-01-31',
  checked: '2024-07-31',
  autoCount: true,
  age: '모름',
  ready: 'yes',
  risk: 'none',
  known: ['쌀', '애호박', '소고기', '브로콜리', '닭고기', '당근', '두부'],
}
function diary(profile = p): Diary {
  return { profile, meals: [], plans: [], observations: [] }
}
test('age is based on the local monthly anniversary, clamped to the last day, with no day drift', () => {
  assert.equal(monthsOn('2024-01-31', '2024-02-28'), 0)
  assert.equal(monthsOn('2024-01-31', '2024-02-29'), 1)
  assert.equal(monthsOn('2024-01-31', '2024-03-30'), 1)
  assert.equal(monthsOn('2024-01-31', '2024-03-31'), 2)
  assert.equal(monthsOn('2024-02-29', '2025-02-28'), 12)
  assert.equal(monthsOn('2025-01-01', '2024-12-31'), undefined)
  assert.equal(monthsOn('2026-02-30', '2026-12-31'), undefined)
  assert.equal(ageBand(undefined), '모름')
  for (const birth of ['2024-02-29', '2023-01-31', '2024-08-30', '2025-03-10', '2025-12-31']) {
    for (let n = 1; n <= 25; n++) {
      const anniversary = shiftMonth(birth, n)
      assert.equal(monthsOn(birth, anniversary), n)
      assert.equal(monthsOn(birth, addDays(anniversary, -1)), n - 1)
    }
  }
})
test('saved birth date overrides stale age bands while manual age and meal counts remain supported', () => {
  assert.equal(ageOn({ ...p, age: '12개월 이상' }, '2024-08-30').label, '생후 6개월')
  assert.equal(ageOn(p, '2024-08-31').stage, '적응기')
  assert.equal(ageOn(p, '2024-10-31').count, 3)
  assert.equal(ageOn({ ...p, autoCount: false, count: 2 }, '2024-10-31').count, 2)
  assert.equal(ageOn({ ...p, birthDate: undefined, age: '7~8개월', count: 1 }, '2025-12-31').count, 1)
  assert.ok(profileSchema.safeParse(p).success)
  assert.ok(!profileSchema.safeParse({ ...p, birthDate: addDays(today(), 1) }).success)
  assert.ok(!profileSchema.safeParse({ ...p, birthDate: '2026-02-29' }).success)
})
test('each day of the same draft uses its own age, including the first eligible day and first birthday', () => {
  const d = diary()
  for (const [start, counts] of [
    ['2024-07-30', [0, 1, 1]],
    ['2024-08-30', [1, 2, 2]],
    ['2024-10-30', [2, 3, 3]],
    ['2025-01-30', [3, 0, 0]],
  ] as const) {
    const result = buildDraft(d, start)
    assert.equal(result.problem, '')
    assert.deepEqual(
      [0, 1, 2].map((i) => result.plans.filter((p) => p.date === addDays(start, i)).length),
      counts,
    )
    for (const plan of result.plans) assert.equal(checkPlan(plan, d), '')
  }
  assert.ok(eligibility(p, '2024-07-30'))
  assert.ok(checkPlan(entry('2025-01-31', 0, recipes[0]), d))
  assert.deepEqual(eligibleNew(d, undefined, '2024-12-01', '2025-01-31'), [])
  const manual = diary({ ...p, autoCount: false, count: 1 })
  assert.equal(buildDraft(manual, '2024-10-30').plans.length, 3)
  for (const profile of [
    { ...p, ready: 'no' as const },
    { ...p, risk: 'individual' as const },
    { ...p, uncertainReaction: true },
  ])
    assert.equal(buildDraft(diary(profile), '2024-09-01').plans.length, 0)
})
test('one-tap suggestions leave all existing plans intact, including previously selected unlocked recipes', () => {
  const start = '2024-09-01'
  const d = diary()
  const saved = { ...entry(start, 0, recipes[0]), unitGrams: 94 }
  d.plans = [saved]
  const draft = buildDraft(d, start, undefined, 0, [], false, 'empty')
  assert.equal(draft.plans.length, 5)
  assert.ok(!draft.plans.some((p) => p.id === saved.id || p.first))
  assert.equal(d.plans[0].unitGrams, 94)
  assert.notEqual(draft.plans[0].recipeId, saved.recipeId)
})

test('consecutive menus progress from the chosen empty slot, with independent daily counts and a fixed horizon', () => {
  const d = diary()
  const start = '2024-10-30'
  d.plans.push(entry('2024-10-31', 1, recipes[0]))
  assert.deepEqual(upcomingSlots(d, start, 1), [
    { day: start, slot: 1 },
    { day: '2024-10-31', slot: 0 },
    { day: '2024-10-31', slot: 2 },
    { day: '2024-11-01', slot: 0 },
    { day: '2024-11-01', slot: 1 },
    { day: '2024-11-01', slot: 2 },
  ])
  assert.deepEqual(upcomingSlots(d, start, 2), [])
  assert.deepEqual(upcomingSlots(d, '2024-10-31', 1), [])
  assert.equal(upcomingSlots(d, '2025-01-30', 0).length, 3)
  assert.deepEqual(upcomingSlots(d, '2025-01-31', 0), [])
  assert.deepEqual(upcomingSlots(d, '2024-07-30', 0), [])
  assert.equal(upcomingSlots(diary({ ...p, autoCount: false, count: 1 }), start, 0).length, 3)
})

test('the same familiar foods can yield a simpler start and more variety later, even with a fixed meal count', () => {
  const d = diary({ ...p, autoCount: false, count: 2 })
  const early = buildDraft(d, '2024-07-31')
  const later = buildDraft(d, '2024-10-31')
  assert.equal(early.plans.length, 6)
  assert.equal(later.plans.length, 6)
  const firstDayFoods = (draft: typeof early) =>
    new Set(draft.plans.slice(0, 2).flatMap((meal) => meal.foods))
  assert.ok(early.plans.slice(0, 2).every((meal) => meal.foods.length <= 2))
  assert.ok(firstDayFoods(later).size > firstDayFoods(early).size)
  for (const menu of [...early.plans, ...later.plans]) {
    assert.ok(menu.foods.every((food) => p.known.includes(food)))
    assert.equal(menu.first, undefined)
  }
  assert.equal(d.profile.count, 2)
  assert.equal(d.profile.texture, p.texture)
  assert.equal(d.plans.length, 0)
})
