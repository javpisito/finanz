import { describe, expect, it } from 'vitest'
import { IDLE_MS, SCROLL_REST_MS, waveSpeed } from './waveRest'

describe('cuándo descansan las olas', () => {
  it('se mueven normal mientras se usa la app', () => expect(waveSpeed({ sinceTouch: 100, sinceScroll: 5_000 })).toBe(1))
  it('se detienen mientras se baja por una lista', () => {
    expect(waveSpeed({ sinceTouch: 0, sinceScroll: 0 })).toBe(0)
    expect(waveSpeed({ sinceTouch: SCROLL_REST_MS, sinceScroll: SCROLL_REST_MS })).toBe(1)
  })
  it('sin uso frenan de a poco, no de golpe', () => {
    const slowing = waveSpeed({ sinceTouch: IDLE_MS + 750, sinceScroll: 60_000 })
    expect(slowing).toBeGreaterThan(0)
    expect(slowing).toBeLessThan(1)
    expect(waveSpeed({ sinceTouch: 60_000, sinceScroll: 60_000 })).toBe(0)
  })
})
