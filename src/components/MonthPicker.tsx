import { formatMonth, shiftMonth } from '../lib/format'
import { ChevronLeftIcon, ChevronRightIcon } from './Icons'

// Selector de mes con flechas. Con `month = null` muestra "Todos los meses" y desactiva las flechas.
export function MonthPicker({ month, onChange }: { month: string | null; onChange: (month: string) => void }) {
  const arrow =
    'px-2 py-2 text-slate-500 hover:text-slate-900 disabled:opacity-30 dark:hover:text-white'
  return (
    <div className="flex items-center rounded-lg border border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900">
      <button
        type="button"
        className={arrow}
        aria-label="Mes anterior"
        disabled={!month}
        onClick={() => month && onChange(shiftMonth(month, -1))}
      >
        <ChevronLeftIcon />
      </button>
      <span className="min-w-40 text-center text-sm">{month ? formatMonth(month) : 'Todos los meses'}</span>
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
