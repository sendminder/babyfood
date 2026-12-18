import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { liveQuery } from 'dexie'
import { BookOpen, CalendarDays, Check, CookingPot, House, Settings as SettingsIcon, X } from 'lucide-react'
import {
  AppContext,
  type Context,
  type Message,
  type PortionChoice,
  type Sheet,
  type Tab,
} from './appContext'
import { pendingReader, readDiary, errorText } from './data/store'
import { today } from './data/dates'
import { type Diary, type Pending } from './data/model'
import { Today } from './pages/Today'
import { Calendar } from './pages/Calendar'
import { Planner, PlanDetail, PlanMaker } from './pages/Planner'
import { MenuEditor } from './components/MenuEditor'
import { MealSequence } from './components/QuickMeals'
import { Cooker } from './components/Cooker'
import { GuidedRecipe } from './components/GuidedRecipe'
import { Preparation } from './components/Preparation'
import { Recipes, RecipeDetail, Schedule } from './pages/Recipes'
import { HelpButton } from './components/Common'
import { DraftChoice, MealDetail, RecordEditor } from './components/Record'
import { ProfileEditor, Foods, Review } from './components/Profile'
import { Help, History, ObservationEditor, Sources } from './components/Safety'
import { Backup, Settings } from './components/Settings'

const tabs = [
  { id: 'today', name: '오늘', icon: House, Page: Today },
  { id: 'calendar', name: '달력', icon: CalendarDays, Page: Calendar },
  { id: 'planner', name: '식단', icon: CookingPot, Page: Planner },
  { id: 'recipes', name: '레시피', icon: BookOpen, Page: Recipes },
] as const

