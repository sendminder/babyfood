import { useState } from 'react'
import { Check, ChevronDown, ChevronRight, Info, Sprout } from 'lucide-react'
import { useApp } from '../appContext'
import { ages, textures, unique, type Profile, type Serving } from '../data/model'
import { allNames, conflicts, expandedFoods, ingredientNames, type Recipe } from '../data/food'
import { dateText, today } from '../data/dates'
import {
  allergenHistory,
  eligibility,
  firstMeals,
  heldFoods,
  pendingFoods,
  pendingMeals,
} from '../data/planner'
import { changeProfile, confirmFamiliar, confirmReview, errorText } from '../data/store'
import { FoodArt, FoodPicker, HelpButton, Problem, RowButton, SheetFrame } from './Common'

export function ProfileEditor({ next, unitGrams, partGrams }: { next?: 'plan' | Recipe } & Serving) {
  const { profile, data, close, replace, notify } = useApp()
  const [p, setP] = useState<Profile>(profile)
  const [step, setStep] = useState(0)
  const [issue, setIssue] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (v: Partial<Profile>) => setP((old) => ({ ...old, ...v }))
  const first = firstMeals(data.meals)
  const blocked: string[] = ingredientNames.filter((x) => conflicts([x], heldFoods(p)).length)
  const pending = pendingFoods(data)
  const problem = eligibility({ ...p, checked: today() })
  async function save() {
    if (busy) return
    setBusy(true)
    try {
      const prior = p.known.filter((f) => profile.prior.includes(f) || !first.has(f))
      await changeProfile((current) => {
        if (current.holdRevision !== p.holdRevision)
          throw new Error('반응이나 보류 설정이 바뀌었어요. 설정을 다시 열어 확인해 주세요.')
        return {
          ...p,
          checked: today(),
          prior,
          held: current.held,
          holdRevision: current.holdRevision,
          uncertainReaction: current.uncertainReaction,
          known: p.known.filter((f) => !blocked.includes(f)),
          favorites: current.favorites,
          kitchen: current.kitchen,
          cooking: current.cooking,
          preferToppings: current.preferToppings,
          prepChecklist: current.prepChecklist,
        }
      })
      if (next && !problem)
        replace(
          next === 'plan' ? { type: 'createPlan' } : { type: 'schedule', recipe: next, unitGrams, partGrams },
        )
      else {
        close()
        notify('설정을 저장했어요')
      }
    } catch (e) {
      setIssue(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <SheetFrame
      title={step === 0 ? '아이의 식사 습관' : '먹어본 재료와 제외 설정'}
      footer={
        <>
          <Problem text={issue} />
          {step === 0 ? (
            <button type="button" className="primary full" onClick={() => setStep(1)}>
              재료 선택하기 <ChevronRight size={19} />
            </button>
          ) : (
            <div className="split-buttons">
              <button className="secondary" onClick={() => setStep(0)}>
                이전
              </button>
              <button className="primary" disabled={busy} onClick={save}>
                <Check size={18} />
                {next && !problem ? '저장하고 계속' : '저장하기'}
              </button>
            </div>
          )}
        </>
      }
    >
      {step === 0 ? (
        <div className="stack" key="profile">
          <span className="progress-label">1 / 2 · 식단을 짤 때만 필요해요</span>
          <label>
            아이 별명 <small>선택</small>
            <input
              placeholder="우리 아기"
              maxLength={18}
              value={p.nickname}
              onChange={(e) => set({ nickname: e.target.value })}
            />
          </label>
          <div>
            <h3>현재 월령</h3>
            <div className="chips">
              {ages.map((age) => (
                <button key={age} aria-pressed={p.age === age} onClick={() => set({ age })}>
                  {age}
                </button>
              ))}
            </div>
          </div>
          <div>
            <h3>이유식을 먹을 준비가 됐나요?</h3>
            <p className="hint">
              보통 생후 6개월 무렵 목을 가누고, 도움을 받아 앉고, 음식을 삼킬 수 있는지 함께 살펴요.
            </p>
            <div className="segment">
              {(['yes', 'no', 'unsure'] as const).map((ready, i) => (
                <button key={ready} aria-pressed={p.ready === ready} onClick={() => set({ ready })}>
                  {['네', '아직이에요', '잘 몰라요'][i]}
                </button>
              ))}
            </div>
          </div>
          <div>
            <h3>하루 몇 끼 먹나요?</h3>
            <div className="segment">
              {[1, 2, 3].map((count) => (
                <button key={count} aria-pressed={p.count === count} onClick={() => set({ count })}>
                  {count}끼
                </button>
              ))}
            </div>
          </div>
          <label>
            지금 익숙한 질감
            <select
              value={p.texture}
              onChange={(e) => set({ texture: e.target.value as Profile['texture'] })}
            >
              {textures.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <div>
            <h3>상담이 필요한 경우가 있나요?</h3>
            <p className="hint">
              이전 식품 반응, 심한 아토피 피부염, 달걀 알레르기, 강한 알레르기 가족력이 있다면 새 재료를 먼저
              의료진과 상의하세요.
            </p>
            <div className="risk-options">
              {(
                [
                  ['none', '해당 사항이 없어요'],
                  ['consult', '알레르기 관련 상담이 필요해요'],
                  ['individual', '미숙아·삼킴 문제·치료식 등 개별 관리가 필요해요'],
                  ['unknown', '아직 모르겠어요'],
                ] as const
              ).map(([risk, label]) => (
                <button key={risk} aria-pressed={p.risk === risk} onClick={() => set({ risk })}>
                  {p.risk === risk ? <Check size={18} /> : <span />}
                  {label}
                </button>
              ))}
            </div>
          </div>
          {p.risk !== 'none' && (
            <p className="info-block">
              심한 습진이나 달걀 알레르기가 있으면 땅콩을 처음 먹이는 시기를 일찍 소아청소년과와 상의하세요.
              관리가 필요하면 담당 의료진과 정한 식사를 기록해 주세요.
            </p>
          )}
        </div>
      ) : (
        <div className="stack" key="foods">
          <span className="progress-label">2 / 2 · 이 브라우저에만 보관해요</span>
          <div>
            <h3>먹어봤고 다시 쓰고 싶은 재료</h3>
            <p className="hint">
              실제로 먹은 것만 골라 주세요. 처음 시작한다면 비워 두어도 돼요. 선택은 알레르기가 없다는 뜻이
              아니에요.
            </p>
            {pending.length > 0 && (
              <p className="info-block">
                {pending.join(' · ')} 관찰 중이에요. 재료 수첩에서 실제 섭취와 반응을 확인한 뒤 선택할 수
                있어요.
              </p>
            )}
            <FoodPicker
              options={ingredientNames}
              selected={p.known}
              disabled={[...blocked, ...pending]}
              large
              onChange={(known) => set({ known })}
            />
          </div>
          <div>
            <h3>식단에서 뺄 재료</h3>
            <p className="hint">
              진단받았거나 피하려는 재료를 선택하세요. 표시된 재료를 포함한 메뉴는 식단에서 제외해요.
            </p>
            <FoodPicker
              options={allNames}
              selected={p.blocked}
              onChange={(xs) =>
                set({ blocked: xs, known: p.known.filter((f) => !conflicts([f], xs).length) })
              }
            />
          </div>
          {profile.held.length > 0 && (
            <p className="info-block">
              반응 기록으로 보류 중 · {profile.held.join(', ')}. 상담 후 재료 수첩에서 별도로 관리해요.
            </p>
          )}
          {problem && <div className="info-block">{problem} 일기는 계속 쓸 수 있어요.</div>}
        </div>
      )}
    </SheetFrame>
  )
}

export function Foods() {
  const { profile, data, open, notify } = useApp()
  const first = firstMeals(data.meals)
  const pendingByFood = pendingMeals(data)
  const pending = [...pendingByFood.keys()]
  const tasted = unique([...first.keys(), ...profile.known, ...profile.prior])
  const related = expandedFoods(profile.held).filter((f) => !profile.held.includes(f))
  const [confirm, setConfirm] = useState<string>()
  const [showHistory, setShowHistory] = useState(false)
  const [issue, setIssue] = useState('')
  async function allow(f: string, mealId: string) {
    try {
      await confirmFamiliar(f, mealId)
      setConfirm(undefined)
      notify('다음 식단에서 사용할 수 있어요')
    } catch (e) {
      setIssue(errorText(e))
    }
  }
  return (
    <SheetFrame
      title="재료 수첩"
      footer={
        <button className="primary full" onClick={() => open({ type: 'profile' })}>
          먹어본 재료와 제외 설정
        </button>
      }
    >
      <div className="stack">
        <div className="between">
          <h3>먹어본 재료 {tasted.length}가지</h3>
          <HelpButton compact />
        </div>
        {(profile.held.length > 0 || profile.uncertainReaction) && (
          <div className="inset danger">
            <h3>상담 전 추천 보류</h3>
            <p>{[...profile.held, ...(profile.uncertainReaction ? ['원인 불확실'] : [])].join(' · ')}</p>
            {!!related.length && <p>함께 추천을 멈춘 항목 · {related.join(' · ')}</p>}
            <p>
              새 재료 소개와 실제로 제한할 식품은 의료진과 상의하세요. 이 표시는 알레르기 진단을 뜻하지
              않아요.
            </p>
            <button className="text-link" onClick={() => open({ type: 'review' })}>
              상담 후 설정 관리 <ChevronRight size={16} />
            </button>
          </div>
        )}
        <div className="info-block">
          <b>
            <Sprout size={18} /> 첫 재료를 소개할 때
          </b>
          <p>
            건강한 날 한 가지씩 소개하고 며칠 동안 살펴보세요. 피부에 문질러 시험하거나 집에서 알레르기를
            판정하지 않아요.
          </p>
          <p>심한 아토피나 이전 반응이 있다면 새 식품을 먹이기 전 의료진과 상의하세요.</p>
          <button className="text-link" onClick={() => open({ type: 'source' })}>
            <Info size={16} />
            근거와 기준 보기
          </button>
        </div>
        {pending.length > 0 && (
          <section className="grid-stack">
            <h3>관찰 중</h3>
            {pending.map((f) => {
              const m = pendingByFood.get(f)
              if (!m) return null
              const noted = data.observations.some(
                (o) => o.mealId === m.id && o.status === '지금까지 특이사항 못 봄',
              )
              return (
                <div key={f} className="inset">
                  <div className="between wrap">
                    <strong>{f}</strong>
                    <button className="text-link" onClick={() => open({ type: 'meal', id: m.id })}>
                      {dateText(m.date, false)} 기록 보기
                      <ChevronRight size={16} />
                    </button>
                  </div>
                  {profile.uncertainReaction || profile.held.length ? (
                    <p>상담 후 보류 설정을 먼저 확인해 주세요.</p>
                  ) : !m.eaten.includes(f) ? (
                    <p>먹었는지 아직 확인되지 않았어요.</p>
                  ) : !noted ? (
                    <button className="secondary full" onClick={() => open({ type: 'observe', meal: m })}>
                      먹은 뒤 반응 기록
                    </button>
                  ) : confirm === f ? (
                    <>
                      <p>
                        충분히 관찰했고 다시 먹이기로 한 재료만 추가하세요. 반응이 의심되면 의료진과 먼저
                        상의하세요.
                      </p>
                      <button className="secondary full" onClick={() => allow(f, m.id)}>
                        다시 쓸 재료로 선택
                      </button>
                    </>
                  ) : (
                    <button className="text-link" onClick={() => setConfirm(f)}>
                      다음 식단에 사용하기
                      <ChevronRight size={17} />
                    </button>
                  )}
                </div>
              )
            })}
            <Problem text={issue} />
          </section>
        )}
        <section>
          <button
            className="inline-toggle"
            aria-expanded={showHistory}
            onClick={() => setShowHistory(!showHistory)}
          >
            알레르기 관련 재료 모아보기 <ChevronDown size={18} />
          </button>
          {showHistory && (
            <div className="allergen-history">
              <p className="hint">
                일기에 고른 재료를 기준으로 모았어요. 두부는 대두, 대구는 생선에도 표시해요. 기록만으로
                알레르기 유무를 판단할 수 없어요.
              </p>
              {allergenHistory(data).map(({ name, food, meal, status }) => (
                <div key={name} className="food-history">
                  <div className="flex-text">
                    <b>{name}</b>
                    <small>
                      {status}
                      {food && food !== name ? ' · ' + food : ''}
                    </small>
                  </div>
                  {meal && (
                    <button className="text-link" onClick={() => open({ type: 'meal', id: meal.id })}>
                      {dateText(meal.date, false)} 기록 <ChevronRight size={15} />
                    </button>
                  )}
                </div>
              ))}
              <button className="text-link" onClick={() => open({ type: 'source' })}>
                첫 식품 도입 기준 확인하기
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </section>
        <section>
          <h3>재료별 기록</h3>
          {tasted.length === 0 ? (
            <p className="empty-line">먹은 재료를 기록하면 이곳에 모여요.</p>
          ) : (
            tasted.map((f) => {
              const m = first.get(f)
              const blocked = conflicts([f], heldFoods(profile))
              return (
                <div key={f} className="food-history">
                  <FoodArt food={f} />
                  <div className="flex-text">
                    <b>{f}</b>
                    <small>
                      {blocked.length
                        ? '추천 제외'
                        : profile.prior.includes(f)
                          ? '앱을 쓰기 전부터 먹어봤어요'
                          : m
                            ? dateText(m.date, false) + ' 첫 기록'
                            : '먹어본 재료'}
                    </small>
                  </div>
                  {m && (
                    <button className="text-link" onClick={() => open({ type: 'meal', id: m.id })}>
                      첫 기록 보기
                      <ChevronRight size={15} />
                    </button>
                  )}
                </div>
              )
            })
          )}
        </section>
        {profile.blocked.length > 0 && <p>식단에서 제외 · {profile.blocked.join(', ')}</p>}
        <RowButton onClick={() => open({ type: 'history' })}>식사와 반응 모아보기</RowButton>
      </div>
    </SheetFrame>
  )
}

export function Review() {
  const { profile, close, notify } = useApp()
  const [revision] = useState(profile.holdRevision)
  const [selected, setSelected] = useState<string[]>([])
  const [clearUnknown, setClearUnknown] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const [issue, setIssue] = useState('')
  async function release() {
    if (!confirmed) return
    try {
      await confirmReview(selected, clearUnknown, revision)
      close()
      notify('상담 후 보류 설정을 바꿨어요')
    } catch (e) {
      setIssue(errorText(e))
    }
  }
  return (
    <SheetFrame title="상담 후 설정 관리">
      <div className="stack">
        <p>
          의료진과 상의해 보류를 해제하기로 한 항목만 선택하세요. 보류를 풀어도 식단에 자동으로 넣지 않아요.
        </p>
        <p className="hint">관련된 이전 식사의 관찰만 마쳐요. 반응 기록은 남고, 이후 섭취는 새로 확인해요.</p>
        <FoodPicker options={profile.held} selected={selected} onChange={setSelected} />
        {profile.uncertainReaction && (
          <label className="checkbox">
            <input
              type="checkbox"
              checked={clearUnknown}
              onChange={(e) => setClearUnknown(e.target.checked)}
            />
            원인 불확실 보류
          </label>
        )}
        <label className="checkbox">
          <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
          의료진과 상담해 안내를 받았어요.
        </label>
        <Problem text={issue} />
        <button
          className="primary"
          disabled={(!selected.length && !clearUnknown) || !confirmed}
          onClick={release}
        >
          선택한 보류만 해제
        </button>
      </div>
    </SheetFrame>
  )
}
