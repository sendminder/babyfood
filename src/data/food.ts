export const ingredientNames = [
  '쌀',
  '당근',
  '단호박',
  '브로콜리',
  '애호박',
  '고구마',
  '감자',
  '사과',
  '소고기',
  '닭고기',
  '두부',
  '달걀',
  '시금치',
  '배',
  '대구',
  '바나나',
] as const
export type Ingredient = (typeof ingredientNames)[number]
export const commonAllergens = [
  '달걀',
  '우유',
  '대두',
  '밀',
  '땅콩',
  '호두',
  '잣',
  '참깨',
  '견과류',
  '생선',
  '새우',
  '게',
  '조개류',
  '오징어',
  '메밀',
  '복숭아',
  '토마토',
  '돼지고기',
  '소고기',
  '닭고기',
  '고등어',
  '아황산류',
]
export const allNames = Array.from(new Set([...ingredientNames, ...commonAllergens]))
export function spriteIndex(name: string) {
  return ingredientNames.findIndex((item) => item === name)
}
const aliases = new Map(
  Object.entries({
    계란: '달걀',
    계란흰자: '달걀흰자',
    계란노른자: '달걀노른자',
    완숙계란: '달걀',
    완숙달걀: '달걀',
    쇠고기: '소고기',
    소고기안심: '소고기',
    쇠고기안심: '소고기',
    쌀죽: '쌀',
    흰쌀: '쌀',
    닭가슴살: '닭고기',
    콩: '대두',
    유제품: '우유',
    밀가루: '밀',
    벌꿀: '꿀',
    대구살: '대구',
    순두부: '두부',
    연두부: '두부',
  }),
)
const components = new Map<string, string[]>([
  ['두부', ['대두']],
  ['요구르트', ['우유']],
  ['요거트', ['우유']],
  ['치즈', ['우유']],
  ['버터', ['우유']],
  ['분유', ['우유']],
  ['대구', ['생선']],
  ['고등어', ['생선']],
  ['호두', ['견과류']],
  ['잣', ['견과류']],
  ['두유', ['대두']],
  ['플레인요거트', ['우유']],
  ['그릭요거트', ['우유']],
  ['땅콩버터', ['땅콩']],
  ['달걀흰자', ['달걀']],
  ['달걀노른자', ['달걀']],
])
export const canonical = (s: string) => {
  const key = s.replace(/\s/g, '')
  return aliases.get(key) ?? (allNames.includes(key) || components.has(key) ? key : s.trim())
}
export function expandedFoods(names: string[]) {
  const result = new Set<string>()
  function add(value: string) {
    const name = canonical(value)
    if (result.has(name)) return
    result.add(name)
    for (const component of components.get(name) ?? []) add(component)
  }
  names.forEach(add)
  return Array.from(result)
}
export function conflicts(names: string[], blocked: string[]) {
  const candidates = expandedFoods(names)
  return blocked
    .map(canonical)
    .filter(
      (x) =>
        candidates.includes(x) || ((x === '달걀흰자' || x === '달걀노른자') && candidates.includes('달걀')),
    )
}

