import { addDays } from './dates'
import { portions, recipeById, type Ingredient } from './food'
import type { Diary } from './model'
import { checkPlan, completed } from './planner'

export type PrepPart = { name: Ingredient; grams: number; uses: number }
export const sum = (grams: number[]) => grams.reduce((a, b) => a + b, 0)
export function servingBreakdown(grams: number[]) {
  const counts = new Map<number, number>()
  for (const g of grams) counts.set(g, (counts.get(g) ?? 0) + 1)
  return [...counts].map(([size, number]) => size + ' g × ' + number + '끼').join(' · ')
}

// Count only unfinished, still eligible servings. Do not give a batch quantity for a first exposure.
export function preparation(data: Diary, start: string, days: 1 | 2 | 3 = 3) {
  const end = addDays(start, days - 1)
  const bases: number[] = []
  const included: string[] = []
  const first = new Set<string>()
  const toppings = new Map<Ingredient, PrepPart>()
  const others = new Map<Ingredient, PrepPart>()
  let count = 0,
    skipped = 0
  for (const plan of data.plans) {
    if (plan.date < start || plan.date > end || completed(plan, data.meals)) continue
    const recipe = recipeById(plan.recipeId)
    if (plan.manual || !recipe || checkPlan(plan, data)) {
      skipped++
      continue
    }
    const parts = portions(recipe, 1, plan.unitGrams, plan.partGrams)
    if (!parts.length) {
      skipped++
      continue
    }
    count++
    included.push(
      plan.id +
        '/' +
        recipe.id +
        '/' +
        (plan.unitGrams ?? '') +
        (plan.partGrams ? '/' + plan.partGrams.join(',') : ''),
    )
    for (const { name, grams } of parts) {
      if (plan.first === name && !data.profile.known.includes(name)) {
        first.add(name)
      } else if (name === '쌀') {
        bases.push(grams)
      } else {
        const map = recipe.topping ? toppings : others
        const previous = map.get(name)
        map.set(name, { name, grams: grams + (previous?.grams ?? 0), uses: 1 + (previous?.uses ?? 0) })
      }
    }
  }
  const key = [start, days, ...included.sort(), ...first].join('|')
  return {
    key,
    count,
    skipped,
    bases,
    riceTotal: sum(bases),
    first: [...first],
    toppings: [...toppings.values()],
    others: [...others.values()],
  }
}
