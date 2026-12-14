import { formatMonth, shiftMonth } from '../lib/format'
import { ChevronLeftIcon, ChevronRightIcon } from './Icons'

// Selector de mes con flechas, en píldora. Con `month = null` muestra "Todos los meses" y desactiva las flechas.
export function MonthPicker({ month, onChange }: { month: string | null; onChange: (month: string) => void }) {
  const arrow =
    'grid h-8 w-8 max-lg:h-9 max-lg:w-9 place-items-center rounded-full text-muted transition-colors hover:bg-well hover:text-fg disabled:opacity-30'
  return (
    <div className="flex h-10 items-center rounded-full bg-glass px-1 max-lg:h-11 shadow-[inset_0_0_0_1px_var(--cb-line-2)]">
      <button
        type="button"
        className={arrow}
        aria-label="Mes anterior"
        disabled={!month}
        onClick={() => month && onChange(shiftMonth(month, -1))}
      >
        <ChevronLeftIcon />
      </button>
      <span className="min-w-36 flex-1 text-center text-[13.5px] font-semibold">{month ? formatMonth(month) : 'Todos los meses'}</span>
      <button
        type="button"
        className={arrow}
        aria-label="Mes siguiente"
        disabled={!month}
        onClick={() => month && onChange(shiftMonth(month, 1))}
      >
        <ChevronRightIcon />
      </button>
    </div>
  )
}