const methods: Record<Ingredient, string> = {
  쌀: '쌀을 씻고 충분히 끓여 알갱이가 부드럽게 풀어진 흰 쌀죽을 준비해요.',
  당근: '당근의 껍질을 벗겨 숟가락으로 쉽게 으깨질 만큼 푹 익혀요.',
  단호박: '단호박의 단단한 껍질과 씨를 제거하고 푹 쪄서 으깨요.',
  브로콜리: '브로콜리의 질긴 줄기를 떼고 부드러운 부분을 푹 익혀 곱게 다져요.',
  애호박: '애호박의 질긴 껍질과 단단한 씨를 제거하고 푹 익혀 으깨요.',
  고구마: '고구마를 푹 찐 뒤 껍질과 질긴 섬유를 제거하고 부드럽게 으깨요.',
  감자: '싹이 나거나 초록빛이 도는 감자는 사용하지 않아요. 껍질을 벗겨 푹 삶고 으깨요.',
  사과: '사과의 껍질과 씨를 제거하고 푹 익혀 부드럽게 갈아요.',
  소고기: '기름과 질긴 막을 제거한 살코기를 속까지 완전히 익혀 곱게 갈거나 다져요.',
  닭고기: '껍질과 뼈를 제거한 닭고기를 속까지 완전히 익히고 부드럽게 갈아요.',
  두부: '두부를 충분히 가열한 뒤 큰 덩어리가 없게 으깨요.',
  달걀: '달걀의 흰자와 노른자가 완전히 익을 때까지 삶아 곱게 으깨요.',
  시금치: '시금치를 깨끗이 씻고 질긴 줄기를 제거한 뒤 푹 데쳐 곱게 다져요.',
  배: '배의 껍질과 씨를 제거한 뒤 부드럽게 익혀 갈아요.',
  대구: '가시와 껍질을 제거한 대구를 속까지 완전히 익혀요. 가시를 다시 확인한 뒤 잘게 으깨요.',
  바나나: '잘 익은 바나나의 껍질과 질긴 섬유를 제거하고 큰 덩어리가 없도록 으깨요.',
}

