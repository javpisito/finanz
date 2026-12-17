import { describe, expect, it } from 'vitest'
import { formatShort } from './shortMoney'

describe('formatShort', () => {
  it('miles con k', () => expect(formatShort(420000)).toBe('$420k'))
  it('millones con un decimal y coma', () => expect(formatShort(1_200_000)).toBe('$1,2M'))
  it('millones redondos sin decimal', () => expect(formatShort(2_000_000)).toBe('$2M'))
  it('menos de mil, completo', () => expect(formatShort(900)).toBe('$900'))
  it('justo bajo un millón no dice $1000k', () => expect(formatShort(999_600)).toBe('$1M'))
  it('negativos con signo adelante', () => expect(formatShort(-50000)).toBe('-$50k'))
})
