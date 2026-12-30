import { describe, expect, it } from 'vitest'
import { formatCOP } from './format'
import { dateChoice, saveLabel, visibleCategoryTiles, yesterdayISO, savedNotice } from './registerHelpers'

const cats = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i + 1 }))

describe('fechas de Registrar', () => {
  it('ayer cruza el año', () => expect(yesterdayISO('2026-01-01')).toBe('2025-12-31'))
  it('ayer en un día normal', () => expect(yesterdayISO('2026-12-17')).toBe('2026-12-16'))
  it('elige el chip según la fecha', () => {
    expect(dateChoice('2026-12-17', '2026-12-17')).toBe('today')
    expect(dateChoice('2026-12-16', '2026-12-17')).toBe('yesterday')
    expect(dateChoice('2026-12-01', '2026-12-17')).toBe('other')
  })
})

describe('visibleCategoryTiles', () => {
  it('con 8 o menos se ven todas, sin "Más"', () => {
    expect(visibleCategoryTiles(cats(8), null, false)).toEqual({ tiles: cats(8), showMore: false })
  })

  it('con más de 8 se ven 7 y "Más"; la elegida siempre está a la vista', () => {
    const r = visibleCategoryTiles(cats(10), 9, false)
    expect(r.showMore).toBe(true)
    expect(r.tiles).toHaveLength(7)
    expect(r.tiles.map((t) => t.id)).toContain(9)
  })

  it('al desplegar se ven todas', () => {
    expect(visibleCategoryTiles(cats(10), 9, true)).toEqual({ tiles: cats(10), showMore: false })
  })
})

describe('saveLabel', () => {
  it('dice qué se guarda y cuánto', () => {
    expect(saveLabel('expense', 45000)).toBe(`Guardar gasto · ${formatCOP(45000)}`)
    expect(saveLabel('income', 1000)).toBe(`Guardar ingreso · ${formatCOP(1000)}`)
    expect(saveLabel('transfer', 1000)).toBe(`Guardar movimiento · ${formatCOP(1000)}`)
  })
  it('sin monto, solo el texto', () => expect(saveLabel('expense', 0)).toBe('Guardar gasto'))
})

describe('savedNotice', () => {
  it('dice qué se guardó y cuánto', () => {
    expect(savedNotice('expense', 45_000).replace(/\s/g, ' ')).toBe('Gasto guardado · $ 45.000')
    expect(savedNotice('income', 45_000).replace(/\s/g, ' ')).toBe('Ingreso guardado · $ 45.000')
    expect(savedNotice('transfer', 45_000).replace(/\s/g, ' ')).toBe('Movimiento guardado · $ 45.000')
  })
})
