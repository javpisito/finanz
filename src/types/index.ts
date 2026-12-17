// Tipos compartidos de la app. El dinero siempre es entero en COP.

export type AccountType = 'bank' | 'wallet' | 'cash'
export type CategoryKind = 'income' | 'expense'
export type TransactionKind = 'income' | 'expense' | 'transfer'

export interface Account {
  id: number
  name: string
  type: AccountType
  initial_balance: number
  archived: boolean
  created_at: string
}

export interface AccountWithBalance extends Account {
  balance: number
  transaction_count: number
}

export interface AccountInput {
  name: string
  type: AccountType
  initial_balance: number
}

export interface Category {
  id: number
  name: string
  kind: CategoryKind
  color: string | null
  icon: string | null
  archived: boolean
}

export interface CategoryWithUsage extends Category {
  usage_count: number
}

export interface CategoryInput {
  name: string
  kind: CategoryKind
  color: string | null
  icon: string | null
}

export interface Transaction {
  id: number
  date: string
  kind: TransactionKind
  amount: number
  account_id: number
  to_account_id: number | null
  category_id: number | null
  description: string | null
  debt_id: number | null // pago o abono de una deuda
  recurring_income_id: number | null // ingreso fijo que confirma
  scheduled_date: string | null // fecha esperada que confirma
  created_at: string
}

// Movimiento con los nombres ya resueltos, para mostrar en tablas
export interface TransactionRow extends Transaction {
  account_name: string
  to_account_name: string | null
  category_name: string | null
  category_color: string | null
  category_icon: string | null
  debt_name: string | null
}

export interface TransactionInput {
  date: string
  kind: TransactionKind
  amount: number
  account_id: number
  to_account_id: number | null
  category_id: number | null
  description: string | null
}

export interface TransactionFilters {
  month?: string // 'YYYY-MM'
  kind?: TransactionKind
  accountId?: number
  categoryId?: number
  text?: string
}

export type BudgetLevel = 'ok' | 'warning' | 'over'

// Una categoría de gasto con su tope (si tiene) y lo gastado en el mes
export interface BudgetStatus {
  category_id: number
  name: string
  color: string | null
  icon: string | null
  archived: boolean
  budget_id: number | null
  budget: number | null
  spent: number
}

export type GoalStatus = 'active' | 'done' | 'archived'

export interface Goal {
  id: number
  name: string
  target_amount: number
  target_date: string | null
  color: string | null
  status: GoalStatus
  created_at: string
}

export interface GoalWithSaved extends Goal {
  saved: number
  contribution_count: number
}

export interface GoalInput {
  name: string
  target_amount: number
  target_date: string | null
  color: string | null
  status: GoalStatus
}

export interface GoalContribution {
  id: number
  goal_id: number
  date: string
  amount: number // negativo = retiro
  note: string | null
}

export interface GoalProgress {
  saved: number
  remaining: number
  percent: number
  reached: boolean
  monthsLeft: number | null
  perMonth: number | null
  overdue: boolean
}

export interface PeriodTotals {
  income: number
  expense: number
}

export interface MonthTotals extends PeriodTotals {
  month: string // 'YYYY-MM'
}

export interface CategoryTotal {
  category_id: number
  name: string
  color: string | null
  icon: string | null
  amount: number
}

export interface CategoryComparison {
  category_id: number
  name: string
  color: string | null
  icon: string | null
  a: number
  b: number
  diff: number // b − a
}

export interface DbStatus {
  accounts: number
  categories: number
  goals: number
  path: string
}

// --- Deudas ---

export type DebtDirection = 'owe' | 'owed' // la debo yo | me la deben
export type DebtKind = 'balance' | 'monthly' // con saldo | pago fijo de cada mes

export interface Debt {
  id: number
  name: string
  direction: DebtDirection
  kind: DebtKind
  amount: number // saldo al registrarla, o valor de cada mes
  installment: number | null // cuota mensual de una deuda con saldo
  due_day: number | null // día del mes en que se paga
  category_id: number
  note: string | null
  archived: number
  created_at: string
}

export interface DebtInput {
  name: string
  direction: DebtDirection
  kind: DebtKind
  amount: number
  installment: number | null
  due_day: number | null
  category_id: number
  note: string | null
}

// Estado de una deuda en un mes
export type DebtMonthState = 'paid' | 'pending' | 'late' | 'none'

export interface DebtWithStatus extends Debt {
  category_name: string
  category_icon: string | null
  category_color: string | null
  paid_total: number // todo lo pagado o abonado
  paid_month: number // lo pagado en el mes consultado
  payment_count: number
  remaining: number | null // lo que falta (solo deudas con saldo)
  expected: number | null // lo que toca pagar en el mes (null = sin cuota)
  due_date: string | null // fecha de pago en el mes
  state: DebtMonthState
}

export interface DebtPaymentInput {
  date: string
  amount: number
  account_id: number
  description: string | null
}

// --- Ingresos fijos ---

export type IncomeFrequency = 'monthly' | 'biweekly'

export interface RecurringIncome {
  id: number
  category_id: number
  amount: number
  account_id: number
  frequency: IncomeFrequency
  day1: number
  day2: number | null
  start_date: string
  active: number
  created_at: string
}

export interface RecurringIncomeInput {
  category_id: number
  amount: number
  account_id: number
  frequency: IncomeFrequency
  day1: number
  day2: number | null
  start_date: string
}

// Una fecha en que se espera un ingreso fijo y todavía no se ha confirmado
export interface PendingIncome {
  recurring_income_id: number
  category_id: number
  name: string
  icon: string | null
  amount: number
  account_id: number
  scheduled_date: string
  late: boolean // la fecha ya pasó
}
