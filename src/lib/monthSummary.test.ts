import { describe, expect, it } from 'vitest'
import { monthSummary } from './monthSummary'

describe('monthSummary', () => {
  it('gastaste menos de lo que te entró', () => {
    expect(monthSummary(3_200_000, 1_140_000)).toEqual({ percent: 36, kind: 'under', left: 2_060_000 })
  })

  it('gastaste más de lo que te entró: la barra se queda en 100', () => {
    expect(monthSummary(1_000_000, 1_500_000)).toEqual({ percent: 100, kind: 'over', left: -500_000 })
  })

  it('no ha entrado plata pero hay gastos', () => {
    expect(monthSummary(0, 50_000)).toEqual({ percent: 0, kind: 'none', left: -50_000 })
  })

  it('mes sin movimientos', () => {
    expect(monthSummary(0, 0)).toEqual({ percent: 0, kind: 'none', left: 0 })
  })
})
