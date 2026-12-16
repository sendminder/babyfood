import { createContext, useContext } from 'react'
import type { Amount, Diary, Meal, Pending, Plan, Profile } from './data/model'
import type { Recipe } from './data/food'

export type Tab = 'today' | 'calendar' | 'planner' | 'recipes'
export type LogInput = {date?:string,meal?:Meal,plan?:Plan,recipe?:Recipe,repeat?:Meal, resume?:boolean, amount?:Amount}
export type Sheet =
  | {type:'record',input:LogInput}
  | {type:'draft',input:LogInput}
  | {type:'meal',id:string}
  | {type:'recipe',recipe:Recipe}
  | {type:'schedule',recipe:Recipe,day?:string,slot?:number}
  | {type:'addPlan',day:string,editing?:Plan}
  | {type:'observe',meal:Meal}
  | {type:'profile',next?:'plan' | Recipe}
  | {type:'help'|'settings'|'backup'|'source'|'foods'|'review'|'createPlan'|'history'}
  | {type:'plan',plan:Plan}

export type Message={title:string,undo?:()=>void}
export type Context = {
  data:Diary, profile:Profile, pending?:Pending,
  day:string, setDay:(s:string)=>void, current:string, tab:Tab, go:(tab:Tab)=>void,
  start:string, setStart:(day:string)=>void,
  open:(sheet:Sheet)=>void, replace:(sheet:Sheet)=>void, close:(all?:boolean)=>void,
  log:(input?:LogInput)=>void, notify:(title:string,undo?:()=>void)=>void,
  saved:(day:string)=>void,
  portions:Record<string,number>, setPortion:(recipe:string,n:number)=>void,
  offlineReady:boolean,
}
export const AppContext = createContext<Context|null>(null)
export function useApp() {
  const ctx=useContext(AppContext)
  if(!ctx) throw new Error('Missing app context')
  return ctx
}
