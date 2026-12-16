import { useState } from 'react'
import { BookHeart, CalendarPlus, Check, Clock3, Heart, Minus, Plus, Search, X } from 'lucide-react'
import { useApp } from '../appContext'
import { canonical, categories, conflicts, ingredientLabel, portions, recipes, type Recipe } from '../data/food'
import { checkPlan, completed, dishProblem, eligibleNew, eligibility, entry, heldFoods } from '../data/planner'
import { planKey, slots } from '../data/model'
import { applyPlans, errorText } from '../data/store'
import { DishArt, Favorite, FoodArt, Problem, RecipeTile, SheetFrame } from '../components/Common'

export function Recipes() {
  const [category,setCategory]=useState('전체')
  const [search,setSearch]=useState('')
  const [favorites,setFavorites]=useState(false)
  const [familiar,setFamiliar]=useState(false)
  const [quick,setQuick]=useState(false)
  const [showExcluded,setShowExcluded]=useState(false)
  const {profile,open}=useApp()
  const hasExclusions=!!(profile.held.length||profile.blocked.length)
  const term=canonical(search).replaceAll(' ','')
  const matches=recipes.filter(r=>(!favorites||profile.favorites.includes(r.id))&&(category==='전체'||r.category===category) &&
    (!quick||r.minutes<=20) && (!familiar||r.foods.every(f=>profile.known.includes(f))) &&
    (showExcluded||!conflicts(r.foods,heldFoods(profile)).length) &&
    [r.name,...r.foods,...r.allergens].join('').replaceAll(' ','').includes(term))
  return <div className="recipes-page">
    <div className="between page-head"><h1>레시피</h1>
      <button className="chip-button" aria-pressed={favorites} onClick={()=>setFavorites(!favorites)}><Heart size={17} fill={favorites?'currentColor':'none'}/>즐겨찾기</button>
    </div>
    <div className="search-box"><Search size={20}/><input type="search" autoComplete="off" value={search} placeholder="재료나 메뉴로 찾기" aria-label="재료나 메뉴로 찾기" onChange={e=>setSearch(e.target.value)}/>
      {search&&<button className="icon-button" aria-label="검색어 지우기" onClick={()=>setSearch('')}><X size={18}/></button>}</div>
    <div className="chips categories">{categories.map(c=><button key={c} aria-pressed={c===category} onClick={()=>setCategory(c)}>{c}</button>)}</div>
    <div className="filters">
      <button aria-pressed={quick} onClick={()=>setQuick(!quick)}><Check size={16}/>20분 이내</button>
      {profile.known.length>0&&<button aria-pressed={familiar} onClick={()=>setFamiliar(!familiar)}><Check size={16}/>먹어본 재료만</button>}
    </div>
    {hasExclusions && <button className="text-link" aria-pressed={showExcluded} onClick={()=>setShowExcluded(!showExcluded)}>
      {showExcluded?'제외·보류한 재료 숨기기':'제외·보류한 재료도 표시'}</button>}
    <div className="between wrap recipe-caption"><span>레시피 {matches.length}개</span>
      <button className="text-link" onClick={()=>open({type:'source'})}>조리 예시와 안전 기준</button></div>
    {matches.length?<div className="recipe-grid">{matches.map(r=><RecipeTile key={r.id} recipe={r}/>)}</div>:
      <section className="empty-state"><BookHeart/><h2>{favorites?'저장한 레시피가 없어요':'일치하는 레시피가 없어요'}</h2>
        <button className="secondary" onClick={()=>{setSearch('');setCategory('전체');setFavorites(false);setFamiliar(false);setQuick(false)}}>검색 조건 지우기</button></section>}
  </div>
}

