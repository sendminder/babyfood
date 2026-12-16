import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, ChefHat, ChevronRight, Sun } from 'lucide-react'
import { useApp } from '../appContext'
import { curator, ingredientLabel, type Recipe } from '../data/food'
import { cookingGuide, sameCooking } from '../data/guidance'
import { bowlWeight, cookerMemo } from '../data/kitchen'
import { newId, type Cooking } from '../data/model'
import { changeProfile, errorText } from '../data/store'
import { DishArt, FoodArt, Problem, SheetFrame } from './Common'
import { CookerIcon } from './Cooker'

export function CookAction({
  recipe,
  count,
  unitGrams,
  partGrams,
  myCooker,
  disabled,
}: {
  recipe: Recipe
  count: number
  unitGrams: number
  partGrams?: number[]
  myCooker: boolean
  disabled: boolean
}) {
  const { open, current, profile } = useApp()
  const active = cookingGuide(profile.cooking, profile, current)
  const state: Cooking = {
    id: 'new',
    recipeId: recipe.id,
    date: current,
    version: curator.version,
    count,
    unitGrams,
    partGrams,
    myCooker,
    index: 0,
  }
  const resume = active && sameCooking(active.state, state) ? active.state : undefined
  return (
    <button
      className="secondary full cook-start"
      disabled={disabled}
      onClick={() => open({ type: 'cook', cooking: resume ?? { ...state, id: newId() } })}
    >
      <ChefHat size={20} />
      {resume?.index ? resume.index + '단계부터 이어보기' : '한 단계씩 조리하기'}
      <ChevronRight size={17} />
    </button>
  )
}

export function CookBookmark() {
  const { profile, current, open } = useApp()
  const active = cookingGuide(profile.cooking, profile, current)
  if (!active) return null
  return (
    <button className="resume cook-bookmark" onClick={() => open({ type: 'cook', cooking: active.state })}>
      <ChefHat size={22} />
      <span>
        조리 이어보기
        <small>
          {active.recipe.name} · {active.state.index ? active.state.index + '단계' : '재료 확인'}
        </small>
      </span>
      <ChevronRight size={18} />
    </button>
  )
}

function ScreenLight() {
  const [keep, setKeep] = useState(false)
  const [message, setMessage] = useState('')
  useEffect(() => {
    if (!keep) return
    let lock: WakeLockSentinel | undefined
    let active = true
    function lost() {
      if (!active) return
      setKeep(false)
      setMessage('화면 켜두기가 해제됐어요.')
    }
    Promise.resolve()
      .then(() => navigator.wakeLock.request('screen'))
      .then((handle) => {
        if (!active) {
          void handle.release().catch(() => {})
          return
        }
        lock = handle
        handle.addEventListener('release', lost)
        if (handle.released) lost()
      })
      .catch(() => {
        if (!active) return
        setKeep(false)
        setMessage('지금은 화면을 켜 둘 수 없어요. 조리 안내는 계속 볼 수 있어요.')
      })
    return () => {
      active = false
      lock?.removeEventListener('release', lost)
      void lock?.release().catch(() => {})
    }
  }, [keep])
  if (!navigator.wakeLock?.request) return null
  return (
    <div className="cook-light">
      <button
        className="chip-button"
        aria-pressed={keep}
        onClick={() => {
          setMessage('')
          setKeep(!keep)
        }}
      >
        <Sun size={16} />
        화면 켜두기
      </button>
      {message && <small role="status">{message}</small>}
    </div>
  )
}

