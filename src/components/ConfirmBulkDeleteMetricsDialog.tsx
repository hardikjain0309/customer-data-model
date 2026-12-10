import * as AlertDialog from '@radix-ui/react-alert-dialog'
import { Fragment, useState } from 'react'
import type { MetricView } from '../api/types'

export function ConfirmBulkDeleteMetricsDialog({
  metrics,
  disabled,
  onConfirm,
}: {
  metrics: MetricView[]
  disabled?: boolean
  onConfirm: () => Promise<void>
}) {
  const [open, setOpen] = useState(false)
  const [working, setWorking] = useState(false)

  /** Columns each table would lose, across every selected metric. */
  const losses = new Map<string, { name: string; columns: string[] }>()
  for (const metric of metrics) {
    for (const table of metric.tables) {
      const entry = losses.get(table.id) ?? { name: table.name, columns: [] }
      entry.columns.push(...table.columns)
      losses.set(table.id, entry)
    }
  }
  const referenced = metrics.filter(metric => metric.tables.length > 0).length
  const count = metrics.length
  const noun = count === 1 ? 'metric' : 'metrics'

  async function confirm() {
    setWorking(true)
    try {
      await onConfirm()
    } finally {
      setWorking(false)
      setOpen(false)
    }
  }

  return (
    <AlertDialog.Root open={open} onOpenChange={next => !working && setOpen(next)}>
      <AlertDialog.Trigger asChild>
        <button type="button" className="danger-solid" disabled={disabled || count === 0}>
          Delete {count}
        </button>
      </AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="dialog-overlay" />
        <AlertDialog.Content className="dialog-content">
          <AlertDialog.Title className="dialog-title">Delete {count} {noun}?</AlertDialog.Title>
          <AlertDialog.Description className="dialog-lede">
            {losses.size === 0
              ? `None of these ${noun} is referenced by a table, so nothing downstream changes. Their version history is deleted with them.`
              : `${referenced} of these ${noun} ${referenced === 1 ? 'is' : 'are'} referenced by tables. Those tables will lose the corresponding columns, and SQL that selects them will stop working.`}
          </AlertDialog.Description>
          <dl className="dialog-refs">
            <div>
              <dt>{count === 1 ? 'Metric' : 'Metrics'}</dt>
              <dd>{metrics.map(metric => metric.name).join(', ')}</dd>
            </div>
            {[...losses.entries()].map(([id, table]) => (
              <div key={id}>
                <dt>{table.name}</dt>
                <dd>
                  Loses{' '}
                  {table.columns.map((column, index) => (
                    <Fragment key={column}>
                      {index > 0 ? ', ' : null}
                      <code>{column}</code>
                    </Fragment>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
          <div className="dialog-actions">
            <AlertDialog.Cancel asChild>
              <button type="button" className="ghost" disabled={working}>Cancel</button>
            </AlertDialog.Cancel>
            <button type="button" className="danger-solid" disabled={working} onClick={confirm}>
              {working ? 'Deleting…' : `Delete ${count} ${noun}`}
            </button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
