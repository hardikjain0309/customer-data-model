import * as AlertDialog from '@radix-ui/react-alert-dialog'
import { useState } from 'react'
import type { NamedRef } from '../api/types'
import { formatMoney } from '../utils/format'

export function ConfirmUnmatchDialog({
  rawName,
  locationName,
  sourceName,
  sales,
  metrics,
  tables,
  disabled,
  onConfirm,
}: {
  rawName: string
  locationName: string
  sourceName: string
  sales: number
  metrics: NamedRef[]
  tables: NamedRef[]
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
        <button type="button" className="ghost danger" disabled={disabled}>Unmatch</button>
      </AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="dialog-overlay" />
        <AlertDialog.Content className="dialog-content">
          <AlertDialog.Title className="dialog-title">
            Unmatch {rawName} from {locationName}?
          </AlertDialog.Title>
          <AlertDialog.Description className="dialog-lede">
            Any data for this location will be removed from metrics and tables referencing {sourceName}.
            {' '}{formatMoney(sales)} in last-30-day sales will stop counting toward {locationName}.
          </AlertDialog.Description>
          {metrics.length === 0 && tables.length === 0 ? (
            <p className="dialog-detail">No metrics or tables reference {sourceName} yet.</p>
          ) : (
            <dl className="dialog-refs">
              {metrics.length > 0 ? (
                <div>
                  <dt>Metrics</dt>
                  <dd>{metrics.map(metric => metric.name).join(', ')}</dd>
                </div>
              ) : null}
              {tables.length > 0 ? (
                <div>
                  <dt>Tables</dt>
                  <dd>{tables.map(table => table.name).join(', ')}</dd>
                </div>
              ) : null}
            </dl>
          )}
          <div className="dialog-actions">
            <AlertDialog.Cancel asChild>
              <button type="button" className="ghost" disabled={working}>Cancel</button>
            </AlertDialog.Cancel>
            <button type="button" className="danger-solid" disabled={working} onClick={confirm}>
              {working ? 'Unmatching…' : 'Unmatch'}
            </button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
