import { useState } from 'react'
import {
  CalendarDays,
  ChevronRight,
  ChevronLeft,
  Check,
  Plus,
  BookOpen,
  Sprout,
  SquarePen,
  NotebookPen,
  PencilLine,
} from 'lucide-react'
import { useApp } from '../appContext'
import { addDays, dateText, localDay, nowTime, weekNames, weekOf } from '../data/dates'
import { ageOn } from '../data/age'
import { type Amount, type Meal, type Plan, type Taste, amounts, newId } from '../data/model'
import {
  checkPlan,
  completed,
  dayPlans,
  firstMeals,
  pendingFoods,
  heldFoods,
  recipePause,
  openSlots,
  dishProblem,
} from '../data/planner'
import { deleteMeal, errorText, saveMeal } from '../data/store'
import { conflicts, recipeById, recipes } from '../data/food'
import {
  DishArt,
  FoodArt,
  FoodPicker,
  HelpButton,
  MealCard,
  PlanLine,
  Problem,
  RecipeTile,
} from '../components/Common'

export function AmountButtons({ value, onChange }: { value?: Amount; onChange: (v: Amount) => void }) {
  return (
    <div className="amount-options">
      <div className="between">
        <strong>얼마나 먹었나요?</strong>
        <button
          type="button"
          className="quiet-choice"
          aria-pressed={value === '양 모름'}
          onClick={() => onChange('양 모름')}
        >
          {value === '양 모름' && <Check size={16} />}양 모름
        </button>
      </div>
      <div className="amounts">
        {amounts.slice(0, -1).map((x, i) => (
          <button type="button" key={x} aria-pressed={x === value} onClick={() => onChange(x)}>
            <span
              aria-hidden="true"
              className="amount-icon"
              style={{ '--fill': ['0%', '25%', '50%', '100%'][i] } as React.CSSProperties}
            />
            {x}
          </button>
        ))}
      </div>
    </div>
  )
}

function Week() {
  const { current, day, setDay, go, data } = useApp()
  return (
    <section className="week" aria-label="날짜 선택">
      <div className="between date-head">
        <button className="date-title" onClick={() => go('calendar')}>
          <h1>{dateText(day, false)}</h1> <span>{weekNames[localDay(day).getDay()]}요일</span>
          <CalendarDays size={19} />
          <span className="sr-only"> 달력 열기</span>
        </button>
        <div className="inline">
          {day !== current && (
            <button className="jump" onClick={() => setDay(current)}>
              오늘
            </button>
          )}
          <button className="icon-button" aria-label="이전 주" onClick={() => setDay(addDays(day, -7))}>
            <ChevronLeft />
          </button>
          <button className="icon-button" aria-label="다음 주" onClick={() => setDay(addDays(day, 7))}>
            <ChevronRight />
          </button>
        </div>
      </div>
      <div className="week-grid">
        {weekOf(day).map((date, i) => {
          const recorded = data.meals.some((m) => m.date === date)
          const scheduled = data.plans.some((p) => p.date === date && !completed(p, data.meals))
          return (
            <button
              type="button"
              key={date}
              aria-pressed={date === day}
              aria-current={date === current ? 'date' : undefined}
              onClick={() => setDay(date)}
            >
              <span>
                {weekNames[i]}
                <span className="sr-only">요일 {localDay(date).getMonth() + 1}월 </span>
              </span>
              <b>{localDay(date).getDate()}</b>
              <span className="sr-only">
                일{recorded ? ' 기록 있음' : ''}
                {scheduled ? ' 식단 있음' : ''}
              </span>
              <i className={recorded ? 'marked' : scheduled ? 'outlined' : date === current ? 'now' : ''} />
            </button>
          )
        })}
      </div>
    </section>
  )
}

