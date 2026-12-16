import 'fake-indexeddb/auto'
import { test, afterEach, after } from 'node:test'
import assert from 'node:assert/strict'
import {
  db,
  clearData,
  readDiary,
  saveMeal,
  changeProfile,
  confirmFamiliar,
  confirmReview,
  deleteMeal,
  applyPlans,
  observe,
  deleteObservation,
  saveManualPlan,
  saveDraft,
  discardDraft,
  pendingReader,
  pictureBytes,
} from '../src/data/store'
import { today } from '../src/data/dates'
import { savePlanServing } from '../src/data/store'
import { curator, recipes } from '../src/data/food'
import {
  entry,
  buildDraft,
  manualEntry,
  openSlots,
  pendingMeals,
  pendingFoods,
  firstMeals,
} from '../src/data/planner'
import { type Meal } from '../src/data/model'
import { exportArchive, openArchive, restoreArchive } from '../src/data/backup'
const date = today()
const password = 'secret-test-only'
const row: Meal = {
  id: 'row1',
  date,
  time: '00:10',
  name: '소고기 애호박죽',
  foods: ['쌀', '소고기', '애호박'],
  eaten: ['쌀', '소고기', '애호박'],
  unsure: [],
  amount: '반쯤',
  memo: '가상메모',
  createdAt: 1,
}
const image = new Uint8Array([255, 216, 255, 224, 255, 217]).buffer
const picture = { id: 'photo1', image, thumb: image }
const setup = () =>
  changeProfile((p) => ({
    ...p,
    checked: date,
    ready: 'yes',
    risk: 'none',
    age: '7~8개월',
    count: 2,
    known: row.foods,
  }))
