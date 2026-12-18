import { z } from 'zod'
import { today, validDay } from './dates'
import { ingredientNames } from './food'

export const amounts = ['안 먹음', '조금', '반쯤', '다 먹음', '양 모름'] as const
export type Amount = (typeof amounts)[number]
export const slots = ['첫 끼', '두 번째 끼', '세 번째 끼'] as const
export const textures = ['곱게 간 질감', '부드럽게 으깬 질감', '잘게 다진 질감'] as const
export const ages = ['6개월 미만', '6개월', '7~8개월', '9~11개월', '12개월 이상', '모름'] as const
export const symptoms = [
  '피부 발진',
  '두드러기',
  '입술·얼굴 부기',
  '구토',
  '설사',
  '기침·쌕쌕거림',
  '기타',
] as const
export const choices = ['먹었어요', '안 먹었어요', '모르겠어요'] as const
export type Taste = (typeof choices)[number]
export const statusLabels = ['아직 미기록', '지금까지 특이사항 못 봄', '이상 반응 의심'] as const

const date = z.string().refine(validDay)
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
const id = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[a-zA-Z0-9:_-]+$/)
const food = z.string().min(1).max(40)
const foods = z.array(food).max(150)
const title = z.string().trim().min(1).max(100)
const note = z.string().max(1500)
const grams = z.number().int().min(0).max(5000)
const kitchenNumber = z.number().int().min(1).max(9999)
const cubeWeight = z.number().int().positive().max(999)
export const kitchenSchema = z.object({
  myCooker: z.boolean(),
  mode: z.string().max(32).optional(),
  riceState: z.enum(['생쌀', '불린 쌀', '밥', '기타']).optional(),
  riceGrams: kitchenNumber.optional(),
  waterMl: kitchenNumber.optional(),
  minutes: kitchenNumber.optional(),
  cookedGrams: kitchenNumber.optional(),
  servingGrams: kitchenNumber.optional(),
  note: z.string().max(300).optional(),
  cubeGrams: cubeWeight.optional(),
  cubeByFood: z.partialRecord(z.enum(ingredientNames), cubeWeight).optional(),
})
export type Kitchen = z.infer<typeof kitchenSchema>
const cookingSchema = z.object({
  id,
  date,
  version: z.string().max(32),
  recipeId: id,
  count: z.number().int().min(1).max(8),
  unitGrams: kitchenNumber,
  partGrams: z.array(kitchenNumber).min(2).max(4).optional(),
  myCooker: z.boolean(),
  index: z.number().int().min(0).max(20),
})
export type Cooking = z.infer<typeof cookingSchema>
export const presetSchema = z
  .object({
    name: title,
    foods,
    recipeId: id.optional(),
    unitGrams: kitchenNumber.optional(),
    partGrams: z.array(kitchenNumber).min(2).max(4).optional(),
  })
  .refine((p) => p.recipeId || (!p.unitGrams && !p.partGrams))
export type MealPreset = z.infer<typeof presetSchema>
export const profileSchema = z.object({
  id: z.literal('home'),
  nickname: z.string().max(18),
  birthDate: date.refine((value) => value <= today()).optional(),
  autoCount: z.boolean().optional(),
  age: z.enum(ages),
  ready: z.enum(['yes', 'no', 'unsure']),
  texture: z.enum(textures),
  count: z.number().int().min(1).max(3),
  risk: z.enum(['unknown', 'none', 'consult', 'individual']),
  checked: z.union([date, z.literal('')]),
  known: foods,
  prior: foods.default([]),
  blocked: foods,
  held: foods,
  holdRevision: id.optional(),
  uncertainReaction: z.boolean(),
  favorites: z.array(id).max(200),
  pinnedMeals: z.array(presetSchema).optional(),
  kitchen: kitchenSchema.optional(),
  cooking: cookingSchema.optional(),
  preferToppings: z.boolean().optional(),
  prepChecklist: z
    .array(z.object({ key: z.string().max(2400), done: z.array(z.string().max(40)).max(40) }))
    .max(3)
    .optional(),
})
export type Profile = z.infer<typeof profileSchema>
export const initialProfile: Profile = {
  id: 'home',
  nickname: '',
  age: '모름',
  ready: 'unsure',
  texture: textures[0],
  count: 1,
  risk: 'unknown',
  checked: '',
  known: [],
  prior: [],
  blocked: [],
  held: [],
  uncertainReaction: false,
  favorites: [],
}
export const mealSchema = z
  .object({
    id,
    date,
    time,
    planId: id.optional(),
    name: title,
    recipeId: id.optional(),
    foods,
    eaten: foods,
    unsure: foods,
    // Applies only to these past exposures. It never makes an ingredient familiar.
    reviewedFoods: foods.optional(),
    amount: z.enum([...amounts, '직접 입력']),
    offered: grams.optional(),
    left: grams.optional(),
    grams: grams.optional(),
    memo: note,
    photoId: id.optional(),
    createdAt: z.number().int(),
  })
  .refine(
    (m) =>
      m.eaten.every((f) => m.foods.includes(f)) &&
      m.unsure.every((f) => m.foods.includes(f) && !m.eaten.includes(f)) &&
      (!m.reviewedFoods || m.reviewedFoods.every((f) => m.eaten.includes(f) || m.unsure.includes(f))) &&
      (m.amount !== '안 먹음' || (!m.eaten.length && !m.unsure.length)) &&
      (m.amount !== '직접 입력' || (m.grams !== undefined && m.grams > 0)) &&
      (m.left === undefined ||
        (m.offered !== undefined && m.left <= m.offered && m.grams === m.offered - m.left)),
  )
