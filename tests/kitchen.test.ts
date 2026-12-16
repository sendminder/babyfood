import { test } from 'node:test'
import assert from 'node:assert/strict'
import { recipes, recipeById, toppingRecipes, portions } from '../src/data/food'
import {
  bowlWeight,
  cookingRuns,
  cubeLabel,
  divideGrams,
  kitchenValue,
  matchesRecipe,
  supportsCooker,
} from '../src/data/kitchen'
import { initialProfile, profileSchema, type Diary } from '../src/data/model'
import { buildDraft, checkPlan, entry, manualEntry } from '../src/data/planner'
import { preparation, servingBreakdown } from '../src/data/preparation'
import { cookingGuide, sameCooking } from '../src/data/guidance'
import { curator, recipeWeight } from '../src/data/food'

test('MYA calculations are limited to prepared rice and integer quantities', () => {
  assert.deepEqual(divideGrams(500, 60), { full: 8, extra: 20 })
  assert.deepEqual(divideGrams(35, 60), { full: 0, extra: 35 })
  assert.deepEqual(cookingRuns(180, 500), { runs: 1, extra: 320 })
  assert.deepEqual(cookingRuns(1000, 500), { runs: 2, extra: 0 })
  assert.deepEqual(cookingRuns(501, 500), { runs: 2, extra: 499 })
  assert.equal(cookingRuns(180, undefined), undefined)
  assert.equal(cookingRuns(180, 0), undefined)
  for (const r of recipes)
    for (const term of ['마이쿠커', '두유제조기', '마이아마이쿠커', 'mya', '마이아 마이쿠커 두유제조기'])
      assert.equal(matchesRecipe(r, term), r.foods.includes('쌀'))
  for (const r of recipes) assert.equal(matchesRecipe(r, '두유'), false)
  assert.equal(kitchenValue(''), undefined)
  assert.equal(kitchenValue('300'), 300)
  for (const x of ['0', '-10', '1.3', '3e1', '0x15', '10000', '쌀']) assert.ok(Number.isNaN(kitchenValue(x)))
  for (const x of [0, -1, NaN, 0.7, Infinity, undefined]) {
    assert.equal(divideGrams(x, 60), undefined)
    assert.equal(divideGrams(100, x), undefined)
  }
  for (const r of recipes) assert.equal(supportsCooker(r), r.foods.includes('쌀'))
  assert.equal(supportsCooker(recipeById('apple-sweetpotato')!), false)
  assert.equal(cubeLabel(45, 10), '4개 + 5 g')
  assert.equal(cubeLabel(30, 10), '3개')
  assert.equal(cubeLabel(5, 15), '5 g 따로')
  assert.equal(bowlWeight(101, 3), '33~34 g씩')
  assert.equal(bowlWeight(180, 3), '60 g씩')
})
test('topping recipes have a rice base, separate preparations and intact ingredient identities', () => {
  assert.equal(toppingRecipes.length, 17)
  assert.equal(new Set(recipes.map((r) => r.id)).size, recipes.length)
  for (const r of toppingRecipes) {
    assert.ok(r.topping)
    assert.equal(r.foods[0], '쌀')
    assert.ok(r.foods.length > 1 && r.foods.length <= 4)
    assert.equal(r.foods.length, new Set(r.foods).size)
    assert.equal(r.steps.length, r.foods.length + 2)
    assert.deepEqual(
      portions(r, 3).map((i) => i.name),
      r.foods,
    )
    assert.equal(portions(r, 3)[0].grams, 180)
    if (r.foods.includes('두부')) assert.ok(r.allergens.includes('대두'))
    if (r.foods.includes('대구')) assert.ok(r.allergens.includes('생선'))
  }
})
test('topping preference respects single introductions, exclusions and a safe fallback', () => {
  const date = '2026-12-16'
  const data: Diary = {
    meals: [],
    observations: [],
    plans: [],
    profile: {
      ...initialProfile,
      age: '7~8개월',
      checked: date,
      ready: 'yes',
      risk: 'none',
      known: ['쌀'],
      preferToppings: true,
    },
  }
  const draft = buildDraft(data, date, '두부')
  assert.equal(draft.plans[0].recipeId, 'top-tofu')
  assert.ok(draft.plans.slice(1).every((p) => p.recipeId === 'single-0'))
  data.profile.blocked = ['대두']
  assert.ok(buildDraft(data, date, '두부').problem)
  data.profile.known.push('닭고기', '애호박', '소고기', '두부')
  data.profile.held = ['소고기']
  const next = buildDraft(data, date)
  assert.equal(next.plans.length, 3)
  for (const p of next.plans) {
    assert.ok(recipeById(p.recipeId)?.topping)
    assert.equal(checkPlan(p, data), '')
    assert.ok(!p.foods.some((f) => ['두부', '소고기'].includes(f)))
  }
  assert.ok(
    buildDraft(data, date, undefined, 0, [], false).plans.every((p) => !recipeById(p.recipeId)?.topping),
  )
})
test('existing profiles remain valid, invalid cooker memos are rejected', () => {
  assert.deepEqual(profileSchema.parse(initialProfile), initialProfile)
  assert.ok(!profileSchema.safeParse({ ...initialProfile, kitchen: { myCooker: true, waterMl: -1 } }).success)
  assert.ok(
    !profileSchema.safeParse({ ...initialProfile, kitchen: { myCooker: true, cubeGrams: 0 } }).success,
  )
})

