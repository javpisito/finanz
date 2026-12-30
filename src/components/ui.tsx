import {
  useEffect,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react'
import { animate, motion, useDragControls, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import { Link } from 'react-router-dom'
import { PHONE } from '../lib/device'
import { formatThousands, parseAmount } from '../lib/format'
import { useKeyboardArea } from '../lib/keyboard'
import { closesSheet } from '../lib/sheetDrag'

// Componentes básicos de la interfaz, con el estilo Finanz (vidrio, píldoras, movimiento suave)

// Curva de movimiento: llega rápido y se asienta despacio
export const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1]

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'

const buttonStyles: Record<ButtonVariant, string> = {
  primary: '[background:var(--cb-accent)] text-on-accent shadow-accent hover:brightness-105',
  secondary: 'bg-glass text-fg shadow-[inset_0_0_0_1px_var(--cb-rim)] hover:bg-glass-strong',
  ghost: 'text-muted hover:bg-well hover:text-fg',
  danger: 'text-danger hover:bg-danger-soft',
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: 'sm' | 'md' }) {
  const sizing = size === 'sm' ? 'h-8 px-3 text-xs max-lg:h-9' : 'h-10 px-4 text-[13.5px] max-lg:h-11'
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-semibold transition-[background-color,color,opacity] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fg disabled:cursor-not-allowed disabled:opacity-40 ${sizing} ${buttonStyles[variant]} ${className}`}
      {...props}
    />
  )
}

// Si quien llama no fija un ancho (w-…), el campo ocupa todo el ancho disponible
const withWidth = (className: string) => (/(^|\s)w-/.test(className) ? className : `w-full ${className}`)

const fieldBase =
  'h-10 rounded-[14px] border-0 bg-glass px-3.5 text-sm text-fg max-lg:h-11 max-lg:text-base shadow-[inset_0_0_0_1px_var(--cb-rim)] outline-none transition-shadow placeholder:text-faint focus:shadow-[inset_0_0_0_1.5px_var(--cb-link)]'

export function Input({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`${fieldBase} ${withWidth(className)}`} {...props} />
}

export function Select({ className = '', ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={`${fieldBase} select-chevron ${withWidth(className)}`} {...props} />
}

export function Field({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-[12.5px] font-semibold text-muted">{label}</span>
      {children}
    </label>
  )
}

// Campo de dinero: muestra separadores de miles mientras se escribe y entrega un entero
export function AmountInput({
  value,
  onChange,
  allowNegative = false,
  className = '',
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & {
  value: number
  onChange: (value: number) => void
  allowNegative?: boolean
}) {
  const negative = allowNegative && value < 0
  const shown = value === 0 ? '' : `${negative ? '-' : ''}${formatThousands(Math.abs(value))}`
  return (
    <div className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sm text-faint">$</span>
      <Input
        inputMode="numeric"
        autoComplete="off"
        className={`pl-7 tabular-nums ${className}`}
        value={shown}
        onChange={(e) => {
          const amount = parseAmount(e.target.value)
          const isNeg = allowNegative && e.target.value.trim().startsWith('-')
          onChange(isNeg ? -amount : amount)
        }}
        {...props}
      />
    </div>
  )
}

export function Modal({
  title,
  open,
  onClose,
  children,
  footer,
  floating = false,
  width = 'max-w-lg',
}: {
  title: string
  open: boolean
  onClose: () => void
  children: ReactNode
  /** Botones que quedan fijos abajo, siempre a la vista aunque el contenido se desplace */
  footer?: ReactNode
  /** Celular: ventana flotante de vidrio, separada de los bordes, en lugar de una hoja pegada abajo */
  floating?: boolean
  width?: string
}) {
  const panelRef = useRef<HTMLDivElement>(null)
  const dragControls = useDragControls()

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  // Celular: con el teclado abierto la hoja termina justo encima de él y el campo activo queda a la vista.
  // El fondo oscuro sigue cubriendo toda la pantalla (también detrás del teclado, que es transparente).
  const area = useKeyboardArea()
  useEffect(() => {
    if (!PHONE || !open) return
    const active = document.activeElement
    if (active instanceof HTMLElement && panelRef.current?.contains(active)) active.scrollIntoView({ block: 'nearest' })
  }, [area.keyboard, area.top, open])

  if (!open) return null
  const gapBelow = !floating ? area.keyboard : area.keyboard > 0 ? area.keyboard + 10 : 'max(calc(env(safe-area-inset-bottom) - 14px), 12px)'
  return (
    <div
      style={PHONE ? { top: area.top, bottom: -area.top, paddingBottom: gapBelow } : undefined}
      className={`fixed inset-0 z-50 flex items-start justify-center bg-black/25 p-4 pt-[6vh] backdrop-blur-[6px] dark:bg-black/60 max-lg:items-end max-lg:pt-0 ${floating ? 'max-lg:px-3' : 'max-lg:p-0'}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <motion.div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`w-full ${width} flex max-h-[calc(94dvh-16px)] flex-col max-lg:max-h-[min(92dvh,calc(100%-env(safe-area-inset-top)-8px))] max-lg:max-w-none ${
          floating ? 'liquid-rim relative rounded-[32px] bg-float/85 shadow-pop' : 'rounded-[28px] bg-float shadow-pop ring-1 ring-line max-lg:rounded-b-none'
        }`}
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.4, ease: EXPO }}
        // Celular: la hoja se cierra bajándola desde la parte de arriba (el contenido se desplaza normal)
        drag={PHONE ? 'y' : false}
        dragControls={dragControls}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 1 }}
        onDragEnd={(_, info) => {
          if (closesSheet(info.offset.y, info.velocity.y)) onClose()
        }}
      >
        <div className="max-lg:touch-none" onPointerDown={PHONE ? (e) => dragControls.start(e) : undefined}>
          {/* En el celular la ventana es una hoja que sube: se marca con la rayita de arriba */}
          <span className="mx-auto mt-2 block h-[5px] w-9 rounded-full bg-line-strong lg:hidden" aria-hidden="true" />
          <div className="flex items-center justify-between px-6 pb-1 pt-5 max-lg:px-5 max-lg:pt-2">
            <h2 className="text-xl font-bold tracking-[-0.02em] max-lg:text-[17px] max-lg:font-semibold">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              className="grid h-9 w-9 place-items-center rounded-full text-muted transition-colors hover:bg-well hover:text-fg"
              aria-label="Cerrar"
            >
              ✕
            </button>
          </div>
        </div>
        <div
          className={`scroll-thin min-h-0 overflow-y-auto px-6 pt-3 max-lg:px-5 ${
            footer ? 'pb-4' : floating ? 'pb-5 max-lg:pb-4' : 'pb-6 max-lg:pb-[calc(env(safe-area-inset-bottom)+20px)]'
          }`}
        >
          {children}
        </div>
        {footer && (
          <div
            className={`shrink-0 border-t border-line px-6 pb-5 pt-3 max-lg:px-5 ${
              // Con el teclado abierto no hace falta el margen de la barra inferior del iPhone
              area.keyboard > 0 ? 'max-lg:pb-3' : 'max-lg:pb-[calc(env(safe-area-inset-bottom)+12px)]'
            }`}
          >
            {footer}
          </div>
        )}
      </motion.div>
    </div>
  )
}

