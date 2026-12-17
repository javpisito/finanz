// Cálculos del presupuesto: resumen del mes, ritmo de gasto y cuánto queda por día

const daysInMonth = (month: string) => {
  const [y, m] = month.split('-').map(Number)
  return new Date(y, m, 0).getDate()
}

// Resumen de las categorías con límite: lo planeado, lo usado y lo que queda (puede ser negativo)
export function budgetOverview(rows: { limit: number; spent: number }[]): {
  limit: number
  used: number
  left: number
  percent: number
} {
  const limit = rows.reduce((s, r) => s + r.limit, 0)
  const used = rows.reduce((s, r) => s + r.spent, 0)
  return { limit, used, left: limit - used, percent: limit > 0 ? Math.round((used / limit) * 100) : 0 }
}

// 'over' si ya se pasó; 'fast' si en el mes actual gastó una parte mayor que la parte del mes que ha pasado
export function paceStatus(spent: number, limit: number, month: string, today: string): 'over' | 'fast' | 'ok' {
  if (spent > limit) return 'over'
  if (month === today.slice(0, 7) && limit > 0) {
    const day = Number(today.slice(8, 10))
    if (spent / limit > day / daysInMonth(month)) return 'fast'
  }
  return 'ok'
}

// Cuánto se puede gastar por día hasta fin de mes (contando hoy); solo en el mes actual
export function perDay(left: number, month: string, today: string): number | null {
  if (month !== today.slice(0, 7) || left <= 0) return null
  const remaining = daysInMonth(month) - Number(today.slice(8, 10)) + 1
  return Math.floor(left / remaining)
}