test('prep totals separate rice, toppings, first exposures and ingredients for mixed dishes', () => {
  const date = '2026-12-16'
  const data: Diary = {
    meals: [],
    observations: [],
    plans: [],
    profile: {
      ...initialProfile,
      age: '7~8개월',
      checked: date,
      ready: 'yes',
      risk: 'none',
      count: 3,
      known: ['쌀', '두부', '소고기', '브로콜리', '애호박'],
      preferToppings: true,
    },
  }
  const plan = (day: string, slot: number, id: string, first?: string) =>
    entry(day, slot, recipeById(id)!, first)
  data.plans = [
    plan(date, 0, 'top-beef-broccoli-carrot', '당근'),
    plan(date, 1, 'top-tofu'),
    plan(date, 2, 'tofu-broccoli'),
    { ...plan('2026-12-17', 0, 'top-beef-zucchini'), unitGrams: 40 },
    manualEntry('2026-12-17', 1, '직접 쓴 메뉴', ['쌀']),
    plan('2026-12-17', 2, 'top-beef'),
    plan('2026-12-18', 0, 'single-0'),
    plan('2026-12-19', 0, 'single-0'),
  ]
  data.meals = [
    {
      id: 'm',
      planId: data.plans[5].id,
      recipeId: 'top-beef',
      name: '먹은 기록',
      date: '2026-12-17',
      time: '01:00',
      foods: ['쌀'],
      eaten: ['쌀'],
      unsure: [],
      amount: '조금',
      createdAt: 1,
      memo: '',
    },
  ]
  assert.equal(preparation(data, date, 1).riceTotal, 180)
  const prep = preparation(data, date)
  assert.equal(prep.count, 5)
  assert.equal(prep.skipped, 1)
  assert.equal(prep.riceTotal, 240)
  assert.equal(servingBreakdown(prep.bases), '60 g × 3끼 · 30 g × 2끼')
  assert.deepEqual(prep.first, ['당근'])
  assert.deepEqual(
    prep.toppings.map((p) => [p.name, p.grams, p.uses]),
    [
      ['소고기', 15, 2],
      ['브로콜리', 10, 1],
      ['두부', 15, 1],
      ['애호박', 5, 1],
    ],
  )
  assert.deepEqual(
    prep.others.map((p) => [p.name, p.grams]),
    [
      ['두부', 15],
      ['브로콜리', 10],
    ],
  )
  data.profile.blocked = ['대두']
  const safe = preparation(data, date)
  assert.equal(safe.riceTotal, 120)
  assert.ok(!safe.others.length && !safe.toppings.some((p) => p.name === '두부'))
  data.profile.blocked = []
  data.profile.held = ['두유']
  const afterReaction = preparation(data, date)
  assert.equal(afterReaction.riceTotal, 60)
  assert.deepEqual(afterReaction.first, [])
  assert.ok(!afterReaction.others.length && !afterReaction.toppings.some((p) => p.name === '두부'))
  data.profile.uncertainReaction = true
  assert.equal(preparation(data, date).count, 0)
})

