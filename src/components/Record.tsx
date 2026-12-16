import { useEffect, useRef, useState } from 'react'
import {
  Camera,
  Check,
  ChevronDown,
  Clock3,
  Pencil,
  Trash2,
  RotateCcw,
  Sprout,
  X,
  Copy,
  Plus,
} from 'lucide-react'
import { useApp, type LogInput } from '../appContext'
import { dateText, nowTime, today } from '../data/dates'
import { allNames, canonical, conflicts, ingredientNames, recipeById, recipes } from '../data/food'
import { heldFoods } from '../data/planner'
import {
  amountText,
  choices,
  exactAmount,
  newId,
  unique,
  type LogDraft,
  type Meal,
  type Taste,
} from '../data/model'
import { preparePicture } from '../data/photo'
import { deleteMeal, discardDraft, errorText, saveDraft, saveMeal } from '../data/store'
import { DishArt, FoodPicker, HelpButton, PictureView, Problem, SheetFrame } from './Common'
import { AmountButtons } from '../pages/Today'

function initial(input: LogInput, saved?: LogDraft): LogDraft {
  if (input.resume && saved) return saved
  const { meal, recipe, plan, repeat } = input
  const origin = meal ?? recipe ?? plan ?? repeat
  const precise = meal?.grams !== undefined
  const foodState: Record<string, Taste> = { ...input.tasted }
  if (meal && meal.amount !== '안 먹음') {
    for (const f of meal.foods)
      foodState[f] = meal.eaten.includes(f) ? choices[0] : meal.unsure.includes(f) ? choices[2] : choices[1]
  }
  return {
    date: meal?.date ?? input.date ?? plan?.date ?? today(),
    time: meal?.time ?? nowTime(),
    name: origin?.name ?? '',
    recipeId: recipe?.id ?? meal?.recipeId ?? plan?.recipeId ?? repeat?.recipeId,
    mealId: meal?.id,
    planId: meal?.planId ?? plan?.id,
    foods: origin?.foods ?? [],
    tasted: foodState,
    memo: meal?.memo ?? '',
    amount: meal?.amount === '직접 입력' ? undefined : (meal?.amount ?? input.amount),
    copiedFoods: origin?.foods,
    exact: precise,
    offered: meal?.offered?.toString() ?? '',
    left: meal?.left?.toString() ?? '',
    direct: meal?.offered === undefined ? (meal?.grams?.toString() ?? '') : '',
  }
}

export function DraftChoice({ input }: { input: LogInput }) {
  const { pending, replace, notify } = useApp()
  async function startNew() {
    try {
      await discardDraft()
      replace({ type: 'record', input })
    } catch (e) {
      notify(errorText(e))
    }
  }
  return (
    <SheetFrame title="작성하던 기록이 있어요">
      <p className="lead">{pending?.draft.name || '제목 없는 한 끼'}</p>
      {pending && (
        <p>
          {dateText(pending.draft.date)} · {pending.draft.time}
        </p>
      )}
      <div className="button-stack">
        <button className="primary" onClick={() => replace({ type: 'record', input: { resume: true } })}>
          이어서 쓰기
        </button>
        <button className="secondary" onClick={startNew}>
          초안 버리고 새로 쓰기
        </button>
      </div>
    </SheetFrame>
  )
}

