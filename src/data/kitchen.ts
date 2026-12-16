import type { Kitchen } from './model'
import type { Recipe } from './food'

export const myCookerLinks = [
  ['마이쿠커 사용설명서', 'https://myamyall.com/article/%EA%B3%B5%EC%A7%80%EC%82%AC%ED%95%AD/1/109/'],
  ['마이쿠커 레시피북', 'https://myamyall.com/article/%EA%B3%B5%EC%A7%80%EC%82%AC%ED%95%AD/1/108/'],
] as const

export const supportsCooker = (recipe: Recipe) => recipe.foods[0] === '쌀'
export function matchesRecipe(recipe: Recipe, term: string) {
  const query = term.replace(/\s/g, '').toLowerCase()
  const title = [recipe.name, recipe.foods.join(''), ...recipe.allergens, recipe.topping ? '토핑 이유식' : '']
  if (supportsCooker(recipe)) {
    title.push('쌀죽 베이스')
    // A short food search such as 두유 should never imply that the appliance's name is an ingredient.
    if (query.length >= 3)
      title.push('마이아 마이쿠커 3in1 분리형 두유제조기', '마이아 마이쿠커 두유제조기', 'MYA')
  }
  return title.some((label) => label.replaceAll(' ', '').toLowerCase().includes(query))
}
export function kitchenValue(text: string) {
  if (!text.trim()) return undefined
  return /^\d{1,4}$/.test(text) && Number(text) > 0 ? Number(text) : NaN
}

// Both numbers are the measured weight of prepared food. Do not mix volume, dry weight or cooking time into this calculation.
export function divideGrams(grams: number | undefined, size: number | undefined) {
  if (!grams || !size || !Number.isSafeInteger(grams) || !Number.isSafeInteger(size) || grams < 1 || size < 1)
    return
  return { full: Math.floor(grams / size), extra: grams % size }
}
export function cubeLabel(total: number, size: number) {
  const result = divideGrams(total, size)
  if (!result) return ''
  if (!result.full) return total + ' g 따로'
  return result.full + '개' + (result.extra ? ' + ' + result.extra + ' g' : '')
}
// Repeat a previously measured batch. Never extrapolate water, time or the appliance's capacity.
export function cookingRuns(needed: number, yieldPerRun?: number) {
  const portions = divideGrams(needed, yieldPerRun)
  if (!portions || !yieldPerRun) return
  const runs = portions.full + Number(portions.extra > 0)
  return { runs, extra: runs * yieldPerRun - needed }
}
export function bowlWeight(total: number, count: number) {
  if (!total || count <= 1) return total + ' g'
  const share = divideGrams(total, count)
  if (!share) return ''
  if (!share.extra) return share.full + ' g씩'
  return share.full + '~' + (share.full + 1) + ' g씩'
}
export function cookerMemo(k: Kitchen | undefined) {
  return [
    k?.mode,
    k?.riceGrams ? (k.riceState || '쌀') + ' ' + k.riceGrams + ' g' : k?.riceState,
    k?.waterMl ? '물 ' + k.waterMl + ' mL' : '',
    k?.minutes ? k.minutes + '분' : '',
  ]
    .filter(Boolean)
    .join(' · ')
}
export const cookerSteps = [
  '설명서의 쌀죽 조리법과 본체의 허용 재료, 최소·최대 눈금을 먼저 확인해요. 레시피의 쌀죽 무게는 조리 후 기준이에요.',
  '설명서에서 지정한 쌀의 상태와 물 양으로 쌀죽만 준비해요. 토핑은 따로 익혀요. 작동 중 뜨거운 증기에 주의하세요.',
  '기기 작동이 끝나면 쌀이 푹 익었는지, 질감과 온도가 아이에게 맞는지 확인해요. 그릇 무게를 빼고 완성한 쌀죽을 재요.',
]