export const curator = { version: '2026.12.2', status: 'example', reviewedBy: null } as const
export type Recipe = {
  id: string
  name: string
  ingredients: { name: Ingredient; grams: number }[]
  foods: Ingredient[]
  tile: number
  category: string
  minutes: number
  steps: string[]
  allergens: string[]
  iron: boolean
  topping?: true
}
export const categories = ['전체', '소고기', '닭고기', '채소·과일', '두부·달걀', '생선', '한 재료']
function dish(
  id: string,
  name: string,
  tile: number,
  minutes: number,
  parts: [Ingredient, number][],
): Recipe {
  const foods = parts.map(([f]) => f)
  const main = foods.find((f) => ['소고기', '닭고기', '두부', '달걀', '대구'].includes(f))
  const category =
    parts.length === 1
      ? '한 재료'
      : main === '두부' || main === '달걀'
        ? '두부·달걀'
        : main === '대구'
          ? '생선'
          : (main ?? '채소·과일')
  const steps = foods.map((food) => methods[food])
  if (foods.length > 1) {
    steps.push(
      foods.includes('쌀')
        ? '준비한 재료를 쌀죽과 섞고 고루 저어 충분히 가열해요.'
        : '익힌 재료를 섞어 덩어리 없이 부드럽게 으깨요.',
    )
  }
  steps.push(
    '아이가 익숙한 질감에 맞게 다듬고, 필요하면 끓인 물로 농도를 맞춰요. 먹이기 전에 온도를 확인해요.',
  )
  return {
    id,
    name,
    tile,
    minutes,
    category,
    foods,
    steps,
    ingredients: parts.map(([name, grams]) => ({ name, grams })),
    allergens: expandedFoods(foods).filter((f) => commonAllergens.includes(f)),
    iron: foods.includes('소고기'),
  }
}
function topping(id: string, tile: number, items: [Ingredient, number][]): Recipe {
  const label = items.map(([f]) => (f === '달걀' ? '완숙 달걀' : f === '대구' ? '대구살' : f)).join('·')
  const recipe = dish('top-' + id, label + ' 토핑', tile, items.length === 3 ? 30 : 25, [
    ['쌀', 60],
    ...items,
  ])
  recipe.topping = true
  recipe.steps = [
    methods.쌀,
    ...items.map(([food]) => methods[food]),
    '쌀죽을 그릇에 덜고 따로 익힌 토핑을 각각 올려요. 아이에게 익숙한 질감으로 곱게 갈거나 부드럽게 으깨 주세요.',
    '온도와 덩어리를 확인한 뒤 토핑을 조금씩 쌀죽과 섞어 주세요. 실제로 먹은 재료만 기록해요.',
  ]
  return recipe
}
export const toppingRecipes: Recipe[] = [
  topping('beef-broccoli-carrot', 0, [
    ['소고기', 10],
    ['브로콜리', 10],
    ['당근', 10],
  ]),
  topping('chicken-pumpkin-zucchini', 1, [
    ['닭고기', 10],
    ['단호박', 15],
    ['애호박', 10],
  ]),
  topping('tofu-spinach-carrot', 2, [
    ['두부', 15],
    ['시금치', 10],
    ['당근', 10],
  ]),
  topping('egg-broccoli', 3, [
    ['달걀', 10],
    ['브로콜리', 10],
  ]),
  topping('beef-zucchini', 4, [
    ['소고기', 10],
    ['애호박', 10],
  ]),
  topping('cod-carrot', 5, [
    ['대구', 10],
    ['당근', 10],
  ]),
  topping('chicken-sweetpotato-carrot', 6, [
    ['닭고기', 10],
    ['고구마', 15],
    ['당근', 10],
  ]),
  topping('beef-pumpkin-spinach', 7, [
    ['소고기', 10],
    ['단호박', 15],
    ['시금치', 10],
  ]),
  topping('tofu-broccoli-pumpkin', 8, [
    ['두부', 15],
    ['브로콜리', 10],
    ['단호박', 15],
  ]),
  topping('cod-zucchini', 9, [
    ['대구', 10],
    ['애호박', 10],
  ]),
  topping('egg-spinach', 10, [
    ['달걀', 10],
    ['시금치', 10],
  ]),
  topping('chicken-broccoli', 11, [
    ['닭고기', 10],
    ['브로콜리', 10],
  ]),
  topping('beef', -1, [['소고기', 10]]),
  topping('chicken', -1, [['닭고기', 10]]),
  topping('egg', -1, [['달걀', 10]]),
  topping('cod', -1, [['대구', 10]]),
  topping('tofu', -1, [['두부', 15]]),
]
export const recipes: Recipe[] = [
  dish('beef-zucchini', '소고기 애호박죽', 0, 25, [
    ['쌀', 60],
    ['소고기', 10],
    ['애호박', 10],
  ]),
  dish('chicken-pumpkin', '닭고기 단호박죽', 1, 25, [
    ['쌀', 60],
    ['닭고기', 10],
    ['단호박', 15],
  ]),
  dish('tofu-broccoli', '두부 브로콜리죽', 2, 20, [
    ['쌀', 60],
    ['두부', 15],
    ['브로콜리', 10],
  ]),
  dish('beef-carrot', '소고기 당근죽', 3, 25, [
    ['쌀', 60],
    ['소고기', 10],
    ['당근', 10],
  ]),
  dish('chicken-potato', '닭고기 감자죽', 4, 25, [
    ['쌀', 60],
    ['닭고기', 10],
    ['감자', 15],
  ]),
  dish('apple-sweetpotato', '고구마 사과 퓌레', 5, 20, [
    ['고구마', 40],
    ['사과', 20],
  ]),
  dish('egg-spinach', '완숙 달걀 시금치죽', 6, 25, [
    ['쌀', 60],
    ['달걀', 10],
    ['시금치', 10],
  ]),
  dish('cod-zucchini', '대구살 애호박죽', 7, 25, [
    ['쌀', 60],
    ['대구', 10],
    ['애호박', 10],
  ]),
  dish('pear-rice', '배 쌀죽', 8, 15, [
    ['쌀', 60],
    ['배', 15],
  ]),
  dish('chicken-broccoli', '닭고기 브로콜리죽', 9, 20, [
    ['쌀', 60],
    ['닭고기', 10],
    ['브로콜리', 10],
  ]),
  dish('beef-pumpkin', '소고기 단호박죽', 10, 25, [
    ['쌀', 60],
    ['소고기', 10],
    ['단호박', 15],
  ]),
  dish('tofu-carrot', '두부 당근죽', 11, 20, [
    ['쌀', 60],
    ['두부', 15],
    ['당근', 10],
  ]),
  dish('egg-rice', '완숙 달걀죽', -1, 25, [
    ['쌀', 60],
    ['달걀', 10],
  ]),
  dish('tofu-rice', '두부 쌀죽', -1, 20, [
    ['쌀', 60],
    ['두부', 15],
  ]),
  dish('cod-rice', '대구살 쌀죽', -1, 25, [
    ['쌀', 60],
    ['대구', 10],
  ]),
  dish('beef-rice', '소고기 쌀죽', -1, 25, [
    ['쌀', 60],
    ['소고기', 10],
  ]),
  dish('chicken-rice', '닭고기 쌀죽', -1, 25, [
    ['쌀', 60],
    ['닭고기', 10],
  ]),
  ...ingredientNames
    .filter((f) => !['소고기', '닭고기', '대구', '달걀', '시금치', '두부'].includes(f))
    .map((f) =>
      dish(
        'single-' + spriteIndex(f),
        f === '쌀' ? '부드러운 쌀죽' : f + ' 퓌레',
        -1,
        f === '바나나' ? 5 : 20,
        [[f, 30]],
      ),
    ),
  ...toppingRecipes,
]
export const recipeById = (id?: string) => recipes.find((r) => r.id === id)
export function recipeWeight(r: Recipe) {
  return r.ingredients.reduce((sum, part) => sum + part.grams, 0)
}
// Allocate leftover grams by largest remainder, keeping the batch total exact.
// These are preparation quantities only. Never infer intake from a recipe.
export function portions(recipe: Recipe, n: number, unit = recipeWeight(recipe), partGrams?: number[]) {
  if (!Number.isInteger(n) || n < 1 || n > 8 || !Number.isInteger(unit) || unit <= 0 || unit > 9999) return []
  if (partGrams) {
    if (
      !recipe.topping ||
      partGrams.length !== recipe.ingredients.length ||
      partGrams.some((g) => !Number.isInteger(g) || g < 1) ||
      partGrams.reduce((sum, g) => sum + g, 0) !== unit
    )
      return []
    return recipe.ingredients.map(({ name }, index) => ({ name, grams: partGrams[index] * n }))
  }
  const base = recipeWeight(recipe)
  const target = n * unit
  const parts = recipe.ingredients.map((part, i) => ({
    i,
    name: part.name,
    grams: Math.floor((part.grams * target) / base),
    remainder: (part.grams * target) % base,
  }))
  if (parts.some((part) => !part.grams)) return []
  const extras = target - parts.reduce((sum, p) => sum + p.grams, 0)
  const rounded = new Set(
    [...parts]
      .sort((a, b) => b.remainder - a.remainder || a.i - b.i)
      .slice(0, extras)
      .map((p) => p.i),
  )
  return parts.map(({ name, grams, i }) => ({ name, grams: grams + Number(rounded.has(i)) }))
}
export function ingredientLabel(f: string) {
  return f === '쌀' ? '익힌 쌀죽' : f === '바나나' ? '으깬 바나나' : '익힌 ' + f
}
export const sourceLinks = [
  [
    '질병관리청 · 영유아 식이영양',
    'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5212',
  ],
  [
    '질병관리청 · 아나필락시스',
    'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6684',
  ],
  ['WHO · 영유아 보충식 지침', 'https://www.who.int/publications/i/item/9789240081864'],
  ['ASCIA · 식품 알레르기 예방', 'https://allergy.org.au/hp/prevention/infant-feeding-guidelines/'],
  ['NIAID · 땅콩 도입과 사전 상담', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5217343/'],
  [
    'CDC · 질식 예방과 식품 형태',
    'https://www.cdc.gov/infant-toddler-nutrition/foods-and-drinks/choking-hazards.html',
  ],
  [
    'CDC · 아이의 배고픔과 포만 신호',
    'https://www.cdc.gov/infant-toddler-nutrition/mealtime/signs-your-child-is-hungry-or-full.html',
  ],
  [
    'NHS · 이유식과 쌀죽 보관 및 재가열',
    'https://www.nhs.uk/best-start-in-life/baby/weaning/safe-weaning/storing-and-reheating-food/',
  ],
  [
    'NHS · 식재료 손질과 질식 예방',
    'https://www.nhs.uk/best-start-in-life/baby/weaning/safe-weaning/preparing-food-safely/',
  ],
]
