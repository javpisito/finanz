import { useEffect, useState, type DependencyList } from 'react'

// Carga datos asíncronos y los vuelve a cargar cuando cambian las dependencias
export function useAsync<T>(load: () => Promise<T>, deps: DependencyList) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    load().then(
      (result) => {
        if (!cancelled) {
          setData(result)
          setError(null)
        }
      },
      (e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e))
      },
    )
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return { data, error }
}
