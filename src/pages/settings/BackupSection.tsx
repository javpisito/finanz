import { useRef, useState, type ChangeEvent } from 'react'
import { save } from '@tauri-apps/plugin-dialog'
import { writeTextFile } from '@tauri-apps/plugin-fs'
import { Button, Card, ErrorText } from '../../components/ui'
import { backupFileName, createBackup, parseBackup, restoreBackup, summarizeBackup } from '../../db/backup'
import { getDbPath } from '../../db/status'
import { confirmAction } from '../../lib/confirm'
import { PHONE } from '../../lib/device'
import { errorMessage } from '../../lib/errors'
import { formatDate, todayISO } from '../../lib/format'
import { useAsync } from '../../lib/useAsync'
import { useAppState } from '../../state/AppState'

// Guarda el texto: en el celular abre "Compartir" (Archivos, WhatsApp, correo…); en el PC, "Guardar como"
async function saveText(name: string, text: string): Promise<boolean> {
  const file = new File([text], name, { type: 'application/json' })
  if (PHONE && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name })
      return true
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return false
      // Si compartir no funciona, se intenta con "Guardar como"
    }
  }
  const path = await save({ defaultPath: name, filters: [{ name: 'Respaldo de Mis Finanzas', extensions: ['json'] }] })
  if (!path) return false
  await writeTextFile(path, text)
  return true
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export function BackupSection() {
  const { refreshData } = useAppState()
  const { data: dbPath } = useAsync(getDbPath, [])
  const fileInput = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)

  async function run(action: () => Promise<string | null>) {
    setError(null)
    setDone(null)
    setBusy(true)
    try {
      setDone(await action())
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const exportBackup = () =>
    run(async () => {
      const text = JSON.stringify(await createBackup())
      return (await saveText(backupFileName(todayISO()), text)) ? 'Listo: tu respaldo quedó guardado.' : null
    })

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    await run(async () => {
      const backup = parseBackup(await file.text())
      const s = summarizeBackup(backup)
      const ok = await confirmAction(
        `Este respaldo es del ${formatDate(s.created_at)} y tiene ${plural(s.accounts, 'cuenta', 'cuentas')}, ` +
          `${plural(s.transactions, 'movimiento', 'movimientos')}, ${plural(s.debts, 'deuda', 'deudas')} y ` +
          `${plural(s.goals, 'meta', 'metas')}.\n\nTodo lo que hay ahora en ${PHONE ? 'este celular' : 'este computador'} ` +
          'se reemplaza por lo del respaldo. Esto no se puede deshacer.',
        'Restaurar respaldo',
      )
      if (!ok) return null
      await restoreBackup(backup)
      refreshData()
      return 'Listo: tus datos quedaron como en el respaldo.'
    })
  }

  return (
    <Card>
      <h2 className="text-[17px] font-semibold">Tus datos</h2>
      <p className="mt-1 text-xs text-muted">
        Todo se guarda solo en {PHONE ? 'este celular' : 'este computador'}. Con un respaldo guardas una copia o pasas tus
        datos a otro equipo (por ejemplo, del computador al iPhone).
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3 max-lg:grid-cols-1">
        <div className="rounded-[18px] bg-well p-4">
          <h3 className="text-sm font-semibold">Crear respaldo</h3>
          <p className="mt-1 text-xs text-muted">Guarda un archivo con todas tus cuentas, movimientos, deudas, metas y presupuestos.</p>
          <Button className="mt-3" variant="secondary" disabled={busy} onClick={exportBackup}>
            Crear respaldo
          </Button>
        </div>
        <div className="rounded-[18px] bg-well p-4">
          <h3 className="text-sm font-semibold">Restaurar respaldo</h3>
          <p className="mt-1 text-xs text-muted">Elige un archivo de respaldo. Lo que hay ahora aquí se reemplaza por lo del archivo.</p>
          <Button className="mt-3" variant="secondary" disabled={busy} onClick={() => fileInput.current?.click()}>
            Elegir archivo…
          </Button>
          <input ref={fileInput} type="file" className="hidden" onChange={onFile} />
        </div>
      </div>

      <div className="mt-3"><ErrorText>{error}</ErrorText></div>
      {done && <p className="mt-3 text-sm font-semibold text-income">{done}</p>}

      <p className="mt-4 text-xs text-muted">Archivo de la base de datos:</p>
      <p className="mt-1 break-all rounded-[14px] bg-well px-3 py-2 font-mono text-xs">{dbPath ?? '…'}</p>
    </Card>
  )
}
