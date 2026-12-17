import { describe, expect, it } from 'vitest'
import { transactionSubtitle } from './transactionSubtitle'

const base = { kind: 'expense' as const, description: null, category_name: 'Comida', account_name: 'Nequi', debt_name: null }

describe('transactionSubtitle', () => {
  it('con nota, muestra la categoría antes de la cuenta', () =>
    expect(transactionSubtitle({ ...base, description: 'almuerzo' })).toBe('Comida · Nequi'))
  it('sin nota, solo la cuenta (la categoría ya es el título)', () => expect(transactionSubtitle(base)).toBe('Nequi'))
  it('con nota y sin categoría nunca dice "null"', () =>
    expect(transactionSubtitle({ ...base, description: 'algo', category_name: null })).toBe('Nequi'))
  it('pago de una deuda', () =>
    expect(transactionSubtitle({ ...base, debt_name: 'Arriendo' })).toBe('Nequi · pago de Arriendo'))
  it('abono que me hacen', () =>
    expect(transactionSubtitle({ ...base, kind: 'income', debt_name: 'Juan' })).toBe('Nequi · abono de Juan'))
  it('transferencia con nota', () =>
    expect(transactionSubtitle({ ...base, kind: 'transfer', category_name: null, description: 'ahorro' })).toBe(
      'Entre cuentas · no es gasto · ahorro',
    ))
})
