import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addDays, monthGrid, shiftMonth, weekOf } from '../src/data/dates'
import { conflicts, expandedFoods, portions, recipes, ingredientNames } from '../src/data/food'
import {
  allergenHistory,
  buildDraft,
  eligibleNew,
  dishProblem,
  firstMeals,
  checkPlan,
  entry,
  otherChoices,
  pendingFoods,
  heldFoods,
  releaseHolds,
  manualEntry,
} from '../src/data/planner'
import {
  initialProfile,
  exactAmount,
  mealSchema,
  type Diary,
  type Meal,
  type Profile,
} from '../src/data/model'

const day = '2026-12-14'
function sample(overrides: Partial<Profile> = {}): Diary {
  return {
    profile: {
      ...initialProfile,
      checked: day,
      age: '7~8개월',
      ready: 'yes',
      risk: 'none',
      count: 2,
      known: ['쌀', '소고기', '애호박', '단호박', '닭고기', '브로콜리'],
      ...overrides,
    },
    meals: [],
    observations: [],
    plans: [],
  }
}
const carrot: Meal = {
  id: 'a',
  name: '당근죽',
  date: day,
  time: '08:30',
  createdAt: 0,
  foods: ['쌀', '당근'],
  eaten: ['쌀', '당근'],
  unsure: [],
  amount: '반쯤',
  memo: '',
}
test('three days, one new ingredient once, all other meals familiar and iron considered', () => {
  const d = sample(),
    draft = buildDraft(d, day, '당근')
  assert.equal(draft.plans.length, 6)
  assert.equal(draft.plans.filter((p) => p.foods.includes('당근')).length, 1)
  assert.equal(draft.plans[0].first, '당근')
  for (const date of [day, addDays(day, 1), addDays(day, 2)]) {
    assert.ok(draft.plans.some((p) => p.date === date && p.foods.includes('소고기')))
  }
  assert.deepEqual(buildDraft(d, day, '당근'), draft)
})
test('starting with no previous foods only allows one single-ingredient draft', () => {
  const d = sample({ known: [] })
  assert.deepEqual(buildDraft(d, day).plans, [])
  const draft = buildDraft(d, day, '쌀')
  assert.equal(draft.plans.length, 1)
  assert.deepEqual(draft.plans[0].foods, ['쌀'])
  assert.equal(draft.missing, 5)
  assert.ok(!eligibleNew(d).includes('달걀'))
})
test('declined, unknown and planned foods never count as having been eaten', () => {
  const d = sample()
  d.plans = [entry(day, 0, recipes[3], '당근')]
  assert.equal(firstMeals(d.meals).size, 0)
  d.meals = [{ ...carrot, amount: '안 먹음', eaten: [], planId: d.plans[0].id }]
  assert.equal(firstMeals(d.meals).size, 0)
  d.meals = [{ ...carrot, eaten: ['쌀'], unsure: ['당근'] }]
  assert.ok(!firstMeals(d.meals).has('당근'))
  assert.deepEqual(pendingFoods(d), ['당근'])
  assert.deepEqual(eligibleNew(d), [])
  assert.equal(mealSchema.safeParse({ ...carrot, amount: '안 먹음' }).success, false)
})
test('only earliest confirmed meal is a first, including after a date correction', () => {
  const next = { ...carrot, id: 'b', date: addDays(day, 1) }
  assert.equal(firstMeals([next, carrot]).get('당근')?.id, 'a')
  assert.equal(firstMeals([next, { ...carrot, date: addDays(day, 3) }]).get('당근')?.id, 'b')
})
test('allergen notes distinguish a linked source, an unconfirmed taste and an ingredient in a title', () => {
  const d = sample({ known: ['쌀'], held: ['두부'] })
  d.meals = [
    { ...carrot, name: '우유와 달걀', foods: ['두부', '달걀', '대구'], eaten: ['두부'], unsure: ['달걀'] },
  ]
  const row = (food: string) => allergenHistory(d).find((x) => x.name === food)!
  assert.equal(row('대두').status, '상담 전 보류')
  assert.equal(row('대두').food, '두부')
  assert.equal(row('달걀').status, '섭취 미확인')
  assert.equal(row('생선').meal, undefined)
  assert.equal(row('우유').status, '섭취 기록 없음')
})
test('age, readiness, missing details, referral and unknown reactions stop drafts', () => {
  for (const flag of [
    { age: '6개월 미만' },
    { age: '12개월 이상' },
    { ready: 'unsure' },
    { ready: 'no' },
    { risk: 'consult' },
    { risk: 'unknown' },
    { risk: 'individual' },
    { checked: '' },
    { uncertainReaction: true },
  ] as Partial<Profile>[]) {
    const d = sample(flag)
    assert.ok(buildDraft(d, day).problem)
    assert.equal(buildDraft(d, day).plans.length, 0)
    assert.equal(eligibleNew(d).length, 0)
  }
})
test('aliases, dairy, soy, egg, fish and unknown catalogue references', () => {
  assert.deepEqual(conflicts(['치즈', '요거트'], ['우유']), ['우유'])
  assert.deepEqual(conflicts(['두부'], ['콩']), ['대두'])
  assert.deepEqual(conflicts(['대구'], ['생선']), ['생선'])
  assert.deepEqual(conflicts(['계란'], ['달걀']), ['달걀'])
  assert.deepEqual(conflicts(['계란 노른자'], ['달걀']), ['달걀'])
  assert.deepEqual(conflicts(['달걀'], ['계란 흰자']), ['달걀흰자'])
  assert.deepEqual(conflicts(['연두부'], ['대두']), ['대두'])
  assert.deepEqual(conflicts(['대구 살'], ['생선']), ['생선'])
  assert.ok(expandedFoods(['벌꿀']).includes('꿀'))
  const d = sample({ blocked: ['쇠고기'] })
  assert.ok(dishProblem(recipes[0], d.profile))
  assert.ok(dishProblem({ ...recipes[0], id: 'not-in-catalogue' }, d.profile))
  assert.ok(dishProblem({ ...recipes[0], foods: ['쌀'] }, d.profile))
  assert.ok(checkPlan({ ...entry(day, 0, recipes[0]), foods: ['쌀'] }, d))
})
test('one familiar rice base can be paired with exactly one chosen food, respecting derived exclusions', () => {
  const d = sample({ known: ['쌀'] })
  for (const ingredient of ['달걀', '두부', '대구', '소고기', '닭고기']) {
    const draft = buildDraft(d, day, ingredient)
    assert.equal(draft.problem, '')
    assert.deepEqual(draft.plans[0].foods, ['쌀', ingredient])
    assert.equal(draft.plans[0].first, ingredient)
    assert.ok(draft.plans.slice(1).every((p) => p.foods.length === 1 && p.foods[0] === '쌀'))
  }
  d.profile.blocked = ['대두', '생선', '달걀']
  for (const ingredient of ['두부', '대구', '달걀']) assert.ok(buildDraft(d, day, ingredient).problem)
})
test('blocking after planning invalidates even a locked meal and replacement list', () => {
  const d = sample()
  const plan = { ...entry(day, 0, recipes[0]), locked: true }
  d.plans = [plan]
  d.profile.held = ['소고기']
  assert.ok(checkPlan(plan, d))
  const draft = buildDraft(d, day)
  assert.equal(draft.skipped, 1)
  assert.ok(draft.plans.every((p) => p.id !== plan.id && !p.foods.includes('소고기')))
  assert.ok(otherChoices(plan, d).every((p) => !p.foods.includes('소고기')))
})
test('an unresolved reaction pauses related ingredients and new introductions without inferring an allergy', () => {
  const d = sample({
    held: ['두유', '달걀흰자'],
    known: ['쌀', '두부', '달걀', '소고기'],
    blocked: ['애호박'],
  })
  assert.deepEqual(d.profile.held, ['두유', '달걀흰자'])
  assert.ok(heldFoods(d.profile).includes('대두'))
  assert.equal(eligibleNew(d).length, 0)
  assert.match(checkPlan(manualEntry(day, 0, '두부죽', ['순두부']), d), /대두/)
  assert.match(checkPlan(manualEntry(day, 0, '달걀죽', ['계란']), d), /달걀/)
  assert.match(checkPlan(entry(day, 0, recipes[3], '당근'), d), /새 재료/)
  assert.ok(buildDraft(d, day, '당근').problem)
  const familiar = buildDraft(d, day)
  assert.ok(familiar.plans.length)
  assert.ok(familiar.plans.every((p) => p.foods.every((f) => ['쌀', '소고기'].includes(f))))
  d.profile = releaseHolds(d.profile, ['두유'], false)
  assert.deepEqual(d.profile.held, ['달걀흰자'])
  assert.deepEqual(d.profile.known, ['쌀', '달걀', '소고기'])
  assert.ok(!heldFoods(d.profile).includes('대두'))
  assert.ok(!eligibleNew(d).length)
  d.profile = releaseHolds(d.profile, ['달걀흰자'], false)
  assert.deepEqual(d.profile.known, ['쌀', '소고기'])
  assert.deepEqual(d.profile.blocked, ['애호박'])
  assert.ok(eligibleNew(d).includes('두부'))
  assert.ok(!buildDraft(d, day).plans.some((p) => p.foods.includes('두부')))
})
test('no second introduction in a draft or through replacements', () => {
  const d = sample()
  d.plans = [entry(day, 0, recipes[3], '당근')]
  assert.deepEqual(eligibleNew(d), [])
  assert.ok(buildDraft(d, day, '시금치').problem)
  const intro = d.plans[0]
  assert.ok(
    otherChoices(intro, d).every((p) => p.foods.filter((f) => !d.profile.known.includes(f)).length <= 1),
  )
  assert.ok(!buildDraft(d, day).plans.some((p) => p.id === intro.id))
})
test('preparation weights and consumption remain separate', () => {
  assert.deepEqual(
    portions(recipes[0], 3).map((p) => p.grams),
    [180, 30, 30],
  )
  assert.deepEqual(exactAmount('70', '20', ''), { grams: 50, offered: 70, left: 20 })
  assert.deepEqual(exactAmount('10', '10', ''), { grams: 0, offered: 10, left: 10 })
  assert.deepEqual(exactAmount('', '', '23'), { grams: 23 })
  for (const [a, b, c] of [
    ['', '', ''],
    ['20', '30', ''],
    ['120', '', ''],
    ['100', '-1', ''],
    ['', '', '1.5'],
    ['', '', '-10'],
  ])
    assert.equal(exactAmount(a, b, c), undefined)
})
test('whole gram portions retain the selected total for every recipe and batch size', () => {
  for (const recipe of recipes)
    for (const grams of [33, 57, 80, 115, 147, 237])
      for (let count = 1; count <= 8; count++) {
        const parts = portions(recipe, count, grams)
        const base = recipe.ingredients.reduce((sum, p) => sum + p.grams, 0)
        assert.deepEqual(
          parts.map((p) => p.name),
          recipe.foods,
        )
        assert.equal(
          parts.reduce((sum, p) => sum + p.grams, 0),
          grams * count,
        )
        parts.forEach((part, i) => {
          assert.ok(Number.isInteger(part.grams) && part.grams > 0)
          assert.ok(Math.abs(part.grams - (grams * count * recipe.ingredients[i].grams) / base) < 1)
        })
      }
  for (const invalid of [0, -1, NaN, 1, 1.6, 10000]) assert.deepEqual(portions(recipes[0], 1, invalid), [])
})
test('local dates cross years, Sundays and leap months without drifting', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01')
  assert.equal(shiftMonth('2024-01-31', 1), '2024-02-29')
  assert.equal(shiftMonth('2026-03-31', -1), '2026-02-28')
  assert.equal(weekOf(day)[0], '2026-12-13')
  assert.equal(monthGrid('2026-08-02').length, 42)
  assert.equal(monthGrid('2026-02-14').length, 28)
})
test('all generated alternatives for common exclusion combinations stay within allowed ingredients', () => {
  for (const banned of [...ingredientNames, '대두', '생선']) {
    for (const count of [1, 2, 3]) {
      const d = sample({ known: [...ingredientNames], blocked: [banned], count })
      for (let i = 0; i < 5; i++) {
        const draft = buildDraft(d, day, undefined, i)
        for (const p of draft.plans.flatMap((x) => [x, ...otherChoices(x, d)])) {
          assert.deepEqual(conflicts(p.foods, [banned]), [])
          assert.equal(checkPlan(p, d), '')
        }
      }
    }
  }
})