test('individual topping weights keep all catalogue foods, including those under observation', () => {
  const recipe = recipeById('top-beef-broccoli-carrot')!
  const weights = [50, 15, 10, 15]
  assert.deepEqual(portions(recipe, 3, 90, weights), [
    { name: '쌀', grams: 150 },
    { name: '소고기', grams: 45 },
    { name: '브로콜리', grams: 30 },
    { name: '당근', grams: 45 },
  ])
  for (const invalid of [
    [55, 15, 20],
    [60, 0, 10, 20],
    [60, 10.5, 10.5, 9],
    [60, 5, 5, 5],
    [60, 10, NaN, 10],
  ]) {
    assert.deepEqual(portions(recipe, 1, 90, invalid), [])
  }
  assert.deepEqual(portions(recipes[0], 1, 90, [60, 10, 20]), [])
  const date = '2026-12-16'
  const plan = { ...entry(date, 0, recipe, '당근'), unitGrams: 90, partGrams: weights }
  const diary: Diary = {
    plans: [plan],
    profile: {
      ...initialProfile,
      age: '7~8개월',
      checked: date,
      ready: 'yes',
      risk: 'none',
      known: ['쌀', '소고기', '브로콜리'],
    },
    meals: [],
    observations: [],
  }
  const prep = preparation(diary, date)
  assert.deepEqual(prep.first, ['당근'])
  assert.equal(prep.riceTotal, 50)
  assert.deepEqual(
    prep.toppings.map((x) => x.grams),
    [15, 10],
  )
  diary.plans[0] = { ...plan, partGrams: [55, 10, 10, 15] }
  assert.notEqual(prep.key, preparation(diary, date).key)
  diary.profile.blocked = ['소고기']
  assert.equal(preparation(diary, date).count, 0)
})
test('cube overrides are restricted to real ingredients and positive whole gram sizes', () => {
  for (const cubeByFood of [{ 소고기: 0 }, { 소고기: -1 }, { 소고기: 0.2 }, { 소고기: 1000 }, { 레몬: 10 }]) {
    assert.ok(
      !profileSchema.safeParse({ ...initialProfile, kitchen: { myCooker: true, cubeByFood } }).success,
    )
  }
  const profile = profileSchema.parse({
    ...initialProfile,
    kitchen: { myCooker: true, cubeByFood: { 소고기: 10, 단호박: 15 } },
  })
  assert.deepEqual(profile.kitchen?.cubeByFood, { 소고기: 10, 단호박: 15 })
})

test('cooking guidance keeps every ingredient and replaces only the rice instructions for MYA', () => {
  for (const recipe of recipes) {
    const state = {
      id: 'case',
      date: '2026-12-16',
      version: curator.version,
      recipeId: recipe.id,
      count: 3,
      unitGrams: recipeWeight(recipe),
      myCooker: false,
      index: 0,
    }
    const guide = cookingGuide(state, initialProfile, state.date)!
    assert.deepEqual(
      guide.steps.map((s) => s.body),
      recipe.steps,
    )
    assert.deepEqual(
      guide.steps.filter((s) => s.ingredient).map((s) => s.ingredient),
      recipe.foods,
    )
    assert.equal(
      guide.parts.reduce((s, p) => s + p.grams, 0),
      3 * state.unitGrams,
    )
    const withDevice = cookingGuide({ ...state, myCooker: true }, initialProfile, state.date)
    if (!recipe.foods.includes('쌀')) assert.equal(withDevice, undefined)
    else {
      assert.deepEqual(
        withDevice!.steps.slice(0, 3).map((s) => s.cooker),
        ['setup', 'cook', 'measure'],
      )
      assert.deepEqual(
        withDevice!.steps.slice(3).map((s) => s.body),
        recipe.steps.slice(1),
      )
      assert.equal(withDevice!.steps[0].grams, undefined)
      assert.equal(withDevice!.steps[1].grams, undefined)
      assert.equal(withDevice!.steps[2].grams, recipe.ingredients[0].grams * 3)
    }
  }
})
test('cooking bookmarks expire and recheck recipe versions, exclusions and changed quantities', () => {
  const state = {
    id: 'case',
    date: '2026-12-16',
    version: curator.version,
    recipeId: 'top-tofu',
    count: 3,
    unitGrams: 90,
    partGrams: [70, 20],
    myCooker: true,
    index: 2,
  }
  assert.ok(sameCooking(state, { ...state, index: 3 }))
  assert.ok(!sameCooking(state, { ...state, partGrams: [60, 30] }))
  assert.equal(cookingGuide(state, initialProfile, state.date)?.steps[2].grams, 210)
  assert.equal(cookingGuide(state, initialProfile, '2026-12-17'), undefined)
  assert.equal(cookingGuide(state, { ...initialProfile, held: ['대두'] }, state.date), undefined)
  assert.equal(
    cookingGuide(state, { ...initialProfile, known: ['쌀', '두부'], held: ['두유'] }, state.date),
    undefined,
  )
  assert.equal(cookingGuide(state, { ...initialProfile, held: ['소고기'] }, state.date), undefined)
  assert.ok(cookingGuide(state, { ...initialProfile, known: ['쌀', '두부'], held: ['소고기'] }, state.date))
  assert.equal(cookingGuide(state, { ...initialProfile, uncertainReaction: true }, state.date), undefined)
  for (const bad of [
    { version: 'old' },
    { recipeId: 'unknown' },
    { index: 150 },
    { partGrams: [30, 20] },
    { count: 0 },
  ]) {
    assert.equal(cookingGuide({ ...state, ...bad }, initialProfile, state.date), undefined)
  }
})
