import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatCompactCOP, formatCOP, formatMonth, formatShortMonth } from '../../lib/format'
import { useChartColors } from '../../lib/chartTheme'
import { PHONE } from '../../lib/device'
import type { MonthTotals } from '../../types'

interface Datum extends MonthTotals {
  label: string
}

// Columnas agrupadas de ingresos vs gastos por mes. Un solo eje; el detalle exacto va en el tooltip.
export function IncomeExpenseChart({ months, height = 240 }: { months: MonthTotals[]; height?: number }) {
  const c = useChartColors()
  const data: Datum[] = months.map((m) => ({ ...m, label: formatShortMonth(m.month) }))
  // Un año entero no cabe en el celular con nombres: queda la inicial de cada mes
  const initials = PHONE && months.length > 6

  return (
    <div>
      <ChartLegend
        items={[
          { label: 'Te entró', color: c.income },
          { label: 'Gastaste', color: c.expense },
        ]}
      />
      <div role="img" aria-label="Gráfica de ingresos y gastos por mes">
        <ResponsiveContainer width="100%" height={height}>
          <BarChart data={data} barGap={initials ? 2 : 4} barCategoryGap="30%" margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={c.grid} />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={{ stroke: c.grid }}
              interval={0}
              tickFormatter={(label: string) => (initials ? label.charAt(0).toUpperCase() : label)}
              tick={{ fill: c.axis, fontSize: 12 }}
            />
            <YAxis
              tickFormatter={formatCompactCOP}
              tickLine={false}
              axisLine={false}
              tick={{ fill: c.axis, fontSize: 12 }}
              width={PHONE ? 58 : 76}
            />
            <Tooltip
              cursor={{ fill: c.track, stroke: 'none' }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null
                const d = payload[0].payload as Datum
                return (
                  <TooltipBox title={formatMonth(d.month)}>
                    <TooltipRow color={c.income} label="Te entró" value={formatCOP(d.income)} />
                    <TooltipRow color={c.expense} label="Gastaste" value={formatCOP(d.expense)} />
                    <TooltipRow label="Te sobró" value={formatCOP(d.income - d.expense)} strong />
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
    <ul className="mb-2 flex gap-4 text-xs font-semibold text-muted">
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
    <div className="min-w-48 rounded-[14px] bg-float px-3 py-2 text-xs shadow-pop">
      <p className="mb-1.5 font-semibold text-fg">{title}</p>
      <div className="space-y-1">{children}</div>
    </div>
  )
}

export function TooltipRow({ color, label, value, strong }: { color?: string; label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 text-muted">
      <span className="flex items-center gap-1.5">
        {color ? <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: color }} /> : <span className="w-2" />}
        {label}
      </span>
      <span className={`tabular-nums ${strong ? 'font-semibold text-fg' : ''}`}>{value}</span>
    </div>
  )
}