afterEach(async () => {
  await clearData()
})
after(() => db.close())
test('plan completion can only be saved once, removing a meal frees the slot', async () => {
  await setup()
  const p = entry(date, 0, recipes[0])
  await applyPlans([p])
  const results = await Promise.allSettled(['m1', 'm2'].map((id) => saveMeal({ ...row, id, planId: p.id })))
  assert.equal(results.filter((x) => x.status === 'fulfilled').length, 1)
  assert.equal(await db.meals.count(), 1)
  const m = (await readDiary()).meals[0]
  await deleteMeal(m.id)
  await saveMeal({ ...row, planId: p.id })
})
test('a suspected reaction invalidates upcoming meals even after record deletion', async () => {
  await setup()
  await saveMeal(row)
  await observe({
    id: 'o',
    mealId: row.id,
    status: '이상 반응 의심',
    suspects: ['소고기'],
    symptoms: ['두드러기'],
    date,
    time: '00:15',
    memo: '',
  })
  await deleteMeal(row.id)
  assert.equal(await db.observations.count(), 0)
  const d = await readDiary()
  assert.deepEqual(d.profile.held, ['소고기'])
  assert.ok(buildDraft(d, date).plans.every((plan) => !plan.foods.includes('소고기')))
  await assert.rejects(applyPlans([entry(date, 0, recipes[0])]))
})
test('a late unknown reaction halts automatic menu suggestions', async () => {
  await setup()
  await saveMeal(row)
  await observe({
    id: 'o',
    mealId: row.id,
    status: '이상 반응 의심',
    suspects: [],
    symptoms: [],
    date,
    time: '01:00',
    memo: '',
  })
  const d = await readDiary()
  assert.ok(d.profile.uncertainReaction)
  assert.deepEqual(buildDraft(d, date).plans, [])
})
test('observation corrections preserve chronology, meal references and consultation holds', async () => {
  await saveMeal(row)
  const note = {
    id: 'o1',
    mealId: row.id,
    status: '이상 반응 의심' as const,
    suspects: ['소고기'],
    symptoms: [],
    date,
    time: '00:20',
    memo: '',
  }
  await observe(note)
  await assert.rejects(saveMeal({ ...row, time: '00:22' }, undefined, true), /관찰 시각/)
  await assert.rejects(saveMeal({ ...row, foods: ['쌀'], eaten: ['쌀'] }, undefined, true), /의심한 재료/)
  await observe({ ...note, memo: '정정', time: '00:40' }, true)
  await saveMeal({ ...row, time: '00:22' }, undefined, true)
  assert.equal(await db.observations.count(), 1)
  assert.equal((await db.observations.get(note.id))?.memo, '정정')
  await deleteObservation(note)
  await assert.rejects(observe(note, true))
  const d = await readDiary()
  assert.equal(d.observations.length, 0)
  assert.equal(d.meals.length, 1)
  assert.deepEqual(d.profile.held, ['소고기'])
})
test('an invalid item rolls back the whole plan batch', async () => {
  await setup()
  await assert.rejects(applyPlans([entry(date, 0, recipes[0]), entry(date, 1, recipes[1])]))
  assert.equal(await db.plans.count(), 0)
})
test('handwritten menus work without a profile, survive generation and cannot be overwritten', async () => {
  const manual = manualEntry(date, 0, '직접 만든 감자죽', ['쌀', '감자'])
  await saveManualPlan(manual)
  await setup()
  const draft = buildDraft(await readDiary(), date)
  assert.equal(draft.skipped, 1)
  await applyPlans(draft.plans)
  assert.deepEqual(await db.plans.get(manual.id), manual)
  await assert.rejects(applyPlans([entry(date, 0, recipes[0])], true))
  await assert.rejects(saveManualPlan(manual))
  await assert.rejects(saveManualPlan(manualEntry(date, 1, '다른 메뉴', []), manual))
  assert.deepEqual(await db.plans.get(manual.id), manual)
  const archive = await exportArchive(password)
  await clearData()
  await restoreArchive(await openArchive(archive, password))
  assert.deepEqual(await db.plans.get(manual.id), manual)
})
test('manual menus keep completed meals, held and composite ingredients out of new slots', async () => {
  await saveMeal(row)
  await changeProfile((p) => ({ ...p, blocked: ['대두'], held: ['달걀'] }))
  assert.deepEqual(openSlots(await readDiary(), date), [1, 2])
  await assert.rejects(saveManualPlan(manualEntry(date, 1, '두부죽', ['두부'])), /대두/)
  await assert.rejects(saveManualPlan(manualEntry(date, 1, '달걀죽', ['계란'])), /달걀/)
  await assert.rejects(saveManualPlan(manualEntry(date, 1, '꿀', ['벌꿀'])), /꿀/)
  const allowed = manualEntry(date, 1, '사과죽', ['사과'])
  await saveManualPlan(allowed)
  await saveMeal({ ...row, id: 'other', planId: allowed.id })
  await assert.rejects(saveManualPlan({ ...allowed, name: '변경' }, allowed))
})
test('a reaction invalidates an in-progress guide and stays effective in other tabs and backups', async () => {
  await setup()
  await changeProfile((p) => ({
    ...p,
    known: ['쌀', '두부'],
    cooking: {
      id: 'cook',
      date,
      recipeId: 'top-tofu',
      version: curator.version,
      index: 2,
      count: 1,
      unitGrams: 75,
      myCooker: true,
    },
  }))
  const stale = (await readDiary()).profile.cooking
  assert.ok(stale)
  await saveMeal({ ...row, name: '기록', foods: ['두유'], eaten: ['두유'] })
  await observe({
    id: 'obs',
    mealId: row.id,
    status: '이상 반응 의심',
    suspects: ['두유'],
    symptoms: ['두드러기'],
    date,
    time: '00:15',
    memo: '',
  })
  assert.equal((await readDiary()).profile.cooking, undefined)
  await changeProfile((p) => ({ ...p, cooking: stale }))
  assert.equal((await readDiary()).profile.cooking, undefined)
  const archive = await exportArchive(password)
  await clearData()
  await restoreArchive(await openArchive(archive, password))
  assert.deepEqual((await readDiary()).profile.held, ['두유'])
  await assert.rejects(saveManualPlan(manualEntry(date, 1, '두부죽', ['두부'])), /대두/)
})
test('password-encrypted backup round trip includes photos, settings, plans and observations', async () => {
  await setup()
  await saveMeal({ ...row, photoId: picture.id }, picture)
  await applyPlans([entry(date, 1, recipes[0])])
  await observe({
    id: 'o',
    mealId: row.id,
    status: '지금까지 특이사항 못 봄',
    suspects: [],
    symptoms: [],
    date,
    time: '00:45',
    memo: 'test',
  })
  const before = await readDiary()
  const file = await exportArchive(password)
  assert.ok(!(await file.text()).includes('가상메모'))
  await clearData()
  await restoreArchive(await openArchive(file, password))
  assert.deepEqual(await readDiary(), before)
  assert.deepEqual((await db.pictures.get(picture.id))?.image, image)
  assert.deepEqual(await pictureBytes(picture.id, true), picture.thumb)
  await deleteMeal(row.id)
  assert.equal(await db.pictures.count(), 0)
  assert.equal(await db.thumbnails.count(), 0)
})
test('older photos with inline thumbnails can be viewed, exported and restored', async () => {
  await db.pictures.put(picture)
  await saveMeal({ ...row, photoId: picture.id })
  assert.deepEqual(await pictureBytes(picture.id, true), picture.thumb)
  const file = await exportArchive(password)
  await clearData()
  await restoreArchive(await openArchive(file, password))
  assert.equal((await db.pictures.get(picture.id))?.thumb, undefined)
  assert.deepEqual(await pictureBytes(picture.id, true), picture.thumb)
})
test('typing does not duplicate a draft image and discard or saving removes temporary bytes', async () => {
  const draft = {
    date,
    time: '02:30',
    name: '감자죽',
    foods: ['감자'],
    tasted: {},
    memo: '',
    photo: picture,
    exact: false,
    offered: '',
    left: '',
    direct: '',
  }
  const read = pendingReader()
  await saveDraft(draft)
  const first = await read()
  assert.deepEqual(first?.draft.photo, picture)
  await saveDraft({ ...draft, memo: '한 입 더' })
  assert.equal((await db.drafts.get('draft'))?.draft.photo, undefined)
  assert.equal((await read())?.draft.photo, first?.draft.photo)
  assert.equal((await pendingReader()())?.draft.memo, '한 입 더')
  assert.equal(await db.draftPictures.count(), 1)
  await discardDraft()
  assert.equal(await read(), undefined)
  assert.equal(await db.draftPictures.count(), 0)
  await saveDraft(draft)
  await saveMeal({ ...row, photoId: picture.id }, picture)
  assert.equal(await db.draftPictures.count(), 0)
  assert.equal(await db.thumbnails.count(), 1)
})
test('wrong password, truncated, appended and tampered backups leave earlier data untouched', async () => {
  await saveMeal(row)
  const file = await exportArchive(password)
  const bytes = new Uint8Array(await file.arrayBuffer())
  bytes[bytes.length - 1] ^= 8
  await assert.rejects(openArchive(file, 'another-pass'))
  for (const bad of [new Blob([bytes]), file.slice(0, file.size - 5), new Blob([file, 'bad'])]) {
    await assert.rejects(openArchive(bad, password))
  }
  assert.equal((await readDiary()).meals[0].memo, row.memo)
})

