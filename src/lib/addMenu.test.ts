import { describe, expect, it } from 'vitest'
import { releaseAction } from './addMenu'

describe('soltar el dedo con el menú del + abierto', () => {
  it('sobre una opción, la elige', () => expect(releaseAction({ option: 'expense', onButton: false, wasOpen: false })).toBe('choose'))
  it('toque corto en el +: queda abierto', () => expect(releaseAction({ option: null, onButton: true, wasOpen: false })).toBe('stay'))
  it('tocar el + otra vez lo cierra', () => expect(releaseAction({ option: null, onButton: true, wasOpen: true })).toBe('close'))
  it('soltar en otra parte lo cierra', () => expect(releaseAction({ option: null, onButton: false, wasOpen: false })).toBe('close'))
})
