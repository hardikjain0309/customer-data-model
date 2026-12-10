import * as Dialog from '@radix-ui/react-dialog'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import type { MetricView, TableColumnInput } from '../api/types'
import { formatSystemTypes } from '../utils/format'
import { identifierProblem, toIdentifier } from '../utils/identifier'

export function ColumnDialog({
  open,
  onOpenChange,
  column,
  metrics,
  takenNames,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The column being edited. Null when adding. */
  column: TableColumnInput | null
  metrics: MetricView[]
  /** Names other columns on this table already use. */
  takenNames: string[]
  onSubmit: (column: TableColumnInput) => void
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content">
          <Dialog.Title className="dialog-title">{column ? `Edit ${column.name}` : 'Add column'}</Dialog.Title>
          <Dialog.Description className="dialog-lede">
            The column name is what dashboard SQL selects. The metric supplies its number.
          </Dialog.Description>
          {open ? (
            <ColumnForm
              column={column}
              metrics={metrics}
              takenNames={takenNames}
              onSubmit={onSubmit}
            />
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function ColumnForm({
  column,
  metrics,
  takenNames,
  onSubmit,
}: {
  column: TableColumnInput | null
  metrics: MetricView[]
  takenNames: string[]
  onSubmit: (column: TableColumnInput) => void
}) {
  const [metricId, setMetricId] = useState(column?.metric_id ?? '')
  const [name, setName] = useState(column?.name ?? '')
  /** Until the person types a name, it follows the metric they pick. */
  const [nameTouched, setNameTouched] = useState(column !== null)
  const [attempted, setAttempted] = useState(false)

  const metric = metrics.find(item => item.id === metricId)
  const trimmed = name.trim()
  const nameError = identifierProblem(trimmed, 'column')
    ?? (takenNames.includes(trimmed) ? `This table already has a column named ${trimmed}.` : null)
  const metricError = metric ? null : 'Pick the metric this column shows.'

  function pickMetric(next: string) {
    setMetricId(next)
    const picked = metrics.find(item => item.id === next)
    if (!nameTouched && picked) setName(toIdentifier(picked.name))
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    setAttempted(true)
    if (nameError || metricError) return
    onSubmit({ name: trimmed, metric_id: metricId })
  }

  if (metrics.length === 0) {
    return (
      <>
        <p className="dialog-detail">
          There are no metrics to pick from yet. <Link to="/metrics/new">Create a metric</Link> first.
        </p>
        <div className="dialog-actions">
          <Dialog.Close asChild>
            <button type="button" className="ghost">Close</button>
          </Dialog.Close>
        </div>
      </>
    )
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className="field">
        <label htmlFor="column-metric">Metric</label>
        <select
          id="column-metric"
          className="field-select"
          value={metricId}
          aria-invalid={attempted && metricError ? true : undefined}
          onChange={event => pickMetric(event.target.value)}
        >
          <option value="" disabled>Choose a metric</option>
          {metrics.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <p className={attempted && metricError ? 'field-hint error' : 'field-hint'}>
          {attempted && metricError
            ? metricError
            : metric
              ? `${formatSystemTypes(metric.bindings.map(binding => binding.system_type))} · from ${metric.bindings.map(binding => binding.source_name).join(', ')}`
              : 'Each column shows one metric.'}
        </p>
      </div>
      <div className="field">
        <label htmlFor="column-name">Column name</label>
        <input
          id="column-name"
          className="formula-input"
          value={name}
          maxLength={63}
          placeholder="net_sales"
          spellCheck={false}
          autoComplete="off"
          aria-invalid={attempted && nameError ? true : undefined}
          onChange={event => {
            setName(event.target.value)
            setNameTouched(true)
          }}
        />
        <p className={attempted && nameError ? 'field-hint error' : 'field-hint'}>
          {attempted && nameError ? nameError : 'Lowercase letters, numbers and underscores.'}
        </p>
      </div>
      <div className="dialog-actions">
        <Dialog.Close asChild>
          <button type="button" className="ghost">Cancel</button>
        </Dialog.Close>
        <button type="submit">{column ? 'Update column' : 'Add column'}</button>
      </div>
    </form>
  )
}
