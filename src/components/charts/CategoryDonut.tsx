import { Cell, Pie, PieChart, Tooltip } from 'recharts'
import { formatCompactCOP, formatCOP } from '../../lib/format'
import { useChartColors } from '../../lib/chartTheme'
import type { CategoryTotal } from '../../types'
import { TooltipBox, TooltipRow } from './IncomeExpenseChart'

const FALLBACK = '#94a3b8'

const percentFormatter = new Intl.NumberFormat('es-CO', { style: 'percent', maximumFractionDigits: 0 })

// Dona de gastos por categoría con la lista ordenada al lado: la lista da los valores exactos
// y la identidad de cada porción (nombre + muestra de color), así no depende solo del color.
export function CategoryDonut({ rows, size = 180 }: { rows: CategoryTotal[]; size?: number }) {
  const c = useChartColors()
  const total = rows.reduce((s, r) => s + r.amount, 0)

  return (
    <div className="flex items-center gap-6">
      <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label="Gráfica de dona de gastos por categoría">
        <PieChart width={size} height={size}>
          <Pie
            data={rows}
            dataKey="amount"
            nameKey="name"
            innerRadius="64%"
            outerRadius="100%"
            stroke={c.surface}
            strokeWidth={2}
            startAngle={90}
            endAngle={-270}
            animationDuration={400}
          >
            {rows.map((r) => (
              <Cell key={r.category_id} fill={r.color ?? FALLBACK} />
            ))}
          </Pie>
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null
              const r = payload[0].payload as CategoryTotal
              return (
                <TooltipBox title={r.name}>
                  <TooltipRow color={r.color ?? FALLBACK} label={percentFormatter.format(r.amount / total)} value={formatCOP(r.amount)} />
                </TooltipBox>
              )
            }}
          />
        </PieChart>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xs text-slate-500">Total</span>
          <span className="text-base font-semibold">{formatCompactCOP(total)}</span>
        </div>
      </div>

      <ul className="min-w-0 flex-1 space-y-1.5 text-sm">
        {rows.map((r) => (
          <li key={r.category_id} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: r.color ?? FALLBACK }} />
            <span className="min-w-0 flex-1 truncate text-slate-700 dark:text-slate-300">{r.name}</span>
            <span className="w-10 text-right text-xs tabular-nums text-slate-500">{percentFormatter.format(r.amount / total)}</span>
            <span className="w-28 text-right tabular-nums">{formatCOP(r.amount)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
