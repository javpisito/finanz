import type { TransactionKind } from '../types'
import { formatCOP } from './format'

// Ayudas de la ventana Registrar

// Día anterior a una fecha 'YYYY-MM-DD'
export function yesterdayISO(today: string): string {
  const [y, m, d] = today.split('-').map(Number)
  const date = new Date(y, m - 1, d - 1)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

// Qué chip de fecha está marcado: Hoy, Ayer u Otra fecha
export function dateChoice(date: string, today: string): 'today' | 'yesterday' | 'other' {
  if (date === today) return 'today'
  if (date === yesterdayISO(today)) return 'yesterday'
  return 'other'
}

// Cuadrícula de categorías: con más de 8 se muestran 7 y el botón "Más".
// La categoría elegida siempre queda a la vista (en el 7.º lugar si no estaba entre las primeras).
export function visibleCategoryTiles<T extends { id: number }>(
  cats: T[],
  selectedId: number | null,
  expanded: boolean,
): { tiles: T[]; showMore: boolean } {
  if (cats.length <= 8 || expanded) return { tiles: cats, showMore: false }
  const tiles = cats.slice(0, 7)
  const selected = cats.find((c) => c.id === selectedId)
  if (selected && !tiles.includes(selected)) tiles[6] = selected
  return { tiles, showMore: true }
}

const SAVE_WORD: Record<TransactionKind, string> = {
  expense: 'Guardar gasto',
  income: 'Guardar ingreso',
  transfer: 'Guardar movimiento',
}

// Texto del botón de guardar: "Guardar gasto · $ 45.000"
export function saveLabel(kind: TransactionKind, amount: number): string {
  return amount > 0 ? `${SAVE_WORD[kind]} · ${formatCOP(amount)}` : SAVE_WORD[kind]
}

const SAVED_WORD: Record<TransactionKind, string> = {
  expense: 'Gasto guardado',
  income: 'Ingreso guardado',
  transfer: 'Movimiento guardado',
}

// Aviso que sale después de guardar: "Gasto guardado · $ 45.000"
export function savedNotice(kind: TransactionKind, amount: number): string {
  return `${SAVED_WORD[kind]} · ${formatCOP(amount)}`
}

// Tipos de movimiento, para elegir con Segmented
export const KIND_OPTIONS: { id: TransactionKind; label: string }[] = [
  { id: 'expense', label: 'Gasto' },
  { id: 'income', label: 'Ingreso' },
  { id: 'transfer', label: 'Entre cuentas' },
]