export function RecipeDetail({recipe:r}:{recipe:Recipe}) {
  const {profile,portions:counts,setPortion,open,log}=useApp()
  const count=counts[r.id]??1
  const ingredients=portions(r,count)
  const excluded=conflicts(r.foods,heldFoods(profile))
  const total=ingredients.reduce((n,x)=>n+x.grams,0)
  return <SheetFrame title="레시피" footer={<div className="split-buttons">
    <button className="secondary" onClick={()=>log({recipe:r})}>먹은 기록 남기기</button>
    <button className="primary" disabled={!!excluded.length} onClick={()=>open(!profile.checked?{type:'profile',next:r}:{type:'schedule',recipe:r})}><CalendarPlus size={17}/>식단에 담기</button>
  </div>}>
    <div className="stack recipe-content">
      <div className="recipe-intro"><DishArt recipe={r}/>
        <div className="flex-text">
          <span className="caption"><Clock3 size={15}/>약 {r.minutes}분 · 조리 예시</span>
          <h2>{r.name}</h2>
          <p>{r.allergens.length?'확인할 재료 · '+r.allergens.join(', '):'모든 원재료를 확인해 주세요.'}</p>
        </div><Favorite recipe={r}/>
      </div>
      {excluded.length>0&&<Problem text={'제외·보류 중인 재료가 있어요. '+excluded.join(', ')}/>}
      <section className="portion-block">
        <div className="between wrap"><h3>만들 분량</h3>
          <div className="stepper"><button aria-label="1회분 줄이기" disabled={count<=1} onClick={()=>setPortion(r.id,count-1)}><Minus size={18}/></button>
            <b aria-live="polite">{count}회분</b>
            <button aria-label="1회분 늘리기" disabled={count>=8} onClick={()=>setPortion(r.id,count+1)}><Plus size={18}/></button></div>
        </div>
        <p className="hint">손질·조리 후의 무게예요. 아이가 먹을 목표량은 없어요.</p>
        <ul className="parts">{ingredients.map(x=><li key={x.name}><FoodArt food={x.name}/>{ingredientLabel(x.name)}<b>{x.grams} g</b></li>)}</ul>
        <div className="between summary"><strong>재료 합계</strong><strong>{total} g</strong></div>
      </section>
      <section>
        <h3>만드는 법</h3>
        {profile.checked&&<p className="hint">우리 아이에게 익숙한 질감 · {profile.texture}</p>}
        <ol className="recipe-steps">{r.steps.map((s,i)=><li key={s}><span>{i+1}</span><p>{s}</p></li>)}</ol>
      </section>
      <div className="info-block">
        <strong>준비할 때 기억해 주세요</strong>
        <p>손과 조리도구를 깨끗이 씻고 간을 따로 하지 않아요. 아이가 바로 앉은 상태에서 곁을 지켜 주세요.</p>
        <p>바로 먹지 않을 분량은 따로 소분해요. 먹다 남긴 음식은 버리고 해동한 음식은 다시 얼리지 않아요.</p>
        <p>식감은 아이의 발달에 맞춰 주세요. 사진과 분량은 이해를 돕기 위한 예시예요.</p>
      </div>
      <button className="text-link" onClick={()=>open({type:'source'})}>영양·보관 기준과 출처 보기</button>
    </div>
  </SheetFrame>
}

export function Schedule({recipe:r,day:given,slot:slotGiven}:{recipe:Recipe,day?:string,slot?:number}) {
  const {current,data,profile,close,open,notify,setStart,go}=useApp()
  const [day,setLocalDay]=useState(given??current)
  const [slot,setSlot]=useState(slotGiven??0)
  const [confirm,setConfirm]=useState(false)
  const [issue,setIssue]=useState('')
  const [busy,setBusy]=useState(false)
  const existing=data.plans.find(p=>p.id===planKey(day,slot))
  const candidates=eligibleNew(data,existing?.id,current)
  const fresh=r.foods.find(f=>!profile.known.includes(f) && candidates.includes(f))
  const row=entry(day,slot,r,fresh)
  const reason=existing && (completed(existing,data.meals)||existing.locked)?'기록했거나 고정한 끼니예요. 다른 자리를 골라 주세요.':
    dishProblem(r,profile,fresh)||checkPlan(row,data)
  const canSave=day>=current && !reason && (!fresh||confirm)
  async function save() {
    if(!canSave||busy) return
    try {
      setBusy(true)
      await applyPlans([row])
      setStart(day);go('planner');close(true);notify('식단에 담았어요')
    } catch(err){setIssue(errorText(err))} finally {setBusy(false)}
  }
  return <SheetFrame title="식단에 담기" footer={<><Problem text={issue}/><button className="primary full" disabled={!canSave||busy} onClick={save}><Check size={19}/>{existing?'이 끼니 교체하기':'식단에 담기'}</button></>}>
    <div className="stack"><h2>{r.name}</h2>
      <label>먹을 날짜<input type="date" min={current} value={day} onChange={e=>{setLocalDay(e.target.value);setConfirm(false)}}/></label>
      <div className="segment">{slots.slice(0,profile.count).map((text,i)=><button key={text} aria-pressed={i===slot} onClick={()=>{setSlot(i);setConfirm(false)}}>{text}</button>)}</div>
      {existing&&<p>기존 메뉴 · {existing.name}</p>}
      {reason?<><Problem text={reason}/><button className="secondary" onClick={()=>open(eligibility(profile)?{type:'profile'}:{type:'foods'})}>추천 조건 확인하기</button></>:
        fresh?<div className="info-block"><strong>{fresh} 처음 소개하기</strong>
          <p>아이가 건강할 때 새 재료를 한 번에 하나씩 소개하고 며칠 동안 반응을 살펴보세요. 알레르기 검사나 진단을 대신할 수 없어요.</p>
          <label className="checkbox"><input type="checkbox" checked={confirm} onChange={e=>setConfirm(e.target.checked)}/>이번 끼니에 처음으로 추가할게요.</label></div>
          :<p>{row.reason}</p>}
    </div>
  </SheetFrame>
}