function Panel({ sheet: s }: { sheet: Sheet }) {
  switch (s.type) {
    case 'draft':
      return <DraftChoice input={s.input} />
    case 'record':
      return <RecordEditor input={s.input} />
    case 'meal':
      return <MealDetail id={s.id} />
    case 'foods':
      return <Foods />
    case 'observe':
      return <ObservationEditor meal={s.meal} observation={s.observation} />
    case 'help':
      return <Help />
    case 'history':
      return <History observedOnly={s.observedOnly} />
    case 'source':
      return <Sources />
    case 'review':
      return <Review />
    case 'settings':
      return <Settings />
    case 'backup':
      return <Backup />
    case 'profile':
      return <ProfileEditor next={s.next} unitGrams={s.unitGrams} partGrams={s.partGrams} />
    case 'recipe':
      return <RecipeDetail recipe={s.recipe} plan={s.plan} />
    case 'prep':
      return <Preparation />
    case 'cook':
      return <GuidedRecipe cooking={s.cooking} />
    case 'cooker':
      return <Cooker riceTotal={s.riceTotal} count={s.count} bases={s.bases} />
    case 'schedule':
      return (
        <Schedule
          recipe={s.recipe}
          day={s.day}
          slot={s.slot}
          unitGrams={s.unitGrams}
          partGrams={s.partGrams}
        />
      )
    case 'createPlan':
      return <PlanMaker />
    case 'addPlan':
      return <MenuEditor day={s.day} editing={s.editing} />
    case 'sequence':
      return <MealSequence day={s.day} slot={s.slot} />
    case 'plan':
      return <PlanDetail plan={s.plan} />
  }
}
function usePanels() {
  const [panels, setPanels] = useState<Sheet[]>([])
  const count = useRef(0)
  const goingBack = useRef(false)
  useEffect(() => {
    history.replaceState({ hanipDepth: 0 }, '')
    const back = (event: PopStateEvent) => {
      goingBack.current = false
      const depth = Math.min(count.current, Math.max(0, Number(event.state?.hanipDepth) || 0))
      count.current = depth
      setPanels((xs) => xs.slice(0, depth))
    }
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [])
  useLayoutEffect(() => {
    if (!panels.length) return
    document.body.classList.add('has-sheet')
    return () => document.body.classList.remove('has-sheet')
  }, [panels.length > 0])
  function open(s: Sheet) {
    if (goingBack.current) return
    history.pushState({ hanipDepth: ++count.current }, '')
    setPanels((xs) => [...xs, s])
  }
  function replace(s: Sheet) {
    setPanels((xs) => [...xs.slice(0, -1), s])
  }
  function close(all = false) {
    if (!count.current || goingBack.current) return
    goingBack.current = true
    history.go(all ? -count.current : -1)
  }
  return { panels, open, close, replace }
}
export default function App() {
  const [data, setData] = useState<Diary>()
  const [pending, setPending] = useState<Pending>()
  const [failed, setFailed] = useState('')
  const [current, setCurrent] = useState(today)
  const [day, setDay] = useState(today)
  const [start, setStart] = useState(today)
  const [tab, setTab] = useState<Tab>('today')
  const [message, setMessage] = useState<Message>()
  const [portions, setPortions] = useState<Record<string, PortionChoice>>({})
  const [offlineReady, setOfflineReady] = useState(false)
  const { panels, open, close, replace } = usePanels()
  const scroll = useRef<Partial<Record<Tab, number>>>({})
  const visited = useRef(new Set<Tab>(['today']))
  useEffect(() => {
    const error = (err: unknown) => setFailed(errorText(err))
    const facts = liveQuery(readDiary).subscribe({ next: setData, error })
    const drafts = liveQuery(pendingReader()).subscribe({ next: setPending, error })
    return () => {
      facts.unsubscribe()
      drafts.unsubscribe()
    }
  }, [])
  useEffect(() => {
    const tick = () => {
      const now = today()
      if (current !== now) {
        setCurrent(now)
        setDay((d) => (d === current ? now : d))
        setStart((d) => (d < now ? now : d))
      }
    }
    const timer = window.setInterval(tick, 30000)
    window.addEventListener('pageshow', tick)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('pageshow', tick)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [current])
  useEffect(() => {
    if (import.meta.env.PROD && 'serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('./sw.js', { scope: './' })
        .then(() => navigator.serviceWorker.ready)
        .then(() => setOfflineReady(true))
        .catch(() => {})
    }
  }, [])
  useEffect(() => {
    if (!message) return
    const timer = window.setTimeout(() => setMessage(undefined), message.undo ? 5600 : 3500)
    return () => window.clearTimeout(timer)
  }, [message])
  useLayoutEffect(() => {
    window.scrollTo(0, scroll.current[tab] ?? 0)
  }, [tab])
  if (failed)
    return (
      <div className="startup">
        <img src="./mark.svg" alt="" />
        <h1>저장 공간을 열지 못했어요</h1>
        <p>{failed} 일반 브라우저 창에서 다시 열어 주세요.</p>
        <button className="secondary" onClick={() => location.reload()}>
          다시 시도
        </button>
        <p>
          심한 알레르기 반응이 의심되면 즉시 <a href="tel:119">119</a>에 연락하세요.
        </p>
      </div>
    )
  if (!data)
    return (
      <div className="startup" role="status">
        <img src="./mark.svg" alt="" />
        한입달력 열기
      </div>
    )
  function go(to: Tab) {
    if (to === tab) {
      window.scrollTo(0, 0)
      return
    }
    scroll.current[tab] = window.scrollY
    visited.current.add(to)
    setTab(to)
  }
  const ctx: Context = {
    data,
    pending,
    profile: data.profile,
    day,
    setDay,
    current,
    tab,
    go,
    open,
    replace,
    close,
    start,
    setStart,
    log: (input = {}) => open({ type: pending && !input.resume ? 'draft' : 'record', input }),
    notify: (title, undo) => setMessage({ title, undo }),
    portions,
    setPortion: (id, n) => setPortions((x) => ({ ...x, [id]: n })),
    saved: (date) => {
      close(true)
      setDay(date)
      scroll.current.today = 0
      go('today')
    },
    offlineReady,
  }
  return (
    <AppContext.Provider value={ctx}>
      <header className="app-header">
        <div className="shell mast">
          <button
            className="brand"
            onClick={() => {
              setDay(current)
              go('today')
            }}
            aria-label="한입달력 오늘로"
          >
            <img src="./mark.svg" alt="" width="32" height="32" />
            <span>한입달력</span>
          </button>
          <nav className="app-nav" aria-label="주요 메뉴">
            {tabs.map(({ id, name, icon: Icon }) => (
              <button
                key={id}
                type="button"
                aria-current={id === tab ? 'page' : undefined}
                onClick={() => {
                  if (id === tab && tab === 'today') setDay(current)
                  go(id)
                }}
              >
                <Icon strokeWidth={tab === id ? 2.4 : 1.8} />
                <span>{name}</span>
              </button>
            ))}
          </nav>
          <div className="header-actions">
            <HelpButton compact />
            <button
              type="button"
              className="icon-button"
              onClick={() => open({ type: 'settings' })}
              aria-label="설정"
            >
              <SettingsIcon />
            </button>
          </div>
        </div>
      </header>
      <main className="shell main">
        {tabs.map(({ id, Page }) =>
          visited.current.has(id) ? (
            <div key={id} hidden={tab !== id}>
              <Page />
            </div>
          ) : null,
        )}
      </main>
      {panels.map((sheet, i) => (
        <Panel key={i + ':' + sheet.type} sheet={sheet} />
      ))}
      {message && !panels.length && (
        <div role="status" className="toast">
          <Check size={19} />
          <span>{message.title}</span>
          {message.undo && (
            <button
              onClick={() => {
                message.undo?.()
                setMessage(undefined)
              }}
            >
              실행 취소
            </button>
          )}
          <button className="icon-button" aria-label="알림 닫기" onClick={() => setMessage(undefined)}>
            <X size={17} />
          </button>
        </div>
      )}
    </AppContext.Provider>
  )
}
