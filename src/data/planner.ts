import { addDays, today, validDay } from './dates'
import { ageOn } from './age'
import {
  canonical,
  conflicts,
  expandedFoods,
  ingredientNames,
  portions,
  recipeById,
  recipes,
  type Recipe,
} from './food'
import { isEaten, planKey, unique, type Diary, type Meal, type Plan, type Profile } from './model'

export function firstMeals(meals: Meal[]) {
  const map = new Map<string, Meal>()
  for (const m of meals) {
    if (!isEaten(m)) continue
    for (const food of m.eaten) {
      const prior = map.get(food)
      if (!prior || m.date + m.time < prior.date + prior.time) map.set(food, m)
    }
  }
  return map
}
// Group only explicitly selected ingredients. Titles and photographs do not establish exposure.
export function allergenHistory(d: Diary) {
  const groups = ['달걀', '대두', '우유', '밀', '땅콩', '견과류', '참깨', '생선', '새우', '게', '조개류']
  const first = firstMeals(d.meals)
  const known = expandedFoods(d.profile.known)
  const held = expandedFoods(d.profile.held)
  const blocked = expandedFoods(d.profile.blocked)
  const pending = expandedFoods(pendingFoods(d))
  return groups.map((name) => {
    const match = [...first.entries()]
      .filter(([food]) => expandedFoods([food]).includes(name))
      .sort(([, a], [, b]) => (a.date + a.time).localeCompare(b.date + b.time))[0]
    const [food, meal] = match ?? []
    const status = held.includes(name)
      ? '상담 전 보류'
      : blocked.includes(name)
        ? '식단 제외'
        : pending.includes(name)
          ? meal
            ? '관찰 중'
            : '섭취 미확인'
          : meal
            ? '먹은 기록 있음'
            : known.includes(name)
              ? '이전에 먹어봄'
              : '섭취 기록 없음'
    return { name, food, meal, status }
  })
}
export function eligibility(p: Profile, day = today()) {
  if (!validDay(day)) return '식단 날짜를 확인해 주세요.'
  const { age, supported } = ageOn(p, day)
  if (!p.checked || age === '모름') return '식단 설정에서 생년월일이나 현재 월령을 선택해 주세요.'
  if (!supported) return '자동 추천은 이유식을 먹을 준비가 된 생후 6~11개월에 제공해요.'
  if (p.ready !== 'yes') return '목 가누기, 지지받아 앉기, 삼키기 등 준비 신호를 먼저 확인해 주세요.'
  if (p.risk === 'unknown') return '식단 설정에서 의료진과 상담이 필요한 경우에 해당하는지 확인해 주세요.'
  if (p.risk !== 'none') return '이전 반응이나 개별 진료가 필요하면 의료진과 먼저 상의해 주세요.'
  if (p.uncertainReaction) return '원인이 불확실한 반응이 있어요. 상담 후 추천 설정을 확인해 주세요.'
  return ''
}
export function heldFoods(p: Profile) {
  // Keep the original suspects for review. Match their components during planning too.
  return unique([...p.blocked, ...expandedFoods(p.held), '꿀'])
}
export function releaseHolds(p: Profile, selected: string[], clearUnknown: boolean): Profile {
  const related = expandedFoods(p.held.filter((f) => selected.includes(f)))
  return {
    ...p,
    held: p.held.filter((f) => !selected.includes(f)),
    uncertainReaction: clearUnknown ? false : p.uncertainReaction,
    // Consultation clears a pause. It does not approve the food or any related recipe for automatic reuse.
    known: p.known.filter((f) => !conflicts([f], related).length),
  }
}
export function recipePause(r: Recipe, p: Profile) {
  const forbidden = conflicts(r.foods, heldFoods(p))
  if (forbidden.length) return '제외·보류 중인 재료가 있어요. ' + forbidden.join(' · ')
  if (p.uncertainReaction) return '원인이 불확실한 반응이 있어요. 의료진과 먼저 상의해 주세요.'
  if (p.held.length && r.foods.some((f) => !p.known.includes(f)))
    return '반응 기록이 있어요. 새 재료를 소개하기 전에 의료진과 상의해 주세요.'
  return ''
}
export function pendingMeals(d: Diary) {
  const result = new Map<string, Meal>()
  const excluded = heldFoods(d.profile)
  const known = new Set(d.profile.known)
  // A past consultation must not be reused for a later meal, even on the same day.
  for (const meal of d.meals) {
    for (const f of [...meal.eaten, ...meal.unsure]) {
      if (known.has(f) || meal.reviewedFoods?.includes(f)) continue
      const before = result.get(f)
      if (before && before.date + before.time >= meal.date + meal.time) continue
      if (!before && conflicts([f], excluded).length) continue
      result.set(f, meal)
    }
  }
  return result
}
export function pendingFoods(d: Diary) {
  return [...pendingMeals(d).keys()]
}
export function eligibleNew(d: Diary, replacingId?: string, anchor?: string, day = anchor ?? today()) {
  if (eligibility(d.profile, day) || d.profile.held.length || pendingFoods(d).length) return []
  if (
    d.plans.some(
      (plan) =>
        plan.id !== replacingId &&
        plan.first &&
        (!anchor || plan.date >= anchor) &&
        !d.profile.known.includes(plan.first) &&
        !d.meals.some((m) => m.planId === plan.id),
    )
  )
    return []
  return ingredientNames.filter(
    (f) =>
      !d.profile.known.includes(f) &&
      !conflicts([f], heldFoods(d.profile)).length &&
      recipes.some((r) => r.foods.includes(f) && !dishProblem(r, d.profile, f, day)),
  )
}
// All suggestions use the built-in catalogue. Free text, unknown ingredients and uploaded
// recipe definitions never become planning candidates.
export function dishProblem(r: Recipe, p: Profile, first?: string, day = today()) {
  const limit = eligibility(p, day)
  if (limit) return limit
  const catalog = recipeById(r.id)
  if (!catalog || catalog.foods.join('|') !== r.foods.join('|')) return '구성 재료를 다시 확인해 주세요.'
  const pause = recipePause(r, p)
  if (pause) return pause
  const unknown = r.foods.filter((x) => !p.known.includes(canonical(x)))
  if (unknown.length > 1) return '처음인 재료가 두 가지 이상이에요.'
  if (unknown.length && first !== unknown[0]) return unknown[0] + ' 도입 여부를 먼저 확인해 주세요.'
  return ''
}
export function checkPlan(plan: Plan, d: Diary) {
  if (plan.manual) {
    const excluded = conflicts(plan.foods, heldFoods(d.profile))
    if (excluded.length) return excluded.join(' · ') + ' 제외 또는 상담 보류'
    return d.profile.uncertainReaction ? '원인이 불확실한 반응이 있어요. 의료진과 상의해 주세요.' : ''
  }
  const r = recipeById(plan.recipeId)
  if (!r || r.foods.join('|') !== plan.foods.join('|') || plan.name !== r.name)
    return '식단 구성을 다시 확인해 주세요.'
  if (
    (plan.unitGrams !== undefined || plan.partGrams) &&
    !portions(r, 1, plan.unitGrams, plan.partGrams).length
  )
    return '한 끼에 쓸 재료가 각각 1 g 이상이 되도록 분량을 늘려 주세요.'
  const reason = dishProblem(r, d.profile, plan.first, plan.date)
  if (reason) return reason
  if (plan.first && !d.profile.known.includes(plan.first)) {
    if (pendingFoods(d).length) return '관찰 중인 재료가 있어요. 재료 수첩을 확인해 주세요.'
    if (
      d.plans.some(
        (item) =>
          item.first &&
          item.id !== plan.id &&
          (item.date < plan.date || (item.date === plan.date && item.slot < plan.slot)) &&
          !d.profile.known.includes(item.first) &&
          !d.meals.some((m) => m.planId === item.id),
      )
    )
      return '앞선 첫 재료 기록을 확인해 주세요.'
  }
  return ''
}
export function entry(day: string, slot: number, r: Recipe, first?: string): Plan {
  const reason = first
    ? first + ' 한 가지만 처음이에요.'
    : r.iron
      ? '철분 공급원인 소고기를 넣었어요.'
      : r.foods.length === 1
        ? '먹어본 한 가지 재료로 준비해요.'
        : '먹어본 재료로 구성했어요.'
  return {
    id: planKey(day, slot),
    date: day,
    slot,
    recipeId: r.id,
    foods: [...r.foods],
    name: r.name,
    locked: false,
    first,
    reason,
  }
}
export function completed(plan: Plan, meals: Meal[]) {
  return meals.some((m) => m.planId === plan.id)
}
export function dayPlans(plans: Plan[], day: string) {
  return plans.filter((p) => p.date === day).sort((a, b) => a.slot - b.slot)
}
export function openSlots(d: Diary, day: string, editingId?: string) {
  const plans = dayPlans(d.plans, day)
  const extra = d.meals.filter((m) => m.date === day && !plans.some((p) => m.planId === p.id)).length
  const free = [0, 1, 2].filter((slot) => !plans.some((p) => p.slot === slot)).slice(extra)
  if (editingId) {
    const edited = plans.find((p) => p.id === editingId && p.manual && !completed(p, d.meals))
    if (edited) free.push(edited.slot)
  }
  return free.sort((a, b) => a - b)
}
export function manualEntry(day: string, slot: number, name: string, foods: string[]): Plan {
  return {
    id: planKey(day, slot),
    date: day,
    slot,
    manual: true,
    name: name.trim(),
    foods: unique(foods.map(canonical)),
    locked: true,
    reason: '직접 정한 메뉴예요. 원재료와 섭취 가능 여부를 확인해 주세요.',
  }
}
export function otherChoices(plan: Plan, d: Diary) {
  if (plan.manual) return []
  if (checkPlan(plan, d) && eligibility(d.profile, plan.date)) return []
  const first =
    plan.first && eligibleNew(d, plan.id, plan.date).includes(plan.first as (typeof ingredientNames)[number])
      ? plan.first
      : undefined
  return recipes
    .filter((r) => r.id !== plan.recipeId && !dishProblem(r, d.profile, first, plan.date))
    .map((r) => entry(plan.date, plan.slot, r, first && r.foods.some((f) => f === first) ? first : undefined))
}

