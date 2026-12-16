import { useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Images, Sprout } from 'lucide-react'
import { useApp } from '../appContext'
import { dateText, localDay, monthGrid, shiftMonth, weekNames } from '../data/dates'
import { amountText } from '../data/model'
import { completed, firstMeals } from '../data/planner'
import { DishArt, FoodArt, PictureView } from '../components/Common'
import { recipeById } from '../data/food'
import { DayJournal } from './Today'

export function Calendar() {
  const { day, setDay, current, data, open } = useApp()
  const d = localDay(day)
  const first = firstMeals(data.meals)
  const monthMeals = data.meals.filter((m) => m.date.slice(0, 7) === day.slice(0, 7))
  const photos = monthMeals.filter((m) => m.photoId)
  const [album, setAlbum] = useState(false)
  const dates = monthGrid(day)
  return (
    <div className="calendar-layout">
      <section className="month-panel">
        <div className="between date-head">
          <h1>
            {d.getFullYear()}년 {d.getMonth() + 1}월
          </h1>
          <div className="inline">
            {day !== current && (
              <button className="jump" onClick={() => setDay(current)}>
                오늘
              </button>
            )}
            <button className="icon-button" aria-label="이전 달" onClick={() => setDay(shiftMonth(day, -1))}>
              <ChevronLeft />
            </button>
            <button className="icon-button" aria-label="다음 달" onClick={() => setDay(shiftMonth(day, 1))}>
              <ChevronRight />
            </button>
          </div>
        </div>
        {(album || photos.length > 0) && (
          <div className="segment calendar-switch">
            <button aria-pressed={!album} onClick={() => setAlbum(false)}>
              <CalendarDays size={18} />
              월간 달력
            </button>
            <button aria-pressed={album} onClick={() => setAlbum(true)}>
              <Images size={18} />
              사진 일기 {photos.length}
            </button>
          </div>
        )}
        {album ? (
          <>
            {photos.length === 0 && <p className="empty-line">이달에 사진으로 남긴 한 끼가 없어요.</p>}
            <div className="month-album">
              {photos.map((m) => (
                <button
                  key={m.id}
                  onClick={() => {
                    setDay(m.date)
                    open({ type: 'meal', id: m.id })
                  }}
                >
                  <PictureView thumb id={m.photoId} />
                  <span className="album-stamp">{dateText(m.date, false)}</span>
                  <strong className="truncate">{m.name}</strong>
                  <small>
                    {m.time} · {amountText(m)}
                  </small>
                  {m.memo && <span className="truncate">{m.memo}</span>}
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="month-grid">
              {weekNames.map((n) => (
                <span key={n} className="weekday">
                  {n}
                </span>
              ))}
              {dates.map((date) => {
                const meals = monthMeals.filter((m) => m.date === date)
                const picture = meals.find((m) => m.photoId)
                const fresh = meals.some((m) =>
                  m.eaten.some((f) => first.get(f)?.id === m.id && !data.profile.prior.includes(f)),
                )
                const plan = data.plans.find((p) => p.date === date && !completed(p, data.meals))
                const n = localDay(date).getDate()
                const out = date.slice(0, 7) !== day.slice(0, 7)
                if (out)
                  return (
                    <span className="outside" key={date}>
                      {n}
                    </span>
                  )
                return (
                  <button
                    type="button"
                    key={date}
                    aria-pressed={date === day}
                    aria-current={date === current ? 'date' : undefined}
                    onClick={() => setDay(date)}
                  >
                    <span>
                      <span className="sr-only">{localDay(date).getMonth() + 1}월 </span>
                      {n}
                      <span className="sr-only">
                        일 {weekNames[localDay(date).getDay()]}요일 기록 {meals.length}개
                        {fresh ? ' 첫 기록' : ''}
                        {plan ? ' 예정' : ''}
                      </span>
                    </span>
                    {picture ? (
                      <PictureView thumb id={picture.photoId} />
                    ) : meals.length ? (
                      <FoodArt food={meals[0].eaten.at(-1) ?? meals[0].foods.at(-1)} />
                    ) : plan ? (
                      <DishArt recipe={recipeById(plan.recipeId)} food={plan.foods.at(-1)} />
                    ) : null}
                    {fresh && <Sprout size={15} />}
                  </button>
                )
              })}
            </div>
            <div className="cal-key">
              <span>
                <Sprout size={16} />
                재료 첫 기록
              </span>
              <span>
                <i />
                예정된 식단
              </span>
            </div>
          </>
        )}
      </section>
      <section className="day-panel">
        <DayJournal calendar />
        <button className="simple-link" onClick={() => open({ type: 'history' })}>
          <CalendarDays size={19} />
          식사와 반응 기록 모아보기
          <ChevronRight size={18} />
        </button>
      </section>
    </div>
  )
}
