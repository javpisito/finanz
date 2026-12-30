import { describe, expect, it } from 'vitest'
import { closesSheet } from './sheetDrag'

describe('cerrar la hoja deslizándola', () => {
  it('se cierra si se baja bastante', () => expect(closesSheet(130, 0)).toBe(true))
  it('se cierra con un gesto rápido hacia abajo', () => expect(closesSheet(40, 700)).toBe(true))
  it('vuelve a su lugar si se bajó poco', () => expect(closesSheet(40, 100)).toBe(false))
  it('no se cierra si al final se devolvió hacia arriba', () => expect(closesSheet(130, -300)).toBe(false))
  it('un toque sin mover no la cierra', () => expect(closesSheet(2, 900)).toBe(false))
})
