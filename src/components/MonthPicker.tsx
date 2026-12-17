import { useEffect, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { motion } from 'motion/react'
import { currentMonth, formatMonth, shiftMonth } from '../lib/format'
import { ChevronLeftIcon, ChevronRightIcon } from './Icons'
import { EXPO } from './ui'

const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']

// "Diciembre de 2026" -> "Diciembre 2026", como en la píldora del diseño
const pillLabel = (month: string) => formatMonth(month).replace(' de ', ' ')

// Selector de mes en píldora de vidrio: al tocarla se abre una cuadrícula con los 12 meses.
// Con `month = null` muestra "Todos los meses" (al elegir un mes vuelve a filtrar por mes).
export function MonthPicker({ month, onChange }: { month: string | null; onChange: (month: string) => void }) {
  const [open, setOpen] = useState(false)
  const [year, setYear] = useState(() => Number((month ?? currentMonth()).slice(0, 4)))
  // Si la píldora está cerca del borde derecho, la cuadrícula se abre hacia la izquierda
  const [alignRight, setAlignRight] = useState(false)

  // Anterior / Siguiente: el año del cuadro sigue al mes elegido (de diciembre a enero cambia de año)
  function step(from: string, delta: number) {
    const next = shiftMonth(from, delta)
    setYear(Number(next.slice(0, 4)))
    onChange(next)
  }
  const boxRef = useRef<HTMLDivElement>(null)

  // Cerrar al tocar afuera o con Esc
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setOpen(false)
      }
    }
    window.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  const toggle = () => {
    if (!open) {
      setYear(Number((month ?? currentMonth()).slice(0, 4)))
      const rect = boxRef.current?.getBoundingClientRect()
      setAlignRight(!!rect && rect.left + 264 > window.innerWidth - 12)
    }
    setOpen(!open)
  }

  const arrow = 'grid h-8 w-8 place-items-center rounded-full text-muted transition-colors hover:bg-well hover:text-fg'

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`Mes: ${month ? formatMonth(month) : 'todos los meses'}. Cambiar mes`}
        className="inline-flex h-[38px] items-center gap-2 rounded-[19px] bg-glass pl-3.5 pr-3 text-[15px] font-semibold shadow-[inset_0_0_0_1px_var(--cb-rim)] backdrop-blur-xl transition-colors hover:bg-glass-strong"
      >
        {month ? pillLabel(month) : 'Todos los meses'}
        <ChevronDown size={16} className={`text-muted transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      {open && (
        <motion.div
          role="dialog"
          aria-label="Elegir mes"
          className={`absolute ${alignRight ? 'right-0' : 'left-0'} top-[calc(100%+8px)] z-40 w-[264px] rounded-[22px] bg-float p-3 shadow-pop ring-1 ring-line`}
          initial={{ opacity: 0, y: -6, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.3, ease: EXPO }}
        >
          <div className="mb-2 flex items-center justify-between">
            <button type="button" className={arrow} aria-label="Año anterior" onClick={() => setYear(year - 1)}>
              <ChevronLeftIcon />
            </button>
            <span className="text-[15px] font-semibold tabular-nums">{year}</span>
            <button type="button" className={arrow} aria-label="Año siguiente" onClick={() => setYear(year + 1)}>
              <ChevronRightIcon />
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1">
            {MONTHS.map((name, i) => {
              const value = `${year}-${String(i + 1).padStart(2, '0')}`
              const on = value === month
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    onChange(value)
                    setOpen(false)
                  }}
                  className={`h-10 rounded-[14px] text-[14px] font-semibold transition-colors ${
                    on ? '[background:var(--cb-accent)] text-on-accent' : 'hover:bg-well'
                  } ${value === currentMonth() && !on ? 'text-link' : ''}`}
                >
                  {name}
                </button>
              )
            })}
          </div>
          {month && (
            <div className="mt-2 flex justify-between border-t border-line pt-2 text-[13px] font-semibold">
              <button type="button" className="rounded-full px-2 py-1 text-link hover:bg-well" onClick={() => step(month, -1)}>
                ‹ Anterior
              </button>
              <button type="button" className="rounded-full px-2 py-1 text-link hover:bg-well" onClick={() => step(month, 1)}>
                Siguiente ›
              </button>
            </div>
          )}
        </motion.div>
      )}
    </div>
  )
}
