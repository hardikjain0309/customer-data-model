import * as Popover from '@radix-ui/react-popover'
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { tablesService } from '../../api'
import type { TableView } from '../../api'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { ConfirmDeleteTableDialog } from '../../components/ConfirmDeleteTableDialog'
import { EffectNote } from '../../components/EffectNote'
import { EmptyState } from '../../components/EmptyState'
import { PageHeader } from '../../components/PageHeader'
import { SourceStatusPill } from '../../components/StatusPill'
import { errorMessage } from '../../utils/apiError'
import { useAsync } from '../../utils/useAsync'

const PREVIEW_COLUMNS = 6

/** Effects handed over by the editor after a save, shown once. */
interface ArrivalState {
  effects?: string[]
}

export function TablesPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const tables = useAsync(() => tablesService.list(), [])
  const [effects, setEffects] = useState<string[] | null>(() => (location.state as ArrivalState | null)?.effects ?? null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<TableView | null>(null)

  useEffect(() => {
    if (location.state) navigate(location.pathname, { replace: true, state: null })
  }, [location.state, location.pathname, navigate])

  async function remove(table: TableView) {
    setActionError(null)
    try {
      const result = await tablesService.remove(table.id)
      setEffects(result.effects)
      tables.reload()
    } catch (err) {
      setEffects(null)
      setActionError(errorMessage(err))
    }
  }

  const createButton = <Link className="button-link" to="/tables/new">Create new table</Link>
  const hasTables = Boolean(tables.data && tables.data.length > 0)

  return (
    <main className="content">
      <PageHeader
        title="Tables"
        subtitle="Datasets the dashboards query. Each column refers to one metric."
        actions={hasTables ? createButton : undefined}
      />
      <EffectNote effects={effects} />
      {actionError ? <ErrorState message={actionError} /> : null}
      {!tables.data && tables.status === 'error' ? <ErrorState message={tables.error ?? 'Tables could not be loaded.'} /> : null}
      {!tables.data && tables.status !== 'error' ? <LoadingState label="Loading tables…" /> : null}
      {tables.data && tables.data.length === 0 ? (
        <EmptyState title="No tables yet" action={createButton}>
          Sales, labor, and close datasets will be seeded onto the metrics. Until then, nothing here is ready to query.
        </EmptyState>
      ) : null}
      {tables.data && hasTables ? (
        <ul className="card-grid">
          {tables.data.map(table => (
            <TableCard
              key={table.id}
              table={table}
              onEdit={() => navigate(`/tables/${table.id}/edit`)}
              onDelete={() => setDeleteTarget(table)}
            />
          ))}
        </ul>
      ) : null}
      <ConfirmDeleteTableDialog
        open={deleteTarget !== null}
        onOpenChange={open => {
          if (!open) setDeleteTarget(null)
        }}
        tableName={deleteTarget?.name ?? ''}
        onConfirm={() => (deleteTarget ? remove(deleteTarget) : Promise.resolve())}
      />
    </main>
  )
}

function TableCard({ table, onEdit, onDelete }: { table: TableView; onEdit: () => void; onDelete: () => void }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const shown = table.columns.slice(0, PREVIEW_COLUMNS)
  const more = table.columns.length - shown.length

  return (
    <li className="card">
      <div className="card-head">
        <div>
          <Link className="card-title" to={`/tables/${table.id}`}>{table.name}</Link>
          <span className="subline">
            {table.columns.length} {table.columns.length === 1 ? 'column' : 'columns'}
            {table.sources.length > 0 ? ` · from ${table.sources.map(source => source.name).join(', ')}` : ''}
          </span>
        </div>
        <Popover.Root open={menuOpen} onOpenChange={setMenuOpen}>
          <Popover.Trigger asChild>
            <button type="button" className="icon-button" aria-label={`Actions for ${table.name}`}>
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content className="menu" align="end" sideOffset={4}>
              <button type="button" className="menu-item" onClick={() => { setMenuOpen(false); onEdit() }}>
                Edit
              </button>
              <button type="button" className="menu-item danger" onClick={() => { setMenuOpen(false); onDelete() }}>
                Delete
              </button>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      </div>
      {table.columns.length === 0 ? (
        <p className="muted card-empty">No columns. Edit the table to add one.</p>
      ) : (
        <ul className="column-map">
          {shown.map(column => (
            <li key={column.name}>
              <code>{column.name}</code>
              <span className="column-map-arrow" aria-label="shows">→</span>
              {column.metric_name
                ? <Link to={`/metrics/${column.metric_id}`}>{column.metric_name}</Link>
                : <span className="muted">Missing metric</span>}
              {column.stale_sources.length > 0 ? (
                <span
                  className="tooltip column-map-pill"
                  tabIndex={0}
                  data-tooltip={`${column.stale_sources.map(source => source.name).join(', ')} ${column.stale_sources.length === 1 ? 'is' : 'are'} stale`}
                >
                  <SourceStatusPill status="stale" />
                </span>
              ) : null}
            </li>
          ))}
          {more > 0 ? (
            <li className="muted">
              <Link to={`/tables/${table.id}`}>+{more} more</Link>
            </li>
          ) : null}
        </ul>
      )}
    </li>
  )
}