test('serving changes, saved cooker values and topping preferences survive backup without changing intake', async () => {
  await setup()
  const plan = entry(date, 1, recipes[0])
  await changeProfile((p) => ({
    ...p,
    kitchen: { myCooker: true, mode: '테스트', cookedGrams: 460, servingGrams: 60, cubeGrams: 15 },
  }))
  await applyPlans([plan], false, true)
  await assert.rejects(savePlanServing(plan, 1))
  await savePlanServing(plan, 40)
  await assert.rejects(savePlanServing(plan, 45))
  const saved = await readDiary()
  assert.equal(saved.plans[0].unitGrams, 40)
  assert.equal(saved.profile.preferToppings, true)
  assert.equal(saved.meals.length, 0)
  const file = await exportArchive(password)
  await clearData()
  await restoreArchive(await openArchive(file, password))
  assert.deepEqual(await readDiary(), saved)
  await saveMeal({ ...row, planId: plan.id })
  assert.equal((await readDiary()).meals[0].grams, undefined)
  await assert.rejects(savePlanServing(saved.plans[0], 50))
})

test('custom ingredient weights persist in a backup and stale edits cannot overwrite the same total', async () => {
  await setup()
  const recipe = recipes.find((r) => r.id === 'top-beef-zucchini')!
  const original = { ...entry(date, 0, recipe), unitGrams: 80, partGrams: [55, 10, 15] }
  await changeProfile((p) => ({ ...p, kitchen: { myCooker: true, cubeByFood: { 애호박: 15, 소고기: 10 } } }))
  await applyPlans([original])
  await assert.rejects(savePlanServing(original, 80, [70, 10, 0]))
  await assert.rejects(savePlanServing(original, 80, [55, 10, 10]))
  await savePlanServing(original, 80, [50, 15, 15])
  await assert.rejects(savePlanServing(original, 80, [50, 10, 20]))
  const before = await readDiary()
  assert.deepEqual(before.plans[0].partGrams, [50, 15, 15])
  const archive = await exportArchive(password)
  await clearData()
  await restoreArchive(await openArchive(archive, password))
  assert.deepEqual(await readDiary(), before)
  await savePlanServing(before.plans[0], undefined)
  const reset = (await readDiary()).plans[0]
  assert.equal(reset.partGrams, undefined)
  assert.equal(reset.unitGrams, undefined)
})

