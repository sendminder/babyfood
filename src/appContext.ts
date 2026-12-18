import { createContext, useContext } from 'react'
import type {
  Amount,
  Cooking,
  Diary,
  Meal,
  Observation,
  Pending,
  Plan,
  Profile,
  Serving,
  Taste,
} from './data/model'
import type { Recipe } from './data/food'

export type Tab = 'today' | 'calendar' | 'planner' | 'recipes'
export type LogInput = {
  date?: string
  meal?: Meal
  plan?: Plan
  recipe?: Recipe
  repeat?: Meal
  resume?: boolean
  amount?: Amount
  tasted?: Record<string, Taste>
}
export type Sheet =
  | { type: 'record'; input: LogInput }
  | { type: 'draft'; input: LogInput }
  | { type: 'meal'; id: string }
  | { type: 'recipe'; recipe: Recipe; plan?: Plan }
  | { type: 'cook'; cooking: Cooking }
  | { type: 'cooker'; riceTotal?: number; count?: number; bases?: number[] }
  | { type: 'prep' }
  | ({ type: 'schedule'; recipe: Recipe; day?: string; slot?: number } & Serving)
  | { type: 'addPlan'; day: string; editing?: Plan }
  | { type: 'sequence'; day: string; slot: number }
  | { type: 'observe'; meal: Meal; observation?: Observation }
  | ({ type: 'profile'; next?: 'plan' | Recipe } & Serving)
  | { type: 'help' | 'settings' | 'backup' | 'source' | 'foods' | 'review' | 'createPlan' }
  | { type: 'history'; observedOnly?: boolean }
  | { type: 'plan'; plan: Plan }

export type Message = { title: string; undo?: () => void }
export type PortionChoice = { count: number; grams?: string; parts?: string[] }
export type Context = {
  data: Diary
  profile: Profile
  pending?: Pending
  day: string
  setDay: (s: string) => void
  current: string
  tab: Tab
  go: (tab: Tab) => void
  start: string
  setStart: (day: string) => void
  open: (sheet: Sheet) => void
  replace: (sheet: Sheet) => void
  close: (all?: boolean) => void
  log: (input?: LogInput) => void
  notify: (title: string, undo?: () => void) => void
  saved: (day: string) => void
  portions: Record<string, PortionChoice>
  setPortion: (recipe: string, value: PortionChoice) => void
  offlineReady: boolean
}
export const AppContext = createContext<Context | null>(null)
export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('Missing app context')
  return ctx
}
