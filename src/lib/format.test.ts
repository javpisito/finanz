import { describe, expect, it } from 'vitest'
import {
  currentMonth,
  formatCompactCOP,
  formatCOP,
  formatDate,
  formatDayHeading,
  formatMonth,
  formatShortMonth,
  parseAmount,
  shiftMonth,
  todayISO,
} from './format'

describe('format', () => {
  it('formatea pesos sin decimales', () => {
    expect(formatCOP(1250000).replace(/\s/g, ' ')).toBe('$ 1.250.000')
    expect(formatCOP(-5000).replace(/\s/g, ' ')).toMatch(/5\.000/)
  })

  it('convierte texto a entero ignorando separadores', () => {
    expect(parseAmount('12.500')).toBe(12500)
    expect(parseAmount('$ 1.000.000')).toBe(1000000)
    expect(parseAmount('')).toBe(0)
    expect(parseAmount('abc')).toBe(0)
  })

  it('muestra fechas como dd/mm/aaaa', () => {
    expect(formatDate('2026-12-03')).toBe('03/12/2026')
  })

  it('usa la fecha local, no UTC', () => {
    // 11 pm del 31 de diciembre en hora local sigue siendo 31
    expect(todayISO(new Date(2026, 11, 31, 23, 30))).toBe('2026-12-31')
    expect(currentMonth(new Date(2026, 0, 5))).toBe('2026-01')
  })

  it('nombra los días de la lista de movimientos', () => {
    expect(formatDayHeading('2026-12-11', '2026-12-11')).toBe('HOY · VIE 11')
    expect(formatDayHeading('2026-12-10', '2026-12-11')).toBe('AYER · JUE 10')
    expect(formatDayHeading('2026-11-30', '2026-12-01')).toBe('AYER · LUN 30')
    expect(formatDayHeading('2026-12-07', '2026-12-11')).toBe('LUN 7 DIC')
    expect(formatDayHeading('2026-12-16', '2026-12-18')).toBe('MIÉ 16 DIC')
  })

  it('abrevia pesos para ejes', () => {
    expect(formatCompactCOP(1_500_000)).toBe('$ 1,5 M')
    expect(formatCompactCOP(2_000_000)).toBe('$ 2 M')
    expect(formatCompactCOP(250_000)).toBe('$ 250 mil')
    expect(formatCompactCOP(900)).toBe('$ 900')
    expect(formatCompactCOP(-40_000)).toBe('-$ 40 mil')
    expect(formatShortMonth('2026-12')).toBe('dic')
  })

  it('muestra el mes con mayúscula inicial', () => {
    expect(formatMonth('2026-12')).toBe('Diciembre de 2026')
  })

  it('desplaza meses cruzando años', () => {
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftMonth('2026-06', -6)).toBe('2025-12')
  })
})