export function RecordEditor({ input }: { input: LogInput }) {
  const { pending, data, profile, close, saved, notify, current } = useApp()
  const [draft, setDraft] = useState(() => initial(input, pending?.draft))
  const [dirty, setDirty] = useState(Boolean(input.resume))
  const [problem, setProblem] = useState('')
  const [draftFailed, setDraftFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [showExtra, setShowExtra] = useState(false)
  const [custom, setCustom] = useState('')
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const alive = useRef(true)
  const revision = useRef(0)
  const pendingWrite = useRef<Promise<unknown>>(Promise.resolve())
  const formId = 'meal-record'
  const previous = data.meals.find((m) => m.id === draft.mealId)
  const photoId = draft.removedPhoto ? undefined : previous?.photoId
  const plan = data.plans.find((p) => p.id === draft.planId)
  const recipe = recipeById(draft.recipeId)
  const name = draft.name.trim() || draft.foods.join(' · ') || (draft.photo ? '사진으로 남긴 한 끼' : '')
  const exact = draft.exact ? exactAmount(draft.offered, draft.left, draft.direct) : undefined
  const none = draft.exact ? exact?.grams === 0 : draft.amount === '안 먹음'
  const recent = unique(data.meals.map((m) => m.name))
    .slice(0, 4)
    .map((name) => data.meals.find((m) => m.name === name)!)
    .filter((m) => !conflicts(m.foods, heldFoods(profile)).length)
  const copied = draft.copiedFoods ?? (draft.planId || draft.recipeId ? draft.foods : [])
  const newlyAdded = draft.foods.filter(
    (f) =>
      copied.includes(f) &&
      (!profile.known.includes(f) ||
        previous?.unsure.includes(f) ||
        previous?.amount === '안 먹음' ||
        (previous && !previous.eaten.includes(f)) ||
        plan?.manual),
  )
  const tasteChecks = recipe?.topping ? draft.foods : newlyAdded
  const needsCheck = none ? [] : newlyAdded.filter((f) => !draft.tasted[f])

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  function write(next: LogDraft) {
    const seq = ++revision.current
    pendingWrite.current = saveDraft(next)
      .then(() => {
        if (seq === revision.current && alive.current) setDraftFailed(false)
      })
      .catch(() => {
        if (seq === revision.current && alive.current) setDraftFailed(true)
      })
    return pendingWrite.current
  }
  function patch(changes: Partial<LogDraft>) {
    const next = { ...draft, ...changes }
    setDirty(true)
    setProblem('')
    setDraft(next)
    void write(next)
  }
  function selectMenu(item: { name: string; foods: string[]; recipeId?: string }) {
    patch({
      name: item.name,
      foods: [...item.foods],
      recipeId: item.recipeId,
      tasted: {},
      copiedFoods: item.foods,
    })
  }
  function updateFoods(selected: string[]) {
    const match = recipe?.foods.join('|') === selected.join('|')
    patch({
      foods: selected,
      recipeId: match ? recipe?.id : undefined,
      tasted: Object.fromEntries(Object.entries(draft.tasted).filter(([k]) => selected.includes(k))),
    })
  }
  function addFood() {
    const f = canonical(custom)
    if (!f || f.length > 40 || ['__proto__', 'constructor', 'prototype'].includes(f)) return
    updateFoods(unique([...draft.foods, f]))
    setCustom('')
  }
  async function photo(file?: File) {
    if (!file) return
    setProcessing(true)
    try {
      const picture = await preparePicture(file)
      if (alive.current) patch({ photo: picture, removedPhoto: false })
    } catch (e) {
      setProblem(errorText(e))
    } finally {
      if (alive.current) setProcessing(false)
    }
  }
  async function discard() {
    if (!confirmDiscard) {
      setConfirmDiscard(true)
      return
    }
    try {
      await pendingWrite.current
      await discardDraft()
      close()
    } catch (e) {
      setProblem(errorText(e))
    }
  }
  async function save() {
    if (busy || processing) return
    if (!name) {
      setProblem('메뉴 이름을 쓰거나 먹은 재료를 골라 주세요.')
      return
    }
    if (custom.trim()) {
      setExpanded(true)
      setProblem('입력한 재료를 추가하거나 지워 주세요.')
      return
    }
    if (name.length > 100) {
      setProblem('메뉴 이름을 100자 이내로 적어 주세요.')
      return
    }
    if (!draft.date || draft.date > current || !draft.time) {
      setProblem('식사한 날짜와 시각을 확인해 주세요.')
      return
    }
    if (draft.exact && !exact) {
      setProblem('먹은 양을 g으로 적거나 덜어 준 양과 남은 양을 확인해 주세요.')
      return
    }
    if (!draft.exact && !draft.amount) {
      setProblem('먹은 양을 선택해 주세요. 모르시면 ‘양 모름’을 눌러 주세요.')
      return
    }
    if (needsCheck.length) {
      setProblem(needsCheck.join(', ') + ' 섭취 여부를 골라 주세요.')
      return
    }
    if (!none && recipe?.topping && draft.foods.every((f) => draft.tasted[f] === choices[1])) {
      setProblem('먹은 재료가 없으면 먹은 양을 ‘안 먹음’으로 선택해 주세요.')
      return
    }
    setBusy(true)
    const m: Meal = {
      id: previous?.id ?? draft.mealId ?? newId(),
      date: draft.date,
      time: draft.time,
      createdAt: previous?.createdAt ?? Date.now(),
      recipeId: draft.recipeId,
      planId: plan?.date === draft.date ? draft.planId : undefined,
      foods: draft.foods,
      eaten: none ? [] : draft.foods.filter((f) => (draft.tasted[f] ?? choices[0]) === choices[0]),
      unsure: none ? [] : draft.foods.filter((f) => draft.tasted[f] === choices[2]),
      name,
      amount: none ? '안 먹음' : draft.exact ? '직접 입력' : draft.amount!,
      ...exact,
      memo: draft.memo.trim(),
      photoId: draft.photo?.id ?? photoId,
    }
    try {
      await pendingWrite.current
      await saveMeal(m, draft.photo, Boolean(draft.mealId))
      saved(draft.date)
      notify(
        previous ? '기록을 수정했어요' : '일기에 남겼어요',
        previous
          ? undefined
          : () => {
              deleteMeal(m.id).catch((e) => notify(errorText(e)))
            },
      )
      if (navigator.storage?.persist && data.meals.length === 0) navigator.storage.persist().catch(() => {})
    } catch (e) {
      setProblem(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <SheetFrame
      title={previous ? '기록 수정' : '한 끼 기록'}
      variant="record-sheet"
      footer={
        <>
          <Problem text={problem} />
          <div className="record-footer">
            {dirty && (
              <button
                type="button"
                className="discard"
                aria-label="초안 버리기"
                disabled={busy || processing}
                onClick={discard}
              >
                {confirmDiscard ? '정말 버리기' : <Trash2 size={20} />}
              </button>
            )}
            <button className="primary grow" type="submit" disabled={busy || processing} form={formId}>
              <Check size={20} />
              {processing ? '사진 준비 중' : busy ? '기록하는 중' : previous ? '수정 완료' : '기록하기'}
            </button>
          </div>
        </>
      }
    >
      <form
        id={formId}
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && e.target instanceof HTMLInputElement) e.preventDefault()
        }}
      >
        <div className="date-fields">
          <label>
            <span>식사 날짜</span>
            <input
              type="date"
              max={current}
              value={draft.date}
              required
              onChange={(e) => patch({ date: e.target.value })}
            />
          </label>
          <label>
            <span>시각</span>
            <input
              type="time"
              value={draft.time}
              required
              onChange={(e) => patch({ time: e.target.value })}
            />
          </label>
        </div>
        <fieldset disabled={processing || busy} className="stack">
          <section>
            <div className="name-entry">
              <label className="photo-button" aria-label="식사 사진 추가">
                {draft.photo || photoId ? (
                  <PictureView src={draft.photo?.thumb} id={photoId} thumb />
                ) : (
                  <>
                    <Camera size={23} />
                    <span>사진</span>
                  </>
                )}
                <input
                  type="file"
                  accept="image/*"
                  aria-label="식사 사진 추가"
                  onClick={() => {
                    if (dirty) void write(draft)
                  }}
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    e.target.value = ''
                    void photo(file)
                  }}
                />
              </label>
              <label className="grow">
                <span>무엇을 먹었나요?</span>
                <input
                  value={draft.name}
                  type="text"
                  maxLength={100}
                  enterKeyHint="done"
                  placeholder={draft.foods.length ? draft.foods.join(' · ') : '예) 소고기 애호박죽'}
                  onChange={(e) =>
                    patch({
                      name: e.target.value,
                      recipeId: recipe?.name === e.target.value ? recipe.id : undefined,
                    })
                  }
                />
              </label>
            </div>
            {(draft.photo || photoId) && (
              <button
                type="button"
                className="text-link"
                onClick={() => patch({ photo: undefined, removedPhoto: true })}
              >
                <X size={16} />
                사진 빼기
              </button>
            )}
            {!draft.name && !draft.foods.length && (
              <div className="quick-picks">
                {recent.length
                  ? recent.map((m) => (
                      <button type="button" key={m.id} onClick={() => selectMenu(m)}>
                        <RotateCcw size={14} />
                        {m.name}
                      </button>
                    ))
                  : recipes
                      .filter((r) => !conflicts(r.foods, heldFoods(profile)).length)
                      .slice(0, 2)
                      .map((r) => (
                        <button type="button" key={r.id} onClick={() => selectMenu({ ...r, recipeId: r.id })}>
                          {r.name}
                        </button>
                      ))}
              </div>
            )}
            <button
              type="button"
              className="inline-toggle"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              <span>{draft.foods.length ? draft.foods.join(' · ') : '먹은 재료 고르기'} </span>
              <ChevronDown size={18} />
            </button>
            {expanded && (
              <div className="inset">
                <p className="hint">실제로 먹은 재료만 선택해 주세요.</p>
                <FoodPicker
                  options={unique([...ingredientNames, ...draft.foods, ...(showExtra ? allNames : [])])}
                  selected={draft.foods}
                  onChange={updateFoods}
                />
                <button type="button" className="text-link" onClick={() => setShowExtra(!showExtra)}>
                  {showExtra ? '간단히' : '알레르기 관련 재료 더 보기'}
                </button>
                <div className="inline add-food">
                  <input
                    placeholder="다른 재료 직접 입력"
                    maxLength={40}
                    value={custom}
                    aria-label="다른 재료"
                    onChange={(e) => setCustom(e.target.value)}
                  />
                  <button className="secondary" type="button" onClick={addFood} disabled={!custom.trim()}>
                    <Plus size={16} />
                    추가
                  </button>
                </div>
              </div>
            )}
          </section>
          <section className="grid-stack">
            <AmountButtons
              value={draft.exact ? undefined : draft.amount}
              onChange={(v) => patch({ amount: v, exact: false })}
            />
            <button
              type="button"
              className="inline-toggle"
              aria-expanded={draft.exact}
              onClick={() => patch({ exact: !draft.exact })}
            >
              그램으로 입력하기 <ChevronDown size={18} />
            </button>
            {draft.exact && (
              <div className="inset">
                <label>
                  실제 먹은 양 (g)
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={4}
                    placeholder="직접 입력"
                    value={draft.direct}
                    onChange={(e) => patch({ direct: e.target.value, left: '', offered: '' })}
                  />
                </label>
                <p className="hint">또는 덜어 준 양에서 남은 양을 빼요.</p>
                <div className="date-fields">
                  <label>
                    덜어 준 양 (g)
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={draft.offered}
                      onChange={(e) => patch({ offered: e.target.value, direct: '' })}
                    />
                  </label>
                  <label>
                    남은 양 (g)
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={draft.left}
                      onChange={(e) => patch({ left: e.target.value, direct: '' })}
                    />
                  </label>
                </div>
                <p className="calculated" aria-live="polite">
                  {exact ? `먹은 양 ${exact.grams} g` : '양을 확인해 주세요.'}
                </p>
              </div>
            )}
            {!none && recipe?.topping && (
              <p className="hint">
                쌀죽과 토핑을 따로 확인해 주세요. 안 먹은 재료는 첫 섭취로 기록하지 않아요.
              </p>
            )}
            {!none &&
              tasteChecks.map((f) => (
                <div className="inset" key={f} role="group" aria-label={f + ' 섭취 여부'}>
                  <strong className="tiny-tag">
                    <Sprout size={16} />
                    {f === '쌀' ? '쌀죽' : f}도 먹었나요?
                  </strong>
                  <div className="segment">
                    {choices.map((c) => (
                      <button
                        type="button"
                        key={c}
                        aria-pressed={
                          (draft.tasted[f] ?? (newlyAdded.includes(f) ? undefined : choices[0])) === c
                        }
                        onClick={() => patch({ tasted: { ...draft.tasted, [f]: c } })}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
          </section>
          <label>
            오늘의 한 줄 <small>선택</small>
            <textarea
              rows={2}
              value={draft.memo}
              maxLength={1500}
              placeholder="첫 숟가락에 활짝 웃었어요."
              onChange={(e) => patch({ memo: e.target.value })}
            />
          </label>
        </fieldset>
        {draftFailed ? (
          <Problem text="초안 저장을 못 했어요. 저장 공간을 확인해 주세요." />
        ) : (
          dirty && <p className="hint">작성 중인 내용은 이 브라우저에 임시 저장해요.</p>
        )}
        <HelpButton />
      </form>
    </SheetFrame>
  )
}

export function MealDetail({ id }: { id: string }) {
  const { data, open, log, close, notify } = useApp()
  const [confirm, setConfirm] = useState(false)
  const [problem, setProblem] = useState('')
  const m = data.meals.find((m) => m.id === id)
  if (!m)
    return (
      <SheetFrame title="식사 기록">
        <p>기록이 삭제됐어요.</p>
      </SheetFrame>
    )
  const related = data.observations.filter((o) => o.mealId === id)
  async function remove() {
    try {
      await deleteMeal(id)
      close(true)
      notify('기록을 지웠어요')
    } catch (e) {
      setProblem(errorText(e))
    }
  }
  return (
    <SheetFrame
      title={dateText(m.date, false) + '의 한 끼'}
      footer={
        <button className="primary full" onClick={() => open({ type: 'observe', meal: m })}>
          <Sprout size={19} />
          반응 기록하기
        </button>
      }
    >
      <div className="stack">
        <div className="between">
          <span className="icon-label">
            <Clock3 size={17} />
            {m.time}
          </span>
          <HelpButton />
        </div>
        <div className="meal-detail">
          {m.photoId ? (
            <PictureView id={m.photoId} alt={m.name} />
          ) : (
            <DishArt recipe={recipeById(m.recipeId)} food={m.foods.at(-1)} />
          )}
          <div>
            <h2>{m.name}</h2>
            <b>{amountText(m)}</b>
            {m.offered !== undefined && (
              <p>
                덜어 준 양 {m.offered} g · 남은 양 {m.left} g
              </p>
            )}
          </div>
        </div>
        {m.foods.length > 0 && (
          <div className="info-block">
            <p>준비한 재료 · {m.foods.join(' · ')}</p>
            {m.eaten.length > 0 && <p>먹은 재료 · {m.eaten.join(' · ')}</p>}
            {m.unsure.length > 0 && <p>확인 전 · {m.unsure.join(' · ')}</p>}
          </div>
        )}
        {m.memo && <p className="memo">{m.memo}</p>}
        <section>
          <h3>먹은 뒤 반응</h3>
          {related.length === 0 ? (
            <p className="empty-line">아직 기록하지 않았어요.</p>
          ) : (
            related.map((o) => (
              <article key={o.id} className="observation">
                <strong>{o.status}</strong>
                <small>
                  {dateText(o.date, false)} {o.time}
                </small>
                {o.suspects.length > 0 && <p>의심 재료 · {o.suspects.join(', ')}</p>}
                {o.symptoms.length > 0 && <p>{o.symptoms.join(' · ')}</p>}
                <p className="memo">{o.memo}</p>
                <button
                  className="text-link"
                  onClick={() => open({ type: 'observe', meal: m, observation: o })}
                >
                  <Pencil size={15} />
                  반응 기록 수정
                </button>
              </article>
            ))
          )}
        </section>
        <div className="split-buttons">
          <button className="secondary" onClick={() => log({ meal: m })}>
            <Pencil size={17} />
            수정하기
          </button>
          <button className="secondary" onClick={() => log({ repeat: m })}>
            <Copy size={17} />또 먹었어요
          </button>
        </div>
        {!confirm ? (
          <button className="text-link destructive" onClick={() => setConfirm(true)}>
            기록 삭제
          </button>
        ) : (
          <div className="inset danger">
            <p>이 식사와 사진, 연결된 반응 기록을 지울까요? 추천 보류는 유지돼요.</p>
            <div className="split-buttons">
              <button className="secondary" onClick={() => setConfirm(false)}>
                취소
              </button>
              <button className="primary red" onClick={remove}>
                삭제하기
              </button>
            </div>
          </div>
        )}
        <Problem text={problem} />
      </div>
    </SheetFrame>
  )
}
