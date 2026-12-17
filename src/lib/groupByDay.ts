import type { TransactionKind } from '../types'

// Agrupa los movimientos por día (el más reciente primero) con el neto del día:
// lo que entró menos lo que se gastó; las transferencias entre cuentas no cuentan.
export function groupByDay<T extends { date: string; kind: TransactionKind; amount: number }>(
  txs: T[],
): { date: string; net: number; items: T[] }[] {
  const byDate = new Map<string, { date: string; net: number; items: T[] }>()
  for (const t of txs) {
    let g = byDate.get(t.date)
    if (!g) {
      g = { date: t.date, net: 0, items: [] }
      byDate.set(t.date, g)
    }
    g.items.push(t)
    if (t.kind === 'income') g.net += t.amount
    else if (t.kind === 'expense') g.net -= t.amount
  }
  return [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date))
}