function QuickLog({ plan }: { plan: Plan }) {
  const { open, log, notify, data } = useApp()
  const [amount, setAmount] = useState<Amount>()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const recipe = recipeById(plan.recipeId)
  const [selected, setSelected] = useState(plan.foods)
  const first = plan.first && !data.profile.known.includes(plan.first)
  const topping = !!recipe?.topping && !first
  const tasted: Record<string, Taste> | undefined = topping
    ? Object.fromEntries(plan.foods.map((f) => [f, selected.includes(f) ? '먹었어요' : '안 먹었어요']))
    : undefined
  async function record() {
    if (!amount || busy) return
    if (topping && amount !== '안 먹음' && !selected.length) {
      setProblem('먹은 재료를 고르거나 ‘안 먹음’을 선택해 주세요.')
      return
    }
    setBusy(true)
    try {
      const m: Meal = {
        id: newId(),
        date: plan.date,
        time: nowTime(),
        name: plan.name,
        planId: plan.id,
        recipeId: plan.recipeId,
        foods: plan.foods,
        eaten: amount === '안 먹음' ? [] : topping ? selected : plan.foods,
        unsure: [],
        amount,
        memo: '',
        createdAt: Date.now(),
      }
      await saveMeal(m)
      notify('일기에 남겼어요', () => {
        deleteMeal(m.id).catch((e) => notify(errorText(e)))
      })
    } catch (e) {
      setProblem(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="panel quick-log">
      <div className="quick-head">
        <DishArt recipe={recipe} />
        <div className="flex-text">
          <span className="caption">오늘의 {['첫 끼', '두 번째 끼', '세 번째 끼'][plan.slot]}</span>
          <h2>{plan.name}</h2>
          <p>{plan.foods.join(' · ')}</p>
          {first && (
            <span className="tiny-tag">
              <Sprout size={15} />
              {plan.first} 처음
            </span>
          )}
        </div>
      </div>
      <div className="quick-tools">
        {recipe && (
          <button className="text-link" onClick={() => open({ type: 'recipe', recipe, plan })}>
            <BookOpen size={17} />
            만드는 법
          </button>
        )}
        <button className="text-link" onClick={() => open({ type: 'plan', plan })}>
          <SquarePen size={17} />
          메뉴 변경
        </button>
      </div>
      {topping && amount !== '안 먹음' && (
        <section className="quick-toppings" aria-label="먹은 재료 확인">
          <strong>안 먹은 토핑은 눌러서 빼 주세요</strong>
          <FoodPicker
            options={plan.foods}
            selected={selected}
            onChange={(foods) => {
              setSelected(foods)
              setProblem('')
            }}
          />
        </section>
      )}
      {first ? (
        <button className="primary full" onClick={() => log({ plan })}>
          첫 재료와 함께 기록하기
        </button>
      ) : (
        <>
          <AmountButtons
            value={amount}
            onChange={(v) => {
              setAmount(v)
              setProblem('')
            }}
          />
          <button className="primary full" disabled={!amount || busy} onClick={record}>
            <Check size={20} />
            {busy ? '기록하는 중' : '기록하기'}
          </button>
        </>
      )}
      <Problem text={problem} />
      <div className="between wrap">
        <button className="text-link" onClick={() => log({ plan, amount, tasted })}>
          사진·재료·정확한 양
        </button>
        <HelpButton />
      </div>
    </section>
  )
}

function Welcome({ hasMeals }: { hasMeals: boolean }) {
  const { day, log, go, current, setStart } = useApp()
  const future = day > current
  const label = day === current ? '오늘은' : day === addDays(current, -1) ? '어제는' : '이날은'
  return (
    <section className="journal-hero">
      <div className="hero-copy">
        <h2>
          {future ? (
            <>
              미리 준비하는
              <br />
              다음 한 끼
            </>
          ) : hasMeals ? (
            <>
              한 끼 더<br />
              남겨 볼까요?
            </>
          ) : (
            <>
              {label} 무얼
              <br />
              먹었나요?
            </>
          )}
        </h2>
        <button
          className="primary"
          onClick={() => (future ? (setStart(day), go('planner')) : log({ date: day }))}
        >
          {future ? <CalendarDays size={19} /> : <Plus size={21} strokeWidth={2.5} />}
          {future ? '식단 짜기' : '한 끼 기록하기'}
        </button>
      </div>
      <img src="./art/bowl.webp" alt="" width={640} height={492} />
    </section>
  )
}

export function DayJournal({ calendar = false }: { calendar?: boolean }) {
  const { day, data, current, log, go, setStart, open, pending } = useApp()
  const meals = data.meals.filter((m) => m.date === day)
  const plans = dayPlans(data.plans, day).filter((p) => !completed(p, data.meals))
  const active =
    day === current && !calendar && !pending && plans[0] && !plans[0].manual && !checkPlan(plans[0], data)
      ? plans[0]
      : undefined
  const rest = plans.filter((p) => p !== active)
  const future = day > current
  return (
    <>
      {!calendar && pending && (
        <button className="resume" onClick={() => log({ resume: true })}>
          <PencilLine size={21} />
          <span>
            작성하던 기록 이어쓰기
            <small>
              {dateText(pending.draft.date, false)} · {pending.draft.name || '한 끼'}
            </small>
          </span>
          <ChevronRight />
        </button>
      )}
      {active ? (
        <QuickLog key={active.id + active.name} plan={active} />
      ) : (
        !calendar && !meals.length && !plans.length && <Welcome hasMeals={false} />
      )}
      {(calendar || meals.length > 0 || rest.length > 0 || active || pending) && (
        <section className="journal-section">
          <div className="section-title">
            <h2>{calendar ? dateText(day, false) : day === current ? '오늘의 기록' : '하루 기록'}</h2>
            <button
              className="text-link green"
              onClick={() =>
                future
                  ? openSlots(data, day).length
                    ? open({ type: 'addPlan', day })
                    : (setStart(day), go('planner'))
                  : log({ date: day })
              }
            >
              <Plus size={17} />
              {future ? (openSlots(data, day).length ? '식단 추가' : '식단 보기') : '기록 추가'}
            </button>
          </div>
          {meals.map((m) => (
            <MealCard key={m.id} meal={m} />
          ))}
          {rest.map((p) => (
            <PlanLine key={p.id} plan={p} />
          ))}
          {!meals.length && !rest.length && calendar && (
            <p className="empty-line">
              {future ? '아직 계획한 식단이 없어요.' : '아직 남긴 한 끼가 없어요.'}
            </p>
          )}
          {!meals.length && !rest.length && active && (
            <p className="empty-line">먹은 만큼 기록하면 여기에 모여요.</p>
          )}
          {meals.length > 0 && !calendar && (
            <button className="text-link muted" onClick={() => open({ type: 'history' })}>
              식사와 반응 모아보기 <ChevronRight size={16} />
            </button>
          )}
        </section>
      )}
    </>
  )
}

function Shortcuts() {
  const { go, open, data, setStart, current } = useApp()
  const age = ageOn(data.profile, current)
  const count = new Set([...data.profile.known, ...firstMeals(data.meals).keys()]).size
  const pending = pendingFoods(data)
  return (
    <section className="shortcuts" aria-label="빠른 메뉴">
      <button
        onClick={() => {
          setStart(current)
          go('planner')
        }}
      >
        <span className="tool-icon">
          <CalendarDays />
        </span>
        <span className="flex-text">
          <strong>식단 짜기</strong>
          <small>
            {data.profile.birthDate
              ? age.label + (age.supported ? ' · ' + age.count + '끼' : '')
              : '3일치 한 번에'}
          </small>
        </span>
        <ChevronRight size={17} />
      </button>
      <button onClick={() => open({ type: 'foods' })}>
        <span className="tool-icon">
          <Sprout />
        </span>
        <span className="flex-text">
          <strong>재료 수첩</strong>
          <small>
            {pending.length
              ? `관찰 중 ${pending.length}가지`
              : count
                ? `먹어본 ${count}가지`
                : '첫 재료와 반응'}
          </small>
        </span>
        <ChevronRight size={17} />
      </button>
    </section>
  )
}
export function Today() {
  const { open, go, profile, data, current } = useApp()
  const visible = recipes.filter((r) =>
    profile.checked ? !dishProblem(r, profile, undefined, current) : r.tile >= 0 && !recipePause(r, profile),
  )
  const tops = visible
    .filter((r) => r.topping)
    .sort((a, b) => Number(a.tile < 0) - Number(b.tile < 0) || a.name.length - b.name.length)
  const regular = visible.filter((r) => !r.topping)
  const featured = (
    profile.preferToppings ? tops.concat(regular) : [...regular.slice(0, 2), ...tops, ...regular.slice(2)]
  ).slice(0, 3)
  const intro = pendingFoods(data)
  const known = profile.known.filter((f) => !conflicts([f], heldFoods(profile)).length).slice(-4)
  return (
    <div className="home-layout">
      <div className="journal-column">
        <Week />
        <DayJournal />
        <Shortcuts />
      </div>
      <aside className="discover">
        <section className="featured">
          <div className="section-title">
            <h2>한입 레시피</h2>
            <button className="text-link muted" onClick={() => go('recipes')}>
              전체 보기 <ChevronRight size={16} />
            </button>
          </div>
          {featured.length > 0 ? (
            <div className="feature-tiles">
              {featured.map((r) => (
                <RecipeTile key={r.id} recipe={r} />
              ))}
            </div>
          ) : (
            <p className="empty-line">
              지금 설정에서 추천할 메뉴가 없어요. 전체 보기에서 조리 예시를 살펴보세요.
            </p>
          )}
        </section>
        <button className="ingredient-banner" onClick={() => open({ type: 'foods' })}>
          <span className="flex-text">
            <strong>
              {intro.length
                ? '처음 먹은 재료 살펴보기'
                : known.length
                  ? '먹어본 재료 살펴보기'
                  : '어떤 재료를 먹어봤나요?'}
            </strong>
            <span>{intro.length ? '식사 후 반응을 남겨 주세요.' : '재료 수첩에 차곡차곡 모아 봐요.'}</span>
          </span>
          <span className="art-row">
            {(intro.length ? intro : known.length ? known : ['당근', '브로콜리', '단호박'])
              .slice(0, 3)
              .map((f) => (
                <FoodArt key={f} food={f} />
              ))}
          </span>
        </button>
        <button className="local-note" onClick={() => open({ type: 'backup' })}>
          <NotebookPen size={16} /> 이 브라우저에만 저장돼요 <span>백업하기</span>
        </button>
      </aside>
    </div>
  )
}
