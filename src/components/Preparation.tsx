import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { useApp } from '../appContext'
import { addDays, dateText } from '../data/dates'
import { ingredientLabel } from '../data/food'
import { toggle } from '../data/model'
import { changeProfile, errorText } from '../data/store'
import { preparation, servingBreakdown, type PrepPart } from '../data/preparation'
import { FoodArt, Problem, SheetFrame } from './Common'
import { CookerIcon, CubeCalculator } from './Cooker'

function PrepGroup({
  kind,
  parts,
  scope,
}: {
  kind: 'toppings' | 'others'
  parts: PrepPart[]
  scope: string
}) {
  const { profile } = useApp()
  const title = kind === 'toppings' ? '따로 올릴 토핑' : '죽·퓌레용 재료'
  const done = profile.prepChecklist?.find((c) => c.key === scope)?.done ?? []
  const [issue, setIssue] = useState('')
  async function mark(name: string) {
    try {
      await changeProfile((p) => {
        const checks = p.prepChecklist ?? []
        const prior = checks.find((c) => c.key === scope)?.done ?? []
        const next = { key: scope, done: toggle(prior, kind + ':' + name) }
        return { ...p, prepChecklist: [next, ...checks.filter((c) => c.key !== scope)].slice(0, 3) }
      })
      setIssue('')
    } catch (error) {
      setIssue(errorText(error))
    }
  }
  return (
    <section className="prep-group">
      <div className="between wrap">
        <h3>{title}</h3>
        <small>
          {parts.filter((part) => done.includes(kind + ':' + part.name)).length} / {parts.length} 준비
        </small>
      </div>
      <Problem text={issue} />
      <ul>
        {parts.map((part) => (
          <li key={part.name}>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={done.includes(kind + ':' + part.name)}
                onChange={() => mark(part.name)}
              />
              <FoodArt food={part.name} />
              <span className="flex-text">
                <strong>{ingredientLabel(part.name)}</strong>
                <small>{part.uses}끼에 사용</small>
              </span>
              <b>{part.grams} g</b>
            </label>
          </li>
        ))}
      </ul>
      {kind === 'toppings' && <CubeCalculator parts={parts} />}
    </section>
  )
}

export function Preparation() {
  const { data, start, open } = useApp()
  const [days, setDays] = useState<1 | 2 | 3>(3)
  const prep = preparation(data, start, days)
  const dates = dateText(start, false) + (days > 1 ? ' ~ ' + dateText(addDays(start, days - 1), false) : '')
  return (
    <SheetFrame title="재료 모아보기">
      <div className="stack prep-sheet">
        <section>
          <div className="segment">
            {([1, 2, 3] as const).map((n) => (
              <button key={n} onClick={() => setDays(n)} aria-pressed={days === n}>
                {n}일치
              </button>
            ))}
          </div>
          <div className="between wrap prep-count" aria-live="polite">
            <h3>{dates}</h3>
            <strong>{prep.count}끼 준비</strong>
          </div>
          <p className="hint">
            아직 기록하지 않은 끼니의 조리 후 무게예요. 한 끼씩 레시피에서 양을 바꿀 수 있어요.
          </p>
          {prep.skipped > 0 && <p className="hint">직접 적었거나 확인이 필요한 {prep.skipped}끼는 뺐어요.</p>}
          {prep.count === 0 && <p>이 기간에 합산할 레시피가 없어요.</p>}
        </section>
        {prep.first.length > 0 && (
          <p className="info-block">
            <strong>처음 먹는 재료 · {prep.first.join(', ')}</strong>첫 재료의 양은 합계에서 뺐어요. 따로
            준비해 한 번에 하나씩 소개해 주세요.
          </p>
        )}
        {prep.riceTotal > 0 && (
          <section className="cooker-guide prep-base">
            <div className="between wrap">
              <h3 className="icon-label">
                <FoodArt food="쌀" />
                쌀죽 베이스
              </h3>
              <strong>{prep.riceTotal} g</strong>
            </div>
            <p>{servingBreakdown(prep.bases)}</p>
            <button
              className="text-link"
              onClick={() =>
                open({
                  type: 'cooker',
                  riceTotal: prep.riceTotal,
                  count: prep.bases.length,
                  bases: prep.bases,
                })
              }
            >
              <CookerIcon size={20} />
              마이쿠커 소분 계산
              <ChevronRight size={16} />
            </button>
          </section>
        )}
        {prep.toppings.length > 0 && <PrepGroup kind="toppings" parts={prep.toppings} scope={prep.key} />}
        {prep.others.length > 0 && <PrepGroup kind="others" parts={prep.others} scope={prep.key} />}
        {(prep.toppings.length > 0 || prep.others.length > 0) && (
          <small>체크 표시는 최근 3개 목록에 저장해요. 기간·메뉴·분량이 바뀌면 새로 확인해 주세요.</small>
        )}
        <section className="info-block">
          <strong>미리 만들 때는</strong>
          <p>
            바로 먹을 양만 덜고 남길 분량은 깨끗한 용기에 나눠 빠르게 식혀요. 쌀죽은 1시간 안에 식혀 냉장 또는
            냉동해 주세요.
          </p>
          <p>
            냉장은 24시간 이내, 냉동은 1주일 이내에 써요. 먹다 남긴 음식은 버리고 해동한 음식은 다시 얼리지
            않아요.
          </p>
          <button className="text-link" onClick={() => open({ type: 'source' })}>
            보관 기준과 출처 보기
            <ChevronRight size={17} />
          </button>
        </section>
      </div>
    </SheetFrame>
  )
}
