import { useState } from 'react'
import { transactionSubtitle } from '../lib/transactionSubtitle'
import { motion } from 'motion/react'
import { SlidersHorizontal } from 'lucide-react'
import { listAccounts } from '../db/accounts'
import { listCategories } from '../db/categories'
import { deleteTransaction, listTransactions, summarize } from '../db/transactions'
import { EditIcon, SearchIcon, TrashIcon } from '../components/Icons'
import { MonthPicker } from '../components/MonthPicker'
import { IconTile } from '../components/IconTile'
import { Button, Chip, EmptyState, ErrorText, PageHeader, Select } from '../components/ui'
import { categoryVisual, transferVisual } from '../lib/categoryVisual'
import { useIsDark } from '../lib/chartTheme'
import { groupByDay } from '../lib/groupByDay'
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

export function TransactionsPage() {
  const { dataVersion, refreshData, openNewTransaction, openEditTransaction } = useAppState()
  const [month, setMonth] = useState<string | null>(currentMonth())
  const [kind, setKind] = useState<KindFilter>('all')
  const [accountId, setAccountId] = useState(0)
  const [categoryId, setCategoryId] = useState(0)
  const [text, setText] = useState('')
  const [moreFilters, setMoreFilters] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const dark = useIsDark()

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
        actions={
          <>
            <Button variant="ghost" size="sm" className="max-lg:hidden" onClick={() => setMonth(month ? null : currentMonth())}>
              {month ? 'Ver todos los meses' : 'Ver un solo mes'}
            </Button>
            <MonthPicker month={month} onChange={setMonth} />
          </>
        }
      />

      {/* Filtros: buscador y tipo a la vista; cuenta y categoría, en "Más filtros" */}
      <div className="mb-5 grid grid-cols-1 gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="relative min-w-0 flex-[1_1_260px] max-lg:flex-[1_1_0]">
            <span className="sr-only">Buscar</span>
            <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" size={16} />
            <input
              type="search"
              placeholder="Buscar por nota o categoría"
              className="h-10 w-full rounded-[14px] border-0 bg-glass pl-10 pr-4 text-sm text-fg shadow-[inset_0_0_0_1px_var(--cb-rim)] outline-none placeholder:text-faint focus:shadow-[inset_0_0_0_1.5px_var(--cb-link)] max-lg:h-11 max-lg:text-base"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          <button
            type="button"
            aria-label="Más filtros"
            aria-expanded={moreFilters}
            onClick={() => setMoreFilters(!moreFilters)}
            className={`relative grid h-11 w-11 shrink-0 place-items-center rounded-[14px] lg:hidden ${
              moreFilters ? 'bg-ink text-on-ink' : 'bg-glass shadow-[inset_0_0_0_1px_var(--cb-rim)]'
            }`}
          >
            <SlidersHorizontal size={19} aria-hidden="true" />
            {Boolean(accountId || categoryId || !month) && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-link" />}
          </button>
          <div role="radiogroup" aria-label="Tipo de movimiento" className="no-scrollbar flex gap-1.5 max-lg:-mx-5 max-lg:-my-1 max-lg:w-[calc(100%+40px)] max-lg:overflow-x-auto max-lg:py-1 max-lg:px-5">
            {KIND_FILTERS.map((f) => (
              <Chip
                key={f.id}
                selected={kind === f.id}
                onClick={() => {
                  setKind(f.id)
                  setCategoryId(0)
                }}
              >
                <span className="whitespace-nowrap">{f.label}</span>
              </Chip>
            ))}
            <Button variant="ghost" size="sm" className="shrink-0 max-lg:hidden" onClick={() => setMoreFilters(!moreFilters)} aria-expanded={moreFilters}>
              Más filtros{accountId || categoryId ? ' (activos)' : ''}
            </Button>
            {hasFilters && (
              <Button variant="ghost" size="sm" className="shrink-0 text-link" onClick={clearFilters}>
                Quitar filtros
              </Button>
            )}
          </div>
        </div>
        {moreFilters && (
          <div className="flex flex-wrap gap-2.5 max-lg:grid">
            <Button variant="secondary" className="lg:hidden" onClick={() => setMonth(month ? null : currentMonth())}>
              {month ? 'Ver todos los meses' : 'Ver un solo mes'}
            </Button>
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
          <div className="space-y-5">
            {groupByDay(rows).map((g, gi) => (
              <motion.section
                key={g.date}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: Math.min(gi, 8) * 0.04 }}
              >
                <h2 className="mb-2 flex items-center justify-between px-1 text-[13px] font-semibold text-muted">
                  <span>{formatDayHeading(g.date)}</span>
                  {g.net !== 0 && (
                    <span className={`tabular-nums ${g.net < 0 ? 'text-expense' : 'text-income'}`}>
                      {g.net < 0 ? '− ' : '+ '}
                      {formatCOP(Math.abs(g.net))}
                    </span>
                  )}
                </h2>
                <ul className="pane divide-y divide-line overflow-hidden">
                  {g.items.map((t) => {
                    const v =
                      t.kind === 'transfer'
                        ? transferVisual()
                        : categoryVisual({ icon: t.category_icon, color: t.category_color, kind: t.kind }, dark)
                    const title =
                      t.kind === 'transfer' ? `${t.account_name} → ${t.to_account_name}` : t.description || t.category_name || 'Sin categoría'
                    const subtitle = transactionSubtitle(t)
                    return (
                      <li key={t.id} className="group relative flex items-center gap-3 px-4 py-3 transition-colors hover:bg-glass max-lg:active:bg-glass">
                        <button
                          type="button"
                          className="absolute inset-0"
                          aria-label={`Editar ${title} de ${formatCOP(t.amount)}`}
                          onClick={() => openEditTransaction(t)}
                        />
                        <span className="pointer-events-none">
                          <IconTile Icon={v.Icon} emoji={v.emoji} color={v.color} size={40} />
                        </span>
                        <span className="pointer-events-none min-w-0 flex-1">
                          <b className="block truncate text-[15px] font-semibold">{title}</b>
                          <small className="block truncate text-[13px] text-muted">{subtitle}</small>
                        </span>
                        <span className={`pointer-events-none whitespace-nowrap text-[15px] font-semibold tabular-nums ${AMOUNT_COLORS[t.kind]}`}>
                          {t.kind === 'income' ? '+ ' : t.kind === 'expense' ? '− ' : ''}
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
                    )
                  })}
                </ul>
              </motion.section>
            ))}
          </div>

          {/* Total de lo que se ve con los filtros */}
          <p className="mt-5 flex flex-wrap justify-between gap-x-5 gap-y-1 rounded-[18px] bg-well px-4 py-3 text-sm text-muted">
            <span>
              {rows.length} {rows.length === 1 ? 'movimiento' : 'movimientos'}
            </span>
            <span className="flex gap-5">
              <span>
                Entró <b className="tabular-nums text-income">{formatCOP(totals.income)}</b>
              </span>
              <span>
                Gastaste <b className="tabular-nums text-expense">{formatCOP(totals.expense)}</b>
              </span>
            </span>
          </p>
        </>
      )}
    </>
  )
}
