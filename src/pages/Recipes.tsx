import { useState } from 'react'
import { BookHeart, CalendarPlus, Check, Clock3, Heart, Minus, Plus, Search, X } from 'lucide-react'
import { useApp, type PortionChoice } from '../appContext'
import {
  canonical,
  categories,
  conflicts,
  ingredientLabel,
  portions,
  recipeWeight,
  recipes,
  type Recipe,
} from '../data/food'
import {
  checkPlan,
  completed,
  dishProblem,
  eligibleNew,
  eligibility,
  entry,
  heldFoods,
  openSlots,
  recipePause,
} from '../data/planner'
import { planKey, slots, type Plan, type Serving } from '../data/model'
import { ageOn } from '../data/age'
import { MealDate } from '../components/QuickMeals'
import { applyPlans, changeProfile, errorText, savePlanServing } from '../data/store'
import { bowlWeight, cookerSteps, kitchenValue, matchesRecipe, supportsCooker } from '../data/kitchen'
import { BaseGuide, CookerBanner, CubeCalculator } from '../components/Cooker'
import { CookAction, CookBookmark } from '../components/GuidedRecipe'
import { DishArt, Favorite, FoodArt, Problem, RecipeTile, SheetFrame } from '../components/Common'

export function Recipes() {
  const [category, setCategory] = useState('전체')
  const [search, setSearch] = useState('')
  const [favorites, setFavorites] = useState(false)
  const [familiar, setFamiliar] = useState(false)
  const [quick, setQuick] = useState(false)
  const [showExcluded, setShowExcluded] = useState(false)
  const [style, setStyle] = useState('전체')
  const { profile, open } = useApp()
  const hasExclusions = !!(profile.held.length || profile.blocked.length)
  const term = canonical(search).replaceAll(' ', '')
  const matches = recipes.filter(
    (r) =>
      (style === '전체' || (style === '토핑 이유식') === !!r.topping) &&
      (!favorites || profile.favorites.includes(r.id)) &&
      (category === '전체' || r.category === category) &&
      (!quick || (r.minutes <= 20 && !(profile.kitchen?.myCooker && supportsCooker(r)))) &&
      (!familiar || r.foods.every((f) => profile.known.includes(f))) &&
      (showExcluded || !conflicts(r.foods, heldFoods(profile)).length) &&
      matchesRecipe(r, term),
  )
  return (
    <div className="recipes-page">
      <div className="between page-head">
        <h1>레시피</h1>
        <button className="chip-button" aria-pressed={favorites} onClick={() => setFavorites(!favorites)}>
          <Heart size={17} fill={favorites ? 'currentColor' : 'none'} />
          즐겨찾기
        </button>
      </div>
      <CookBookmark />
      <div className="search-box">
        <Search size={20} />
        <input
          type="search"
          autoComplete="off"
          value={search}
          placeholder="재료나 메뉴로 찾기"
          aria-label="재료나 메뉴로 찾기"
          onChange={(e) => setSearch(e.target.value)}
        />
        {search && (
          <button className="icon-button" aria-label="검색어 지우기" onClick={() => setSearch('')}>
            <X size={18} />
          </button>
        )}
      </div>
      <div className="segment recipe-methods">
        {['전체', '죽·퓌레', '토핑 이유식'].map((s) => (
          <button
            key={s}
            aria-pressed={style === s}
            onClick={() => {
              setStyle(s)
              setCategory('전체')
              setQuick(false)
            }}
          >
            {s}
          </button>
        ))}
      </div>
      <CookerBanner />
      <div className="filters">
        <select aria-label="재료 분류" value={category} onChange={(e) => setCategory(e.target.value)}>
          {categories
            .filter((c) => style !== '토핑 이유식' || !['채소·과일', '한 재료'].includes(c))
            .map((c) => (
              <option key={c} value={c}>
                {c === '전체' ? '모든 재료' : c}
              </option>
            ))}
        </select>
        {style !== '토핑 이유식' && (
          <button aria-pressed={quick} onClick={() => setQuick(!quick)}>
            <Check size={16} />
            20분 이내
          </button>
        )}
        {profile.known.length > 0 && (
          <button aria-pressed={familiar} onClick={() => setFamiliar(!familiar)}>
            <Check size={16} />
            먹어본 재료만
          </button>
        )}
      </div>
      {hasExclusions && (
        <button
          className="text-link"
          aria-pressed={showExcluded}
          onClick={() => setShowExcluded(!showExcluded)}
        >
          {showExcluded ? '제외·보류한 재료 숨기기' : '제외·보류한 재료도 표시'}
        </button>
      )}
      <div className="between wrap recipe-caption">
        <span>레시피 {matches.length}개</span>
        <button className="text-link" onClick={() => open({ type: 'source' })}>
          조리 예시와 안전 기준
        </button>
      </div>
      {matches.length ? (
        <div className="recipe-grid">
          {matches.map((r) => (
            <RecipeTile key={r.id} recipe={r} />
          ))}
        </div>
      ) : (
        <section className="empty-state">
          <BookHeart />
          <h2>{favorites ? '저장한 레시피가 없어요' : '일치하는 레시피가 없어요'}</h2>
          <button
            className="secondary"
            onClick={() => {
              setStyle('전체')
              setSearch('')
              setCategory('전체')
              setFavorites(false)
              setFamiliar(false)
              setQuick(false)
            }}
          >
            검색 조건 지우기
          </button>
        </section>
      )}
    </div>
  )
}

