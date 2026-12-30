import { describe, expect, it } from 'vitest'
import { nextStep, pressKey, stepsFor } from './registerFlow'

describe('preguntas según lo que se registra', () => {
  it('gasto e ingreso preguntan la categoría y una cuenta', () => {
    expect(stepsFor('expense')).toEqual(['amount', 'category', 'account', 'details'])
    expect(stepsFor('income')).toEqual(['amount', 'category', 'account', 'details'])
  })
  it('entre cuentas pregunta de dónde sale y a dónde va', () => {
    expect(stepsFor('transfer')).toEqual(['amount', 'account', 'toAccount', 'details'])
  })
})

describe('después de responder', () => {
  it('sigue con la próxima pregunta', () => expect(nextStep(1, 1, 4)).toBe(2))
  it('si se corrigió una respuesta anterior, vuelve a donde iba', () => expect(nextStep(0, 3, 4)).toBe(3))
  it('nunca pasa de la última', () => expect(nextStep(3, 3, 4)).toBe(3))
})

describe('teclado de números', () => {
  it('escribe cifra por cifra', () => expect(['4', '5', '000'].reduce(pressKey, 0)).toBe(45_000))
  it('un cero al comienzo no hace nada', () => expect(pressKey(0, '000')).toBe(0))
  it('borra la última cifra', () => {
    expect(pressKey(45_000, 'back')).toBe(4_500)
    expect(pressKey(4, 'back')).toBe(0)
  })
  it('no pasa de 12 cifras', () => {
    expect(pressKey(999_999_999_999, '1')).toBe(999_999_999_999)
    expect(pressKey(99_999_999_999, '000')).toBe(99_999_999_999)
  })
})
