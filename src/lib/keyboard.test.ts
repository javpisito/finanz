import { describe, expect, it } from 'vitest'
import { keyboardArea } from './keyboard'

describe('espacio que tapa el teclado', () => {
  it('sin teclado no tapa nada', () => {
    expect(keyboardArea(956, { height: 956, offsetTop: 0 })).toEqual({ top: 0, keyboard: 0 })
  })
  // Números medidos en el iPhone (17 Pro Max): iOS corre la página 285 y deja 567 a la vista
  it('con teclado: lo tapado es la pantalla menos lo visible, y la página corrida', () => {
    expect(keyboardArea(956, { height: 567, offsetTop: 285 })).toEqual({ top: 285, keyboard: 389 })
  })
  it('sin visualViewport no hay teclado que medir', () => {
    expect(keyboardArea(956, null)).toEqual({ top: 0, keyboard: 0 })
  })
  it('redondea y nunca da valores negativos', () => {
    expect(keyboardArea(956, { height: 960.4, offsetTop: -3.6 })).toEqual({ top: 0, keyboard: 0 })
  })
})
