import { useState } from 'react'
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Lock,
  LockOpen,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Sprout,
} from 'lucide-react'
import { useApp } from '../appContext'
import { addDays, dateText } from '../data/dates'
import { slots, type Plan } from '../data/model'
import { conflicts, ingredientNames, recipeById, recipes } from '../data/food'
import {
  buildDraft,
  checkPlan,
  completed,
  dayPlans,
  eligibleNew,
  eligibility,
  heldFoods,
  openSlots,
  otherChoices,
  pendingFoods,
} from '../data/planner'
import { applyPlans, db, errorText } from '../data/store'
import { DishArt, FoodArt, FoodPicker, MealCard, PlanLine, Problem, SheetFrame } from '../components/Common'

export function Planner() {
  const { current, data, profile, open, start, setStart } = useApp()
  const ages = eligibility(profile)
  const days = Array.from({ length: 3 }, (_, i) => addDays(start, i))
  const hasPlans = days.some((d) => data.plans.some((p) => p.date === d))
  const canPrepare = data.plans.some(
    (p) => !p.manual && days.includes(p.date) && !completed(p, data.meals) && !checkPlan(p, data),
  )
  const hasMeals = days.some((d) => data.meals.some((m) => m.date === d))
  const pending = pendingFoods(data)
  const isSetup = !!profile.checked
  const begin = () => open(ages ? { type: 'profile', next: 'plan' } : { type: 'createPlan' })
  return (
    <div className="planner-page">
      <div className="between page-head">
        <h1>식단</h1>
        <button className="chip-button" onClick={() => open({ type: 'profile' })}>
          <SlidersHorizontal size={16} />
          식단 설정
        </button>
      </div>
      {!hasPlans && !hasMeals ? (
        <section className="plan-intro">
          <div className="intro-art">
            <FoodArt food="단호박" />
            <FoodArt food="브로콜리" />
            <FoodArt food="당근" />
          </div>
          <h2>앞으로 3일, 뭘 먹일까요?</h2>
          <p>
            먹어본 재료와 하루 끼니 수를 고르면
            <br />
            3일치 메뉴를 미리 살펴볼 수 있어요.
          </p>
          <button className="primary" onClick={begin}>
            <CalendarDays size={20} />
            3일 식단 짜기
          </button>
        </section>
      ) : (
        <div className="between wrap">
          <button className="text-link" onClick={() => open({ type: 'foods' })}>
            <Sprout size={18} />
            재료 수첩
          </button>
          <button className="primary" onClick={begin}>
            <Plus size={18} />
            3일 식단 짜기
          </button>
        </div>
      )}
      {isSetup && (
        <div className="plan-settings">
          <span>
            {profile.age} · {profile.texture} · 하루 {profile.count}끼
          </span>
          <button className="text-link" onClick={() => open({ type: 'profile' })}>
            변경
          </button>
        </div>
      )}
      {isSetup && ages && <Problem text={ages} />}
      {pending.length > 0 && (
        <button className="resume" onClick={() => open({ type: 'foods' })}>
          <Sprout size={20} />
          관찰 중인 재료 {pending.length}가지 확인
          <ChevronRight size={18} />
        </button>
      )}
      <div className="between plan-days">
        <h2>{dateText(start, false)}부터</h2>
        <div className="inline">
          {start !== current && (
            <button className="jump" onClick={() => setStart(current)}>
              오늘
            </button>
          )}
          <button
            className="icon-button"
            aria-label="이전 3일"
            onClick={() => setStart(addDays(start, -3) < current ? current : addDays(start, -3))}
            disabled={start <= current}
          >
            <ChevronLeft />
          </button>
          <button className="icon-button" aria-label="다음 3일" onClick={() => setStart(addDays(start, 3))}>
            <ChevronRight />
          </button>
        </div>
      </div>
      {canPrepare && (
        <button className="cooker-banner prep-banner" onClick={() => open({ type: 'prep' })}>
          <span className="tool-icon">
            <ClipboardList size={23} />
          </span>
          <span className="flex-text">
            <strong>3일치 재료 모아보기</strong>
            <small>쌀죽과 토핑 무게 · 큐브 계산</small>
          </span>
          <ChevronRight size={19} />
        </button>
      )}
      <div className="plan-board">
        {days.map((d) => {
          const plans = dayPlans(data.plans, d).filter((p) => !completed(p, data.meals))
          const meals = data.meals.filter((m) => m.date === d)
          return (
            <section className="plan-day panel" key={d}>
              <h3>
                {dateText(d)}
                {d === current && <span className="tiny-tag">오늘</span>}
              </h3>
              {meals.map((m) => (
                <MealCard key={m.id} meal={m} />
              ))}
              {plans.map((p) => (
                <PlanLine key={p.id} plan={p} />
              ))}
              {plans.length + meals.length === 0 && <p className="empty-line">아직 정한 메뉴가 없어요.</p>}
              {openSlots(data, d).length > 0 && (
                <button className="text-link green" onClick={() => open({ type: 'addPlan', day: d })}>
                  <Plus size={16} />한 끼 추가
                </button>
              )}
            </section>
          )
        })}
      </div>
      <button className="simple-link" onClick={() => open({ type: 'source' })}>
        첫 재료와 식단 구성 기준 <ChevronRight size={18} />
      </button>
    </div>
  )
}
export function PlanMaker() {
  const { profile, data, close, start, setStart, current, notify, open, go } = useApp()
  const [step, setStep] = useState(0)
  const [date, setDate] = useState(start < current ? current : start)
  const [first, setFirst] = useState<string>()
  const [stock, setStock] = useState<string[]>([])
  const [preferToppings, setPreferToppings] = useState(!!profile.preferToppings)
  const [round, setRound] = useState(0)
  const [rows, setRows] = useState<Plan[]>([])
  const [message, setMessage] = useState('')
  const [issue, setIssue] = useState('')
  const [busy, setBusy] = useState(false)
  const [alternatives, setAlternatives] = useState<string>()
  const possible = eligibleNew(data, undefined, current)
  const known = profile.known.filter(
    (f) => ingredientNames.some((item) => item === f) && !conflicts([f], heldFoods(profile)).length,
  )
  function generate(next = round) {
    setIssue('')
    if (date < current) {
      setIssue('시작 날짜를 확인해 주세요.')
      return
    }
    const result = buildDraft(data, date, first, next, stock, preferToppings)
    if (result.problem) {
      setIssue(result.problem)
      return
    }
    setRows(result.plans)
    setMessage(
      [
        preferToppings && result.plans.some((p) => !recipeById(p.recipeId)?.topping)
          ? '조건에 맞는 토핑이 없는 끼니는 죽이나 퓌레로 채웠어요.'
          : '',
        result.missing ? `조건에 맞는 메뉴가 없어 ${result.missing}끼는 비워 두었어요.` : '',
        result.skipped ? `기록·고정·첫 재료가 있는 ${result.skipped}끼는 유지해요.` : '',
      ]
        .filter(Boolean)
        .join(' '),
    )
    setRound(next)
    setAlternatives(undefined)
    setStep(1)
  }
  async function apply() {
    setBusy(true)
    try {
      await applyPlans(rows, false, preferToppings)
      setStart(date)
      go('planner')
      close(true)
      notify('식단을 달력에 담았어요')
    } catch (e) {
      setIssue(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <SheetFrame
      title={step ? '3일 식단 미리보기' : '3일 식단 짜기'}
      footer={
        <>
          <Problem text={issue} />
          {step === 0 ? (
            <button className="primary full" disabled={!date} onClick={() => generate()}>
              식단 미리보기 <ArrowRight size={19} />
            </button>
          ) : (
            <div className="split-buttons">
              <button
                className="secondary"
                onClick={() => {
                  setStep(0)
                  setIssue('')
                }}
              >
                조건 변경
              </button>
              <button className="primary" disabled={busy} onClick={apply}>
                <Check size={18} />
                식단 적용
              </button>
            </div>
          )}
        </>
      }
    >
      {step === 0 ? (
        <div className="stack">
          <div className="between">
            <strong>
              {profile.age} · 하루 {profile.count}끼
            </strong>
            <button className="text-link" onClick={() => open({ type: 'profile' })}>
              설정 변경
            </button>
          </div>
          <label>
            시작 날짜
            <input type="date" min={current} value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <section>
            <h3>어떻게 준비할까요?</h3>
            <div className="segment">
              <button aria-pressed={!preferToppings} onClick={() => setPreferToppings(false)}>
                죽·퓌레 위주
              </button>
              <button aria-pressed={preferToppings} onClick={() => setPreferToppings(true)}>
                토핑 위주
              </button>
            </div>
            {preferToppings && (
              <p className="hint">쌀죽에 따로 익힌 재료를 올려요. 마이쿠커로 베이스를 만들 수 있어요.</p>
            )}
          </section>
          {known.length > 0 && (
            <div>
              <h3>
                먼저 쓸 재료 <small>선택</small>
              </h3>
              <p className="hint">집에 있는 재료를 우선해서 골라요.</p>
              <FoodPicker options={known} selected={stock} onChange={setStock} />
            </div>
          )}
          <div>
            <h3>
              첫 재료 하나 고르기 <small>선택</small>
            </h3>
            {possible.length > 0 ? (
              <>
                <p className="hint">
                  아이가 건강할 때 한 번에 하나만 소개해요. 선택하지 않으면 익숙한 재료만 쓸게요.
                </p>
                <FoodPicker
                  options={possible}
                  selected={first ? [first] : []}
                  large
                  onChange={(items) => setFirst(items.at(-1))}
                />
                {first && (
                  <p className="info-block">
                    첫 재료는 한 끼에만 담아요. 먹은 뒤 며칠간 반응을 살펴보세요. 알레르기 검사를 대신하지
                    않아요.
                  </p>
                )}
              </>
            ) : profile.held.length ? (
              <p className="hint">
                상담 전까지 첫 재료는 쉬어 가요. 보류한 재료와 관련된 메뉴를 빼고 익숙한 재료만 골라요.
              </p>
            ) : (
              <p className="hint">예정·관찰 중인 재료가 있거나 새로 넣을 수 있는 재료가 없어요.</p>
            )}
            <button className="text-link" onClick={() => open({ type: 'foods' })}>
              <Sprout size={16} />
              재료 수첩 확인
            </button>
          </div>
          <p className="hint">
            전문가 검수 전의 조리 예시를 조합한 초안이에요. 아이의 상태와 식재료를 확인한 뒤 선택해 주세요.
          </p>
        </div>
      ) : (
        <div className="stack">
          <div className="between">
            <p>총 {rows.length}끼 · 적용 전</p>
            <button className="text-link" onClick={() => generate(round + 1)}>
              <RefreshCw size={16} />
              다시 짜기
            </button>
          </div>
          {message && <p className="info-block">{message}</p>}
          {uniqueDays(rows).map((d) => (
            <section className="draft-day" key={d}>
              <h3>{dateText(d)}</h3>
              {rows
                .filter((row) => row.date === d)
                .map((row) => {
                  const options = otherChoices(row, data).filter((p) => !row.first || p.first === row.first)
                  const old = data.plans.find((p) => p.id === row.id)
                  return (
                    <div key={row.id}>
                      <div className="meal-card">
                        <DishArt recipe={recipeById(row.recipeId)} />
                        <div className="flex-text">
                          <span className="caption">{slots[row.slot]}</span>
                          <strong>{row.name}</strong>
                          <small>{row.reason}</small>
                          {old && old.recipeId !== row.recipeId && <small>기존 {old.name} 교체</small>}
                        </div>
                        {options.length > 0 && (
                          <button
                            className="text-link"
                            onClick={() => setAlternatives(alternatives === row.id ? undefined : row.id)}
                          >
                            {alternatives === row.id ? '닫기' : '바꾸기'}
                          </button>
                        )}
                      </div>
                      {alternatives === row.id && (
                        <div className="chips">
                          {options.map((alt) => (
                            <button
                              key={alt.recipeId}
                              onClick={() => {
                                setRows(rows.map((x) => (x.id === row.id ? alt : x)))
                                setAlternatives(undefined)
                              }}
                            >
                              {alt.name}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
            </section>
          ))}
          {!rows.some((r) => recipeById(r.recipeId)?.iron) && (
            <p className="info-block">
              이 초안에는 철분 공급원으로 표시한 소고기 메뉴가 없어요. 평소 먹는 철분 공급원을 함께 고려해
              주세요.
            </p>
          )}
          <p className="hint">
            실제 먹은 내용은 식사 후 따로 기록해요. 조리 예시로 영양 충족 여부를 판단할 수 없어요.
          </p>
        </div>
      )}
    </SheetFrame>
  )
}
function uniqueDays(p: Plan[]) {
  return Array.from(new Set(p.map((x) => x.date)))
}

export function PlanDetail({ plan }: { plan: Plan }) {
  const { open, data, log, close, notify, current } = useApp()
  const p = data.plans.find((item) => item.id === plan.id) ?? plan
  const [issue, setIssue] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [choosing, setChoosing] = useState(false)
  const r = recipeById(p.recipeId)
  const problem = checkPlan(p, data)
  const choices = otherChoices(p, data)
  async function update(action: 'lock' | 'remove' | 'change', row?: Plan) {
    try {
      if (action === 'remove') await db.plans.delete(p.id)
      if (action === 'lock') await db.plans.update(p.id, { locked: !p.locked })
      if (action === 'change' && row) await applyPlans([row])
      close()
      notify(
        action === 'remove'
          ? '식단에서 뺐어요'
          : action === 'lock'
            ? p.locked
              ? '고정을 풀었어요'
              : '메뉴를 고정했어요'
            : '한 끼를 바꿨어요',
      )
    } catch (e) {
      setIssue(errorText(e))
    }
  }
  return (
    <SheetFrame title={dateText(p.date, false) + ' · ' + slots[p.slot]}>
      <div className="stack">
        <div className="quick-head">
          <DishArt recipe={r} food={p.foods.at(-1)} />
          <div className="flex-text">
            <h2>{p.name}</h2>
            <p>{p.foods.join(' · ')}</p>
          </div>
        </div>
        {problem ? <Problem text={problem} /> : <p className="info-block">{p.reason}</p>}
        {p.date <= current && (
          <button className={problem ? 'secondary' : 'primary'} onClick={() => log({ plan: p })}>
            {problem ? '이미 먹은 사실만 기록' : '먹은 만큼 기록하기'}
          </button>
        )}
        {p.unitGrams && <p>한 끼 준비량 · {p.unitGrams} g</p>}
        {r && (
          <button className="secondary" onClick={() => open({ type: 'recipe', recipe: r, plan: p })}>
            레시피와 분량 보기
          </button>
        )}
        {p.manual ? (
          p.date >= current && (
            <button className="secondary" onClick={() => open({ type: 'addPlan', day: p.date, editing: p })}>
              메뉴 수정
            </button>
          )
        ) : (
          <div className="split-buttons">
            <button className="secondary" onClick={() => update('lock')}>
              {p.locked ? <LockOpen size={17} /> : <Lock size={17} />}
              {p.locked ? '고정 풀기' : '메뉴 고정'}
            </button>
            <button
              className="secondary"
              disabled={p.locked || p.date < current}
              onClick={() => setChoosing(!choosing)}
            >
              <RefreshCw size={17} />
              끼니 변경
            </button>
          </div>
        )}
        {choosing && (
          <div>
            <h3>바꿀 메뉴 선택</h3>
            {choices.length === 0 ? (
              <p>조건에 맞는 다른 메뉴가 없어요.</p>
            ) : (
              choices.map((row) => (
                <button key={row.recipeId} className="meal-card" onClick={() => update('change', row)}>
                  <DishArt recipe={recipes.find((r) => r.id === row.recipeId)} />
                  <strong>{row.name}</strong>
                  <ChevronRight size={17} />
                </button>
              ))
            )}
          </div>
        )}
        <button
          className="text-link destructive"
          onClick={() => (confirm ? update('remove') : setConfirm(true))}
        >
          {confirm ? '한 번 더 누르면 식단에서 빠져요' : '식단에서 빼기'}
        </button>
        <Problem text={issue} />
      </div>
    </SheetFrame>
  )
}
