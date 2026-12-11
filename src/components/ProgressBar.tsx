// Barra de progreso; `percent` puede pasar de 100 (la barra se llena y el color lo indica)
export function ProgressBar({
  percent,
  className = 'bg-indigo-500',
  color,
  label,
}: {
  percent: number
  className?: string
  color?: string | null
  label: string
}) {
  const width = Math.max(0, Math.min(percent, 100))
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(Math.min(percent, 100))}
      className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
    >
      <div
        className={`h-full rounded-full transition-[width] duration-300 ${color ? '' : className}`}
        style={{ width: `${width}%`, backgroundColor: color ?? undefined }}
      />
    </div>
  )
}
