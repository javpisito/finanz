import type { TransactionKind } from '../types'

// La ventana de registrar pregunta de a una cosa. Aquí está el orden y cómo se avanza.
export type Step = 'amount' | 'category' | 'account' | 'toAccount' | 'details'

export function stepsFor(kind: TransactionKind): Step[] {
  return kind === 'transfer' ? ['amount', 'account', 'toAccount', 'details'] : ['amount', 'category', 'account', 'details']
}

// A qué pregunta ir después de responder. `reached` es la más avanzada a la que ya se llegó:
// si se vuelve atrás a corregir algo, se regresa ahí sin repetir las demás.
export function nextStep(current: number, reached: number, total: number): number {
  return Math.min(Math.max(current + 1, reached), total - 1)
}

const MAX_AMOUNT = 999_999_999_999

// Teclado de números: '0'…'9', '000' o 'back' (borrar)
export function pressKey(amount: number, key: string): number {
  if (key === 'back') return Math.floor(amount / 10)
  const next = Number(`${amount}${key}`)
  return next > MAX_AMOUNT ? amount : next
}
