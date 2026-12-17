// Pesos abreviados para filas compactas: $900 · $420k · $1,2M
const oneDecimal = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 })

export function formatShort(amount: number): string {
  const sign = amount < 0 ? '-' : ''
  const abs = Math.abs(amount)
  // 999.600 redondea a 1000k: eso ya es un millón
  if (abs >= 1_000_000 || Math.round(abs / 1_000) >= 1_000) return `${sign}$${oneDecimal.format(abs / 1_000_000)}M`
  if (abs >= 1_000) return `${sign}$${Math.round(abs / 1_000)}k`
  return `${sign}$${abs}`
}
