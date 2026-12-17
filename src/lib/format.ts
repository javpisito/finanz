// Formatos de la interfaz (es-CO). El dinero es entero en COP.

const copFormatter = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
})

const thousandsFormatter = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 })

export function formatCOP(amount: number): string {
  return copFormatter.format(amount)
}

const oneDecimal = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 })

// Pesos abreviados para ejes de gráficas: $ 1,5 M · $ 250 mil · $ 900
export function formatCompactCOP(amount: number): string {
  const sign = amount < 0 ? '-' : ''
  const abs = Math.abs(amount)
  if (abs >= 1_000_000) return `${sign}$ ${oneDecimal.format(abs / 1_000_000)} M`
  if (abs >= 1_000) return `${sign}$ ${Math.round(abs / 1_000)} mil`
  return `${sign}$ ${abs}`
}

const shortMonthFormatter = new Intl.DateTimeFormat('es-CO', { month: 'short' })

// 'YYYY-MM' -> 'dic' (para ejes)
export function formatShortMonth(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return shortMonthFormatter.format(new Date(y, m - 1, 1)).replace('.', '')
}

// Número con separador de miles, sin símbolo (para campos de entrada)
export function formatThousands(amount: number): string {
  return thousandsFormatter.format(amount)
}

// Convierte lo que el usuario escribe ("12.500", "$ 12500") a entero. Ignora todo lo que no sea dígito.
export function parseAmount(text: string): number {
  const digits = text.replace(/\D/g, '')
  return digits ? Number.parseInt(digits, 10) : 0
}

// 'YYYY-MM-DD' -> 'dd/mm/aaaa'
export function formatDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${y}`
}

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

// Fecha local de hoy en ISO (no se usa toISOString porque convierte a UTC)
export function todayISO(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function currentMonth(now: Date = new Date()): string {
  return todayISO(now).slice(0, 7)
}

// Desplaza un mes 'YYYY-MM' n meses (negativo = hacia atrás)
export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number)
  const date = new Date(y, m - 1 + delta, 1)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`
}

const monthFormatter = new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric' })

// 'YYYY-MM' -> 'Diciembre de 2026'
export function formatMonth(month: string): string {
  const [y, m] = month.split('-').map(Number)
  const text = monthFormatter.format(new Date(y, m - 1, 1))
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export const ACCOUNT_TYPE_LABELS: Record<string, string> = {
  bank: 'Banco',
  wallet: 'Billetera digital',
  cash: 'Efectivo',
}

export const TRANSACTION_KIND_LABELS: Record<string, string> = {
  income: 'Ingreso',
  expense: 'Gasto',
  transfer: 'Entre mis cuentas',
}

const weekdayFormatter = new Intl.DateTimeFormat('es-CO', { weekday: 'short' })
const monthShortFormatter = new Intl.DateTimeFormat('es-CO', { month: 'short' })
const short = (f: Intl.DateTimeFormat, d: Date) => f.format(d).replace('.', '').toUpperCase()

// Encabezado de un día en la lista de movimientos: "HOY · JUE 17", "AYER · MIÉ 16" o "LUN 14 DIC"
export function formatDayHeading(iso: string, today: string = todayISO()): string {
  const [iy, im, id] = iso.split('-').map(Number)
  const date = new Date(iy, im - 1, id)
  const weekday = short(weekdayFormatter, date)
  if (iso === today) return `HOY · ${weekday} ${id}`
  const [y, m, d] = today.split('-').map(Number)
  const yesterday = new Date(y, m - 1, d - 1)
  const yIso = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`
  if (iso === yIso) return `AYER · ${weekday} ${id}`
  return `${weekday} ${id} ${short(monthShortFormatter, date)}`
}
