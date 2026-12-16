import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type CSSProperties } from 'react'
import { Check, ChevronRight, Heart, ShieldPlus, X, AlertCircle, Clock3, Sprout } from 'lucide-react'
import { useApp } from '../appContext'
import { pictureBytes, changeProfile, errorText } from '../data/store'
import { amountText, toggle, type Meal, type Plan } from '../data/model'
import { conflicts, recipeById, spriteIndex, type Recipe } from '../data/food'
import { supportsCooker } from '../data/kitchen'
import { checkPlan, firstMeals, heldFoods } from '../data/planner'

export function SheetFrame({
  title,
  children,
  footer,
  variant = '',
  onClose,
}: {
  title: string
  children: ReactNode
  footer?: ReactNode
  variant?: string
  onClose?: () => void
}) {
  const { close } = useApp()
  const dialog = useRef<HTMLDialogElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const exit = () => (onClose ? onClose() : close())
  useLayoutEffect(() => {
    const node = dialog.current!
    node.showModal()
    const vv = window.visualViewport
    function adjust() {
      if (!vv || vv.scale > 1.05) {
        node.style.removeProperty('--viewHeight')
        node.style.removeProperty('--viewTop')
        return
      }
      node.style.setProperty('--viewHeight', vv.height + 'px')
      node.style.setProperty('--viewTop', vv.offsetTop + 'px')
      const target = document.activeElement
      if (target instanceof HTMLElement && content.current?.contains(target)) {
        const frame = content.current.getBoundingClientRect()
        const field = target.getBoundingClientRect()
        if (field.bottom > frame.bottom || field.top < frame.top) target.scrollIntoView({ block: 'nearest' })
      }
    }
    adjust()
    vv?.addEventListener('resize', adjust)
    vv?.addEventListener('scroll', adjust)
    return () => {
      vv?.removeEventListener('resize', adjust)
      vv?.removeEventListener('scroll', adjust)
      node.close()
    }
  }, [])
  return (
    <dialog
      ref={dialog}
      className={'sheet ' + variant}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        exit()
      }}
      onClick={(e) => {
        if (e.target === dialog.current) exit()
      }}
    >
      <div className="sheet-window">
        <header className="sheet-head">
          <h2>{title}</h2>
          <button className="icon-button" type="button" aria-label="닫기" onClick={exit}>
            <X />
          </button>
        </header>
        <div className="sheet-content" ref={content}>
          {children}
        </div>
        {footer && <div className="sheet-footer">{footer}</div>}
      </div>
    </dialog>
  )
}

export function FoodArt({ food, className = '' }: { food?: string; className?: string }) {
  const n = spriteIndex(food ?? '')
  if (n < 0) return <img className={'ingredient-art ' + className} src="./art/bowl.webp" alt="" />
  return (
    <span
      className={'ingredient-art ' + className}
      aria-hidden="true"
      style={{ backgroundPosition: `${((n % 4) / 3) * 100}% ${(Math.floor(n / 4) / 3) * 100}%` }}
    />
  )
}

export function DishArt({
  recipe,
  food,
  className = '',
}: {
  recipe?: Recipe
  food?: string
  className?: string
}) {
  if (!recipe || recipe.tile < 0)
    return (
      <span className={'dish-art art-only ' + className}>
        <FoodArt food={food ?? recipe?.foods.at(-1)} />
      </span>
    )
  const tile = recipe.tile
  return (
    <span className={'dish-art ' + (recipe.topping ? 'topping-art ' : '') + className} aria-hidden="true">
      <span
        style={
          { '--x': (tile % 3) * 50 + '%', '--y': (Math.floor(tile / 3) * 100) / 3 + '%' } as CSSProperties
        }
      />
    </span>
  )
}

export function PictureView({
  id,
  src,
  alt = '',
  thumb = false,
  className = '',
}: {
  id?: string
  src?: ArrayBuffer
  alt?: string
  thumb?: boolean
  className?: string
}) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    let alive = true,
      object = ''
    function display(bytes?: ArrayBuffer) {
      if (alive && bytes) {
        object = URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }))
        setUrl(object)
      }
    }
    setUrl('')
    if (src) display(src)
    else if (id)
      pictureBytes(id, thumb)
        .then(display)
        .catch(() => {})
    return () => {
      alive = false
      if (object) URL.revokeObjectURL(object)
    }
  }, [id, src, thumb])
  return url ? (
    <img src={url} alt={alt} className={'user-photo ' + className} />
  ) : (
    <span className={'photo-placeholder ' + className} />
  )
}

