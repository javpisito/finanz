import { getDb, nowLocal, type Db } from './client'

// Respaldo de todos los datos en un archivo JSON, para guardarlos o pasarlos a otro equipo (PC ↔ iPhone).
// Es JSON y no una copia de finanzas.db: se puede leer en cualquier equipo y se restaura sin cerrar la base.

export const BACKUP_FORMAT = 'mis-finanzas-respaldo'
// Versión del esquema que escribe esta app: subirla cuando se agregue una migración
export const SCHEMA_VERSION = 4

// En orden de dependencia: cada tabla solo apunta a tablas anteriores. Se borra al revés.
const TABLES = [
  'accounts',
  'categories',
  'goals',
  'debts',
  'recurring_incomes',
  'recurring_income_skips',
  'goal_contributions',
  'budgets',
  'transactions',
] as const

type Table = (typeof TABLES)[number]
type Value = string | number | null
type Row = Record<string, Value>

export interface Backup {
  format: typeof BACKUP_FORMAT
  schema_version: number
  created_at: string
  tables: Record<Table, Row[]>
}

// Lo que se le muestra a la persona antes de restaurar
export interface BackupSummary {
  created_at: string
  accounts: number
  transactions: number
  debts: number
  goals: number
}

export async function createBackup(db?: Db): Promise<Backup> {
  const conn = db ?? (await getDb())
  const tables = {} as Record<Table, Row[]>
  for (const t of TABLES) {
    tables[t] = await conn.select<Row[]>(`SELECT * FROM ${t} ORDER BY rowid`)
  }
  return { format: BACKUP_FORMAT, schema_version: SCHEMA_VERSION, created_at: nowLocal(), tables }
}

export function backupFileName(today: string): string {
  return `mis-finanzas-respaldo-${today}.json`
}

// Lee el texto de un archivo y comprueba que sea un respaldo de esta app que se pueda restaurar
export function parseBackup(text: string): Backup {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('Ese archivo no es un respaldo de Mis Finanzas.')
  }
  const b = data as Partial<Backup>
  if (!b || typeof b !== 'object' || b.format !== BACKUP_FORMAT || !b.tables || typeof b.tables !== 'object') {
    throw new Error('Ese archivo no es un respaldo de Mis Finanzas.')
  }
  if (typeof b.schema_version !== 'number' || b.schema_version > SCHEMA_VERSION) {
    throw new Error('Este respaldo es de una versión más nueva de la app. Actualiza la app en este equipo y vuelve a intentarlo.')
  }
  for (const t of TABLES) {
    const rows = (b.tables as Record<string, unknown>)[t] ?? []
    if (!Array.isArray(rows)) throw new Error('El respaldo está dañado.')
    for (const row of rows) {
      if (!row || typeof row !== 'object' || Array.isArray(row)) throw new Error('El respaldo está dañado.')
      for (const v of Object.values(row)) {
        const ok = v === null || typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v))
        if (!ok) throw new Error('El respaldo está dañado.')
      }
    }
    ;(b.tables as Record<string, unknown>)[t] = rows
  }
  if ((b.tables.accounts ?? []).length === 0) throw new Error('El respaldo no tiene cuentas.')
  return b as Backup
}

export function summarizeBackup(b: Backup): BackupSummary {
  return {
    created_at: b.created_at,
    accounts: b.tables.accounts.length,
    transactions: b.tables.transactions.length,
    debts: b.tables.debts.length,
    goals: b.tables.goals.length,
  }
}

function sqlLiteral(v: Value): string {
  if (v === null) return 'NULL'
  if (typeof v === 'number') return String(v)
  return `'${v.replace(/'/g, "''")}'`
}

// Reemplaza todos los datos por los del respaldo, en una sola orden: o se restaura todo o nada
export async function restoreBackup(backup: Backup, db?: Db): Promise<void> {
  const conn = db ?? (await getDb())
  const statements: string[] = ['BEGIN']
  for (const t of [...TABLES].reverse()) statements.push(`DELETE FROM ${t}`)
  for (const t of TABLES) {
    // Solo columnas que existen en esta base (un respaldo más viejo puede tener menos)
    const info = await conn.select<{ name: string }[]>(`PRAGMA table_info(${t})`)
    const columns = new Set(info.map((c) => c.name))
    for (const row of backup.tables[t]) {
      const keys = Object.keys(row).filter((k) => columns.has(k))
      if (keys.length === 0) continue
      statements.push(`INSERT INTO ${t} (${keys.join(', ')}) VALUES (${keys.map((k) => sqlLiteral(row[k])).join(', ')})`)
    }
  }
  statements.push('COMMIT')
  try {
    await conn.execute(statements.join(';\n'))
  } catch (e) {
    // Si algo falló a mitad, se deshace lo hecho
    await conn.execute('ROLLBACK').catch(() => undefined)
    throw new Error(`No se pudo restaurar el respaldo; tus datos no cambiaron. Detalle: ${e instanceof Error ? e.message : String(e)}`)
  }
}
