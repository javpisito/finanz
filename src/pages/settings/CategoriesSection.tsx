import { useState, type FormEvent } from 'react'
import { createCategory, deleteCategory, listCategories, setCategoryArchived, updateCategory } from '../../db/categories'
import { listRecurringIncomes } from '../../db/incomes'
import { describeRecurring, RecurringIncomeModal } from './RecurringIncomeModal'
import { IconTile } from '../../components/IconTile'
import { Button, ErrorText, Field, Input, LinkButton, Modal, SectionLabel } from '../../components/ui'
import { categoryVisual } from '../../lib/categoryVisual'
import { useIsDark } from '../../lib/chartTheme'
import { errorMessage } from '../../lib/errors'
import { confirmAction } from '../../lib/confirm'
import { useAsync } from '../../lib/useAsync'
import { useAppState } from '../../state/AppState'
import type { CategoryInput, CategoryKind, CategoryWithUsage } from '../../types'

const KIND_TITLES: Record<CategoryKind, string> = { income: 'De dónde te entra plata', expense: 'En qué gastas' }

export function CategoriesSection() {
  const { dataVersion, refreshData } = useAppState()
  const dark = useIsDark()
  const { data: categories, error: loadError } = useAsync(
    () => listCategories({ includeArchived: true }),
    [dataVersion],
  )
  const [editing, setEditing] = useState<CategoryWithUsage | { newKind: CategoryKind } | null>(null)
  const [scheduling, setScheduling] = useState<CategoryWithUsage | null>(null)
  const { data: recurring } = useAsync(listRecurringIncomes, [dataVersion])
  const [actionError, setActionError] = useState<string | null>(null)

  async function run(action: () => Promise<void>) {
    setActionError(null)
    try {
      await action()
      refreshData()
    } catch (e) {
      setActionError(errorMessage(e))
    }
  }

  async function remove(c: CategoryWithUsage) {
    if (await confirmAction(`¿Eliminar la categoría "${c.name}"? Esta acción no se puede deshacer.`, 'Eliminar categoría')) {
      await run(() => deleteCategory(c.id))
    }
  }

  return (
    <div>
      <p className="mb-5 text-[14px] text-muted">Son las opciones que ves al registrar un movimiento.</p>
      <ErrorText>{loadError ?? actionError}</ErrorText>

      <div className="grid grid-cols-2 items-start gap-6 max-lg:grid-cols-1">
        {(['income', 'expense'] as const).map((kind) => {
          const items = categories?.filter((c) => c.kind === kind) ?? []
          return (
            <div key={kind}>
              <SectionLabel action={<LinkButton onClick={() => setEditing({ newKind: kind })}>+ Agregar</LinkButton>}>
                {KIND_TITLES[kind]}
              </SectionLabel>
              {categories && items.length === 0 && (
                <p className="rounded-[14px] border border-dashed border-line-strong p-4 text-center text-sm text-muted">
                  No hay categorías.{' '}
                  <button type="button" className="font-semibold text-link" onClick={() => setEditing({ newKind: kind })}>
                    Crear la primera
                  </button>
                </p>
              )}
              {items.length > 0 && (
              <ul className="pane divide-y divide-line overflow-hidden">
                {items.map((c) => {
                  const v = categoryVisual(c, dark)
                  return (
                  <li key={c.id} className={`flex items-center gap-3 px-4 py-2.5 text-sm max-lg:min-h-[60px] ${c.archived ? 'opacity-50' : ''}`}>
                    <IconTile Icon={v.Icon} emoji={v.emoji} color={v.color} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-semibold">
                        {c.name}
                        {c.archived && (
                          <span className="ml-2 rounded-full bg-well px-2 py-0.5 text-[11px] font-medium">archivada</span>
                        )}
                      </span>
                      {kind === 'income' && !c.archived && (
                        <RecurringLink
                          text={(() => {
                            const r = recurring?.find((x) => x.category_id === c.id)
                            if (!r) return 'Me llega fijo…'
                            return r.active ? describeRecurring(r) : 'Ya no lo espero · volver a esperarlo'
                          })()}
                          configured={Boolean(recurring?.some((x) => x.category_id === c.id && x.active))}
                          onClick={() => setScheduling(c)}
                        />
                      )}
                    </span>
                    <div className="flex shrink-0 gap-1 max-lg:-mr-2">
                      <Button variant="ghost" size="sm" onClick={() => setEditing(c)}>
                        Editar
                      </Button>
                      {/* En el celular estas dos van dentro de Editar */}
                      <span className="contents max-lg:hidden">
                        {c.archived ? (
                          <Button variant="ghost" size="sm" onClick={() => run(() => setCategoryArchived(c.id, false))}>
                            Volver a usar
                          </Button>
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            title="Deja de salir al registrar, pero sus movimientos se conservan"
                            onClick={() => run(() => setCategoryArchived(c.id, true))}
                          >
                            Archivar
                          </Button>
                        )}
                        {c.usage_count === 0 && (
                          <Button variant="danger" size="sm" onClick={() => remove(c)}>
                            Eliminar
                          </Button>
                        )}
                      </span>
                    </div>
                  </li>
                  )
                })}
              </ul>
              )}
            </div>
          )
        })}
      </div>

      {scheduling && (
        <RecurringIncomeModal
          category={scheduling}
          current={recurring?.find((r) => r.category_id === scheduling.id) ?? null}
          onClose={() => setScheduling(null)}
          onSaved={() => {
            setScheduling(null)
            refreshData()
          }}
        />
      )}

      {editing && (
        <CategoryForm
          category={'newKind' in editing ? null : editing}
          kind={'newKind' in editing ? editing.newKind : editing.kind}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            refreshData()
          }}
          onArchive={(c) => {
            setEditing(null)
            void run(() => setCategoryArchived(c.id, !c.archived))
          }}
          onRemove={(c) => {
            setEditing(null)
            void remove(c)
          }}
        />
      )}
    </div>
  )
}