export function HelpButton({ compact = false }: { compact?: boolean }) {
  const { open } = useApp()
  return (
    <button
      type="button"
      className={'help-link ' + (compact ? 'compact' : '')}
      onClick={() => open({ type: 'help' })}
    >
      <ShieldPlus size={17} />
      {compact ? '응급 안내' : '이상 반응이 있어요'}
    </button>
  )
}
export function Problem({ text }: { text?: string }) {
  return text ? (
    <div role="alert" className="problem">
      <AlertCircle size={18} />
      <span>{text}</span>
    </div>
  ) : null
}
export function RowButton({
  children,
  onClick,
  small,
}: {
  children: ReactNode
  onClick: () => void
  small?: string
}) {
  return (
    <button className="row-button" type="button" onClick={onClick}>
      <span>{children}</span>
      {small && <small>{small}</small>}
      <ChevronRight size={18} />
    </button>
  )
}
export function FoodPicker({
  options,
  selected,
  onChange,
  disabled = [],
  large = false,
}: {
  options: readonly string[]
  selected: string[]
  onChange: (foods: string[]) => void
  disabled?: string[]
  large?: boolean
}) {
  return (
    <div className={large ? 'food-grid' : 'chips'}>
      {options.map((f) => (
        <button
          key={f}
          type="button"
          disabled={disabled.includes(f)}
          aria-pressed={selected.includes(f)}
          onClick={() => onChange(toggle(selected, f))}
        >
          {large && <FoodArt food={f} />}
          {selected.includes(f) && <Check size={15} strokeWidth={3} />}
          <span>{f}</span>
        </button>
      ))}
    </div>
  )
}

export function Favorite({ recipe: r }: { recipe: Recipe }) {
  const { profile, notify } = useApp()
  const active = profile.favorites.includes(r.id)
  return (
    <button
      type="button"
      className="favorite"
      aria-label={r.name + ' 즐겨찾기'}
      aria-pressed={active}
      onClick={() =>
        changeProfile((p) => ({ ...p, favorites: toggle(p.favorites, r.id) })).catch((e) =>
          notify(errorText(e)),
        )
      }
    >
      <Heart fill={active ? 'currentColor' : 'none'} size={19} />
    </button>
  )
}
export function RecipeTile({ recipe: r }: { recipe: Recipe }) {
  const { open, profile } = useApp()
  const blocked = conflicts(r.foods, heldFoods(profile)).length > 0
  return (
    <article className="recipe-tile">
      <button type="button" className="tile-body" onClick={() => open({ type: 'recipe', recipe: r })}>
        <DishArt recipe={r} />
        <strong>{r.name}</strong>
        <span className="subtitle">
          <span className="tile-time">
            <Clock3 size={14} />
            {profile.kitchen?.myCooker && supportsCooker(r) ? '마이쿠커' : '약 ' + r.minutes + '분'}
          </span>
          <span className={blocked ? 'warn-text' : 'tile-kind'}>
            {blocked
              ? '제외 재료 포함'
              : r.topping
                ? '토핑 이유식'
                : r.category === '두부·달걀'
                  ? r.foods[1]
                  : r.category}
          </span>
        </span>
      </button>
      <Favorite recipe={r} />
    </article>
  )
}
export function MealCard({ meal: m }: { meal: Meal }) {
  const { data, open } = useApp()
  const first = firstMeals(data.meals)
  const fresh = m.eaten.filter((f) => first.get(f)?.id === m.id && !data.profile.prior.includes(f))
  const warning = data.observations.some((o) => o.mealId === m.id && o.status === '이상 반응 의심')
  return (
    <button type="button" className="meal-card" onClick={() => open({ type: 'meal', id: m.id })}>
      {m.photoId ? (
        <PictureView thumb id={m.photoId} />
      ) : (
        <DishArt recipe={recipeById(m.recipeId)} food={m.eaten.at(-1) ?? m.foods.at(-1)} />
      )}
      <span className="flex-text">
        <span className="caption">
          {m.time} · {amountText(m)}
        </span>
        <strong>{m.name}</strong>
        {m.memo && <span className="truncate subtle">{m.memo}</span>}
        {fresh.length > 0 && (
          <span className="tiny-tag">
            <Sprout size={14} />첫 기록 · {fresh.join(', ')}
          </span>
        )}
        {warning && <span className="warn-text">반응 기록 있음</span>}
      </span>
      <ChevronRight size={19} />
    </button>
  )
}
export function PlanLine({ plan: p }: { plan: Plan }) {
  const { data, open } = useApp()
  const problem = checkPlan(p, data)
  return (
    <button type="button" className="meal-card plan-line" onClick={() => open({ type: 'plan', plan: p })}>
      <DishArt recipe={recipeById(p.recipeId)} food={p.foods.at(-1)} />
      <span className="flex-text">
        <span className="caption">
          {['첫 끼', '두 번째 끼', '세 번째 끼'][p.slot]} · 예정
          {p.manual ? ' · 직접 입력' : p.locked ? ' · 고정' : ''}
        </span>
        <strong>{p.name}</strong>
        {problem ? (
          <span className="warn-text">확인 필요 · {problem}</span>
        ) : (
          p.first && (
            <span className="tiny-tag">
              <Sprout size={14} />
              {p.first} 처음
            </span>
          )
        )}
      </span>
      <ChevronRight size={19} />
    </button>
  )
}
