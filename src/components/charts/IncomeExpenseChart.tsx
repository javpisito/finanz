import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatCompactCOP, formatCOP, formatMonth, formatShortMonth } from '../../lib/format'
import { useChartColors } from '../../lib/chartTheme'
import type { MonthTotals } from '../../types'

interface Datum extends MonthTotals {
  label: string
}

// Columnas agrupadas de ingresos vs gastos por mes. Un solo eje; el detalle exacto va en el tooltip.
export function IncomeExpenseChart({ months, height = 240 }: { months: MonthTotals[]; height?: number }) {
  const c = useChartColors()
  const data: Datum[] = months.map((m) => ({ ...m, label: formatShortMonth(m.month) }))

  return (
    <div>
      <ChartLegend
        items={[
          { label: 'Ingresos', color: c.income },
          { label: 'Gastos', color: c.expense },
        ]}
      />
      <div role="img" aria-label="Gráfica de ingresos y gastos por mes">
        <ResponsiveContainer width="100%" height={height}>
          <BarChart data={data} barGap={4} barCategoryGap="30%" margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={c.grid} />
            <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: c.grid }} tick={{ fill: c.axis, fontSize: 12 }} />
            <YAxis
              tickFormatter={formatCompactCOP}
              tickLine={false}
              axisLine={false}
              tick={{ fill: c.axis, fontSize: 12 }}
              width={76}
            />
            <Tooltip
              cursor={{ fill: c.track, stroke: 'none' }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null
                const d = payload[0].payload as Datum
                return (
                  <TooltipBox title={formatMonth(d.month)}>
                    <TooltipRow color={c.income} label="Ingresos" value={formatCOP(d.income)} />
                    <TooltipRow color={c.expense} label="Gastos" value={formatCOP(d.expense)} />
                    <TooltipRow label="Balance" value={formatCOP(d.income - d.expense)} strong />
                  </TooltipBox>
                )
              }}
            />
            <Bar dataKey="income" name="Ingresos" fill={c.income} radius={[4, 4, 0, 0]} maxBarSize={24} animationDuration={400} />
            <Bar dataKey="expense" name="Gastos" fill={c.expense} radius={[4, 4, 0, 0]} maxBarSize={24} animationDuration={400} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

export function ChartLegend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <ul className="mb-2 flex gap-4 text-xs text-slate-600 dark:text-slate-400">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: i.color }} />
          {i.label}
        </li>
      ))}
    </ul>
  )
}

export function TooltipBox({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-w-48 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900">
      <p className="mb-1.5 font-semibold text-slate-900 dark:text-slate-100">{title}</p>
      <div className="space-y-1">{children}</div>
    </div>
  )
}

export function TooltipRow({ color, label, value, strong }: { color?: string; label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 text-slate-600 dark:text-slate-300">
      <span className="flex items-center gap-1.5">
        {color ? <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: color }} /> : <span className="w-2" />}
        {label}
      </span>
      <span className={`tabular-nums ${strong ? 'font-semibold text-slate-900 dark:text-slate-100' : ''}`}>{value}</span>
    </div>
  )
}
