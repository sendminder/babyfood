import { useMemo, useState } from 'react'
import { Check, ChevronRight, Plus } from 'lucide-react'
import { useApp } from '../appContext'
import { validDay } from '../data/dates'
import { ageOn } from '../data/age'
import { allNames, canonical, ingredientNames, recipes } from '../data/food'
import { slots, unique, type Plan } from '../data/model'
import { checkPlan, dishProblem, eligibleNew, eligibility, manualEntry, openSlots } from '../data/planner'
import { errorText, saveManualPlan } from '../data/store'
import { DishArt, FoodPicker, Problem, SheetFrame } from './Common'
import { MealDate, QuickMeals } from './QuickMeals'
import { quickMeals } from '../data/shortcuts'

export function MenuEditor({ day, editing }: { day: string; editing?: Plan }) {
  const { current, data, profile, open, close, go, setStart, notify } = useApp()
  const [date, setDate] = useState(day)
  const [slot, setSlot] = useState(editing?.slot ?? openSlots(data, day)[0] ?? 0)
  const [selected, setSelected] = useState<'repeat' | 'recipes' | 'manual'>()
  const [name, setName] = useState(editing?.name ?? '')
  const [foods, setFoods] = useState<string[]>(editing?.foods ?? [])
  const [custom, setCustom] = useState('')
  const [showMore, setShowMore] = useState(false)
  const [issue, setIssue] = useState('')
  const [busy, setBusy] = useState(false)
  const free = openSlots(data, date, editing?.id)
  const row = manualEntry(date, slot, name, foods)
  const problem =
    !validDay(date) || date < current
      ? '오늘 이후의 날짜를 선택해 주세요.'
      : !free.length
        ? '이날은 세 끼를 모두 채웠어요.'
        : !free.includes(slot)
          ? '빈자리를 골라 주세요.'
          : checkPlan(row, data)
  const count = ageOn(profile, date).count
  const available = !editing && date >= current && validDay(date) && free.includes(slot)
  const recents = useMemo(
    () => (available ? quickMeals(data, date, slot) : []),
    [available, data, date, slot],
  )
  const allowRecipes = available && !eligibility(profile, date) && slot < count
  const showQuick = !!recents.length && (!selected || selected === 'repeat')
  const showRecipes = allowRecipes && selected === 'recipes'
  const showManual = !showQuick && !showRecipes
  const possible = showRecipes ? eligibleNew(data, undefined, current, date) : []
  const choices = showRecipes
    ? recipes.filter(
        (r) =>
          !dishProblem(
            r,
            profile,
            r.foods.find((f) => possible.includes(f)),
            date,
          ),
      )
    : []
  function addFood() {
    const food = canonical(custom)
    if (!food || ['__proto__', 'constructor', 'prototype'].includes(food)) return
    setFoods(unique([...foods, food]))
    setCustom('')
  }
  async function save() {
    if (problem || busy || !row.name) return
    if (custom.trim()) {
      setIssue('입력한 재료를 추가하거나 지워 주세요.')
      return
    }
    try {
      setBusy(true)
      await saveManualPlan({ ...row, selectedAt: Date.now() }, editing)
      setStart(date)
      go('planner')
      close(true)
      notify(editing ? '메뉴를 수정했어요' : '직접 정한 메뉴를 담았어요')
    } catch (err) {
      setIssue(errorText(err))
    } finally {
      setBusy(false)
    }
  }
  return (
    <SheetFrame
      title={editing ? '메뉴 수정' : '한 끼 추가'}
      footer={
        showManual && (
          <>
            <Problem text={issue || problem} />
            <button
              type="button"
              className="primary full"
              disabled={!row.name || !!problem || busy}
              onClick={save}
            >
              <Check size={19} />
              {busy ? '저장 중…' : editing ? '수정 완료' : '직접 정한 메뉴 담기'}
            </button>
          </>
        )
      }
    >
      <div className="stack" onChange={() => setIssue('')}>
        <MealDate
          date={date}
          select={(next) => {
            setDate(next)
            setSlot(openSlots(data, next, editing?.id)[0] ?? 0)
            setIssue('')
          }}
        />
        <div className="segment" role="group" aria-label="끼니">
          {slots.map((text, i) => (
            <button
              key={text}
              disabled={!free.includes(i)}
              aria-pressed={slot === i}
              onClick={() => {
                setSlot(i)
                setIssue('')
              }}
            >
              {text}
            </button>
          ))}
        </div>
        {available && slot >= count && !eligibility(profile, date) && (
          <small>하루 {count}끼로 설정했어요. 추가 끼니는 직접 입력할 수 있어요.</small>
        )}
        {(allowRecipes || !!recents.length) && (
          <div className="menu-methods" role="group" aria-label="메뉴 선택 방법">
            {!!recents.length && (
              <button aria-pressed={showQuick} onClick={() => setSelected('repeat')}>
                다시 담기
              </button>
            )}
            {allowRecipes && (
              <button aria-pressed={showRecipes} onClick={() => setSelected('recipes')}>
                레시피
              </button>
            )}
            <button aria-pressed={showManual} onClick={() => setSelected('manual')}>
              직접 입력
            </button>
          </div>
        )}
        {showQuick ? <QuickMeals key={date + slot} choices={recents} day={date} slot={slot} /> : null}
        {showQuick ? null : showRecipes ? (
          <div>
            {choices.length === 0 && (
              <p>지금 고를 수 있는 레시피가 없어요. 재료 수첩과 설정을 확인해 주세요.</p>
            )}
            {choices.map((r) => (
              <button
                key={r.id}
                className="meal-card"
                onClick={() => open({ type: 'schedule', recipe: r, day: date, slot })}
              >
                <DishArt recipe={r} />
                <span className="flex-text">
                  <strong>{r.name}</strong>
                  <small>{r.foods.join(' · ')}</small>
                </span>
                <ChevronRight size={17} />
              </button>
            ))}
          </div>
        ) : (
          <>
            <label>
              메뉴 이름
              <input
                maxLength={100}
                value={name}
                placeholder="예) 할머니가 만든 감자죽"
                enterKeyHint="done"
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <div>
              <h3>
                준비할 재료 <small>선택</small>
              </h3>
              <p className="hint">
                고른 재료는 식사 기록에 미리 채워져요. 메뉴 이름으로는 제외 식품을 확인할 수 없어요. 포장지와
                원재료를 직접 확인하세요.
              </p>
              <FoodPicker
                options={unique([...ingredientNames, ...foods, ...(showMore ? allNames : [])])}
                selected={foods}
                onChange={setFoods}
              />
              <button className="text-link" onClick={() => setShowMore(!showMore)}>
                {showMore ? '간단히' : '알레르기 관련 재료 더 보기'}
              </button>
              <div className="inline add-food">
                <input
                  placeholder="다른 재료 직접 입력"
                  maxLength={40}
                  value={custom}
                  aria-label="다른 재료"
                  onChange={(e) => setCustom(e.target.value)}
                />
                <button className="secondary" onClick={addFood} disabled={!custom.trim()}>
                  <Plus size={16} />
                  추가
                </button>
              </div>
            </div>
            <p className="info-block">
              직접 정한 메뉴는 3일 식단을 다시 짜도 유지돼요. 메뉴 이름에서 알레르기 성분을 확인할 수 없으니
              원재료를 꼭 확인해 주세요.
            </p>
          </>
        )}
      </div>
    </SheetFrame>
  )
}