export function EmptyState({
  title,
  message,
  action,
}: {
  title: string
  message: string
  action?: ReactNode
}) {
  return (
    <div className="pane flex flex-col items-center justify-center px-6 py-16 text-center">
      <p className="text-lg font-semibold">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-muted">{message}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

// Panel de vidrio que entra subiendo, en orden de lectura (`i` = posición)
export function Card({ children, className = '', i = 0 }: { children: ReactNode; className?: string; i?: number }) {
  return (
    <motion.section
      className={`pane ${/(^|\s)p-0(\s|$)/.test(className) ? '' : 'p-5 max-lg:p-4'} ${className}`}
      initial={{ opacity: 0, y: 18, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.7, ease: EXPO, delay: 0.04 + i * 0.06 }}
    >
      {children}
    </motion.section>
  )
}

export function CardTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <header className="mb-4 flex min-h-8 items-center justify-between gap-3">
      <h2 className="text-[15px] font-semibold tracking-[-0.01em]">{children}</h2>
      {action}
    </header>
  )
}

// Título grande: las letras suben desde una máscara por palabra
function RiseTitle({ text }: { text: string }) {
  const words = text.split(' ')
  let n = 0
  return (
    <h1 aria-label={text} className="text-[34px] font-semibold leading-[1.05] tracking-[-0.025em] max-lg:text-[28px]">
      {words.map((w, wi) => (
        <span key={`${text}-${wi}`} aria-hidden="true">
          <span className="-mb-[.08em] inline-block overflow-hidden pb-[.08em] align-top">
            {[...w].map((c, ci) => {
              const delay = n++ * 0.02
              return (
                <motion.span
                  key={ci}
                  className="inline-block"
                  initial={{ y: '110%' }}
                  animate={{ y: 0 }}
                  transition={{ duration: 0.8, ease: EXPO, delay }}
                >
                  {c}
                </motion.span>
              )
            })}
          </span>
          {wi < words.length - 1 ? ' ' : null}
        </span>
      ))}
    </h1>
  )
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4 max-lg:mb-4 max-lg:min-h-10 max-lg:flex-nowrap max-lg:items-center max-lg:gap-3">
      <div>
        <RiseTitle text={title} />
        {subtitle && <p className="mt-2 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null
  return (
    <p role="alert" className="rounded-[14px] bg-danger-soft px-3.5 py-2.5 text-sm font-semibold text-danger">
      {children}
    </p>
  )
}

// Control segmentado de columnas iguales: la píldora solo se desliza en x. Flechas ← → cambian.
export function Segmented<T extends string>({
  items,
  value,
  onChange,
  label,
  small = false,
}: {
  items: { id: T; label: string }[]
  value: T
  onChange: (v: T) => void
  label: string
  small?: boolean
}) {
  const i = Math.max(0, items.findIndex((x) => x.id === value))
  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    e.preventDefault()
    const n = (i + (e.key === 'ArrowRight' ? 1 : items.length - 1)) % items.length
    const next = items[n]
    if (!next) return
    onChange(next.id)
    e.currentTarget.querySelectorAll('button')[n]?.focus()
  }
  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKey}
      className="relative inline-grid auto-cols-fr grid-flow-col liquid rounded-full p-[3px] max-lg:grid max-lg:w-full"
    >
      <span
        className="pointer-events-none absolute inset-y-[3px] left-[3px]"
        style={{ width: `calc((100% - 6px) / ${items.length})` }}
        aria-hidden="true"
      >
        <motion.span
          className="block h-full rounded-full bg-white shadow-[0_4px_12px_rgba(46,89,178,.16)] dark:bg-white/15 dark:shadow-none"
          initial={false}
          animate={{ x: `${i * 100}%` }}
          transition={{ duration: 0.5, ease: EXPO }}
        />
      </span>
      {items.map((it) => {
        const on = it.id === value
        return (
          <button
            key={it.id}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(it.id)}
            className={`relative z-[1] whitespace-nowrap rounded-full font-semibold transition-colors ${
              small ? 'h-7 px-3 text-xs max-lg:px-2' : 'h-8 px-4 text-[13px] max-lg:h-9 max-lg:px-2'
            } ${on ? 'text-fg' : 'text-muted hover:text-fg'}`}
          >
            {it.label}
          </button>
        )
      })}
    </div>
  )
}