export type PlanDraft = {
  plans: Plan[]
  missing: number
  skipped: number
  problem: string
  canShuffle: boolean
}
export function firstSupportedDay(p: Profile, start: string) {
  if (!validDay(start)) return
  return [start, addDays(start, 1), addDays(start, 2)].find((d) => !eligibility(p, d))
}
export function buildDraft(
  data: Diary,
  start: string,
  requested?: string,
  round = 0,
  useStock: string[] = [],
  preferToppings = !!data.profile.preferToppings,
  mode: 'replace' | 'empty' = 'replace',
): PlanDraft {
  const { profile: p } = data
  const firstDay = firstSupportedDay(p, start)
  const blank = { plans: [], missing: 0, skipped: 0, canShuffle: false }
  let canShuffle = false
  if (!firstDay) return { ...blank, problem: eligibility(p, start) }
  if (requested && !eligibleNew(data, undefined, start, firstDay).some((x) => x === requested)) {
    return { ...blank, problem: '새 재료 선택을 다시 확인해 주세요.' }
  }
  const pickStyle = (items: Recipe[]) => {
    const preferred = items.filter((r) => Boolean(r.topping) === preferToppings)
    return preferred.length ? preferred : items
  }
  const familiar = pickStyle(recipes.filter((r) => !dishProblem(r, p, undefined, firstDay)))
  const intro = pickStyle(
    recipes.filter((r) => r.foods.some((f) => f === requested) && !dishProblem(r, p, requested, firstDay)),
  )
  const result: Plan[] = []
  const previous = data.meals
    .filter((m) => m.date < start && isEaten(m))
    .slice(0, 5)
    .map((m) => m.recipeId)
  let first = requested,
    missing = 0,
    skipped = 0
  for (let i = 0; i < 3; i++) {
    const date = addDays(start, i)
    if (eligibility(p, date)) continue
    const { age, count } = ageOn(p, date)
    const logs = data.meals.filter((m) => m.date === date)
    let unassigned = logs.filter((m) => !m.planId || !data.plans.some((plan) => plan.id === m.planId)).length
    let hasIron = logs.some((m) => m.eaten.includes('소고기'))
    const kept = dayPlans(data.plans, date).filter(
      (x) => !completed(x, data.meals) && (mode === 'empty' || x.locked || x.first),
    )
    const fixedIds = kept.map((x) => x.recipeId)
    hasIron ||= kept.some((x) => !checkPlan(x, data) && !!recipeById(x.recipeId)?.iron)
    for (let slot = 0; slot < count; slot++) {
      const key = planKey(date, slot)
      const existing = data.plans.find((item) => item.id === key)
      if (existing && completed(existing, data.meals)) {
        skipped++
        continue
      }
      if (existing && (mode === 'empty' || existing.locked || existing.first)) {
        skipped++
        continue
      }
      if (unassigned && !existing) {
        unassigned--
        skipped++
        continue
      }
      const candidates = first ? intro : familiar
      if (!candidates.length) {
        missing++
        continue
      }
      const recent = [...result.map((r) => r.recipeId).reverse(), ...previous]
      const todayFoods = new Set(
        [...kept, ...result.filter((x) => x.date === date)]
          .flatMap((x) => x.foods)
          .concat(logs.flatMap((m) => m.eaten)),
      )
      const score = (r: Recipe) => {
        let value = (r.iron && !hasIron ? 7 : 0) + (r.foods.length > 1 ? 10 : 0)
        if (first && r.foods.length === 2) value += 3
        if (!first && age === '6개월') value += r.foods.length <= 2 ? 6 : 0
        else if (!first && r.foods.length >= 3) value += 3
        if (!first && age === '9~11개월') {
          value += r.foods.filter((f) => f !== '쌀' && !todayFoods.has(f)).length * 2
        }
        if (fixedIds.includes(r.id)) value -= 24
        if (r.foods.some((f) => useStock.includes(f))) value += 5
        if (recent[0] === r.id) value -= 24
        if (recent.slice(1, 5).includes(r.id)) value -= 8
        if (recent[0] && recipeById(recent[0])?.category === r.category) value -= 3
        return value
      }
      const choices = candidates
        .map((recipe) => ({ recipe, score: score(recipe) }))
        .sort((a, b) => b.score - a.score)
      const tied = choices.filter((c) => c.score === choices[0].score)
      if (tied.length > 1) canShuffle = true
      const best = tied[round % tied.length].recipe
      const plan = entry(date, slot, best, first)
      if (!first && p.birthDate && !best.iron) {
        plan.reason =
          age === '6개월' && best.foods.length <= 2
            ? '익숙한 재료로 간단하게 시작해요.'
            : age === '9~11개월'
              ? '먹어본 재료를 다양하게 조합했어요.'
              : plan.reason
      }
      if (!first && best.foods.some((f) => useStock.includes(f)))
        plan.reason = '가지고 있는 ' + best.foods.filter((f) => useStock.includes(f)).join(' · ') + ' 활용'
      result.push(plan)
      hasIron ||= best.iron
      first = undefined
    }
  }
  return {
    plans: result,
    canShuffle,
    missing,
    skipped,
    problem: first
      ? '첫 재료를 넣을 수 있는 자리가 없어요. 선택을 바꿔 주세요.'
      : !result.length
        ? missing
          ? '선택한 재료로 만들 메뉴가 없어요. 사용 가능한 재료를 확인해 주세요.'
          : mode === 'empty'
            ? '빈 끼니가 없어요. 시작 날짜나 채울 범위를 바꿔 보세요.'
            : '이미 기록했거나 고정한 끼니예요. 시작 날짜를 바꿔 보세요.'
        : '',
  }
}
