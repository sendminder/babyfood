import { conflicts, curator, portions, recipeById, type Ingredient } from './food'
import { cookerSteps, supportsCooker } from './kitchen'
import type { Cooking, Profile } from './model'
import { heldFoods } from './planner'

export type CookStep = {
  title: string
  body: string
  ingredient?: Ingredient
  grams?: number
  cooker?: 'setup' | 'cook' | 'measure'
}

// A bookmark stores quantities and an index, never executable steps or medical advice.
// Always resolve the current catalogue and recheck holds before showing it.
export function cookingGuide(state: Cooking | undefined, profile: Profile, day: string) {
  if (!state || state.date !== day || state.version !== curator.version) return
  const recipe = recipeById(state.recipeId)
  if (!recipe || conflicts(recipe.foods, heldFoods(profile)).length) return
  if (state.myCooker && !supportsCooker(recipe)) return
  const parts = portions(recipe, state.count, state.unitGrams, state.partGrams)
  if (!parts.length) return
  const steps: CookStep[] = []
  for (const [i, part] of parts.entries()) {
    if (i === 0 && state.myCooker) {
      steps.push(
        { title: '마이쿠커 준비', body: cookerSteps[0], ingredient: '쌀', cooker: 'setup' },
        { title: '쌀죽 조리', body: cookerSteps[1], ingredient: '쌀', cooker: 'cook' },
        {
          title: '완성한 쌀죽 소분',
          body: cookerSteps[2],
          ingredient: '쌀',
          grams: part.grams,
          cooker: 'measure',
        },
      )
    } else {
      steps.push({
        title: part.name === '쌀' ? '쌀죽 만들기' : part.name + (recipe.topping ? ' 토핑 준비' : ' 준비'),
        body: recipe.steps[i],
        ingredient: part.name,
        grams: part.grams,
      })
    }
  }
  const finish = recipe.steps.slice(parts.length)
  for (const [i, body] of finish.entries()) {
    steps.push({
      title: i === finish.length - 1 ? '질감과 온도 확인' : recipe.topping ? '토핑 올리기' : '재료 섞기',
      body,
    })
  }
  if (!Number.isInteger(state.index) || state.index < 0 || state.index > steps.length) return
  return { recipe, steps, parts, state }
}
export function sameCooking(a: Cooking, b: Cooking) {
  return (
    a.recipeId === b.recipeId &&
    a.version === b.version &&
    a.date === b.date &&
    a.count === b.count &&
    a.unitGrams === b.unitGrams &&
    a.myCooker === b.myCooker &&
    a.partGrams?.join(',') === b.partGrams?.join(',')
  )
}