// Cifra que cuenta hasta su valor, desde donde está, pasando por un formateador
export function Count({
  value,
  format,
  duration = 1.1,
  delay = 0,
}: {
  value: number
  format: (n: number) => string
  duration?: number
  delay?: number
}) {
  const reduce = useReducedMotion()
  const mv = useMotionValue(value)
  const text = useTransform(mv, (v) => format(Math.round(v)))
  const first = useRef(true)
  useEffect(() => {
    if (reduce) {
      mv.set(value)
      return
    }
    // La primera vez arranca en 0 para que se vea contar
    if (first.current) {
      mv.set(0)
      first.current = false
    }
    const c = animate(mv, value, { duration, delay, ease: [0.33, 1, 0.68, 1] })
    return () => c.stop()
  }, [value, duration, delay, reduce, mv])
  return <motion.span>{text}</motion.span>
}

// Tarjeta de cifra destacada (los "tiles" de Corbel). `tone="ink"` es la oscura; las demás, vidrio.
export function Tile({
  label,
  value,
  format,
  tone = 'glass',
  valueClassName = '',
  note,
  i = 0,
}: {
  label: string
  value: number
  format: (n: number) => string
  tone?: 'ink' | 'glass'
  valueClassName?: string
  note?: ReactNode
  i?: number
}) {
  const ink = tone === 'ink'
  return (
    <motion.article
      className={`grid min-w-0 content-start gap-2 rounded-[24px] px-5 pb-4 pt-[18px] max-lg:gap-1 max-lg:px-4 max-lg:pb-3 max-lg:pt-3.5 ${ink ? 'text-on-accent shadow-accent [background:var(--cb-accent)]' : 'pane'}`}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: 0.1 + i * 0.07 }}
      whileHover={{ y: -3, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } }}
    >
      <h2 className={`text-[12.5px] font-semibold ${ink ? 'opacity-75' : 'text-muted'}`}>{label}</h2>
      <p className={`truncate text-[26px] font-bold leading-[1.1] tracking-[-0.025em] max-lg:text-[21px] ${valueClassName}`}>
        <Count value={value} format={format} delay={0.25} />
      </p>
      {note && <p className={`text-[12.5px] ${ink ? 'opacity-70' : 'text-faint'}`}>{note}</p>}
    </motion.article>
  )
}

