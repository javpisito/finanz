import { useSyncExternalStore } from 'react'

// Colores de las gráficas, uno por modo (no una inversión automática). Ingresos en verde y
// gastos en naranja, como en el diseño de Finanz.
const LIGHT = {
  income: '#12a150',
  expense: '#c2410c',
  grid: 'rgba(20,40,90,0.08)',
  axis: 'rgba(30,40,70,0.65)',
  surface: '#f6f8fc',
  track: 'rgba(20,40,90,0.10)',
}

const DARK = {
  income: '#4ade80',
  expense: '#ffa05c',
  grid: 'rgba(255,255,255,0.08)',
  axis: 'rgba(235,235,245,0.6)',
  surface: '#07080b',
  track: 'rgba(255,255,255,0.10)',
}

export type ChartColors = typeof LIGHT

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  return () => observer.disconnect()
}

const isDark = () => document.documentElement.classList.contains('dark')

// ¿Está activo el modo oscuro? Se actualiza solo cuando cambia el tema
export function useIsDark(): boolean {
  return useSyncExternalStore(subscribe, isDark)
}

// Las gráficas SVG no leen las clases de Tailwind: se les pasan los colores según el modo activo
export function useChartColors(): ChartColors {
  return useIsDark() ? DARK : LIGHT
}
