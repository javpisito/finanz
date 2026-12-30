import { describe, expect, it } from 'vitest'
import { debtInput, debtSteps, type DebtAnswers } from './debtFlow'

const answers: DebtAnswers = { mode: 'owe-balance', name: 'Tarjeta', amount: 900_000, installment: 150_000, dueDay: 5, categoryId: 11, note: '' }

describe('preguntas de una deuda', () => {
  it('con cuota pregunta qué día se paga', () =>
    expect(debtSteps('owe-balance', 150_000)).toEqual(['mode', 'name', 'amount', 'installment', 'dueDay', 'note']))
  it('sin cuota no pregunta el día', () =>
    expect(debtSteps('owed', 0)).toEqual(['mode', 'name', 'amount', 'installment', 'note']))
  it('un pago fijo pregunta el día y en qué categoría cuenta', () =>
    expect(debtSteps('owe-monthly', 0)).toEqual(['mode', 'name', 'amount', 'dueDay', 'category', 'note']))
})

describe('lo que se guarda', () => {
  it('una deuda con cuota', () =>
    expect(debtInput(answers)).toMatchObject({ direction: 'owe', kind: 'balance', amount: 900_000, installment: 150_000, due_day: 5 }))
  it('sin cuota no guarda un día que quedó de antes', () =>
    expect(debtInput({ ...answers, installment: 0 })).toMatchObject({ installment: null, due_day: null }))
  it('un pago fijo no guarda cuota', () =>
    expect(debtInput({ ...answers, mode: 'owe-monthly' })).toMatchObject({ kind: 'monthly', installment: null, due_day: 5 }))
  it('lo que me deben', () =>
    expect(debtInput({ ...answers, mode: 'owed' })).toMatchObject({ direction: 'owed', kind: 'balance' }))
})
