import { useEffect, useState } from 'react'
import { getDbStatus } from './db/status'
import type { DbStatus } from './types/db'

// Pantalla provisional de la fase 1: confirma que la base se creó con sus datos iniciales.
export default function App() {
  const [status, setStatus] = useState<DbStatus | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    getDbStatus().then(setStatus, (e) => setError(String(e)))
  }, [])

  return (
    <main className="flex h-full items-center justify-center p-8">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-2xl font-semibold">Mis Finanzas</h1>
        {error && <p className="mt-4 text-expense">No se pudo abrir la base de datos: {error}</p>}
        {!error && !status && <p className="mt-4 text-slate-500">Abriendo la base de datos…</p>}
        {status && (
          <>
            <p className="mt-4 text-income">Base de datos lista.</p>
            <dl className="mt-4 grid grid-cols-3 gap-4 text-center">
              <Stat label="Cuentas" value={status.accounts} />
              <Stat label="Categorías" value={status.categories} />
              <Stat label="Metas" value={status.goals} />
            </dl>
            <p className="mt-6 break-all text-xs text-slate-500">{status.path}</p>
          </>
        )}
      </div>
    </main>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-slate-100 p-3 dark:bg-slate-800">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="text-xl font-semibold">{value}</dd>
    </div>
  )
}
