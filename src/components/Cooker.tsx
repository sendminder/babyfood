import { useState } from 'react'
import { ArrowUpRight, Check, ChevronDown, ChevronRight } from 'lucide-react'
import { useApp } from '../appContext'
import { changeProfile, errorText } from '../data/store'
import { kitchenSchema, type Kitchen } from '../data/model'
import type { Ingredient } from '../data/food'
import { servingBreakdown } from '../data/preparation'
import {
  bowlWeight,
  cookerMemo,
  cookerSteps,
  cookingRuns,
  cubeLabel,
  divideGrams,
  kitchenValue,
  myCookerLinks,
} from '../data/kitchen'
import { FoodArt, Problem, SheetFrame } from './Common'

export function CookerIcon({ size = 22 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinejoin="round"
      strokeLinecap="round"
      fill="none"
      aria-hidden="true"
    >
      <path d="M5 6h12l-1 11H6L5 6Zm0 0V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v1M9 2h4M17 8h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2M6 17l-1 4h12l-1-4M8 10h2M8 13h1M11 19h.1" />
    </svg>
  )
}
export function CookerBanner() {
  const { profile, open } = useApp()
  const kitchen = profile.kitchen
  return (
    <button className="cooker-banner" onClick={() => open({ type: 'cooker' })}>
      <span className="tool-icon">
        <CookerIcon size={26} />
      </span>
      <span className="flex-text">
        <strong>마이아 마이쿠커</strong>
        <small>{kitchen?.myCooker ? '쌀죽 베이스에 사용 중 · 설정' : '쌀죽 베이스 만들기 · 소분 계산'}</small>
      </span>
      <ChevronRight size={19} />
    </button>
  )
}
function NumberField({
  label,
  value,
  set,
  placeholder,
  max = 4,
}: {
  label: string
  value: string
  set: (v: string) => void
  placeholder?: string
  max?: number
}) {
  return (
    <label>
      {label}
      <input
        type="text"
        inputMode="numeric"
        maxLength={max}
        placeholder={placeholder}
        value={value}
        onChange={(e) => set(e.target.value)}
        aria-invalid={Number.isNaN(kitchenValue(value))}
      />
    </label>
  )
}
export function Cooker({
  riceTotal,
  count = 1,
  bases,
}: {
  riceTotal?: number
  count?: number
  bases?: number[]
}) {
  const { profile, close, notify } = useApp()
  const config = profile.kitchen
  const [useAsDefault, setDefault] = useState(config?.myCooker ?? true)
  const [grams, setGrams] = useState(config?.cookedGrams?.toString() ?? '')
  const mixed = !!bases && new Set(bases).size > 1
  const [size, setSize] = useState(
    mixed
      ? ''
      : riceTotal
        ? String(Math.max(1, Math.round(riceTotal / count)))
        : (config?.servingGrams?.toString() ?? ''),
  )
  const [mode, setMode] = useState(config?.mode ?? '')
  const [riceType, setRiceType] = useState<Kitchen['riceState']>(config?.riceState)
  const [rice, setRice] = useState(config?.riceGrams?.toString() ?? '')
  const [water, setWater] = useState(config?.waterMl?.toString() ?? '')
  const [minutes, setMinutes] = useState(config?.minutes?.toString() ?? '')
  const [note, setNote] = useState(config?.note ?? '')
  const [show, setShow] = useState(!!cookerMemo(config) || !!config?.note)
  const [issue, setIssue] = useState('')
  const [busy, setBusy] = useState(false)
  const finished = kitchenValue(grams)
  const unit = kitchenValue(size)
  const ratio = divideGrams(finished, unit)
  const estimate = riceTotal ? cookingRuns(riceTotal, config?.cookedGrams) : undefined
  const invalid = [rice, water, minutes, grams, size].some((s) => Number.isNaN(kitchenValue(s)))
  async function save() {
    if (invalid || busy) return
    setBusy(true)
    try {
      await changeProfile((p) => ({
        ...p,
        kitchen: kitchenSchema.parse({
          ...p.kitchen,
          myCooker: useAsDefault,
          mode: mode.trim() || undefined,
          riceState: riceType,
          riceGrams: kitchenValue(rice),
          waterMl: kitchenValue(water),
          minutes: kitchenValue(minutes),
          cookedGrams: finished,
          servingGrams: mixed && unit === undefined ? p.kitchen?.servingGrams : unit,
          note: note.trim() || undefined,
        }),
      }))
      close()
      notify('마이쿠커 설정을 저장했어요')
    } catch (err) {
      setIssue(errorText(err))
    } finally {
      setBusy(false)
    }
  }
  return (
    <SheetFrame
      title="마이아 마이쿠커"
      footer={
        <>
          <Problem text={invalid ? '무게·물·시간은 1 이상의 정수로 입력하거나 비워 주세요.' : issue} />
          <button className="primary full" disabled={busy || invalid} onClick={save}>
            <Check size={19} />
            마이쿠커 설정 저장
          </button>
        </>
      }
    >
      <div className="stack cooker-sheet">
        <div className="cooker-intro">
          <FoodArt food="쌀" />
          <div className="flex-text">
            <h3>{riceTotal ? '필요한 쌀죽 ' + riceTotal + ' g' : '쌀죽 베이스 만들기'}</h3>
            <small>
              {bases
                ? servingBreakdown(bases)
                : riceTotal
                  ? count + '회분 · 한 끼 ' + bowlWeight(riceTotal, count)
                  : '토핑은 따로 익히고 쌀죽만 기기로 준비해요.'}
            </small>
          </div>
        </div>
        {estimate && (
          <div className="batch-estimate">
            <strong>지난번 완성량 기준으로 {estimate.runs}회 조리 예상</strong>
            <p>
              매번 {config?.cookedGrams} g씩 완성된다면{' '}
              {estimate.extra ? estimate.extra + ' g이 남아요.' : '필요한 양과 같아요.'} 실제 완성량은 달라질
              수 있어요.
            </p>
          </div>
        )}
        <label className="checkbox">
          <input type="checkbox" checked={useAsDefault} onChange={(e) => setDefault(e.target.checked)} />
          쌀죽 레시피에서 마이쿠커를 기본으로 사용
        </label>
        <section className="cooker-measure">
          <h3>쌀죽 소분 계산</h3>
          <p className="hint">
            한 번 조리한 쌀죽의 무게를 재요. 용기와 토핑은 빼 주세요.
            {config?.cookedGrams === finished && finished ? ' 지난번에 저장한 무게가 표시돼요.' : ''}
          </p>
          <div className="date-fields">
            <NumberField label="완성 쌀죽 (g)" value={grams} set={setGrams} placeholder="실측 무게" />
            <NumberField label="한 끼 쌀죽 (g)" value={size} set={setSize} placeholder="소분할 양" />
          </div>
          {mixed && (
            <p className="hint">
              끼니마다 쌀죽 양이 달라요. 같은 크기로 나눠 볼 때만 한 끼 무게를 입력하세요.
            </p>
          )}
          {(ratio || !!(riceTotal && finished)) && (
            <div className="measure-result" aria-live="polite">
              {ratio && (
                <strong>
                  {unit} g씩 {ratio.full}개
                  {ratio.extra ? ' · 남는 양 ' + ratio.extra + ' g' : ' · 남는 양 없음'}
                </strong>
              )}
              {riceTotal && finished && (
                <p>
                  {finished === riceTotal
                    ? '준비할 쌀죽과 같은 양이에요.'
                    : finished > riceTotal
                      ? '필요한 양을 덜면 ' + (finished - riceTotal) + ' g이 남아요.'
                      : '한 번 조리하면 쌀죽 ' + (riceTotal - finished) + ' g이 더 필요해요.'}
                </p>
              )}
            </div>
          )}
          <p className="hint">조리한 뒤의 g을 물의 mL나 기기 눈금으로 바꾸지 않아요.</p>
        </section>
        <section>
          <button className="inline-toggle" aria-expanded={show} onClick={() => setShow(!show)}>
            내 기기의 조리 메모 <ChevronDown size={19} />
          </button>
          {show && (
            <div className="inset">
              <p className="hint">
                설명서에서 확인한 값만 적어 두세요. 재료량과 시간을 자동으로 늘리지 않아요.
              </p>
              <label>
                본체에 표시된 메뉴명
                <input
                  value={mode}
                  maxLength={32}
                  placeholder="사용하는 모드"
                  onChange={(e) => setMode(e.target.value)}
                />
              </label>
              <label>
                쌀 상태
                <select
                  value={riceType ?? ''}
                  onChange={(e) => setRiceType((e.target.value || undefined) as Kitchen['riceState'])}
                >
                  <option value="">선택 안 함</option>
                  {['생쌀', '불린 쌀', '밥', '기타'].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <div className="date-fields">
                <NumberField label="쌀 무게 (g)" value={rice} set={setRice} />
                <NumberField label="물 (mL)" value={water} set={setWater} />
              </div>
              <NumberField label="기기 표시 시간 (분)" value={minutes} set={setMinutes} />
              <label>
                조리 메모
                <textarea
                  rows={2}
                  maxLength={300}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="완성된 질감, 눈금 등"
                />
              </label>
            </div>
          )}
        </section>
        <section>
          <h3>마이쿠커로 베이스 준비하기</h3>
          <ol className="recipe-steps">
            {cookerSteps.map((s, i) => (
              <li key={s}>
                <span>{i + 1}</span>
                <p>{s}</p>
              </li>
            ))}
          </ol>
        </section>
        <div className="info-block">
          <b>기기에서 확인해 주세요</b>
          <p>
            마이아 마이쿠커 3in1 분리형 두유제조기 기준으로 안내해요. 정확한 모델, 조리 메뉴와 투입량은 보유
            제품의 설명서를 따라 주세요.
          </p>
          <p>
            콩·견과류를 사용한 기기는 잔여물이나 교차 접촉에 유의하세요. 세척 방법도 설명서에서 확인해 주세요.
          </p>
          {myCookerLinks.map(([text, link]) => (
            <a className="cooker-link" key={link} href={link} target="_blank" rel="noreferrer">
              {text} <ArrowUpRight size={18} />
            </a>
          ))}
          <small>마이아 공식 게시물에서 이미지를 누르면 열려요. 인터넷 연결이 필요해요.</small>
        </div>
      </div>
    </SheetFrame>
  )
}

export function BaseGuide({ grams, count }: { grams?: number; count: number }) {
  const { profile, open } = useApp()
  const kitchen = profile.kitchen
  const memo = cookerMemo(kitchen)
  const estimate = grams ? cookingRuns(grams, kitchen?.cookedGrams) : undefined
  return (
    <div className="cooker-guide">
      <div className="icon-label">
        <CookerIcon size={20} />
        <strong>마이아 마이쿠커 · 쌀죽 {grams ?? '—'} g</strong>
      </div>
      <p>
        완성된 쌀죽을 {count > 1 && grams ? bowlWeight(grams, count) : '한 끼 분량만큼'} 덜어 사용해요. 투입할
        쌀과 물은 기기 설명서 기준이에요.
      </p>
      {kitchen?.cookedGrams && (
        <p>
          지난번 완성량 {kitchen.cookedGrams} g 기준 · {estimate?.runs ?? '—'}회 조리 예상
        </p>
      )}
      {memo && <p>내 조리 메모 · {memo}</p>}
      {kitchen?.note && <p>{kitchen.note}</p>}
      <button
        className="text-link"
        disabled={!grams}
        onClick={() => open({ type: 'cooker', riceTotal: grams, count })}
      >
        기기 안내와 소분 계산 <ChevronRight size={16} />
      </button>
    </div>
  )
}

export function CubeCalculator({ parts }: { parts: { name: Ingredient; grams: number }[] }) {
  const { profile, notify } = useApp()
  const [expanded, setExpanded] = useState(false)
  const [size, setSize] = useState(String(profile.kitchen?.cubeGrams ?? 10))
  const [overrides, setOverrides] = useState<Partial<Record<Ingredient, string>>>(() =>
    Object.fromEntries(
      Object.entries(profile.kitchen?.cubeByFood ?? {}).map(([name, grams]) => [name, String(grams)]),
    ),
  )
  const [individual, setIndividual] = useState(() => parts.some((p) => !!overrides[p.name]))
  const [issue, setIssue] = useState('')
  const cube = kitchenValue(size)
  const sizes = parts.map(({ name }) => (individual ? (kitchenValue(overrides[name] ?? '') ?? cube) : cube))
  const valid = !!cube && sizes.every((g) => !!g && g <= 999)
  if (!parts.length) return null
  async function storeSize() {
    if (!valid) return
    try {
      await changeProfile((p) => {
        const cubeByFood = { ...p.kitchen?.cubeByFood }
        for (const { name } of parts) {
          const weight = kitchenValue(overrides[name] ?? '')
          if (individual && weight) cubeByFood[name] = weight
          else delete cubeByFood[name]
        }
        return { ...p, kitchen: { myCooker: false, ...p.kitchen, cubeGrams: cube, cubeByFood } }
      })
      setIssue(individual ? '재료별 큐브 무게를 저장했어요.' : '다음에도 ' + cube + ' g 기준으로 계산해요.')
    } catch (e) {
      notify(errorText(e))
      setIssue(errorText(e))
    }
  }
  return (
    <div className="cube-block">
      <button className="inline-toggle" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        토핑 큐브로 환산 <ChevronDown size={18} />
      </button>
      {expanded && (
        <div className="inset">
          <p>토핑 큐브 한 개를 저울로 재 주세요. 재료별로 다르면 따로 입력할 수 있어요.</p>
          <NumberField
            label="큐브 한 개 무게 (g)"
            max={3}
            value={size}
            set={(s) => {
              setIssue('')
              setSize(s)
            }}
          />
          <label className="checkbox">
            <input
              type="checkbox"
              checked={individual}
              onChange={(e) => {
                setIndividual(e.target.checked)
                setIssue('')
              }}
            />
            재료마다 다른 큐브 무게 사용
          </label>
          {individual && (
            <div className="cube-custom">
              <p className="hint">빈칸은 위의 기본 무게를 사용해요.</p>
              {parts.map(({ name }) => (
                <label key={name} className="weight-row">
                  <FoodArt food={name} />
                  <span className="flex-text">{name} (g)</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={3}
                    placeholder={size}
                    value={overrides[name] ?? ''}
                    aria-label={name + ' 큐브 한 개 (g)'}
                    aria-invalid={Number.isNaN(kitchenValue(overrides[name] ?? ''))}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => {
                      setOverrides({ ...overrides, [name]: e.target.value })
                      setIssue('')
                    }}
                  />
                </label>
              ))}
            </div>
          )}
          {valid ? (
            <>
              <ul className="cube-list" aria-live="polite">
                {parts.map((p, i) => (
                  <li key={p.name}>
                    <FoodArt food={p.name} />
                    <span className="flex-text">
                      {p.name}
                      {individual && <small>{sizes[i]} g씩</small>}
                    </span>
                    <b>{cubeLabel(p.grams, sizes[i]!)}</b>
                  </li>
                ))}
              </ul>
              <small>만들 분량 전체 기준이에요. 해동한 재료를 다시 얼리지 마세요.</small>
              <button className="text-link" onClick={storeSize}>
                이 큐브 크기 기억하기
              </button>
              {issue && <small role="status">{issue}</small>}
            </>
          ) : (
            <Problem text="큐브 무게는 1 g 이상의 정수로 입력해 주세요." />
          )}
        </div>
      )}
    </div>
  )
}
