import type { TransactionRow } from '../types'

// Segunda línea de un movimiento en la lista: cuenta, y la categoría cuando el título es la nota
export function transactionSubtitle(
  t: Pick<TransactionRow, 'kind' | 'description' | 'category_name' | 'account_name' | 'debt_name'>,
): string {
  if (t.kind === 'transfer') return `Entre cuentas · no es gasto${t.description ? ` · ${t.description}` : ''}`
  const category = t.description && t.category_name ? `${t.category_name} · ` : ''
  const debt = t.debt_name ? ` · ${t.kind === 'income' ? 'abono de' : 'pago de'} ${t.debt_name}` : ''
  return `${category}${t.account_name}${debt}`
}
