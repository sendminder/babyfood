import { shiftMonth, today, validDay } from './dates'
import type { Profile } from './model'

// A calendar month ends on the same day of the month, or on that month's
// last day when the birth day is absent. Always anchor to the birth date.
export function monthsOn(birth: string, day: string) {
  if (!validDay(birth) || !validDay(day) || day < birth) return undefined
  const span =
    (Number(day.slice(0, 4)) - Number(birth.slice(0, 4))) * 12 +
    Number(day.slice(5, 7)) -
    Number(birth.slice(5, 7))
  return span - Number(shiftMonth(birth, span) > day)
}
export function ageBand(months: number | undefined): Profile['age'] {
  if (months === undefined) return '모름'
  if (months < 6) return '6개월 미만'
  if (months < 7) return '6개월'
  if (months < 9) return '7~8개월'
  if (months < 12) return '9~11개월'
  return '12개월 이상'
}
const stages = {
  모름: { title: '', count: 1, tip: '아이의 월령과 준비 상태를 확인해 주세요.' },
  '6개월 미만': { title: '준비기', count: 1, tip: '생후 6개월 무렵에 준비 신호를 함께 살펴보세요.' },
  '6개월': { title: '시작기', count: 1, tip: '삼키기 쉬운 질감으로 조금씩 시작해요.' },
  '7~8개월': { title: '적응기', count: 2, tip: '부드럽게 으깬 여러 식품을 경험해요.' },
  '9~11개월': { title: '확장기', count: 3, tip: '발달에 맞춰 부드러운 음식의 종류와 질감을 넓혀요.' },
  '12개월 이상': { title: '전환기', count: 3, tip: '가족 식사와 비슷한 형태로 천천히 옮겨 가요.' },
} as const

export function ageOn(p: Profile, day = today()) {
  const months = p.birthDate ? monthsOn(p.birthDate, day) : undefined
  const age = p.birthDate ? ageBand(months) : p.age
  const stage = stages[age]
  const automatic = !!p.birthDate && !!p.autoCount
  return {
    age,
    months,
    stage: stage.title,
    tip: stage.tip,
    automatic,
    label: months === undefined ? age : '생후 ' + months + '개월',
    count: automatic ? stage.count : p.count,
    supported: age === '6개월' || age === '7~8개월' || age === '9~11개월',
  }
}