export function GuidedRecipe({ cooking }: { cooking: Cooking }) {
  const { profile, current, open, close } = useApp()
  const [state, setState] = useState(cooking)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const top = useRef<HTMLDivElement>(null)
  const guide = cookingGuide(state, profile, current)
  useLayoutEffect(() => {
    const panel = top.current?.closest('.sheet-content')
    if (panel) panel.scrollTop = 0
  }, [state.index])
  if (!guide)
    return (
      <SheetFrame title="조리 확인">
        <Problem text="날짜나 재료 설정이 달라졌어요. 현재 식단과 제외 재료를 다시 확인해 주세요." />
      </SheetFrame>
    )
  const { recipe, steps, parts } = guide
  const index = state.index
  const step = steps[index - 1]
  const last = index === steps.length
  const saved = profile.cooking?.id === state.id
  const memo = cookerMemo(profile.kitchen)
  async function move(next: number | null) {
    if (busy) return
    setBusy(true)
    try {
      const updated = next === null ? undefined : { ...state, index: next }
      await changeProfile((p) => {
        if (updated && !cookingGuide(updated, p, current)) throw new Error('재료 설정을 확인해 주세요.')
        if ((index > 0 || saved) && (p.cooking?.id !== state.id || p.cooking.index !== index))
          throw new Error('다른 화면에서 조리 단계가 바뀌었어요. 레시피에서 다시 확인해 주세요.')
        if (!updated && p.cooking?.id !== state.id) return p
        return { ...p, cooking: updated }
      })
      if (!updated) close()
      else {
        setError('')
        setState(updated)
      }
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <SheetFrame
      title="한 단계씩 조리하기"
      variant="cook-sheet"
      footer={
        <>
          <Problem text={error} />
          <div className={index ? 'split-buttons' : ''}>
            {index > 0 && (
              <button className="secondary" disabled={busy} onClick={() => move(index - 1)}>
                <ArrowLeft size={18} />
                이전 단계
              </button>
            )}
            <button
              className={'primary ' + (!index ? 'full' : '')}
              disabled={busy}
              onClick={() => move(last ? null : index + 1)}
            >
              {last ? (
                <>
                  <Check size={19} />
                  안내 마침
                </>
              ) : (
                <>
                  {index ? '다음 단계' : '조리 시작'}
                  <ArrowRight size={18} />
                </>
              )}
            </button>
          </div>
        </>
      }
    >
      <div className="cook-body" ref={top}>
        <div className="cook-head">
          <div className="flex-text">
            <small>
              {state.count}회분 · 조리 후 총 {state.unitGrams * state.count} g
              {state.myCooker ? ' · 마이쿠커' : ''}
            </small>
            <strong>{recipe.name}</strong>
          </div>
          <ScreenLight />
        </div>
        <div
          className="cook-progress"
          role="progressbar"
          aria-label="조리 단계"
          aria-valuemin={0}
          aria-valuemax={steps.length}
          aria-valuenow={index}
        >
          {steps.map((s, i) => (
            <span key={i} className={i < index ? 'past' : ''} title={s.title} />
          ))}
        </div>
        <div aria-live="polite" aria-atomic="true">
          {!step ? (
            <section className="cook-ready">
              <h3>시작 전 재료 확인</h3>
              <p>조리한 뒤의 무게예요. 손과 조리 도구를 먼저 씻어 주세요.</p>
              <ul className="parts">
                {parts.map((p) => (
                  <li key={p.name}>
                    <FoodArt food={p.name} />
                    <span>{ingredientLabel(p.name)}</span>
                    <b>{p.grams} g</b>
                  </li>
                ))}
              </ul>
              <div className="info-block">
                {recipe.allergens.length > 0 && <b>확인할 재료 · {recipe.allergens.join(', ')}</b>}
                <p>
                  모든 원재료를 확인하세요. 처음 먹는 재료는 한 번에 한 가지만 소개해요. 조리 분량을 처음 먹일
                  양으로 사용하지 마세요.
                </p>
              </div>
            </section>
          ) : (
            <section className="cook-stage">
              <div className="stage-art" aria-hidden="true">
                {step.cooker && step.cooker !== 'measure' ? (
                  <CookerIcon size={66} />
                ) : step.ingredient ? (
                  <FoodArt food={step.ingredient} />
                ) : (
                  <DishArt recipe={recipe} />
                )}
              </div>
              <small>
                {index} / {steps.length} 단계
              </small>
              <h3>{step.title}</h3>
              {step.grams && (
                <strong>
                  조리 후 {step.grams} g
                  {state.count > 1 ? ' · 한 끼 ' + bowlWeight(step.grams, state.count) : ''}
                </strong>
              )}
              <p>{step.body}</p>
            </section>
          )}
        </div>
        {step?.cooker && (
          <div className="cooker-guide">
            {step.cooker === 'setup' && (
              <p>콩·견과류를 사용한 기기는 세척 상태와 교차 접촉 가능성을 확인해 주세요.</p>
            )}
            {step.cooker === 'cook' && (
              <>
                <strong>한 번 조리할 때의 내 메모</strong>
                <p>{memo || '보유 제품 설명서의 메뉴와 투입량을 확인해 주세요.'}</p>
                {profile.kitchen?.note && <p>{profile.kitchen.note}</p>}
                <p>조리 횟수에 맞춰 한 번의 투입량을 늘리지 마세요.</p>
              </>
            )}
            <button
              className="text-link"
              onClick={() => open({ type: 'cooker', riceTotal: parts[0].grams, count: state.count })}
            >
              {step.cooker === 'measure' ? '완성량으로 소분 계산' : '기기 안내와 조리 메모'}
              <ChevronRight size={16} />
            </button>
          </div>
        )}
        {last && (
          <div className="info-block">
            <p>
              바로 먹을 양만 덜고, 아이가 앉아서 먹는 동안 곁을 지켜 주세요. 실제로 먹은 재료와 양은 식사 후
              기록해요.
            </p>
            <button className="text-link" onClick={() => open({ type: 'source' })}>
              소분·보관 기준 보기
              <ChevronRight size={17} />
            </button>
          </div>
        )}
        <p className="hint">
          {!index
            ? '시작하면 오늘 마지막으로 보던 조리 단계만 기억해요.'
            : '닫아도 오늘 레시피 탭에서 이어 볼 수 있어요. 재료의 보관 상태와 경과 시간은 따로 확인하세요.'}
        </p>
        {saved && !last && (
          <button className="text-link muted" disabled={busy} onClick={() => move(null)}>
            이어보기 지우고 닫기
          </button>
        )}
      </div>
    </SheetFrame>
  )
}