test('consultation covers only prior linked meals and rejects stale releases for a second report', async () => {
  await setup()
  const meal = { ...row, foods: ['쌀', '두유'], eaten: ['쌀', '두유'] }
  await saveMeal(meal)
  await saveMeal({ ...row, id: 'other', foods: ['당근'], eaten: ['당근'] })
  const suspect = {
    id: 'obs',
    mealId: meal.id,
    status: '이상 반응 의심' as const,
    suspects: ['두유'],
    symptoms: [],
    date,
    time: '00:15',
    memo: '',
  }
  await observe(suspect)
  const previous = (await readDiary()).profile.holdRevision
  await observe({ ...suspect, id: 'obs2', time: '00:20' })
  const revision = (await readDiary()).profile.holdRevision
  assert.notEqual(previous, revision)
  await assert.rejects(confirmReview(['두유'], false, previous), /바뀌었어요/)
  assert.deepEqual((await readDiary()).profile.held, ['두유'])
  await confirmReview(['두유'], false, revision)
  const reviewed = await readDiary()
  assert.equal(reviewed.observations.length, 2)
  assert.deepEqual(reviewed.profile.held, [])
  assert.ok(!reviewed.profile.known.includes('두유'))
  assert.deepEqual(pendingFoods(reviewed), ['당근'])
  assert.deepEqual(firstMeals(reviewed.meals).get('두유')?.reviewedFoods, ['두유'])
  await saveMeal({ ...meal, memo: '식사 메모 정정' }, undefined, true)
  const file = await exportArchive(password)
  await clearData()
  await restoreArchive(await openArchive(file, password))
  assert.deepEqual(pendingFoods(await readDiary()), ['당근'])
  await saveMeal({ ...meal, id: 'next', time: '00:25', reviewedFoods: ['두유'] })
  const again = await readDiary()
  assert.equal(firstMeals(again.meals).get('두유')?.id, meal.id)
  assert.equal(pendingMeals(again).get('두유')?.id, 'next')
  await assert.rejects(confirmFamiliar('두유', meal.id), /다시 확인/)
  await assert.rejects(confirmFamiliar('두유', 'next'), /다시 확인/)
  await observe({
    ...suspect,
    id: 'later',
    mealId: 'next',
    time: '00:30',
    status: '지금까지 특이사항 못 봄',
    suspects: [],
  })
  await confirmFamiliar('두유', 'next')
  assert.deepEqual(pendingFoods(await readDiary()), ['당근'])
})
test('unknown cause review leaves other food observations open and never fabricates eating', async () => {
  await setup()
  await saveMeal({ ...row, foods: ['쌀', '단호박'], eaten: ['쌀'], unsure: ['단호박'] })
  await saveMeal({ ...row, id: 'separate', foods: ['당근'], eaten: ['당근'] })
  await observe({
    id: 'o',
    mealId: row.id,
    status: '이상 반응 의심',
    suspects: [],
    symptoms: [],
    date,
    time: '00:25',
    memo: '',
  })
  const before = await readDiary()
  assert.ok(before.profile.uncertainReaction)
  await confirmReview([], true, before.profile.holdRevision)
  const after = await readDiary()
  assert.ok(!after.profile.uncertainReaction)
  assert.ok(!after.profile.known.includes('단호박'))
  assert.equal(firstMeals(after.meals).has('단호박'), false)
  assert.deepEqual(pendingFoods(after), ['당근'])
  await saveMeal({ ...row, foods: ['쌀', '단호박'], eaten: ['쌀', '단호박'] }, undefined, true)
  assert.equal(pendingMeals(await readDiary()).get('단호박')?.id, row.id)
})
