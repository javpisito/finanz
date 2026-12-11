import { formatCOP } from '../../lib/format'
import type { CategoryTotal } from '../../types'

const percentFormatter = new Intl.NumberFormat('es-CO', { style: 'percent', maximumFractionDigits: 1 })

// Lista de barras horizontales por categoría (de mayor a menor), alineadas para comparar.
// El monto va al final de cada barra; el porcentaje del total, al lado del nombre.
export function CategoryBars({ rows }: { rows: CategoryTotal[] }) {
  const total = rows.reduce((s, r) => s + r.amount, 0)
  const max = Math.max(...rows.map((r) => r.amount), 1)

  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li
          key={r.category_id}
          className="grid grid-cols-[12rem_1fr_8rem] items-center gap-4 text-sm"
          title={`${r.name}: ${formatCOP(r.amount)} (${percentFormatter.format(r.amount / total)})`}
        >
          <span className="flex min-w-0 items-center gap-2">
            <span className="shrink-0">{r.icon ?? '•'}</span>
            <span className="truncate text-slate-700 dark:text-slate-300">{r.name}</span>
            <span className="text-xs tabular-nums text-slate-400">{percentFormatter.format(r.amount / total)}</span>
          </span>
          <span className="h-3 rounded-r bg-slate-100 dark:bg-slate-800">
            <span
              className="block h-full rounded-r"
              style={{ width: `${(r.amount / max) * 100}%`, backgroundColor: r.color ?? '#94a3b8' }}
            />
          </span>
          <span className="text-right font-medium tabular-nums">{formatCOP(r.amount)}</span>
        </li>
      ))}
    </ul>
  )
}
