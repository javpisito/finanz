import type { LucideIcon } from 'lucide-react'

// Cuadro redondeado con el ícono (o emoji) de una categoría o cuenta, sobre su color al 16 %
export function IconTile({
  Icon,
  emoji,
  color,
  size = 36,
}: {
  Icon: LucideIcon | null
  emoji?: string | null
  color: string
  size?: 36 | 40 | 44
}) {
  const radius = size >= 44 ? 14 : 12
  const icon = size >= 44 ? 22 : size >= 40 ? 20 : 18
  return (
    <span
      className="grid shrink-0 place-items-center"
      style={{ width: size, height: size, borderRadius: radius, backgroundColor: `${color}29`, color }}
      aria-hidden="true"
    >
      {Icon ? <Icon size={icon} strokeWidth={2} /> : <span style={{ fontSize: icon - 1, lineHeight: 1 }}>{emoji ?? '•'}</span>}
    </span>
  )
}
