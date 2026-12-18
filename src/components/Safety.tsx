import { useMemo, useState } from 'react'
import { Phone, ShieldPlus, ChevronRight, ArrowUpRight, Search } from 'lucide-react'
import { useApp } from '../appContext'
import { dateText, nowTime } from '../data/dates'
import { curator, sourceLinks } from '../data/food'
import { amountText, newId, statusLabels, symptoms, type Meal, type Observation } from '../data/model'
import { deleteObservation, observe, errorText } from '../data/store'
import { FoodPicker, HelpButton, PictureView, Problem, SheetFrame } from './Common'

function Emergency() {
  return (
    <section className="urgent">
      <h3>
        <ShieldPlus size={22} />
        심한 반응이 의심되면 즉시 119
      </h3>
      <p>숨쉬기 힘들거나 갑자기 축 처지거나 혀·목이 붓는 등 심한 반응이 의심되면 즉시 119에 연락하세요.</p>
      <a className="primary red full" href="tel:119">
        <Phone size={19} />
        119 전화
      </a>
      <p>
        의심 음식은 중단하고, 처방받은 자가주사용 에피네프린이 있다면 지시받은 대로 즉시 사용하세요. 호전돼도
        응급실 진료가 필요합니다.
      </p>
      <b>기록은 나중에 해도 됩니다.</b>
    </section>
  )
}
export function Help() {
  const { open, data } = useApp()
  return (
    <SheetFrame title="이상 반응 도움">
      <div className="stack">
        <Emergency />
        <p>
          여기 적힌 증상은 예시예요. 앱으로 반응의 심각도나 원인을 판단할 수 없어요. 반응이 의심되는 음식은
          다시 먹이기 전에 의료진과 상의하세요.
        </p>
        {data.meals.length > 0 && (
          <button
            className="secondary"
            onClick={() => open({ type: 'history', observedOnly: data.observations.length > 0 })}
          >
            진료 시 보여 줄 식사와 반응 기록
          </button>
        )}
        <button className="text-link" onClick={() => open({ type: 'source' })}>
          질병관리청 안내와 출처 <ChevronRight size={17} />
        </button>
      </div>
    </SheetFrame>
  )
}
export function ObservationEditor({ meal, observation }: { meal: Meal; observation?: Observation }) {
  const { close, notify, current } = useApp()
  const [status, setStatus] = useState<Observation['status'] | undefined>(observation?.status)
  const [date, setDate] = useState(observation?.date ?? current)
  const [time, setTime] = useState(observation?.time ?? nowTime())
  const [signs, setSigns] = useState<string[]>(observation?.symptoms ?? [])
  const [suspects, setSuspects] = useState<string[]>(observation?.suspects ?? [])
  const [memo, setMemo] = useState(observation?.memo ?? '')
  const [busy, setBusy] = useState(false)
  const [askDelete, setAskDelete] = useState(false)
  const [issue, setIssue] = useState('')
  const danger = status === statusLabels[2]
  async function save() {
    if (!status || busy) return
    setBusy(true)
    try {
      await observe(
        {
          id: observation?.id ?? newId(),
          mealId: meal.id,
          date,
          time,
          status,
          symptoms: danger ? symptoms.filter((s) => signs.includes(s)) : [],
          suspects: danger ? suspects : [],
          memo: memo.trim(),
        },
        !!observation,
      )
      close()
      notify(
        observation
          ? '반응 기록을 수정했어요'
          : danger
            ? '반응을 남기고 관련 추천을 보류했어요'
            : '관찰한 내용을 남겼어요',
      )
    } catch (e) {
      setIssue(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  async function remove() {
    if (!observation || busy) return
    setBusy(true)
    try {
      await deleteObservation(observation)
      close()
      notify('반응 기록을 삭제했어요')
    } catch (e) {
      setIssue(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <SheetFrame
      title={observation ? '반응 기록 수정' : '먹은 뒤 반응'}
      footer={
        <>
          <Problem text={issue} />
          {askDelete ? (
            <div className="inset danger">
              <p>이 관찰 내용만 지울까요? 기존 추천 보류는 유지돼요.</p>
              <div className="split-buttons">
                <button className="secondary" onClick={() => setAskDelete(false)}>
                  취소
                </button>
                <button className="primary red" disabled={busy} onClick={remove}>
                  삭제하기
                </button>
              </div>
            </div>
          ) : (
            <button className="primary full" disabled={!status || !time || !date || busy} onClick={save}>
              {observation ? '수정 내용 저장' : '관찰 내용 저장'}
            </button>
          )}
        </>
      }
    >
      <div className="stack">
        <div className="between">
          <strong>{meal.name}</strong>
          <HelpButton compact />
        </div>
        {observation?.status === statusLabels[2] && (
          <p className="info-block">
            반응 기록을 고치거나 삭제해도 상담 전 추천 보류는 유지돼요. 의료진과 상의한 뒤 재료 수첩에서
            관리할 수 있어요.
          </p>
        )}
        <div className="risk-options">
          {([statusLabels[1], statusLabels[2]] as const).map((s) => (
            <button key={s} aria-pressed={s === status} onClick={() => setStatus(s)}>
              {s}
            </button>
          ))}
        </div>
        {danger && <Emergency />}
        {status && (
          <>
            <div className="date-fields">
              <label>
                {danger ? '증상 시작일' : '확인한 날'}
                <input
                  type="date"
                  value={date}
                  min={meal.date}
                  max={current}
                  onChange={(e) => setDate(e.target.value)}
                />
              </label>
              <label>
                시각
                <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
              </label>
            </div>
            {danger && (
              <>
                <div>
                  <h3>관찰한 증상</h3>
                  <FoodPicker options={symptoms} selected={signs} onChange={setSigns} />
                </div>
                <div>
                  <h3>
                    의심되는 재료 <small>선택</small>
                  </h3>
                  <p className="hint">
                    상담 전까지 선택한 재료와 관련된 메뉴, 새 재료 추천을 멈춰요. 원인을 모르겠다면 비워
                    두세요. 전체 자동 식단을 잠시 멈춰요.
                  </p>
                  <FoodPicker options={meal.foods} selected={suspects} onChange={setSuspects} />
                </div>
              </>
            )}
            <label>
              경과와 취한 조치 <small>선택</small>
              <textarea rows={3} maxLength={1500} value={memo} onChange={(e) => setMemo(e.target.value)} />
            </label>
            <p className="hint">
              관찰 기록은 알레르기 진단이 아니에요. 추가로 관찰한 내용은 언제든 남길 수 있어요.
            </p>
          </>
        )}
        {observation && (
          <button className="text-link destructive" onClick={() => setAskDelete(true)}>
            이 반응 기록 삭제
          </button>
        )}
      </div>
    </SheetFrame>
  )
}
export function History({ observedOnly = false }: { observedOnly?: boolean }) {
  const { data, open } = useApp()
  const [only, setOnly] = useState(observedOnly)
  const [term, setTerm] = useState('')
  const [limit, setLimit] = useState(20)
  const records = useMemo(() => {
    const notes = new Map<string, Observation[]>()
    for (const item of data.observations) {
      const group = notes.get(item.mealId) ?? []
      group.push(item)
      notes.set(item.mealId, group)
    }
    return data.meals.map((meal) => {
      const observations = notes.get(meal.id) ?? []
      const text = [
        meal.name,
        meal.date,
        meal.memo,
        ...meal.foods,
        ...observations.flatMap((o) => [o.date, o.memo, ...o.symptoms, ...o.suspects]),
      ].join('|')
      return { meal, observations, keywords: text.replace(/\s/g, '').toLowerCase() }
    })
  }, [data])
  const query = term.replace(/\s/g, '').toLowerCase()
  const rows = records.filter(
    (item) => (!only || item.observations.length > 0) && item.keywords.includes(query),
  )
  return (
    <SheetFrame title="식사와 반응 기록">
      <div className="stack">
        <div className="search-box">
          <Search size={18} />
          <input
            type="search"
            placeholder="메뉴, 재료, 메모, 증상 검색"
            autoComplete="off"
            aria-label="기록 검색"
            value={term}
            onChange={(e) => {
              setTerm(e.target.value)
              setLimit(20)
            }}
          />
        </div>
        <div className="between wrap">
          <button
            className="chip-button"
            aria-pressed={only}
            onClick={() => {
              setOnly(!only)
              setLimit(20)
            }}
          >
            반응 기록만
          </button>
          <small aria-live="polite">{rows.length}건</small>
          <HelpButton compact />
        </div>
        {!rows.length && <p className="empty-line">표시할 기록이 없어요.</p>}
        {rows.slice(0, limit).map(({ meal: m, observations }) => (
          <article className="history-item" key={m.id}>
            <button className="row-button" onClick={() => open({ type: 'meal', id: m.id })}>
              <strong>{m.name}</strong>
              <ChevronRight size={18} />
            </button>
            <small>
              {m.date} {m.time} · {amountText(m)}
            </small>
            {m.photoId && <PictureView id={m.photoId} thumb alt={m.name} />}
            {m.foods.length > 0 && <p>재료 · {m.foods.join(', ')}</p>}
            {m.eaten.length > 0 && <p>먹음 · {m.eaten.join(', ')}</p>}
            {m.unsure.length > 0 && <p>미확인 · {m.unsure.join(', ')}</p>}
            {m.memo && <p className="memo">{m.memo}</p>}
            {observations.map((o) => (
              <div key={o.id} className="observation">
                <b>{o.status}</b>
                <small>
                  {dateText(o.date, false)} {o.time}
                </small>
                {o.symptoms.length > 0 && <p>{o.symptoms.join(', ')}</p>}
                {o.suspects.length > 0 && <p>의심 재료 · {o.suspects.join(', ')}</p>}
                {o.memo && <p className="memo">{o.memo}</p>}
              </div>
            ))}
          </article>
        ))}
        {rows.length > limit && (
          <button className="secondary" onClick={() => setLimit(limit + 20)}>
            이전 기록 더 보기
          </button>
        )}
      </div>
    </SheetFrame>
  )
}
export function Sources() {
  return (
    <SheetFrame title="이유식 기준과 출처">
      <div className="stack reading">
        <p className="info-block">
          2026년 12월 공개 지침을 참고한 개발 버전입니다. 식단과 레시피는 전문가 검수 전 예시예요. 진료와 개별
          영양 상담을 대신하지 않아요.
        </p>
        <section>
          <h3>준비와 식사량</h3>
          <p>
            보통 생후 약 6개월에 목을 가누고, 도움을 받아 앉고, 음식을 삼킬 수 있는지 살펴요. 모유나 분유
            수유와 함께 조금씩 시작하세요. 고개를 돌리거나 입을 다물면 잠시 멈춰 보세요.
          </p>
        </section>
        <section>
          <h3>월령에 맞춘 식단</h3>
          <p>
            생년월일을 저장하면 먹을 날짜 기준으로 월령을 계산해요. 자동으로 제안하는 하루 끼니 수는 생후
            6개월에 1끼, 7~8개월에 2끼, 9~11개월에 3끼예요. 식단 설정에서 직접 고른 횟수와 질감은 그대로
            유지해요.
          </p>
          <p>
            끼니 수는 식단을 짤 때 참고하는 예시예요. 아이의 발달과 배고픔, 포만감에 맞춰 조절하세요. 제안된
            메뉴는 보호자가 담을 때만 저장돼요.
          </p>
        </section>
        <section>
          <h3>첫 재료와 알레르기</h3>
          <p>
            새 재료는 한 번에 하나씩 소개하고 며칠간 관찰하세요. 특별한 이유 없이 달걀 등 알레르기 유발 가능
            식품을 무조건 늦출 필요는 없어요. 달걀은 완전히 익혀 주세요.
          </p>
          <p>
            심한 습진이나 달걀 알레르기가 있으면 땅콩을 소개하기 전 일찍 소아청소년과와 상의하세요. 집에서
            피부에 문지르거나 재시도해 알레르기를 판정하지 마세요.
          </p>
        </section>
        <section>
          <h3>안전하게 먹기</h3>
          <p>
            첫돌 전 꿀은 금지하고 생우유를 주된 음료로 주지 않아요. 통견과나 덩어리진 견과 버터, 통포도,
            딱딱한 생채소와 가시는 피하세요. 바로 앉히고 식사 내내 지켜봐 주세요.
          </p>
          <p>
            가공식품은 포장지의 모든 원재료와 혼입 주의 문구를 확인하세요. 앱의 재료 표시는 제품별 성분과 교차
            접촉을 확인할 수 없어요.
          </p>
        </section>
        <section>
          <h3>소분과 보관</h3>
          <p>
            조리한 음식은 되도록 바로 먹이고 깨끗한 용기에 소분해요. 질병관리청의 일반 안내는 냉장 24시간
            이내, 냉동 1주일 이내예요. 먹다 남긴 음식은 재사용하지 않고 해동 후 재냉동하지 않아요.
          </p>
          <p>
            영국 NHS는 쌀을 익힌 뒤 1시간 안에 식혀 곧바로 냉장 또는 냉동하도록 안내해요. 냉장실에서 완전히
            해동한 뒤 속까지 뜨겁게 데우고 먹기 좋은 온도로 식혀 주세요. 재가열은 한 번만 해요.
          </p>
        </section>
        <section>
          <h3>참고한 자료</h3>
          {sourceLinks.map(([name, link]) => (
            <a className="row-button" target="_blank" rel="noreferrer" href={link} key={link}>
              <span>{name}</span>
              <ArrowUpRight size={18} />
            </a>
          ))}
        </section>
        <small>조리 예시와 기준 버전 {curator.version} · 출처를 열려면 인터넷 연결이 필요해요.</small>
      </div>
    </SheetFrame>
  )
}
