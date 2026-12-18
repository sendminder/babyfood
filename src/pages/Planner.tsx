import { useState, useMemo } from 'react'
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  History,
  Lock,
  LockOpen,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Sprout,
} from 'lucide-react'
import { useApp } from '../appContext'
import { addDays, dateText, shiftMonth, validDay } from '../data/dates'
import { ageOn } from '../data/age'
import { presetFrom, presetKey, quickMeals } from '../data/shortcuts'
import { MealDate, PinMeal, useAddMeals } from '../components/QuickMeals'
import { slots, type Plan } from '../data/model'
import { conflicts, ingredientNames, recipeById, recipes } from '../data/food'
import {
  buildDraft,
  checkPlan,
  completed,
  dayPlans,
  eligibleNew,
  eligibility,
  firstSupportedDay,
  heldFoods,
  openSlots,
  otherChoices,
  pendingFoods,
} from '../data/planner'
import { applyPlans, db, errorText } from '../data/store'
import { DishArt, FoodArt, FoodPicker, MealCard, PlanLine, Problem, SheetFrame } from '../components/Common'

export function Planner() {
  const { current, data, profile, open, start, setStart } = useApp()
  const [round, setRound] = useState(0)
  const { add, busy, error, clear } = useAddMeals()
  const isSetup = !!profile.checked
  const days = Array.from({ length: 3 }, (_, i) => addDays(start, i))
  const firstDay = firstSupportedDay(profile, start)
  const age = ageOn(profile, start)
  const pending = pendingFoods(data)
  const hasEntries =
    data.plans.some((p) => days.includes(p.date)) || data.meals.some((m) => days.includes(m.date))
  const canPrepare = data.plans.some(
    (p) => !p.manual && days.includes(p.date) && !completed(p, data.meals) && !checkPlan(p, data),
  )
  const draft = useMemo(
    () => buildDraft(data, start, undefined, round, [], !!profile.preferToppings, 'empty'),
    [data, start, round, profile.preferToppings],
  )
  const suggestions = draft.plans
  const setupIssue = eligibility(profile, start)
  const firstEmpty = days.find(
    (d) =>
      (!firstDay || !eligibility(profile, d)) &&
      openSlots(data, d).some((slot) => slot < ageOn(profile, d).count),
  )
  const repeatDay = firstEmpty ?? addDays(start, 3)
  const previous = useMemo(() => {
    const slot = openSlots(data, repeatDay)[0]
    return slot !== undefined && quickMeals(data, repeatDay, slot).length > 0
  }, [data, repeatDay])
  const goTo = (next: string) => {
    setStart(next)
    clear()
    setRound(0)
  }
  const begin = () => open(!isSetup ? { type: 'profile', next: 'plan' } : { type: 'createPlan' })
  const showIntro = !isSetup && !hasEntries && !previous
  return (
    <div className="planner-page">
      <div className="between page-head">
        <h1>식단</h1>
        <button className="chip-button" onClick={() => open({ type: 'profile' })}>
          <SlidersHorizontal size={16} />
          식단 설정
        </button>
      </div>
      {showIntro ? (
        <section className="plan-intro">
          <div className="intro-art">
            <FoodArt food="단호박" />
            <FoodArt food="브로콜리" />
            <FoodArt food="당근" />
          </div>
          <h2>앞으로 3일, 뭘 먹일까요?</h2>
          <p>
            생년월일과 먹어본 재료를 한 번만 알려 주세요.
            <br />
            월령에 맞춰 매번 식단을 추천해요.
          </p>
          <button className="primary" onClick={begin}>
            <CalendarDays size={20} />
            3일 식단 짜기
          </button>
        </section>
      ) : (
        <>
          {isSetup && (
            <section className="plan-overview" aria-label="월령별 식단 추천">
              <div className="overview-heading">
                <div className="flex-text">
                  <div className="inline wrap">
                    <h2>
                      {profile.nickname || '우리 아기'} · {age.label}
                    </h2>
                    {age.stage && <span className="tiny-tag">{age.stage}</span>}
                  </div>
                  {age.supported && (
                    <p>
                      {age.automatic ? '자동 ' : ''}하루 {age.count}끼 · {profile.texture}
                    </p>
                  )}
                </div>
                <FoodArt
                  food={age.age === '6개월' ? '단호박' : age.age === '9~11개월' ? '브로콜리' : '당근'}
                />
              </div>
              {!firstDay ? (
                <div className="plan-paused">
                  <p>{setupIssue}</p>
                  {profile.birthDate && age.age === '6개월 미만' && (
                    <button className="text-link" onClick={() => goTo(shiftMonth(profile.birthDate!, 6))}>
                      {dateText(shiftMonth(profile.birthDate, 6), false)} · 생후 6개월로 이동
                      <ChevronRight size={16} />
                    </button>
                  )}
                </div>
              ) : suggestions.length > 0 ? (
                <div className="plan-offer">
                  <p>
                    {firstDay !== start ? '생후 6개월이 되는 ' : ''}
                    {dateText(firstDay, false)}부터 먹어본 재료로 빈 끼니만 채워요.
                  </p>
                  <div className="inline">
                    <button className="primary" disabled={busy} onClick={() => add(suggestions)}>
                      <Check size={18} />
                      추천 {suggestions.length}끼 담기
                    </button>
                    {draft.canShuffle && (
                      <button
                        className="secondary"
                        disabled={busy}
                        onClick={() => {
                          clear()
                          setRound((n) => n + 1)
                        }}
                      >
                        <RefreshCw size={17} />
                        다시 추천
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <p>
                  {firstEmpty
                    ? pending.length
                      ? '관찰 중인 재료를 확인해 주세요.'
                      : profile.held.length
                        ? '사용할 수 있는 익숙한 재료를 확인해 주세요.'
                        : '3일 식단 짜기에서 처음 먹을 재료를 직접 골라 주세요.'
                    : '정해둔 식단을 확인하고 필요한 재료를 모아 보세요.'}
                </p>
              )}
            </section>
          )}
          <div className="plan-tools">
            {previous ? (
              <button className="text-link" onClick={() => open({ type: 'addPlan', day: repeatDay })}>
                <History size={17} />
                이전 끼니 다시 담기
              </button>
            ) : (
              <button className="text-link" onClick={() => open({ type: 'foods' })}>
                <Sprout size={18} />
                재료 수첩
              </button>
            )}
            {(!isSetup || firstDay) && (
              <button className="text-link" onClick={begin}>
                <CalendarDays size={17} />
                3일 식단 짜기
              </button>
            )}
          </div>
        </>
      )}
      <Problem text={error} />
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
            <button className="jump" onClick={() => goTo(current)}>
              오늘
            </button>
          )}
          <button
            className="icon-button"
            aria-label="이전 3일"
            onClick={() => goTo(addDays(start, -3) < current ? current : addDays(start, -3))}
            disabled={start <= current}
          >
            <ChevronLeft />
          </button>
          <button className="icon-button" aria-label="다음 3일" onClick={() => goTo(addDays(start, 3))}>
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
          const proposed = suggestions.filter((p) => p.date === d)
          const status = ageOn(profile, d)
          const different =
            profile.birthDate && d !== start && status.label !== ageOn(profile, addDays(d, -1)).label
          return (
            <section className="plan-day panel" key={d}>
              <div className="between wrap day-heading">
                <h3>
                  {dateText(d)}
                  {d === current && <span className="tiny-tag">오늘</span>}
                </h3>
                {openSlots(data, d).length > 0 && (
                  <button className="text-link green" onClick={() => open({ type: 'addPlan', day: d })}>
                    <Plus size={16} />한 끼 추가
                  </button>
                )}
              </div>
              {different && (
                <p className="stage-change">
                  {status.label} · {status.stage}
                  {status.supported ? ' · 하루 ' + status.count + '끼' : ''}
                </p>
              )}
              {meals.map((m) => (
                <MealCard key={m.id} meal={m} />
              ))}
              {[...plans, ...proposed]
                .sort((a, b) => a.slot - b.slot)
                .map((p) =>
                  proposed.includes(p) ? (
                    <button
                      className="proposed-meal"
                      disabled={busy}
                      key={'offer-' + p.id}
                      onClick={() => add([p])}
                    >
                      <DishArt recipe={recipeById(p.recipeId)} />
                      <span className="flex-text">
                        <span className="caption">{slots[p.slot]} · 추천</span>
                        <strong>{p.name}</strong>
                      </span>
                      <span className="add-offer">
                        <Plus size={15} />
                        담기
                      </span>
                    </button>
                  ) : (
                    <PlanLine key={p.id} plan={p} />
                  ),
                )}
              {!plans.length && !meals.length && !proposed.length && (
                <p className="empty-line">
                  {firstDay && !status.supported
                    ? '자동 추천은 생후 6~11개월에 제공해요.'
                    : '아직 정한 메뉴가 없어요.'}
                </p>
              )}
            </section>
          )
        })}
      </div>
      {!!suggestions.length && (
        <p className="hint">
          추천은 조리 예시예요. 준비 분량과 질감은 아이의 발달과 식사 신호에 맞춰 주세요.
        </p>
      )}
      <button className="simple-link" onClick={() => open({ type: 'source' })}>
        첫 재료와 식단 구성 기준
        <ChevronRight size={18} />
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
  const [canShuffle, setCanShuffle] = useState(false)
  const firstDay = firstSupportedDay(profile, date)
  const [replace, setReplace] = useState(false)
  const [before, setBefore] = useState<Plan[]>([])
  const replaceable =
    !!firstDay &&
    data.plans.some(
      (p) =>
        p.date >= date &&
        p.date <= addDays(date, 2) &&
        !eligibility(profile, p.date) &&
        p.slot < ageOn(profile, p.date).count &&
        !p.first &&
        !p.locked &&
        !completed(p, data.meals),
    )
  const info = ageOn(profile, firstDay ?? date)
  const possible = firstDay ? eligibleNew(data, undefined, current, firstDay) : []
  const known = profile.known.filter(
    (f) => ingredientNames.some((item) => item === f) && !conflicts([f], heldFoods(profile)).length,
  )
  function generate(next = round) {
    setIssue('')
    if (!validDay(date) || date < current) {
      setIssue('시작 날짜를 확인해 주세요.')
      return
    }
    const replacing = replaceable && replace
    const result = buildDraft(data, date, first, next, stock, preferToppings, replacing ? 'replace' : 'empty')
    if (result.problem) {
      setIssue(result.problem)
      return
    }
    setRows(result.plans)
    setBefore(replacing ? data.plans.filter((p) => result.plans.some((row) => row.id === p.id)) : [])
    setCanShuffle(result.canShuffle)
    setMessage(
      [
        preferToppings && result.plans.some((p) => !recipeById(p.recipeId)?.topping)
          ? '조건에 맞는 토핑이 없는 끼니는 죽이나 퓌레로 채웠어요.'
          : '',
        result.missing ? `조건에 맞는 메뉴가 없어 ${result.missing}끼는 비워 두었어요.` : '',
        result.skipped ? `이미 기록하거나 정해 둔 ${result.skipped}끼는 유지해요.` : '',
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
      await applyPlans(rows, false, preferToppings, before)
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
              {info.label} · 하루 {info.count}끼
            </strong>
            <button className="text-link" onClick={() => open({ type: 'profile' })}>
              설정 변경
            </button>
          </div>
          <MealDate
            title="시작 날짜"
            date={date}
            select={(next) => {
              setDate(next)
              setFirst(undefined)
              setReplace(false)
              setIssue('')
            }}
          />
          {profile.birthDate && (
            <p className="hint">
              {firstDay
                ? firstDay === date
                  ? info.tip
                  : dateText(firstDay, false) + '부터 생후 6개월 식단을 추천해요.'
                : eligibility(profile, date)}
            </p>
          )}
          {replaceable && (
            <section>
              <h3>어디까지 채울까요?</h3>
              <div className="segment" role="group" aria-label="채울 범위">
                <button
                  aria-pressed={!replace}
                  onClick={() => {
                    setReplace(false)
                    setIssue('')
                  }}
                >
                  빈 끼니만
                </button>
                <button
                  aria-pressed={replace}
                  onClick={() => {
                    setReplace(true)
                    setIssue('')
                  }}
                >
                  기존 메뉴도 교체
                </button>
              </div>
              {replace && <p className="hint">기록한 끼니, 고정한 메뉴와 첫 재료는 그대로 둬요.</p>}
            </section>
          )}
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
            {canShuffle && (
              <button className="text-link" onClick={() => generate(round + 1)}>
                <RefreshCw size={16} />
                다시 짜기
              </button>
            )}
          </div>
          {message && <p className="info-block">{message}</p>}
          {uniqueDays(rows).map((d) => (
            <section className="draft-day" key={d}>
              <h3>
                {dateText(d)}
                {profile.birthDate && <small>{ageOn(profile, d).label}</small>}
              </h3>
              {rows
                .filter((row) => row.date === d)
                .map((row) => {
                  const options = otherChoices(row, data).filter((p) => !row.first || p.first === row.first)
                  const old = before.find((p) => p.id === row.id)
                  return (
                    <div key={row.id}>
                      <div className="meal-card">
                        <DishArt recipe={recipeById(row.recipeId)} />
                        <div className="flex-text">
                          <span className="caption">{slots[row.slot]}</span>
                          <strong>{row.name}</strong>
                          <small>{row.reason}</small>
                          {old && (
                            <small>
                              기존 {old.name} 교체{old.unitGrams ? ' · 준비량 초기화' : ''}
                            </small>
                          )}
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
      if (action === 'change' && row) await applyPlans([row], false, undefined, [p])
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
        {((!problem && (!p.first || data.profile.known.includes(p.first))) ||
          data.profile.pinnedMeals?.some((item) => presetKey(item) === presetKey(presetFrom(p)))) && (
          <PinMeal menu={presetFrom(p)} full />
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
