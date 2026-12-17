import { describe, expect, it } from 'vitest'
import { budgetOverview, paceStatus, perDay } from './budgetPace'

describe('ritmo del presupuesto', () => {
  it('se pasó del límite', () => expect(paceStatus(600, 500, '2026-12', '2026-12-10')).toBe('over'))
  it('va rápido: 50 % gastado con 10 de 31 días', () => expect(paceStatus(250, 500, '2026-12', '2026-12-10')).toBe('fast'))
  it('va bien', () => expect(paceStatus(100, 500, '2026-12', '2026-12-20')).toBe('ok'))
  it('un mes pasado nunca va rápido', () => expect(paceStatus(400, 500, '2026-11', '2026-12-10')).toBe('ok'))
})

describe('perDay', () => {
  it('reparte lo que queda entre los días que faltan, contando hoy', () => expect(perDay(220_000, '2026-12', '2026-12-17')).toBe(14_666))
  it('solo en el mes actual', () => expect(perDay(1000, '2026-11', '2026-12-17')).toBeNull())
  it('sin plata disponible no hay valor por día', () => expect(perDay(0, '2026-12', '2026-12-17')).toBeNull())
})

describe('budgetOverview', () => {
  it('suma límites y gastos', () => {
    expect(budgetOverview([{ limit: 500, spent: 420 }, { limit: 300, spent: 350 }])).toEqual({ limit: 800, used: 770, left: 30, percent: 96 })
  })
  it('sin límites, 0 %', () => expect(budgetOverview([])).toEqual({ limit: 0, used: 0, left: 0, percent: 0 }))
})
