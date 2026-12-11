import { useSyncExternalStore } from 'react'

// Colores de las gráficas. Ingresos/gastos conservan verde y rojo, pero separados en luminosidad
// para que también se distingan con daltonismo (validado con el script de la guía de dataviz:
// ΔE CVD ≥ 10 en ambos modos). Cada modo tiene sus propios tonos, no una inversión automática.
const LIGHT = {
  income: '#15803d',
  expense: '#fb7185',
  grid: '#e2e8f0',
  axis: '#64748b',
  surface: '#ffffff',
  track: '#f1f5f9',
}

const DARK = {
  income: '#16a34a',
  expense: '#be123c',
  grid: '#1e293b',
  axis: '#94a3b8',
  surface: '#0f172a',
  track: '#1e293b',
}

export type ChartColors = typeof LIGHT

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  return () => observer.disconnect()
}

const isDark = () => document.documentElement.classList.contains('dark')

// Las gráficas SVG no leen las clases de Tailwind: se les pasan los colores según el modo activo
export function useChartColors(): ChartColors {
  return useSyncExternalStore(subscribe, isDark) ? DARK : LIGHT
}
