import type { BudgetLevel } from '../types'

// Colores del semáforo de presupuestos
export const LEVEL_BAR: Record<BudgetLevel, string> = {
  ok: 'bg-income',
  warning: 'bg-amber-500',
  over: 'bg-expense',
}

export const LEVEL_TEXT: Record<BudgetLevel, string> = {
  ok: 'text-income',
  warning: 'text-amber-600 dark:text-amber-400',
  over: 'text-expense',
}