// Enlace bajo cada fuente de ingreso para configurar si llega fijo (quincenal o mensual)
function RecurringLink({ text, configured, onClick }: { text: string; configured: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`block text-left text-[13px] max-lg:-mb-2 max-lg:pb-2 max-lg:pt-0.5 underline-offset-[3px] hover:underline ${configured ? 'font-semibold text-income' : 'text-link'}`}
    >
      {text}
    </button>
  )
}

function CategoryForm({
  category,
  kind,
  onClose,
  onSaved,
  onArchive,
  onRemove,
}: {
  category: CategoryWithUsage | null
  kind: CategoryKind
  onClose: () => void
  onSaved: () => void
  onArchive: (category: CategoryWithUsage) => void
  onRemove: (category: CategoryWithUsage) => void
}) {
  const [form, setForm] = useState<CategoryInput>(
    category
      ? { name: category.name, kind, color: category.color, icon: category.icon }
      : { name: '', kind, color: kind === 'income' ? '#16a34a' : '#64748b', icon: '' },
  )
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      if (category) await updateCategory(category.id, form)
      else await createCategory(form)
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
      setSaving(false)
    }
  }

  const title = category ? 'Editar categoría' : kind === 'income' ? 'Nueva fuente de ingreso' : 'Nueva categoría de gasto'

  return (
    <Modal open title={title} onClose={onClose} width="max-w-md">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Nombre">
          <Input autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 items-end gap-4">
          <Field label="Ícono (emoji)">
            <Input
              maxLength={4}
              placeholder="🛒"
              value={form.icon ?? ''}
              onChange={(e) => setForm({ ...form, icon: e.target.value })}
            />
          </Field>
          <Field label="Color">
            <input
              type="color"
              className="h-[38px] w-full cursor-pointer max-lg:h-11 rounded-[14px] border-0 bg-glass p-1 shadow-[inset_0_0_0_1px_var(--cb-line-2)]"
              value={form.color ?? '#64748b'}
              onChange={(e) => setForm({ ...form, color: e.target.value })}
            />
          </Field>
        </div>
        <ErrorText>{error}</ErrorText>
        <div className="flex items-center justify-end gap-2 pt-2">
          {category && (
            <span className="flex gap-1 lg:hidden">
              {category.usage_count === 0 && (
                <Button variant="danger" size="sm" onClick={() => onRemove(category)}>
                  Eliminar
                </Button>
              )}
              <Button variant="ghost" size="sm" onClick={() => onArchive(category)}>
                {category.archived ? 'Volver a usar' : 'Archivar'}
              </Button>
            </span>
          )}
          <Button variant="secondary" onClick={onClose} className={category ? 'max-lg:hidden' : ''}>
            Cancelar
          </Button>
          <Button type="submit" disabled={saving} className={category ? 'max-lg:flex-1' : ''}>
            Guardar
          </Button>
        </div>
      </form>
    </Modal>
  )
}
