const pad = (n: number) => String(n).padStart(2, '0')
export const weekNames = ['일', '월', '화', '수', '목', '금', '토']
export function asDate(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
export function nowTime(d = new Date()) {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
export const today = () => asDate(new Date())
// Never parse a bare date as UTC. Noon also avoids most daylight saving transitions.
export function localDay(value: string) {
  const [y, m, d] = value.split('-').map(Number)
  return new Date(y, m - 1, d, 12)
}
export const validDay = (value: string) =>
  /^\d{4}-\d\d-\d\d$/.test(value) && asDate(localDay(value)) === value
export function addDays(value: string, days: number) {
  const d = localDay(value)
  d.setDate(d.getDate() + days)
  return asDate(d)
}
export function shiftMonth(value: string, months: number) {
  const d = localDay(value)
  const last = new Date(d.getFullYear(), d.getMonth() + months + 1, 0).getDate()
  d.setDate(Math.min(last, d.getDate()))
  d.setMonth(d.getMonth() + months)
  return asDate(d)
}
export function dateText(value: string, weekday = true) {
  const d = localDay(value)
  return `${d.getMonth() + 1}월 ${d.getDate()}일${weekday ? ' ' + weekNames[d.getDay()] + '요일' : ''}`
}
export function weekOf(value: string) {
  const dow = localDay(value).getDay()
  return Array.from({ length: 7 }, (_, i) => addDays(value, i - dow))
}
export function monthGrid(value: string) {
  const d = localDay(value)
  const start = value.slice(0, 7) + '-01'
  const offset = localDay(start).getDay()
  const count = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  return Array.from({ length: Math.ceil((offset + count) / 7) * 7 }, (_, i) => addDays(start, i - offset))
}
export function isSlotPast(date: string, current = today()) {
  return date < current
}