export function RecipeDetail({ recipe: r, plan }: { recipe: Recipe; plan?: Plan }) {
  const { profile, portions: counts, setPortion, open, log, notify, close, current, data } = useApp()
  const [localChoice, setLocalChoice] = useState<PortionChoice>({
    count: 1,
    grams: plan?.partGrams ? undefined : plan?.unitGrams?.toString(),
    parts: plan?.partGrams?.map(String),
  })
  const choice = plan ? localChoice : (counts[r.id] ?? { count: 1 })
  const { count, grams, parts } = choice
  const updatePortion = (value: PortionChoice) => (plan ? setLocalChoice(value) : setPortion(r.id, value))
  const base = recipeWeight(r)
  const partGrams = parts?.map((value) => kitchenValue(value) ?? 0)
  const unit = partGrams
    ? partGrams.reduce((sum, g) => sum + g, 0)
    : grams === undefined
      ? base
      : (kitchenValue(grams) ?? 0)
  const ingredients = portions(r, count, unit, partGrams)
  const unitGrams = unit === base && !partGrams ? undefined : unit
  const single = portions(r, 1, unit, partGrams)
  const canPlan = single.length > 0
  const changed =
    plan && (unit !== (plan.unitGrams ?? base) || partGrams?.join(',') !== plan.partGrams?.join(','))
  const [issue, setIssue] = useState('')
  const [saving, setSaving] = useState(false)
  const [planError, setPlanError] = useState('')
  const withCooker = supportsCooker(r) && !!profile.kitchen?.myCooker
  const steps = withCooker ? [...cookerSteps, ...r.steps.slice(1)] : r.steps
  async function changeTool(myCooker: boolean) {
    try {
      await changeProfile((p) => ({ ...p, kitchen: { ...p.kitchen, myCooker } }))
      setIssue('')
    } catch (e) {
      setIssue(errorText(e))
    }
  }
  const pause = recipePause(r, profile)
  const total = ingredients.reduce((n, x) => n + x.grams, 0)
  async function saveServing() {
    if (!plan || saving || !canPlan) return
    setSaving(true)
    try {
      await savePlanServing(plan, unitGrams, partGrams)
      close()
      notify('한 끼 준비량을 저장했어요')
    } catch (error) {
      setPlanError(errorText(error))
    } finally {
      setSaving(false)
    }
  }
  return (
    <SheetFrame
      title={r.topping ? '토핑 이유식' : '레시피'}
      footer={
        <>
          <Problem text={planError} />
          {changed ? (
            <button
              className="primary full"
              disabled={saving || !canPlan || !!checkPlan(plan, data)}
              onClick={saveServing}
            >
              <Check size={17} />
              {canPlan ? '이 끼니에 ' + unit + ' g 적용' : '한 끼 분량 확인'}
            </button>
          ) : (
            <div className={plan && plan.date > current ? 'button-stack' : 'split-buttons'}>
              {(!plan || plan.date <= current) && (
                <button className="secondary" onClick={() => log(plan ? { plan } : { recipe: r })}>
                  먹은 기록 남기기
                </button>
              )}
              <button
                className="primary"
                disabled={!!pause || !canPlan}
                onClick={() =>
                  open(
                    !profile.checked
                      ? { type: 'profile', next: r, unitGrams, partGrams }
                      : { type: 'schedule', recipe: r, unitGrams, partGrams },
                  )
                }
              >
                <CalendarPlus size={17} />
                {plan ? '다른 끼니에 담기' : '식단에 담기'}
              </button>
            </div>
          )}
        </>
      }
    >
      <div className="stack recipe-content">
        <div className="recipe-intro">
          <DishArt recipe={r} />
          <div className="flex-text">
            <span className="caption">
              <Clock3 size={15} />
              {withCooker ? '기기 시간 확인' : '약 ' + r.minutes + '분'} · 조리 예시
            </span>
            <h2>{r.name}</h2>
            <p>
              {r.allergens.length
                ? '확인할 재료 · ' + r.allergens.join(', ')
                : '모든 원재료를 확인해 주세요.'}
            </p>
          </div>
          <Favorite recipe={r} />
        </div>
        {!pause && (
          <CookAction
            disabled={!canPlan}
            recipe={r}
            count={count}
            unitGrams={unit}
            partGrams={partGrams}
            myCooker={withCooker}
          />
        )}
        {supportsCooker(r) && (
          <section className="tool-choice">
            <h3>쌀죽 베이스 준비</h3>
            <div className="segment">
              <button aria-pressed={!withCooker} onClick={() => changeTool(false)}>
                일반 조리
              </button>
              <button aria-pressed={withCooker} onClick={() => changeTool(true)}>
                마이쿠커
              </button>
            </div>
            <Problem text={issue} />
            {withCooker && <BaseGuide grams={ingredients[0]?.grams} count={count} />}
          </section>
        )}
        {pause && <Problem text={pause} />}
        {!pause && r.allergens.length > 0 && r.foods.some((f) => !profile.known.includes(f)) && (
          <p className="info-block">
            처음 먹는 식품은 한 번에 하나씩 소개해요. 아래 조리 분량은 알레르기 검사나 첫 섭취량 기준으로 쓰지
            마세요.
          </p>
        )}
        <section className="portion-block">
          <div className="between wrap">
            <h3>만들 분량</h3>
            <div className="stepper">
              <button
                aria-label="1회분 줄이기"
                disabled={count <= 1}
                onClick={() => updatePortion({ ...choice, count: count - 1 })}
              >
                <Minus size={18} />
              </button>
              <b aria-live="polite">{count}회분</b>
              <button
                aria-label="1회분 늘리기"
                disabled={count >= 8}
                onClick={() => updatePortion({ ...choice, count: count + 1 })}
              >
                <Plus size={18} />
              </button>
            </div>
          </div>
          <div className="between wrap portion-unit">
            {parts ? (
              <>
                <span aria-live="polite">한 끼 준비량{canPlan ? ' · ' + unit + ' g' : ''}</span>
                <button className="text-link" onClick={() => updatePortion({ count })}>
                  기본량으로
                </button>
              </>
            ) : grams === undefined ? (
              <>
                <span>한 번에 준비할 양 · {base} g</span>
                <button className="text-link" onClick={() => updatePortion({ count, grams: String(base) })}>
                  g으로 조절
                </button>
              </>
            ) : (
              <>
                <label>
                  한 번에 준비할 양 (g)
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={grams}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => updatePortion({ count, grams: e.target.value })}
                  />
                </label>
                <button className="text-link" onClick={() => updatePortion({ count })}>
                  기본량으로
                </button>
              </>
            )}
          </div>
          <p className="hint">
            손질·조리한 재료의 무게예요. 먹는 양은 아이의 배고픔과 포만 신호에 맞춰 주세요.
          </p>
          {r.topping && !parts && (
            <button
              className="text-link"
              disabled={!canPlan}
              onClick={() => updatePortion({ count, parts: single.map((p) => String(p.grams)) })}
            >
              쌀죽과 토핑 따로 조절
            </button>
          )}
          {parts && (
            <div className="parts-editor">
              <p>한 끼에 쓸 양을 입력해요. 입력 단위는 g이에요.</p>
              {r.ingredients.map(({ name }, i) => (
                <label key={name} className="weight-row">
                  <FoodArt food={name} />
                  <span className="flex-text">
                    {ingredientLabel(name)}
                    {count > 1 && (
                      <small>
                        {count}회분 · {ingredients[i]?.grams ?? '—'} g
                      </small>
                    )}
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={parts[i]}
                    aria-label={ingredientLabel(name) + ' 한 끼 (g)'}
                    aria-invalid={!partGrams?.[i]}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) =>
                      updatePortion({ count, parts: parts.map((g, j) => (i === j ? e.target.value : g)) })
                    }
                  />
                </label>
              ))}
            </div>
          )}
          {!!ingredients.length && !canPlan && (
            <Problem text="식단에 담으려면 한 끼에 쓸 각 재료가 1 g 이상이어야 해요." />
          )}
          {!ingredients.length ? (
            <Problem
              text={
                parts
                  ? unit > 9999
                    ? '한 끼 재료 합계는 9,999 g까지 입력할 수 있어요.'
                    : '각 재료의 한 끼 무게를 1 g 이상의 정수로 입력해 주세요.'
                  : !unit
                    ? '준비할 양을 양의 정수로 입력해 주세요.'
                    : '1 g 미만인 재료가 있어요. 만들 분량을 늘려 주세요.'
              }
            />
          ) : (
            <>
              {!parts && (
                <ul className="parts">
                  {ingredients.map((x, i) => (
                    <li key={x.name}>
                      <FoodArt food={x.name} />
                      <span className="flex-text">
                        {r.topping && <small>{i ? '토핑 ' + i : '베이스'}</small>}
                        {ingredientLabel(x.name)}
                      </span>
                      <span className="part-amount">
                        <b>{x.grams} g</b>
                        {count > 1 && <small>한 끼 {bowlWeight(x.grams, count)}</small>}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="between summary" aria-live="polite">
                <strong>재료 합계</strong>
                <strong>{total} g</strong>
              </div>
              {grams !== undefined && (
                <p className="hint">재료량을 1 g 단위로 맞췄어요. 농도를 맞출 물은 제외했어요.</p>
              )}
            </>
          )}
          {r.topping && <CubeCalculator parts={ingredients.slice(1)} />}
        </section>
        <section>
          <h3>만드는 법</h3>
          {profile.checked && <p className="hint">우리 아이에게 익숙한 질감 · {profile.texture}</p>}
          <ol className="recipe-steps">
            {steps.map((s, i) => (
              <li key={s}>
                <span>{i + 1}</span>
                <p>{s}</p>
              </li>
            ))}
          </ol>
        </section>
        <div className="info-block">
          <strong>준비할 때 기억해 주세요</strong>
          <p>
            손과 조리도구를 깨끗이 씻고 간을 따로 하지 않아요. 아이가 바로 앉은 상태에서 곁을 지켜 주세요.
          </p>
          <p>
            바로 먹지 않을 분량은 따로 소분해요. 먹다 남긴 음식은 버리고 해동한 음식은 다시 얼리지 않아요.
          </p>
          <p>식감은 아이의 발달에 맞춰 주세요. 사진과 분량은 이해를 돕기 위한 예시예요.</p>
        </div>
        <button className="text-link" onClick={() => open({ type: 'source' })}>
          영양·보관 기준과 출처 보기
        </button>
      </div>
    </SheetFrame>
  )
}

export function Schedule({
  recipe: r,
  day: given,
  slot: slotGiven,
  unitGrams,
  partGrams,
}: {
  recipe: Recipe
  day?: string
  slot?: number
} & Serving) {
  const { current, data, profile, close, open, notify, setStart, go } = useApp()
  const [day, setLocalDay] = useState(given ?? current)
  const firstFree = (date: string) => openSlots(data, date).find((i) => i < ageOn(profile, date).count) ?? 0
  const [slot, setSlot] = useState(slotGiven ?? firstFree(given ?? current))
  const [confirm, setConfirm] = useState(false)
  const [issue, setIssue] = useState('')
  const [busy, setBusy] = useState(false)
  const existing = data.plans.find((p) => p.id === planKey(day, slot))
  const info = ageOn(profile, day)
  const candidates = eligibleNew(data, existing?.id, current, day)
  const fresh = r.foods.find((f) => !profile.known.includes(f) && candidates.includes(f))
  const row = { ...entry(day, slot, r, fresh), unitGrams, partGrams }
  const reason =
    existing && (completed(existing, data.meals) || existing.locked)
      ? '기록했거나 고정한 끼니예요. 다른 자리를 골라 주세요.'
      : slot >= info.count || (!existing && !openSlots(data, day).includes(slot))
        ? '빈 끼니를 골라 주세요.'
        : dishProblem(r, profile, fresh, day) || checkPlan(row, data)
  const canSave = day >= current && !reason && (!fresh || confirm)
  async function save() {
    if (!canSave || busy) return
    try {
      setBusy(true)
      await applyPlans([row], false, undefined, existing ? [existing] : [])
      setStart(day)
      go('planner')
      close(true)
      notify('식단에 담았어요')
    } catch (err) {
      setIssue(errorText(err))
    } finally {
      setBusy(false)
    }
  }
  return (
    <SheetFrame
      title="식단에 담기"
      footer={
        <>
          <Problem text={issue} />
          <button className="primary full" disabled={!canSave || busy} onClick={save}>
            <Check size={19} />
            {existing ? '이 끼니 교체하기' : '식단에 담기'}
          </button>
        </>
      }
    >
      <div className="stack">
        <h2>{r.name}</h2>
        <div>
          <p>한 끼 준비량 · {unitGrams ?? recipeWeight(r)} g</p>
          {partGrams && (
            <small>{r.foods.map((f, i) => (i ? f : '쌀죽') + ' ' + partGrams[i] + ' g').join(' · ')}</small>
          )}
        </div>
        <MealDate
          date={day}
          select={(next) => {
            setLocalDay(next)
            setSlot(firstFree(next))
            setConfirm(false)
            setIssue('')
          }}
        />
        <div className="segment">
          {slots.slice(0, info.count).map((text, i) => (
            <button
              key={text}
              aria-pressed={i === slot}
              onClick={() => {
                setSlot(i)
                setConfirm(false)
              }}
            >
              {text}
            </button>
          ))}
        </div>
        {profile.birthDate && (
          <p className="hint">
            {info.label} · {info.stage}
            {info.supported ? ' · 하루 ' + info.count + '끼' : ''}
          </p>
        )}
        {existing && <p>기존 메뉴 · {existing.name}</p>}
        {reason ? (
          <>
            <Problem text={reason} />
            <button
              className="secondary"
              onClick={() => open(eligibility(profile, day) ? { type: 'profile' } : { type: 'foods' })}
            >
              추천 조건 확인하기
            </button>
          </>
        ) : fresh ? (
          <div className="info-block">
            <strong>{fresh} 처음 소개하기</strong>
            <p>
              아이가 건강할 때 새 재료를 한 번에 하나씩 소개하고 며칠 동안 반응을 살펴보세요. 알레르기 검사나
              진단을 대신할 수 없어요.
            </p>
            <label className="checkbox">
              <input type="checkbox" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} />
              이번 끼니에 처음으로 추가할게요.
            </label>
          </div>
        ) : (
          <p>{row.reason}</p>
        )}
      </div>
    </SheetFrame>
  )
}
