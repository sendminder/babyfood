import Dexie, { type Table } from 'dexie'
import {
  initialProfile,
  newId,
  mealSchema,
  observationSchema,
  orderedMeals,
  planSchema,
  presetSchema,
  profileSchema,
  unique,
  type Diary,
  type LogDraft,
  type Meal,
  type MealPreset,
  type Observation,
  type Pending,
  type Picture,
  type Plan,
  type Profile,
} from './model'
import { checkPlan, completed, openSlots, pendingMeals, releaseHolds } from './planner'
import { conflicts, expandedFoods } from './food'
import { today } from './dates'
import { ageOn } from './age'
import { cookingGuide } from './guidance'
import { presetFrom, presetKey, presetPlanner } from './shortcuts'

class DiaryDB extends Dexie {
  profiles!: Table<Profile, string>
  meals!: Table<Meal, string>
  plans!: Table<Plan, string>
  observations!: Table<Observation, string>
  pictures!: Table<{ id: string; image: ArrayBuffer; thumb?: ArrayBuffer }, string>
  thumbnails!: Table<{ id: string; thumb: ArrayBuffer }, string>
  draftPictures!: Table<Picture, string>
  drafts!: Table<Pending, string>
  constructor() {
    super('hanip-calendar')
    this.version(1).stores({
      profiles: 'id',
      meals: 'id,date,&planId',
      plans: 'id,date',
      observations: 'id,mealId',
      pictures: 'id',
      drafts: 'id',
    })
    // Legacy images keep their inline thumbnail. Avoid rewriting the whole photo diary on upgrade.
    this.version(2).stores({ thumbnails: 'id', draftPictures: 'id' })
  }
}
export const db = new DiaryDB()
export async function pictureBytes(id: string, thumb: boolean) {
  if (!thumb) return (await db.pictures.get(id))?.image
  return (await db.thumbnails.get(id))?.thumb ?? (await db.pictures.get(id))?.thumb
}
export async function saveDraft(input: LogDraft) {
  const { photo, ...draft } = input
  await db.transaction('rw', db.drafts, db.draftPictures, async () => {
    const old = await db.drafts.get('draft')
    if (old?.photoId !== photo?.id) {
      await db.draftPictures.clear()
      if (photo) await db.draftPictures.put(photo)
    }
    await db.drafts.put({ id: 'draft', draft, photoId: photo?.id })
  })
}
export function pendingReader() {
  let cached: Picture | undefined
  return async (): Promise<Pending | undefined> => {
    const meta = await db.drafts.get('draft')
    if (!meta?.photoId) {
      cached = undefined
      return meta
    }
    if (cached?.id !== meta.photoId) cached = await db.draftPictures.get(meta.photoId)
    return { ...meta, draft: { ...meta.draft, photo: cached } }
  }
}
export function discardDraft() {
  return db.transaction('rw', db.drafts, db.draftPictures, async () => {
    await db.drafts.delete('draft')
    await db.draftPictures.clear()
  })
}
// Keep absent optional properties consistent between IndexedDB and JSON backups.
function present<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T
}
export async function readDiary(): Promise<Diary> {
  const [profile, meals, plans, observations] = await Promise.all([
    db.profiles.get('home'),
    db.meals.toArray(),
    db.plans.toArray(),
    db.observations.toArray(),
  ])
  return {
    profile: profile ?? initialProfile,
    meals: orderedMeals(meals),
    plans,
    observations: observations.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time)),
  }
}
async function writeProfile(value: Profile) {
  const p = profileSchema.parse(value)
  if (p.cooking && !cookingGuide(p.cooking, p, today())) delete p.cooking
  await db.profiles.put(present(p))
}
export function changeProfile(update: (profile: Profile) => Profile) {
  return db.transaction('rw', db.profiles, async () => {
    const current = (await db.profiles.get('home')) ?? initialProfile
    await writeProfile(update(current))
  })
}
export function confirmReview(selected: string[], clearUnknown: boolean, revision: Profile['holdRevision']) {
  return db.transaction('rw', db.profiles, db.meals, db.observations, async () => {
    const p = await db.profiles.get('home')
    if (
      !p ||
      p.holdRevision !== revision ||
      !selected.every((f) => p.held.includes(f)) ||
      (clearUnknown && !p.uncertainReaction) ||
      (!selected.length && !clearUnknown)
    ) {
      throw new Error('보류 내역이 바뀌었어요. 재료 수첩에서 다시 확인해 주세요.')
    }
    const related = expandedFoods(selected)
    const uncertainMeals = new Set(
      clearUnknown
        ? (await db.observations.toArray())
            .filter((o) => o.status === '이상 반응 의심' && !o.suspects.length)
            .map((o) => o.mealId)
        : [],
    )
    const reviewed: Meal[] = []
    for (const meal of await db.meals.toArray()) {
      const checked = [...meal.eaten, ...meal.unsure].filter(
        (f) =>
          !meal.reviewedFoods?.includes(f) && (uncertainMeals.has(meal.id) || conflicts([f], related).length),
      )
      if (checked.length)
        reviewed.push({ ...meal, reviewedFoods: unique([...(meal.reviewedFoods ?? []), ...checked]) })
    }
    if (reviewed.length) await db.meals.bulkPut(reviewed)
    await writeProfile({ ...releaseHolds(p, selected, clearUnknown), holdRevision: newId() })
  })
}
export function confirmFamiliar(food: string, mealId: string) {
  return db.transaction('rw', db.profiles, db.meals, db.plans, db.observations, async () => {
    const d = await readDiary()
    const meal = pendingMeals(d).get(food)
    if (
      d.profile.uncertainReaction ||
      d.profile.held.length ||
      !meal ||
      meal.id !== mealId ||
      !meal.eaten.includes(food) ||
      !d.observations.some((o) => o.mealId === mealId && o.status === '지금까지 특이사항 못 봄')
    ) {
      throw new Error('최근 식사와 반응 기록을 다시 확인해 주세요.')
    }
    await writeProfile({ ...d.profile, known: unique([...d.profile.known, food]) })
  })
}
export async function saveMeal(row: Meal, photo?: Picture, editing = false) {
  const m = mealSchema.parse(row)
  if (m.date > today()) throw new Error('미래 날짜에는 식단을 추가해 주세요.')
  return db.transaction(
    'rw',
    [db.meals, db.pictures, db.thumbnails, db.drafts, db.draftPictures, db.plans, db.observations],
    async () => {
      const before = await db.meals.get(m.id)
      if (editing && !before) throw new Error('기록이 이미 삭제됐어요.')
      // Only confirmReview may create review markers. Keep them on a memo edit, not on new exposures.
      delete m.reviewedFoods
      const retained = before?.reviewedFoods?.filter(
        (f) =>
          (before.eaten.includes(f) && m.eaten.includes(f)) ||
          (before.unsure.includes(f) && m.unsure.includes(f)),
      )
      if (retained?.length) m.reviewedFoods = retained
      if (before) {
        const related = await db.observations.where('mealId').equals(m.id).toArray()
        if (related.some((o) => o.date + o.time < m.date + m.time)) {
          throw new Error('식사 시각이 관찰 시각보다 늦어요. 두 기록의 날짜와 시각을 확인해 주세요.')
        }
        if (related.some((o) => o.suspects.some((f) => !m.foods.includes(f)))) {
          throw new Error('반응 기록에서 의심한 재료예요. 그 기록을 먼저 확인해 주세요.')
        }
      }
      if (m.planId) {
        const plan = await db.plans.get(m.planId)
        if (!plan || plan.date !== m.date) m.planId = undefined
        else {
          const existing = await db.meals.where('planId').equals(m.planId).first()
          if (existing && existing.id !== m.id)
            throw new Error('이미 남긴 기록이에요. 달력에서 확인해 주세요.')
        }
      }
      if (photo) {
        if (photo.id !== m.photoId) throw new Error('사진을 다시 골라 주세요.')
        await db.pictures.put({ id: photo.id, image: photo.image })
        await db.thumbnails.put({ id: photo.id, thumb: photo.thumb })
      }
      if (before?.photoId && before.photoId !== m.photoId) {
        await db.pictures.delete(before.photoId)
        await db.thumbnails.delete(before.photoId)
      }
      if (m.photoId && !photo && !(await db.pictures.where('id').equals(m.photoId).count()))
        throw new Error('사진을 다시 골라 주세요.')
      await db.meals.put(present(m))
      await discardDraft()
    },
  )
}
export async function deleteMeal(id: string) {
  return db.transaction(
    'rw',
    [db.meals, db.pictures, db.thumbnails, db.observations, db.drafts, db.draftPictures],
    async () => {
      const row = await db.meals.get(id)
      if (row?.photoId) {
        await db.pictures.delete(row.photoId)
        await db.thumbnails.delete(row.photoId)
      }
      await db.meals.delete(id)
      await db.observations.where('mealId').equals(id).delete()
      if ((await db.drafts.get('draft'))?.draft.mealId === id) await discardDraft()
      // Holds persist independently until explicit consultation confirmation.
    },
  )
}
export async function observe(row: Observation, editing = false) {
  const o = observationSchema.parse(row)
  return db.transaction('rw', db.meals, db.observations, db.profiles, async () => {
    const meal = await db.meals.get(o.mealId)
    if (!meal) throw new Error('연결된 식사 기록을 찾을 수 없어요.')
    const before = await db.observations.get(o.id)
    if ((editing && before?.mealId !== o.mealId) || (!editing && before))
      throw new Error('반응 기록이 변경됐어요. 다시 열어 주세요.')
    if (o.date + o.time < meal.date + meal.time || o.date > today())
      throw new Error('식사 이후의 관찰 시각을 입력해 주세요.')
    if (!o.suspects.every((x) => meal.foods.includes(x)))
      throw new Error('식사에 포함된 재료인지 확인해 주세요.')
    if (o.status === '이상 반응 의심') {
      const p = (await db.profiles.get('home')) ?? initialProfile
      await writeProfile({
        ...p,
        held: unique([...p.held, ...o.suspects]),
        holdRevision: newId(),
        uncertainReaction: p.uncertainReaction || !o.suspects.length,
      })
    }
    await db.observations.put(o)
  })
}
export async function deleteObservation(observation: Observation) {
  return db.transaction('rw', db.observations, async () => {
    const found = await db.observations.get(observation.id)
    if (!found || found.mealId !== observation.mealId) throw new Error('반응 기록을 다시 확인해 주세요.')
    // A correction to a diary entry is never a medical clearance.
    await db.observations.delete(observation.id)
  })
}
export function saveManualPlan(input: Plan, editing?: Plan) {
  const plan = planSchema.parse(input)
  return db.transaction('rw', db.profiles, db.plans, db.meals, db.observations, async () => {
    const d = await readDiary()
    if (!plan.manual || plan.date < today()) throw new Error('날짜와 메뉴를 확인해 주세요.')
    if (editing) {
      const old = d.plans.find((p) => p.id === editing.id)
      if (
        !old?.manual ||
        completed(old, d.meals) ||
        old.name !== editing.name ||
        old.foods.join('|') !== editing.foods.join('|')
      ) {
        throw new Error('끼니가 변경됐어요. 식단을 다시 확인해 주세요.')
      }
    }
    if (!openSlots(d, plan.date, editing?.id).includes(plan.slot))
      throw new Error('이미 정한 끼니예요. 빈자리를 골라 주세요.')
    const reason = checkPlan(plan, d)
    if (reason) throw new Error(reason)
    if (editing && editing.id !== plan.id) await db.plans.delete(editing.id)
    await db.plans.put(plan)
  })
}
function sameChoice(a?: Plan, b?: Plan) {
  if (!a || !b) return a === b
  return (
    a.insertId === b.insertId &&
    a.selectedAt === b.selectedAt &&
    a.first === b.first &&
    a.locked === b.locked &&
    presetKey(presetFrom(a)) === presetKey(presetFrom(b))
  )
}
export function applyPlans(
  rows: Plan[],
  replaceLocked = false,
  preferToppings?: boolean,
  expected?: readonly Plan[],
) {
  return db.transaction('rw', db.profiles, db.plans, db.meals, db.observations, async () => {
    const d = await readDiary()
    const selectedAt = Date.now()
    for (const input of rows) {
      const plan = planSchema.parse({ ...input, selectedAt })
      const old = d.plans.find((p) => p.id === plan.id)
      if (
        expected &&
        !sameChoice(
          old,
          expected.find((p) => p.id === plan.id),
        )
      )
        throw new Error('미리 본 뒤 끼니가 변경됐어요. 식단을 다시 확인해 주세요.')
      if (plan.manual || old?.manual) throw new Error('직접 정한 메뉴는 자동으로 교체하지 않아요.')
      if (plan.date < today() || plan.slot >= ageOn(d.profile, plan.date).count)
        throw new Error('날짜와 끼니 수를 다시 확인해 주세요.')
      if (old && (completed(old, d.meals) || (old.locked && !replaceLocked)))
        throw new Error('기록했거나 고정한 끼니는 바꿀 수 없어요.')
      if (!old && !openSlots(d, plan.date).includes(plan.slot))
        throw new Error('이미 기록한 끼니예요. 빈자리를 골라 주세요.')
      const reason = checkPlan(plan, d)
      if (reason) throw new Error(reason)
      if (
        plan.first &&
        d.plans.some(
          (p) =>
            p.id !== plan.id &&
            p.date >= today() &&
            p.first &&
            !d.profile.known.includes(p.first) &&
            !completed(p, d.meals),
        )
      ) {
        throw new Error('예정된 첫 재료가 있어요. 한 번에 한 가지만 골라 주세요.')
      }
      d.plans = d.plans.filter((p) => p.id !== plan.id).concat(plan)
      await db.plans.put(present(plan))
    }
    if (preferToppings !== undefined) await db.profiles.put({ ...d.profile, preferToppings })
  })
}
export function savePlanServing(original: Plan, unitGrams: number | undefined, partGrams?: number[]) {
  return db.transaction('rw', db.profiles, db.plans, db.meals, db.observations, async () => {
    const d = await readDiary()
    const plan = d.plans.find((p) => p.id === original.id)
    if (
      !plan ||
      plan.manual ||
      plan.date < today() ||
      completed(plan, d.meals) ||
      plan.recipeId !== original.recipeId ||
      plan.unitGrams !== original.unitGrams ||
      plan.partGrams?.join(',') !== original.partGrams?.join(',')
    ) {
      throw new Error('끼니가 변경됐어요. 식단을 다시 열어 주세요.')
    }
    const next = planSchema.parse({ ...plan, unitGrams, partGrams, selectedAt: Date.now() })
    const reason = checkPlan(next, d)
    if (reason) throw new Error(reason)
    await db.plans.put(present(next))
  })
}
export function togglePinnedMeal(input: MealPreset) {
  const menu = present(presetSchema.parse(input))
  const key = presetKey(menu)
  return changeProfile((p) => {
    const items = p.pinnedMeals ?? []
    return {
      ...p,
      pinnedMeals: items.some((item) => presetKey(item) === key)
        ? items.filter((item) => presetKey(item) !== key)
        : [menu, ...items],
    }
  })
}
// Re-read both availability and ingredient restrictions under the same write lock.
// Quick actions never change an occupied slot or approve a new food.
export function addOpenPlans(rows: Plan[]) {
  return db.transaction('rw', db.profiles, db.plans, db.meals, db.observations, async () => {
    const d = await readDiary()
    const selectedAt = Date.now()
    const insertId = newId()
    const saved: Plan[] = []
    if (!rows.length) throw new Error('담을 끼니를 골라 주세요.')
    for (const source of rows) {
      const input = planSchema.parse(source)
      if (input.first || input.date < today()) throw new Error('첫 재료와 날짜를 다시 확인해 주세요.')
      const row = presetPlanner(d, input.date, input.slot)(presetFrom(input))
      if (!row) throw new Error('이미 채운 끼니이거나 추천 조건이 바뀌었어요. 다시 확인해 주세요.')
      const item = present(
        planSchema.parse({ ...row, reason: row.manual ? row.reason : input.reason, selectedAt, insertId }),
      )
      d.plans.push(item)
      saved.push(item)
    }
    await db.plans.bulkAdd(saved)
    return saved
  })
}
export function undoOpenPlans(saved: Plan[]) {
  return db.transaction('rw', db.plans, db.meals, async () => {
    for (const item of saved) {
      const row = await db.plans.get(item.id)
      if (
        !item.insertId ||
        !sameChoice(row, item) ||
        (await db.meals.where('planId').equals(item.id).count())
      )
        throw new Error('이미 수정했거나 기록한 끼니가 있어 그대로 유지했어요.')
    }
    await db.plans.bulkDelete(saved.map((p) => p.id))
  })
}
export function clearData() {
  return db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) await table.clear()
  })
}
export function errorText(error: unknown) {
  if (error instanceof Error) {
    if (error.name === 'QuotaExceededError' || /quota/i.test(error.message))
      return '저장 공간이 부족해요. 사진 없이 다시 시도하거나 백업해 주세요.'
    if (/[\uac00-\ud7a3]/.test(error.message) && error.message.length < 160) return error.message
  }
  return '저장하지 못했어요. 이 브라우저의 저장 공간과 권한을 확인해 주세요.'
}
