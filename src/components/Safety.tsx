import { useState } from 'react'
import { Phone, ShieldPlus, ChevronRight, ArrowUpRight } from 'lucide-react'
import { useApp } from '../appContext'
import { dateText, nowTime } from '../data/dates'
import { sourceLinks } from '../data/food'
import { amountText, newId, statusLabels, symptoms, type Meal, type Observation } from '../data/model'
import { observe, errorText } from '../data/store'
import { FoodPicker, HelpButton, PictureView, Problem, SheetFrame } from './Common'

function Emergency() {
  return <section className="urgent">
    <h3><ShieldPlus size={22}/>심한 반응이 의심되면 즉시 119</h3>
    <p>숨쉬기 힘들거나 갑자기 축 처지거나 혀·목이 붓는 등 심한 반응이 의심되면 즉시 119에 연락하세요.</p>
    <a className="primary red full" href="tel:119"><Phone size={19}/>119 전화</a>
    <p>의심 음식은 중단하고, 처방받은 자가주사용 에피네프린이 있다면 지시받은 대로 즉시 사용하세요. 호전돼도 응급실 진료가 필요합니다.</p>
    <b>기록은 나중에 해도 됩니다.</b>
  </section>
}
export function Help() {
  const {open,data}=useApp()
  return <SheetFrame title="이상 반응 도움">
    <div className="stack">
      <Emergency/>
      <p>여기 적힌 증상은 예시예요. 앱으로 반응의 심각도나 원인을 판단할 수 없어요. 반응이 의심되는 음식은 다시 먹이기 전에 의료진과 상의하세요.</p>
      {data.meals.length>0&&<button className="secondary" onClick={()=>open({type:'history'})}>진료 시 보여 줄 식사와 반응 기록</button>}
      <button className="text-link" onClick={()=>open({type:'source'})}>질병관리청 안내와 출처 <ChevronRight size={17}/></button>
    </div>
  </SheetFrame>
}
export function ObservationEditor({meal}:{meal:Meal}) {
  const {close,notify,current}=useApp()
  const [status,setStatus]=useState<Observation['status']>()
  const [date,setDate]=useState(current)
  const [time,setTime]=useState(nowTime())
  const [signs,setSigns]=useState<string[]>([])
  const [suspects,setSuspects]=useState<string[]>([])
  const [memo,setMemo]=useState('')
  const [busy,setBusy]=useState(false)
  const [issue,setIssue]=useState('')
  const danger=status===statusLabels[2]
  async function save() {
    if(!status||busy)return
    setBusy(true)
    try {
      await observe({id:newId(),mealId:meal.id,date,time,status,
        symptoms:danger?symptoms.filter(s=>signs.includes(s)):[],suspects:danger?suspects:[],memo:memo.trim()})
      close();notify(danger?'반응을 남기고 관련 추천을 보류했어요':'관찰한 내용을 남겼어요')
    } catch(e){setIssue(errorText(e))} finally{setBusy(false)}
  }
  return <SheetFrame title="먹은 뒤 반응" footer={<><Problem text={issue}/>
    <button className="primary full" disabled={!status||!time||!date||busy} onClick={save}>관찰 내용 저장</button></>}>
    <div className="stack">
      <div className="between"><strong>{meal.name}</strong><HelpButton compact/></div>
      <div className="risk-options">{([statusLabels[1],statusLabels[2]] as const).map(s=>
        <button key={s} aria-pressed={s===status} onClick={()=>setStatus(s)}>{s}</button>)}</div>
      {danger&&<Emergency/>}
      {status&&<>
        <div className="date-fields">
          <label>{danger?'증상 시작일':'확인한 날'}<input type="date" value={date} min={meal.date} max={current} onChange={e=>setDate(e.target.value)}/></label>
          <label>시각<input type="time" value={time} onChange={e=>setTime(e.target.value)}/></label>
        </div>
        {danger&&<>
          <div><h3>관찰한 증상</h3><FoodPicker options={symptoms} selected={signs} onChange={setSigns}/></div>
          <div><h3>의심되는 재료 <small>선택</small></h3>
            <p className="hint">선택한 재료가 든 메뉴는 상담 전까지 보류해요. 원인을 모르겠다면 비워 두세요. 전체 자동 식단을 잠시 멈춰요.</p>
            <FoodPicker options={meal.foods} selected={suspects} onChange={setSuspects}/>
          </div>
        </>}
        <label>경과와 취한 조치 <small>선택</small><textarea rows={3} maxLength={1500} value={memo} onChange={e=>setMemo(e.target.value)}/></label>
        <p className="hint">관찰 기록은 알레르기 진단이 아니에요. 추가로 관찰한 내용은 언제든 남길 수 있어요.</p>
      </>}
    </div>
  </SheetFrame>
}
export function History() {
  const {data,open}=useApp()
  const [only,setOnly]=useState(data.observations.length>0)
  const rows=data.meals.filter(m=>!only||data.observations.some(o=>o.mealId===m.id))
  return <SheetFrame title="식사와 반응 기록">
    <div className="stack">
      <div className="between"><button className="chip-button" aria-pressed={only} onClick={()=>setOnly(!only)}>반응 기록만</button><HelpButton compact/></div>
      {!rows.length&&<p className="empty-line">표시할 기록이 없어요.</p>}
      {rows.map(m=><article className="history-item" key={m.id}>
        <button className="row-button" onClick={()=>open({type:'meal',id:m.id})}><strong>{m.name}</strong><ChevronRight size={18}/></button>
        <small>{m.date} {m.time} · {amountText(m)}</small>
        {m.photoId&&<PictureView id={m.photoId} thumb alt={m.name}/>}
        {m.foods.length>0&&<p>재료 · {m.foods.join(', ')}</p>}
        {m.eaten.length>0&&<p>먹음 · {m.eaten.join(', ')}</p>}
        {m.unsure.length>0&&<p>미확인 · {m.unsure.join(', ')}</p>}
        {m.memo&&<p className="memo">{m.memo}</p>}
        {data.observations.filter(o=>o.mealId===m.id).map(o=><div key={o.id} className="observation">
          <b>{o.status}</b><small>{dateText(o.date,false)} {o.time}</small>
          {o.symptoms.length>0&&<p>{o.symptoms.join(', ')}</p>}
          {o.suspects.length>0&&<p>의심 재료 · {o.suspects.join(', ')}</p>}
          {o.memo&&<p className="memo">{o.memo}</p>}
        </div>)}
      </article>)}
    </div>
  </SheetFrame>
}
export function Sources() {
  return <SheetFrame title="이유식 기준과 출처">
    <div className="stack reading">
      <p className="info-block">2026년 12월 공개 지침을 참고한 개발 버전입니다. 식단과 레시피는 전문가 검수 전 예시예요. 진료와 개별 영양 상담을 대신하지 않아요.</p>
      <section><h3>준비와 식사량</h3><p>보통 생후 약 6개월에 목을 가누고, 도움을 받아 앉고, 음식을 삼킬 수 있는지 살펴요. 모유나 분유 수유와 함께 조금씩 시작하세요. 고개를 돌리거나 입을 다물면 잠시 멈춰 보세요.</p></section>
      <section><h3>첫 재료와 알레르기</h3>
        <p>새 재료는 한 번에 하나씩 소개하고 며칠간 관찰하세요. 특별한 이유 없이 달걀 등 알레르기 유발 가능 식품을 무조건 늦출 필요는 없어요. 달걀은 완전히 익혀 주세요.</p>
        <p>심한 습진이나 달걀 알레르기가 있으면 땅콩을 소개하기 전 일찍 소아청소년과와 상의하세요. 집에서 피부에 문지르거나 재시도해 알레르기를 판정하지 마세요.</p>
      </section>
      <section><h3>안전하게 먹기</h3><p>첫돌 전 꿀은 금지하고 생우유를 주된 음료로 주지 않아요. 통견과나 덩어리진 견과 버터, 통포도, 딱딱한 생채소와 가시는 피하세요. 바로 앉히고 식사 내내 지켜봐 주세요.</p>
        <p>가공식품은 포장지의 모든 원재료와 혼입 주의 문구를 확인하세요. 앱의 재료 표시는 제품별 성분과 교차 접촉을 확인할 수 없어요.</p>
      </section>
      <section><h3>소분과 보관</h3><p>조리한 음식은 되도록 바로 먹이고 깨끗한 용기에 소분해요. 질병관리청의 일반 안내는 냉장 24시간 이내, 냉동 1주일 이내예요. 먹다 남긴 음식은 재사용하지 않고 해동 후 재냉동하지 않아요.</p></section>
      <section><h3>참고한 자료</h3>{sourceLinks.map(([name,link])=><a className="row-button" target="_blank" rel="noreferrer" href={link} key={link}><span>{name}</span><ArrowUpRight size={18}/></a>)}</section>
    </div>
  </SheetFrame>
}
