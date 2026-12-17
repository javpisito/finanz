import { describe, expect, it } from 'vitest'
import { Banknote, CreditCard, Landmark, Utensils } from 'lucide-react'
import { accountVisual, categoryVisual } from './categoryVisual'

describe('categoryVisual', () => {
  it('una categoría del seed sin tocar usa el ícono y la paleta de Figma en cada modo', () => {
    const c = { icon: '🍽️', color: '#ea580c', kind: 'expense' as const }
    expect(categoryVisual(c, true)).toEqual({ Icon: Utensils, emoji: null, color: '#ffa05c' })
    expect(categoryVisual(c, false)).toEqual({ Icon: Utensils, emoji: null, color: '#c2410c' })
  })

  it('reconoce el emoji aunque venga sin el selector de variación y el color en mayúsculas', () => {
    expect(categoryVisual({ icon: '🍽', color: '#EA580C', kind: 'expense' }, true).color).toBe('#ffa05c')
  })

  it('si cambiaste el color, se respeta tu color en los dos modos', () => {
    const c = { icon: '🍽️', color: '#123456', kind: 'expense' as const }
    expect(categoryVisual(c, true)).toEqual({ Icon: Utensils, emoji: null, color: '#123456' })
    expect(categoryVisual(c, false).color).toBe('#123456')
  })

  it('un emoji propio se muestra tal cual, con su color', () => {
    expect(categoryVisual({ icon: '🦄', color: '#aa00aa', kind: 'expense' }, true)).toEqual({
      Icon: null,
      emoji: '🦄',
      color: '#aa00aa',
    })
  })

  it('sin ícono ni color muestra un punto gris', () => {
    expect(categoryVisual({ icon: null, color: null, kind: 'expense' }, false)).toEqual({
      Icon: null,
      emoji: '•',
      color: '#8e8e93',
    })
  })

  it('Pago de deudas usa la tarjeta', () => {
    expect(categoryVisual({ icon: '💳', color: '#475569', kind: 'expense' }, true).Icon).toBe(CreditCard)
  })
})

describe('accountVisual', () => {
  it('cada tipo de cuenta tiene su ícono y color', () => {
    expect(accountVisual('bank', true)).toEqual({ Icon: Landmark, color: '#7fb6ff' })
    expect(accountVisual('cash', false)).toEqual({ Icon: Banknote, color: '#12a150' })
  })
})
