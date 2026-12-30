import { useEffect, useRef, type FormEvent, type ReactNode } from 'react'
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'motion/react'
import { ArrowLeft, Delete } from 'lucide-react'
import { categoryVisual } from '../lib/categoryVisual'
import { useIsDark } from '../lib/chartTheme'
import { PHONE } from '../lib/device'
import { formatCOP } from '../lib/format'
import { useKeyboardArea } from '../lib/keyboard'
import { pressKey } from '../lib/registerFlow'
import type { QuestionFlowState } from '../lib/useQuestionFlow'
import type { CategoryWithUsage } from '../types'
import { IconTile } from './IconTile'
import { Button, ErrorText, Modal } from './ui'

// Ventana flotante que pregunta de a una cosa. Las respuestas quedan arriba y se pueden tocar para corregirlas.
export function QuestionFlow<S extends string>({
  title,
  flow,
  question,
  answers,
  answered,
  nextLabel = 'Siguiente',
  saveLabel,
  saving,
  error,
  intro,
  onSave,
  onClose,
  children,
}: {
  title: string
  flow: QuestionFlowState<S>
  question: string
  /** Texto corto de cada respuesta; sin texto no se muestra arriba */
  answers: Partial<Record<S, string>>
  /** Si la pregunta actual ya se puede pasar */
  answered: boolean
  nextLabel?: string
  saveLabel: string
  saving: boolean
  error: string | null
  /** Va en el lugar de las respuestas mientras no hay ninguna */
  intro?: ReactNode
  onSave: () => void
  onClose: () => void
  children: ReactNode
}) {
  const { steps, step, index, reached, direction, goTo, advance } = flow
  const calm = useReducedMotion()
  const typing = useKeyboardArea().keyboard > 0
  const last = index === steps.length - 1

  function submit(e: FormEvent) {
    e.preventDefault()
    if (saving || !answered) return
    if (last) onSave()
    else advance()
  }

  return (
    <Modal open floating title={title} onClose={onClose} width="max-w-md">
      <form onSubmit={submit}>
        <div className="no-scrollbar -mx-5 flex h-11 items-center gap-1.5 overflow-x-auto px-5" aria-label="Tus respuestas">
          {index === 0 && reached === 0
            ? intro
            : steps.map((s, i) =>
                answers[s] && i <= reached && i !== index ? (
                  <motion.button
                    key={s}
                    type="button"
                    initial={calm ? false : { opacity: 0, scale: 0.8, y: 8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                    onClick={() => goTo(i)}
                    aria-label={`Cambiar: ${answers[s]}`}
                    className="h-8 max-w-44 shrink-0 truncate rounded-full bg-well px-3 text-[13px] font-semibold tabular-nums"
                  >
                    {answers[s]}
                  </motion.button>
                ) : null,
              )}
        </div>

        {/* Alto fijo: la ventana no brinca entre preguntas. Con el teclado del iPhone se encoge para que quepa el botón. */}
        <div className={`relative -mx-5 overflow-hidden ${typing ? 'h-[200px]' : 'h-[412px]'}`}>
          <AnimatePresence mode="wait" initial={false} custom={direction}>
            <motion.div
              key={step}
              custom={direction}
              variants={{
                enter: (d: number) => ({ opacity: 0, x: calm ? 0 : 48 * d }),
                show: { opacity: 1, x: 0 },
                leave: (d: number) => ({ opacity: 0, x: calm ? 0 : -48 * d, pointerEvents: 'none' as const }),
              }}
              initial="enter"
              animate="show"
              exit="leave"
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="no-scrollbar absolute inset-0 flex flex-col overflow-y-auto px-5 pt-3"
            >
              <h3 className="text-center text-[22px] font-bold leading-[1.2] tracking-[-0.02em]">{question}</h3>
              {children}
            </motion.div>
          </AnimatePresence>
        </div>

        <ErrorText>{error}</ErrorText>
        <div className="mt-3 flex items-center gap-2">
          {index > 0 && (
            <button
              type="button"
              aria-label="Volver a la pregunta anterior"
              onClick={() => goTo(index - 1)}
              className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-well transition-colors hover:bg-line-strong"
            >
              <ArrowLeft size={20} aria-hidden="true" />
            </button>
          )}
          <Button type="submit" disabled={saving || !answered} className="h-12 min-w-0 flex-1 text-[15px] max-lg:h-12">
            <span className="truncate">{last ? saveLabel : nextLabel}</span>
          </Button>
        </div>
        <Progress total={steps.length} current={index} />
      </form>
    </Modal>
  )
}

function Progress({ total, current }: { total: number; current: number }) {
  return (
    <div className="mt-3 flex justify-center gap-1.5" role="img" aria-label={`Pregunta ${current + 1} de ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={`h-1.5 rounded-full transition-[width,background-color] duration-300 ${
            i === current ? 'w-5 bg-link' : i < current ? 'w-1.5 bg-link' : 'w-1.5 bg-line-strong'
          }`}
        />
      ))}
    </div>
  )
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', 'back']

// Monto grande con su propio teclado de números. En el PC también se escribe con el teclado normal.
export function AmountPad({ amount, onChange, onEnter }: { amount: number; onChange: (amount: number) => void; onEnter: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const present = useIsPresent() // mientras sale de la pantalla ya no recibe teclas
  const text = formatCOP(amount)

  useEffect(() => {
    if (!present) return
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const key = e.key === 'Backspace' ? 'back' : /^\d$/.test(e.key) ? e.key : null
      if (key) {
        e.preventDefault()
        onChange(pressKey(amount, key))
      } else if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        onEnter()
      } else if (e.key === 'Enter' && e.target instanceof HTMLButtonElement && ref.current?.contains(e.target)) {
        // Enter después de tocar un número con el mouse: sigue, no repite el número
        e.preventDefault()
        onEnter()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [present, amount, onChange, onEnter])

  return (
    <>
      <output
        aria-live="polite"
        className={`grid h-[84px] shrink-0 place-items-center font-bold tabular-nums tracking-[-0.03em] ${amount ? '' : 'text-faint'} ${
          text.length > 15 ? 'text-[32px]' : text.length > 11 ? 'text-[40px]' : 'text-[50px]'
        }`}
      >
        {text}
      </output>
      <div ref={ref} className="grid flex-1 grid-cols-3 gap-2 pb-1">
        {KEYS.map((k) => (
          <button
            key={k}
            type="button"
            aria-label={k === 'back' ? 'Borrar' : k === '000' ? 'Tres ceros' : k}
            onClick={() => onChange(pressKey(amount, k))}
            className="grid touch-manipulation select-none place-items-center rounded-[18px] bg-well text-[24px] font-semibold tabular-nums transition-[background-color,scale] duration-150 hover:bg-line-strong active:scale-95 active:bg-line-strong"
          >
            {k === 'back' ? <Delete size={24} aria-hidden="true" /> : k}
          </button>
        ))}
      </div>
    </>
  )
}

// Opciones de una pregunta. En el PC queda enfocada la marcada, para elegir con Tab y Enter.
export function Options({ label, children }: { label: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (PHONE) return
    const el = ref.current?.querySelector<HTMLElement>('[aria-checked=true]') ?? ref.current?.querySelector('button')
    el?.focus()
  }, [])
  return (
    <div ref={ref} role="radiogroup" aria-label={label} className="no-scrollbar -mx-2 mt-3 min-h-0 flex-1 overflow-y-auto px-2 pb-2 pt-1">
      {children}
    </div>
  )
}

// Opción ancha: ícono, nombre y un dato (a la derecha o debajo)
export function OptionRow({
  icon,
  label,
  aside,
  hint,
  selected,
  onClick,
}: {
  icon: ReactNode
  label: string
  aside?: string
  hint?: string
  selected: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={`flex min-h-[60px] w-full items-center gap-3 rounded-[20px] px-3.5 text-left transition-[background-color,scale] duration-150 active:scale-[0.98] ${
        selected ? 'bg-link/12 shadow-[inset_0_0_0_1.5px_var(--cb-link)]' : 'bg-well hover:bg-line-strong'
      }`}
    >
      {icon}
      <span className={`min-w-0 flex-1 ${hint ? 'py-3' : ''}`}>
        <span className="block truncate text-[16px] font-semibold">{label}</span>
        {hint && <span className="mt-0.5 block text-[13px] leading-snug text-muted">{hint}</span>}
      </span>
      {aside && <span className="shrink-0 text-[14px] tabular-nums text-muted">{aside}</span>}
    </button>
  )
}

export function CategoryGrid({
  categories,
  selected,
  onSelect,
}: {
  categories: CategoryWithUsage[]
  selected: number | null
  onSelect: (id: number) => void
}) {
  const dark = useIsDark()
  return (
    <div className="grid grid-cols-3 gap-1.5">
      {categories.map((c) => {
        const v = categoryVisual(c, dark)
        const on = selected === c.id
        return (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onSelect(c.id)}
            className="flex min-w-0 flex-col items-center gap-1.5 rounded-[18px] px-1 py-2 transition-[background-color,scale] duration-150 hover:bg-well active:scale-95"
            style={on ? { boxShadow: `inset 0 0 0 1.5px ${v.color}`, backgroundColor: `${v.color}1f` } : undefined}
          >
            <IconTile Icon={v.Icon} emoji={v.emoji} color={v.color} size={44} />
            <span className="line-clamp-2 w-full hyphens-auto text-center text-[12px] font-semibold leading-[1.2] [overflow-wrap:anywhere]">
              {c.name}
            </span>
          </button>
        )
      })}
    </div>
  )
}
