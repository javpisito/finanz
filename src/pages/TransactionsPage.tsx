import { PHONE } from '../lib/device'
import { useState } from 'react'
import { motion } from 'motion/react'
import { listAccounts } from '../db/accounts'
import { listCategories } from '../db/categories'
import { deleteTransaction, listTransactions, summarize } from '../db/transactions'
import { EditIcon, SearchIcon, TrashIcon } from '../components/Icons'
import { MonthPicker } from '../components/MonthPicker'
import { Button, EmptyState, ErrorText, PageHeader, Segmented, Select } from '../components/ui'
import { errorMessage } from '../lib/errors'
import { confirmAction } from '../lib/confirm'
import { currentMonth, formatCOP, formatDate, formatDayHeading, formatMonth } from '../lib/format'
import { useAsync } from '../lib/useAsync'
import { useAppState } from '../state/AppState'
import type { TransactionKind, TransactionRow } from '../types'

type KindFilter = 'all' | TransactionKind

const KIND_FILTERS: { id: KindFilter; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'expense', label: 'Gastos' },
  { id: 'income', label: 'Ingresos' },
  { id: 'transfer', label: 'Entre cuentas' },
]

const AMOUNT_COLORS: Record<TransactionKind, string> = {
  income: 'text-income',
  expense: 'text-fg',
  transfer: 'text-transfer',
}

// Agrupa los movimientos (ya ordenados por fecha descendente) por día
function groupByDay(rows: TransactionRow[]): { date: string; rows: TransactionRow[] }[] {
  const groups: { date: string; rows: TransactionRow[] }[] = []
  for (const r of rows) {
    const last = groups[groups.length - 1]
    if (last && last.date === r.date) last.rows.push(r)
    else groups.push({ date: r.date, rows: [r] })
  }
  return groups
}

