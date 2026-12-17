// Barra de progreso; `percent` puede pasar de 100 (la barra se llena y el color lo indica)
export function ProgressBar({
  percent,
  className = 'bg-expense',
  color,
  label,
  height = 6,
}: {
  percent: number
  className?: string
  color?: string | null
  label: string
  height?: 6 | 8
}) {
  const width = Math.max(0, Math.min(percent, 100))
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(Math.min(percent, 100))}
      className="w-full overflow-hidden rounded-full bg-track"
      style={{ height }}
    >
      <div
        className={`h-full rounded-full transition-[width] duration-300 ${color ? '' : className}`}
        style={{ width: `${width}%`, backgroundColor: color ?? undefined }}
      />
    </div>
  )
}
