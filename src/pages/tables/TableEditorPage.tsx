import { Fragment, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { metricsService, tablesService } from '../../api'
import type { MetricView, TableColumnInput, TableView } from '../../api'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { ColumnDialog } from '../../components/ColumnDialog'
import { PageHeader } from '../../components/PageHeader'
import { errorMessage } from '../../utils/apiError'
import { identifierProblem } from '../../utils/identifier'
import { useAsync } from '../../utils/useAsync'

export function TableEditorPage() {
  const { tableId } = useParams()
  const metrics = useAsync(() => metricsService.list(), [])
  const table = useAsync<TableView | null>(
    () => (tableId ? tablesService.get(tableId) : Promise.resolve(null)),
    [tableId],
  )
  const backTo = tableId ? `/tables/${tableId}` : '/tables'
  const backLabel = tableId ? (table.data?.name ?? 'Table') : 'Tables'

  const error = (!metrics.data && metrics.status === 'error' ? metrics.error : null)
    ?? (table.status === 'error' ? table.error : null)
  if (error) {
    return (
      <main className="content">
        <Link className="back-link" to={backTo}>{backLabel}</Link>
        <ErrorState message={error} />
      </main>
    )
  }
  if (!metrics.data || table.status === 'loading') {
    return (
      <main className="content">
        <LoadingState label={tableId ? 'Loading table…' : 'Loading metrics…'} />
      </main>
    )
  }

  return (
    <TableEditor
      key={table.data?.id ?? 'new'}
      metrics={metrics.data}
      table={table.data}
      backTo={backTo}
      backLabel={backLabel}
    />
  )
}

/** Which column the popup is open for. `null` index means adding. */
interface DialogState {
  index: number | null
}

function TableEditor({
  metrics,
  table,
  backTo,
  backLabel,
}: {
  metrics: MetricView[]
  /** Null when creating. */
  table: TableView | null
  backTo: string
  backLabel: string
}) {
  const navigate = useNavigate()
  const editing = table !== null
  const [name, setName] = useState(table?.name ?? '')
  const [nameTouched, setNameTouched] = useState(false)
  const [columns, setColumns] = useState<TableColumnInput[]>(
    () => table?.columns.map(column => ({ name: column.name, metric_id: column.metric_id })) ?? [],
  )
  const [dialog, setDialog] = useState<DialogState | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const metricsById = new Map(metrics.map(metric => [metric.id, metric]))
  const nameError = identifierProblem(name.trim(), 'table')
  const blocker = nameError ?? (columns.length === 0 ? 'Add at least one column.' : null)

  const kept = new Set(columns.map(column => column.name))
  const removedColumns = table?.columns.filter(column => !kept.has(column.name)).map(column => column.name) ?? []
  const renamed = editing && name.trim() !== table.name && !nameError

  const editingColumn = dialog?.index != null ? columns[dialog.index] : null
  const takenNames = columns.filter((_, index) => index !== dialog?.index).map(column => column.name)

  function submitColumn(column: TableColumnInput) {
    setColumns(previous => {
      if (dialog?.index == null) return [...previous, column]
      return previous.map((item, index) => (index === dialog.index ? column : item))
    })
    setDialog(null)
  }

  function removeColumn(index: number) {
    setColumns(previous => previous.filter((_, i) => i !== index))
  }

  async function save() {
    setNameTouched(true)
    if (blocker) return
    setSaving(true)
    setSaveError(null)
    const input = { name: name.trim(), columns }
    try {
      const result = table ? await tablesService.update(table.id, input) : await tablesService.create(input)
      navigate('/tables', { state: { effects: result.effects } })
    } catch (err) {
      setSaveError(errorMessage(err))
      setSaving(false)
    }
  }

  const addButton = (
    <button type="button" onClick={() => setDialog({ index: null })}>Add column</button>
  )

  return (
    <main className="content">
      <Link className="back-link" to={backTo}>{backLabel}</Link>
      <PageHeader
        title={editing ? `Edit ${table.name}` : 'Create new table'}
        subtitle="A table is what dashboard SQL selects from. Each column shows one metric."
      />

      <div className="panel">
        <div className="field first">
          <label htmlFor="table-name">Table name</label>
          <input
            id="table-name"
            className="formula-input"
            value={name}
            maxLength={63}
            placeholder="weekly_sales"
            spellCheck={false}
            autoComplete="off"
            aria-invalid={nameTouched && nameError ? true : undefined}
            onChange={event => setName(event.target.value)}
            onBlur={() => setNameTouched(true)}
          />
          <p className={nameTouched && nameError ? 'field-hint error' : 'field-hint'}>
            {nameTouched && nameError ? nameError : 'Lowercase letters, numbers and underscores. Dashboard SQL uses this name.'}
          </p>
        </div>
      </div>

      <section>
        <div className="section-head">
          <h2>Columns</h2>
          {columns.length > 0 ? addButton : null}
        </div>
        {columns.length === 0 ? (
          <div className="columns-empty">
            <h3>No columns added yet</h3>
            <p>Each column shows one metric under a name dashboard SQL can select.</p>
            {addButton}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Column name</th>
                  <th scope="col">Metric</th>
                  <th scope="col"><span className="visually-hidden">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {columns.map((column, index) => {
                  const metric = metricsById.get(column.metric_id)
                  return (
                    <tr key={column.name}>
                      <td><code>{column.name}</code></td>
                      <td>
                        {metric ? (
                          <>
                            <div className="primary-cell">{metric.name}</div>
                            <div className="subline">{metric.bindings.map(binding => binding.source_name).join(', ')}</div>
                          </>
                        ) : <span className="error-inline">Metric no longer exists. Pick another.</span>}
                      </td>
                      <td className="row-actions">
                        <button
                          type="button"
                          className="ghost"
                          aria-label={`Edit column ${column.name}`}
                          onClick={() => setDialog({ index })}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="ghost danger"
                          aria-label={`Delete column ${column.name}`}
                          onClick={() => removeColumn(index)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {renamed || removedColumns.length > 0 ? (
        <div className="panel">
          <h2>Before you save</h2>
          {renamed ? (
            <p>Dashboard SQL that selects from <code>{table?.name}</code> will fail until it uses <code>{name.trim()}</code>.</p>
          ) : null}
          {removedColumns.length > 0 ? (
            <p>
              Dashboard SQL that selects{' '}
              {removedColumns.map((column, index) => (
                <Fragment key={column}>
                  {index > 0 ? ', ' : null}
                  <code>{column}</code>
                </Fragment>
              ))}{' '}
              will fail once you save.
            </p>
          ) : null}
        </div>
      ) : null}

      {saveError ? <ErrorState message={saveError} /> : null}
      <div className="editor-footer">
        <span className="muted">{blocker ?? ''}</span>
        <span className="bulk-actions">
          <Link className="button-link ghost" to={backTo}>Cancel</Link>
          <button type="button" disabled={saving || blocker !== null} onClick={save}>
            {saving ? 'Saving…' : editing ? 'Save changes' : 'Create table'}
          </button>
        </span>
      </div>

      <ColumnDialog
        open={dialog !== null}
        onOpenChange={open => {
          if (!open) setDialog(null)
        }}
        column={editingColumn}
        metrics={metrics}
        takenNames={takenNames}
        onSubmit={submitColumn}
      />
    </main>
  )
}
