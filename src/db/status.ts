import { appDataDir, join } from '@tauri-apps/api/path'
import { getDb } from './client'
import type { DbStatus } from '../types/db'

// Resumen para verificar que la base existe y que el seed se aplicó.
export async function getDbStatus(): Promise<DbStatus> {
  const db = await getDb()
  const [row] = await db.select<DbStatus[]>(
    `SELECT
       (SELECT COUNT(*) FROM accounts)   AS accounts,
       (SELECT COUNT(*) FROM categories) AS categories,
       (SELECT COUNT(*) FROM goals)      AS goals`,
  )
  const path = await join(await appDataDir(), 'finanzas.db')
  return { ...row, path }
}
