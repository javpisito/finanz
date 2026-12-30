import type { DebtDirection, DebtInput, DebtKind } from '../types'

// Las tres cosas que se registran en Deudas
export type DebtMode = 'owe-balance' | 'owe-monthly' | 'owed'

export const DEBT_MODES: { id: DebtMode; label: string }[] = [
  { id: 'owe-balance', label: 'Una deuda' },
  { id: 'owe-monthly', label: 'Un pago fijo' },
  { id: 'owed', label: 'Alguien me debe' },
]

// Categorías creadas por la migración de deudas: se usan por defecto
export const DEFAULT_DEBT_CATEGORY: Record<DebtDirection, string> = { owe: 'Pago de deudas', owed: 'Me pagaron una deuda' }

export const debtMode = (d: { direction: DebtDirection; kind: DebtKind }): DebtMode =>
  d.direction === 'owed' ? 'owed' : d.kind === 'monthly' ? 'owe-monthly' : 'owe-balance'

export const debtDirection = (mode: DebtMode): DebtDirection => (mode === 'owed' ? 'owed' : 'owe')

export type DebtStep = 'mode' | 'name' | 'amount' | 'installment' | 'dueDay' | 'category' | 'note'

// Orden de las preguntas. El día solo se pregunta si hay algo que pagar cada mes.
export function debtSteps(mode: DebtMode, installment: number): DebtStep[] {
  if (mode === 'owe-monthly') return ['mode', 'name', 'amount', 'dueDay', 'category', 'note']
  return ['mode', 'name', 'amount', 'installment', ...(installment > 0 ? (['dueDay'] as const) : []), 'note']
}

export interface DebtAnswers {
  mode: DebtMode
  name: string
  amount: number
  installment: number
  dueDay: number | null
  categoryId: number
  note: string
}

export function debtInput(a: DebtAnswers): DebtInput {
  const monthly = a.mode === 'owe-monthly'
  const installment = monthly ? 0 : a.installment
  return {
    name: a.name,
    direction: debtDirection(a.mode),
    kind: monthly ? 'monthly' : 'balance',
    amount: a.amount,
    installment: installment || null,
    due_day: monthly || installment ? a.dueDay : null,
    category_id: a.categoryId,
    note: a.note,
  }
}