export type Meal = z.infer<typeof mealSchema>
export const planSchema = z
  .object({
    id,
    date,
    slot: z.number().int().min(0).max(2),
    name: title,
    foods,
    recipeId: id.optional(),
    first: food.optional(),
    locked: z.boolean(),
    reason: z.string().max(240),
    selectedAt: z.number().int().nonnegative().optional(),
    insertId: id.optional(),
    manual: z.literal(true).optional(),
    unitGrams: kitchenNumber.optional(),
    // In recipe order, always a full serving. The ingredient list cannot be edited this way.
    partGrams: z.array(kitchenNumber).min(2).max(4).optional(),
  })
  .refine(
    (p) =>
      p.id === planKey(p.date, p.slot) &&
      (!p.first || p.foods.includes(p.first)) &&
      (!p.partGrams ||
        (p.partGrams.length === p.foods.length &&
          p.partGrams.reduce((sum, value) => sum + value, 0) === p.unitGrams)) &&
      (p.manual ? !p.recipeId && !p.first && !p.unitGrams && p.locked : Boolean(p.recipeId)),
  )
export type Plan = z.infer<typeof planSchema>
export type Serving = Pick<Plan, 'unitGrams' | 'partGrams'>
export const planKey = (day: string, slot: number) => day + ':' + slot
export const observationSchema = z.object({
  id,
  mealId: id,
  date,
  time,
  status: z.enum([statusLabels[1], statusLabels[2]]),
  symptoms: z.array(z.enum(symptoms)).max(12),
  suspects: foods,
  memo: note,
})
export type Observation = z.infer<typeof observationSchema>
export type Diary = { profile: Profile; meals: Meal[]; plans: Plan[]; observations: Observation[] }
// ArrayBuffer also works in WebKit contexts that reject IndexedDB writes of Blobs.
export type Picture = { id: string; image: ArrayBuffer; thumb: ArrayBuffer }
export type LogDraft = {
  date: string
  time: string
  name: string
  recipeId?: string
  planId?: string
  mealId?: string
  foods: string[]
  tasted: Record<string, Taste>
  amount?: Amount
  memo: string
  exact: boolean
  offered: string
  left: string
  direct: string
  photo?: Picture
  removedPhoto?: boolean
  copiedFoods?: string[]
}
export type Pending = { id: 'draft'; draft: LogDraft; photoId?: string }
export function newId() {
  return (
    crypto.randomUUID?.() ??
    Array.from(crypto.getRandomValues(new Uint32Array(4)), (x) => x.toString(16)).join('-')
  )
}
export const unique = <T>(values: T[]) => Array.from(new Set(values))
export const toggle = <T>(xs: T[], x: T) => (xs.includes(x) ? xs.filter((v) => v !== x) : xs.concat(x))
export function amountText(m: Meal) {
  return m.grams !== undefined ? `${m.grams} g` : m.amount
}
export function exactAmount(offered: string, left: string, direct: string) {
  const parse = (s: string) => (/^\d{1,4}$/.test(s) && Number(s) <= 5000 ? Number(s) : NaN)
  if (direct) {
    const n = parse(direct)
    return Number.isFinite(n) ? { grams: n } : undefined
  }
  const [start, remain] = [parse(offered), parse(left)]
  if (!(start > 0 && remain <= start)) return undefined
  return { offered: start, left: remain, grams: start - remain }
}
export function isEaten(m: Meal) {
  return m.amount !== '안 먹음' && m.grams !== 0
}
export const orderedMeals = (ms: Meal[]) =>
  [...ms].sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time) || b.createdAt - a.createdAt)