// Botón de opción (categoría o cuenta): se elige con un clic, sin abrir listas
export function Chip({
  selected,
  onClick,
  children,
  disabled,
}: {
  selected: boolean
  onClick: () => void
  children: ReactNode
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition-colors disabled:opacity-30 ${
        selected
          ? '[background:var(--cb-accent)] text-on-accent shadow-accent'
          : 'bg-glass text-fg shadow-[inset_0_0_0_1px_var(--cb-rim)] hover:bg-glass-strong'
      }`}
    >
      {children}
    </button>
  )
}

export function ChipGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-[13px] font-semibold uppercase text-muted">{label}</p>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
        {children}
      </div>
    </div>
  )
}

// Encabezado de sección en mayúsculas ("TUS CUENTAS"), con un enlace opcional a la derecha
export function SectionLabel({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <header className="flex min-h-8 items-center justify-between gap-3 pb-2">
      <h2 className="text-[13px] font-semibold uppercase text-muted">{children}</h2>
      {action}
    </header>
  )
}

// Enlace de texto azul ("Ver todas", "Detalle"): lleva a otra pantalla o ejecuta una acción
export function LinkButton({ to, onClick, children }: { to?: string; onClick?: () => void; children: ReactNode }) {
  const cls = 'max-lg:-mx-2 max-lg:-my-3 max-lg:px-2 max-lg:py-3 whitespace-nowrap text-[13px] font-semibold text-link transition-opacity hover:opacity-75'
  if (to) {
    return (
      <Link to={to} className={cls}>
        {children}
      </Link>
    )
  }
  return (
    <button type="button" onClick={onClick} className={cls}>
      {children}
    </button>
  )
}
