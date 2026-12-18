import { ageOn } from './age'
import { addDays, validDay } from './dates'
import { conflicts, recipeById, recipeWeight } from './food'
import { isEaten, type Diary, type MealPreset, type Plan } from './model'
import { checkPlan, entry, heldFoods, manualEntry, openSlots, pendingFoods } from './planner'

// Never reuse a date, lock, introduction, photo, or amount eaten as a serving.
export function presetFrom(p: Plan): MealPreset {
  if (p.manual) return { name: p.name, foods: p.foods }
  return {
    name: p.name,
    foods: p.foods,
    recipeId: p.recipeId,
    unitGrams: p.unitGrams,
    partGrams: p.partGrams,
  }
}
export function presetKey(p: MealPreset) {
  return JSON.stringify([p.recipeId, p.name, p.foods, p.unitGrams, p.partGrams])
}
export function presetDetail(p: MealPreset) {
  const recipe = recipeById(p.recipeId)
  if (!recipe) return p.foods.length ? p.foods.join(' · ') : '직접 입력 · 원재료 확인'
  const weight = (p.unitGrams ?? recipeWeight(recipe)) + ' g'
  if (p.partGrams)
    return (
      weight +
      ' · ' +
      p.foods.map((name, i) => (i === 0 ? '쌀죽' : name) + '\u00a0' + p.partGrams![i] + '\u00a0g').join(' / ')
    )
  return weight + ' · ' + (recipe.topping ? '토핑 이유식' : recipe.category)
}

export function presetPlanner(d: Diary, day: string, slot: number) {
  const { profile: p } = d
  const free = validDay(day) && openSlots(d, day).includes(slot)
  const count = ageOn(p, day).count
  const held = heldFoods(p)
  const pending = pendingFoods(d)
  const firsts = new Set(
    d.plans.flatMap((row) => (row.first && !p.known.includes(row.first) ? [row.first] : [])),
  )
  return (preset: MealPreset): Plan | undefined => {
    if (!free || p.uncertainReaction || conflicts(preset.foods, held).length) return
    if (preset.foods.some((f) => pending.includes(f) || firsts.has(f))) return
    const recipe = recipeById(preset.recipeId)
    let row: Plan
    if (preset.recipeId) {
      if (
        !recipe ||
        slot >= count ||
        recipe.name !== preset.name ||
        recipe.foods.join('|') !== preset.foods.join('|')
      )
        return
      row = { ...entry(day, slot, recipe), unitGrams: preset.unitGrams, partGrams: preset.partGrams }
    } else {
      if (preset.unitGrams || preset.partGrams) return
      if (!preset.foods.length && (p.held.length || p.blocked.length)) return
      if (p.held.length && preset.foods.some((f) => !p.known.includes(f))) return
      row = manualEntry(day, slot, preset.name, preset.foods)
    }
    if (checkPlan(row, d)) return
    return row
  }
}

export type QuickMeal = { key: string; menu: MealPreset; row: Plan; pinned: boolean }
export function quickMeals(d: Diary, day: string, slot: number, rankSlot = slot) {
  const result: QuickMeal[] = []
  const seen = new Set<string>()
  const plan = presetPlanner(d, day, slot)
  function add(menu: MealPreset, pinned = false) {
    const key = presetKey(menu)
    if (seen.has(key)) return
    seen.add(key)
    const row = plan(menu)
    if (row) result.push({ key, menu, row, pinned })
  }
  for (const menu of d.profile.pinnedMeals ?? []) add(menu, true)
  const known = new Set(d.profile.known)
  const byId = new Map(d.plans.map((p) => [p.id, p]))
  const recents: { menu: MealPreset; at: number; day: string; slot?: number }[] = []
  for (const m of d.meals) {
    const original = m.planId ? byId.get(m.planId) : undefined
    if (original) byId.delete(original.id)
    if (!isEaten(m) || !m.foods.every((f) => m.eaten.includes(f))) continue
    const same =
      original &&
      m.name === original.name &&
      m.recipeId === original.recipeId &&
      original.foods.length === m.foods.length &&
      original.foods.every((f) => m.eaten.includes(f))
    recents.push({
      menu: same ? presetFrom(original) : { recipeId: m.recipeId, name: m.name, foods: m.foods },
      at: Math.max(m.createdAt, original?.selectedAt ?? 0),
      day: m.date,
      slot: original?.slot,
    })
  }
  for (const p of byId.values()) {
    if (p.first && !known.has(p.first)) continue
    recents.push({ menu: presetFrom(p), at: p.selectedAt ?? 0, day: p.date, slot: p.slot })
  }
  // A future date on a legacy plan must not outrank a menu just picked or logged.
  recents.sort(
    (a, b) =>
      b.at - a.at || Number(b.slot === rankSlot) - Number(a.slot === rankSlot) || b.day.localeCompare(a.day),
  )
  for (const { menu } of recents) add(menu)
  for (const id of d.profile.favorites) {
    const r = recipeById(id)
    if (r) add({ recipeId: r.id, name: r.name, foods: [...r.foods] })
  }
  return result
}

// Start at the requested meal, never silently skip it or backfill an earlier slot.
export function upcomingSlots(d: Diary, start: string, firstSlot: number) {
  if (!validDay(start)) return []
  const positions: { day: string; slot: number }[] = []
  for (let i = 0; i < 3; i++) {
    const day = addDays(start, i)
    const age = ageOn(d.profile, day)
    if (age.automatic && !age.supported) break
    for (const slot of openSlots(d, day)) {
      if (slot < age.count && (i || slot >= firstSlot)) positions.push({ day, slot })
    }
  }
  if (positions[0]?.day !== start || positions[0]?.slot !== firstSlot) return []
  return positions
}