export function TransactionsPage() {
  const { dataVersion, refreshData, openNewTransaction, openEditTransaction } = useAppState()
  const [month, setMonth] = useState<string | null>(currentMonth())
  const [kind, setKind] = useState<KindFilter>('all')
  const [accountId, setAccountId] = useState(0)
  const [categoryId, setCategoryId] = useState(0)
  const [text, setText] = useState('')
  const [moreFilters, setMoreFilters] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const filters = {
    month: month ?? undefined,
    kind: kind === 'all' ? undefined : kind,
    accountId: accountId || undefined,
    categoryId: categoryId || undefined,
    text: text || undefined,
  }
  const hasFilters = Boolean(kind !== 'all' || accountId || categoryId || text.trim())

  const { data: rows, error } = useAsync(() => listTransactions(filters), [dataVersion, JSON.stringify(filters)])
  const { data: options } = useAsync(
    () =>
      Promise.all([listAccounts({ includeArchived: true }), listCategories({ includeArchived: true })]).then(
        ([accounts, categories]) => ({ accounts, categories }),
      ),
    [dataVersion],
  )
  const totals = summarize(rows ?? [])
  const categoryOptions = options?.categories.filter((c) => (kind === 'income' || kind === 'expense' ? c.kind === kind : true)) ?? []

  function clearFilters() {
    setKind('all')
    setAccountId(0)
    setCategoryId(0)
    setText('')
  }

  async function remove(t: TransactionRow) {
    const ok = await confirmAction(
      `¿Eliminar este movimiento de ${formatCOP(t.amount)} del ${formatDate(t.date)}? No se puede deshacer.`,
      'Eliminar movimiento',
    )
    if (!ok) return
    try {
      setActionError(null)
      await deleteTransaction(t.id)
      refreshData()
    } catch (e) {
      setActionError(errorMessage(e))
    }
  }

  return (
    <>
      <PageHeader
        title="Movimientos"
        subtitle={PHONE ? "Toca un movimiento para corregirlo o eliminarlo." : "Haz clic en un movimiento para corregirlo."}
        actions={
          <>
            <Button variant="ghost" size="sm" onClick={() => setMonth(month ? null : currentMonth())}>
              {month ? 'Ver todos los meses' : 'Ver un solo mes'}
            </Button>
            <MonthPicker month={month} onChange={setMonth} />
          </>
        }
      />

      {/* Filtros: lo más usado a la vista; cuenta y categoría, en "Más filtros" */}
      <div className="mb-4 grid gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Segmented
            label="Tipo de movimiento"
            items={KIND_FILTERS}
            value={kind}
            onChange={(k) => {
              setKind(k)
              setCategoryId(0)
            }}
          />
          <label className="relative min-w-0 flex-[1_1_220px]">
            <span className="sr-only">Buscar</span>
            <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" size={16} />
            <input
              type="search"
              placeholder="Buscar por nota o categoría"
              className="h-10 w-full rounded-full border-0 bg-glass pl-10 pr-4 text-sm text-fg shadow-[inset_0_0_0_1px_var(--cb-line-2)] outline-none placeholder:text-faint focus:shadow-[inset_0_0_0_1.5px_var(--cb-text)]"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          <Button variant={moreFilters ? 'primary' : 'secondary'} size="sm" onClick={() => setMoreFilters(!moreFilters)}>
            Más filtros{accountId || categoryId ? ' (activos)' : ''}
          </Button>
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              Quitar filtros
            </Button>
          )}
        </div>
        {moreFilters && (
          <div className="flex flex-wrap gap-2.5 max-lg:grid">
            <Select aria-label="Cuenta" className="w-52 max-lg:w-full" value={accountId} onChange={(e) => setAccountId(Number(e.target.value))}>
              <option value={0}>Todas las cuentas</option>
              {options?.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Categoría"
              className="w-56 max-lg:w-full"
              value={categoryId}
              disabled={kind === 'transfer'}
              onChange={(e) => setCategoryId(Number(e.target.value))}
            >
              <option value={0}>Todas las categorías</option>
              {categoryOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>
        )}
      </div>

      <ErrorText>{error ?? actionError}</ErrorText>

      {rows && rows.length === 0 &&
        (hasFilters ? (
          <EmptyState
            title="No hay resultados"
            message="Ningún movimiento coincide con lo que buscas."
            action={
              <Button variant="secondary" onClick={clearFilters}>
                Quitar filtros
              </Button>
            }
          />
        ) : (
          <EmptyState
            title={month ? `No hay movimientos en ${formatMonth(month).toLowerCase()}` : 'Aún no hay movimientos'}
            message="Registra lo que gastas y lo que te entra. También puedes abrir el registro con Ctrl+N."
            action={<Button onClick={openNewTransaction}>Registrar el primero</Button>}
          />
        ))}

      {rows && rows.length > 0 && (
        <>
          <p className="mb-3 flex flex-wrap gap-x-5 gap-y-1 px-1 text-sm text-muted">
            <span>
              {rows.length} {rows.length === 1 ? 'movimiento' : 'movimientos'}
            </span>
            <span>
              Entró <b className="tabular-nums text-income">{formatCOP(totals.income)}</b>
            </span>
            <span>
              Gastaste <b className="tabular-nums text-expense">{formatCOP(totals.expense)}</b>
            </span>
          </p>

          <div className="space-y-4">
            {groupByDay(rows).map((g, gi) => (
              <motion.section
                key={g.date}
                className="pane overflow-hidden"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: Math.min(gi, 8) * 0.04 }}
              >
                <h2 className="border-b border-line px-5 py-2.5 text-[12.5px] font-semibold text-muted max-lg:px-4">
                  {formatDayHeading(g.date)}
                </h2>
                <ul className="divide-y divide-line">
                  {g.rows.map((t) => (
                    <li key={t.id} className="group relative flex items-center gap-3 px-5 py-3 transition-colors hover:bg-glass max-lg:px-4 max-lg:active:bg-glass">
                      <button
                        type="button"
                        className="absolute inset-0"
                        aria-label={`Editar ${t.category_name ?? 'movimiento entre cuentas'} de ${formatCOP(t.amount)}`}
                        onClick={() => openEditTransaction(t)}
                      />
                      <span
                        className="pointer-events-none grid h-10 w-10 shrink-0 place-items-center rounded-full text-base"
                        style={{ backgroundColor: t.category_color ? `${t.category_color}22` : 'var(--cb-well)' }}
                        aria-hidden="true"
                      >
                        {t.kind === 'transfer' ? '⇄' : (t.category_icon ?? '•')}
                      </span>
                      <span className="pointer-events-none min-w-0 flex-1">
                        <b className="block truncate font-semibold">
                          {t.kind === 'transfer' ? `${t.account_name} → ${t.to_account_name}` : t.category_name}
                        </b>
                        <small className="block truncate text-xs text-faint">
                          {t.kind === 'transfer' ? 'Movimiento entre tus cuentas' : t.account_name}
                          {t.debt_name ? ` · ${t.kind === 'income' ? 'abono de' : 'pago de'} ${t.debt_name}` : ''}
                          {t.description ? ` · ${t.description}` : ''}
                        </small>
                      </span>
                      <span className={`pointer-events-none whitespace-nowrap text-[15px] font-semibold tabular-nums ${AMOUNT_COLORS[t.kind]}`}>
                        {t.kind === 'income' ? '+' : t.kind === 'expense' ? '−' : ''}
                        {formatCOP(t.amount)}
                      </span>
                      <span className="relative flex gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 max-lg:hidden">
                        <Button variant="ghost" size="sm" className="w-8 px-0" title="Editar" aria-label="Editar movimiento" onClick={() => openEditTransaction(t)}>
                          <EditIcon size={16} />
                        </Button>
                        <Button variant="danger" size="sm" className="w-8 px-0" title="Eliminar" aria-label="Eliminar movimiento" onClick={() => remove(t)}>
                          <TrashIcon size={16} />
                        </Button>
                      </span>
                    </li>
                  ))}
                </ul>
              </motion.section>
            ))}
          </div>
        </>
      )}
    </>
  )
}
