import { motion } from 'motion/react'
import { formatCOP } from '../../lib/format'
import { categoryVisual } from '../../lib/categoryVisual'
import { useIsDark } from '../../lib/chartTheme'
import { IconTile } from '../IconTile'
import type { CategoryTotal } from '../../types'
import { EXPO } from '../ui'

const percentFormatter = new Intl.NumberFormat('es-CO', { style: 'percent', maximumFractionDigits: 0 })

// Barras horizontales por categoría, de mayor a menor. El monto va al final; el porcentaje, junto al nombre.
export function CategoryBars({ rows, compact = false }: { rows: CategoryTotal[]; compact?: boolean }) {
  const total = rows.reduce((s, r) => s + r.amount, 0)
  const max = Math.max(...rows.map((r) => r.amount), 1)
  const dark = useIsDark()

  return (
    <ul className="space-y-3">
      {rows.map((r, i) => {
        const v = categoryVisual({ icon: r.icon, color: r.color, kind: 'expense' }, dark)
        return (
        <li
          key={r.category_id}
          className={`grid items-center gap-4 text-sm max-lg:grid-cols-[1fr_auto] max-lg:gap-x-3 max-lg:gap-y-1.5 ${compact ? 'grid-cols-[11rem_1fr_6.5rem]' : 'grid-cols-[13rem_1fr_8rem]'}`}
          title={`${r.name}: ${formatCOP(r.amount)} (${percentFormatter.format(r.amount / total)} del total)`}
        >
          <span className="flex min-w-0 items-center gap-2">
            <IconTile Icon={v.Icon} emoji={v.emoji} color={v.color} size={36} />
            <span className="truncate font-semibold">{r.name}</span>
            <span className="text-xs tabular-nums text-faint">{percentFormatter.format(r.amount / total)}</span>
          </span>
          <span className="h-1.5 overflow-hidden rounded-full bg-track max-lg:order-last max-lg:col-span-2">
            <motion.span
              className="block h-full rounded-full"
              style={{ backgroundColor: v.color }}
              initial={{ width: 0 }}
              animate={{ width: `${(r.amount / max) * 100}%` }}
              transition={{ duration: 1, ease: EXPO, delay: 0.2 + i * 0.06 }}
            />
          </span>
          <span className="text-right font-semibold tabular-nums">{formatCOP(r.amount)}</span>
        </li>
        )
      })}
    </ul>
  )
}
