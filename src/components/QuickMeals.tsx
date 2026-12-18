import { useMemo, useState } from 'react'
import { Bookmark, Check, ChevronDown, ChevronRight, ListPlus, Plus, Search, Undo2 } from 'lucide-react'
import { useApp } from '../appContext'
import type { MealPreset, Plan } from '../data/model'
import { slots } from '../data/model'
import { recipeById } from '../data/food'
import { presetDetail, presetKey, quickMeals, upcomingSlots, type QuickMeal } from '../data/shortcuts'
import { addOpenPlans, undoOpenPlans, togglePinnedMeal, errorText } from '../data/store'
import { addDays, dateText } from '../data/dates'
import { DishArt, Problem, SheetFrame } from './Common'

export function useAddMeals() {
  const { notify, go, close, start, setStart, tab } = useApp()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function add(rows: Plan[], fromSheet = false) {
    if (busy || !rows.length) return
    setBusy(true)
    setError('')
    try {
      const saved = await addOpenPlans(rows)
      const first = saved[0]
      if (fromSheet) {
        if (tab !== 'planner' || first.date < start || saved.some((p) => p.date > addDays(start, 2))) {
          setStart(first.date)
          go('planner')
        }
        close(true)
      }
      notify(
        saved.length === 1
          ? dateText(first.date, false) + ' ' + slots[first.slot] + '에 담았어요'
          : saved.length + '끼를 빈자리에 담았어요',
        () => {
          void undoOpenPlans(saved).catch((e) => notify(errorText(e)))
        },
      )
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return { add, busy, error, clear: () => setError('') }
}

export function PinMeal({ menu, full = false }: { menu: MealPreset; full?: boolean }) {
  const { profile } = useApp()
  const [issue, setIssue] = useState('')
  const key = presetKey(menu)
  const active = !!profile.pinnedMeals?.some((item) => presetKey(item) === key)
  const label = active ? '자주 쓰는 끼니에서 빼기' : '자주 쓰는 끼니로 저장'
  return (
    <>
      <button
        type="button"
        className={full ? 'secondary full pin-meal' : 'icon-button pin-meal'}
        aria-label={menu.name + ' ' + label}
        aria-pressed={active}
        onClick={async () => {
          try {
            await togglePinnedMeal(menu)
            setIssue('')
          } catch (e) {
            setIssue(errorText(e))
          }
        }}
      >
        <Bookmark size={19} fill={active ? 'currentColor' : 'none'} />
        {full && (active ? '자주 쓰는 끼니에 저장됨' : label)}
      </button>
      <Problem text={issue} />
    </>
  )
}

function ChoiceButton({
  choice,
  choose,
  busy,
  multiple = false,
}: {
  choice: QuickMeal
  choose: (row: Plan) => void
  busy: boolean
  multiple?: boolean
}) {
  const { menu, row, pinned } = choice
  return (
    <button className="quick-entry" disabled={busy} onClick={() => choose(row)}>
      <DishArt recipe={recipeById(menu.recipeId)} food={menu.foods.at(-1)} />
      <span className="flex-text">
        <strong>{menu.name}</strong>
        <small>{presetDetail(menu)}</small>
        {pinned &&
          (multiple ? (
            <small className="marked">
              <Bookmark size={13} fill="currentColor" /> 자주 쓰는 끼니
            </small>
          ) : (
            <span className="sr-only">자주 쓰는 끼니</span>
          ))}
      </span>
      <Plus size={19} />
      <span className="sr-only">{multiple ? '선택' : '바로 담기'}</span>
    </button>
  )
}

export function QuickMeals({ day, slot, choices }: { day: string; slot: number; choices: QuickMeal[] }) {
  const { data, open } = useApp()
  const [more, setMore] = useState(false)
  const [query, setQuery] = useState('')
  const { add, busy, error } = useAddMeals()
  if (!choices.length) return null
  const term = query.toLowerCase().replace(/\s/g, '')
  const visible = more
    ? choices.filter(({ menu }) =>
        [menu.name, ...menu.foods].join('').toLowerCase().replace(/\s/g, '').includes(term),
      )
    : choices.slice(0, 3)
  return (
    <section className="quick-meals" aria-label="이전 끼니 다시 담기">
      <div className="between wrap">
        <h3>이전 끼니</h3>
        {choices.length > 3 && (
          <button
            className="text-link"
            aria-expanded={more}
            onClick={() => {
              setMore(!more)
              setQuery('')
            }}
          >
            {more ? '접기' : '전체 ' + choices.length + '개'}
            <ChevronDown size={16} />
          </button>
        )}
      </div>
      <p className="hint">
        메뉴를 누르면 {dateText(day, false)} {slots[slot]}에 바로 담겨요.
      </p>
      {more && (
        <div className="search-box">
          <Search size={18} />
          <input
            type="search"
            aria-label="이전 끼니 검색"
            placeholder="메뉴나 재료 검색"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      )}
      {visible.map((choice) => (
        <div className="quick-meal" key={choice.key}>
          <ChoiceButton choice={choice} choose={(row) => add([row], true)} busy={busy} />
          <PinMeal menu={choice.menu} />
        </div>
      ))}
      {!visible.length && <p className="empty-line">일치하는 끼니가 없어요.</p>}
      <p className="hint">북마크를 누르면 자주 쓰는 끼니가 맨 위에 보여요.</p>
      {upcomingSlots(data, day, slot).length > 1 && (
        <button
          className="secondary full sequence-link"
          disabled={busy}
          onClick={() => open({ type: 'sequence', day, slot })}
        >
          <ListPlus size={19} />
          여러 끼 연속으로 담기
          <ChevronRight size={16} />
        </button>
      )}
      <Problem text={error} />
    </section>
  )
}

export function MealDate({
  date,
  select,
  title = '먹을 날짜',
}: {
  date: string
  select: (next: string) => void
  title?: string
}) {
  const { current } = useApp()
  const tomorrow = addDays(current, 1)
  return (
    <div className="meal-date-select">
      <strong>{title}</strong>
      <div>
        <input
          aria-label={title}
          type="date"
          value={date}
          min={current}
          onChange={(e) => select(e.target.value)}
        />
        <button className="chip-button" aria-pressed={date === current} onClick={() => select(current)}>
          오늘
        </button>
        <button className="chip-button" aria-pressed={date === tomorrow} onClick={() => select(tomorrow)}>
          내일
        </button>
      </div>
    </div>
  )
}

export function MealSequence({ day, slot }: { day: string; slot: number }) {
  const { data } = useApp()
  // Keep the original targets fixed, even if another tab changes the diary.
  const [positions] = useState(() => upcomingSlots(data, day, slot))
  const [chosen, setChosen] = useState<Plan[]>([])
  const next = positions[chosen.length]
  const choices = useMemo(() => (next ? quickMeals(data, next.day, next.slot, slot) : []), [data, next, slot])
  const { busy, add, error, clear } = useAddMeals()
  const last = chosen.at(-1)
  function choose(row: Plan) {
    clear()
    setChosen((previous) => (previous.length === chosen.length ? [...previous, row] : previous))
  }
  function back() {
    clear()
    setChosen((previous) => previous.slice(0, -1))
  }
  const summary = (
    <ol className="sequence-list">
      {chosen.map((row) => (
        <li key={row.id}>
          <span>
            {dateText(row.date, false)} · {slots[row.slot]}
          </span>
          <strong>{row.name}</strong>
        </li>
      ))}
    </ol>
  )
  return (
    <SheetFrame
      title="여러 끼 연속으로 담기"
      variant="sequence-sheet"
      footer={
        <>
          <Problem text={error} />
          <div className="split-buttons">
            <button className="secondary" disabled={busy || !last} onClick={back}>
              <Undo2 size={18} />
              하나 빼기
            </button>
            <button className="primary" disabled={busy || !last} onClick={() => add(chosen, true)}>
              <Check size={18} />
              {busy ? '저장 중…' : last ? chosen.length + '끼 담기' : '담기'}
            </button>
          </div>
        </>
      }
    >
      <div className="sequence-target" role="status" aria-atomic="true">
        <div className="between wrap">
          <h3>
            {next
              ? dateText(next.day, false) + ' · ' + slots[next.slot]
              : last
                ? '모두 골랐어요'
                : '빈자리를 다시 확인해 주세요.'}
          </h3>
          <span>
            {chosen.length} / {positions.length}끼 선택
          </span>
        </div>
        <div className="sequence-dots" aria-hidden="true">
          {positions.map((p, i) => (
            <i key={p.day + p.slot} className={i < chosen.length ? 'filled' : next === p ? 'active' : ''} />
          ))}
        </div>
      </div>
      {next && (
        <>
          <p className="hint">
            메뉴를 누를 때마다 3일 안의 다음 빈 끼니로 넘어가요. 원하는 만큼 고른 뒤 담아 주세요.
          </p>
          {choices.length ? (
            <div className="quick-meals">
              {choices.map((choice) => (
                <div className="quick-meal" key={choice.key}>
                  <ChoiceButton choice={choice} choose={choose} busy={busy} multiple />
                </div>
              ))}
            </div>
          ) : (
            <p className="info-block">
              이 자리에 다시 쓸 수 있는 끼니가 없어요. 날짜와 재료를 확인해 주세요.
            </p>
          )}
        </>
      )}
      {last &&
        (next ? (
          <details className="sequence-check">
            <summary>
              선택한 {chosen.length}끼 보기
              <ChevronDown size={18} />
            </summary>
            {summary}
          </details>
        ) : (
          summary
        ))}
    </SheetFrame>
  )
}
