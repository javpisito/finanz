// Las olas del fondo obligan a recalcular lo borroso en cada cuadro: descansan cuando no aportan.
export const SCROLL_REST_MS = 200
export const IDLE_MS = 8_000
const SLOWDOWN_MS = 1_500

// Velocidad de las olas: 1 normal, 0 quietas
export function waveSpeed({ sinceTouch, sinceScroll }: { sinceTouch: number; sinceScroll: number }): number {
  if (sinceScroll < SCROLL_REST_MS) return 0
  return Math.min(1, Math.max(0, 1 - (sinceTouch - IDLE_MS) / SLOWDOWN_MS))
}
