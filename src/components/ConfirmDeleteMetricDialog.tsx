import * as AlertDialog from '@radix-ui/react-alert-dialog'
import { Fragment, useState } from 'react'
import type { MetricTableRef } from '../api/types'

export function ConfirmDeleteMetricDialog({
  metricName,
  tables,
  disabled,
  onConfirm,
}: {
  metricName: string
  tables: MetricTableRef[]
  disabled?: boolean
  onConfirm: () => Promise<void>
}) {
  const [open, setOpen] = useState(false)
  const [working, setWorking] = useState(false)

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
        <button type="button" className="ghost danger" disabled={disabled} aria-label={`Delete ${metricName}`}>
          Delete
        </button>
      </AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="dialog-overlay" />
        <AlertDialog.Content className="dialog-content">
          <AlertDialog.Title className="dialog-title">Delete {metricName}?</AlertDialog.Title>
          <AlertDialog.Description className="dialog-lede">
            {tables.length === 0
              ? 'No table references this metric, so nothing downstream changes. Its version history is deleted with it.'
              : `Any tables referencing this metric will lose the corresponding column. SQL that selects ${tables.length === 1 ? 'it' : 'them'} will stop working.`}
          </AlertDialog.Description>
          {tables.length > 0 ? (
            <dl className="dialog-refs">
              {tables.map(table => (
                <div key={table.id}>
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
          ) : null}
          <div className="dialog-actions">
            <AlertDialog.Cancel asChild>
              <button type="button" className="ghost" disabled={working}>Cancel</button>
            </AlertDialog.Cancel>
            <button type="button" className="danger-solid" disabled={working} onClick={confirm}>
              {working ? 'Deleting…' : tables.length > 0 ? `Delete and remove ${tables.length === 1 ? 'column' : 'columns'}` : 'Delete'}
            </button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
