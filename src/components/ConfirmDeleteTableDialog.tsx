import * as AlertDialog from '@radix-ui/react-alert-dialog'
import { useState } from 'react'

/** Opened from a menu, so the caller owns `open`. */
export function ConfirmDeleteTableDialog({
  open,
  onOpenChange,
  tableName,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  tableName: string
  onConfirm: () => Promise<void>
}) {
  const [working, setWorking] = useState(false)

  async function confirm() {
    setWorking(true)
    try {
      await onConfirm()
    } finally {
      setWorking(false)
      onOpenChange(false)
    }
  }

  return (
    <AlertDialog.Root open={open} onOpenChange={next => !working && onOpenChange(next)}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="dialog-overlay" />
        <AlertDialog.Content className="dialog-content">
          <AlertDialog.Title className="dialog-title">Delete {tableName}?</AlertDialog.Title>
          <AlertDialog.Description className="dialog-lede">
            Please make sure this table is not referenced by any dashboards before deleting. This can lead to errors on
            such dashboards due to the table not being found.
          </AlertDialog.Description>
          <div className="dialog-actions">
            <AlertDialog.Cancel asChild>
              <button type="button" className="ghost" disabled={working}>Cancel</button>
            </AlertDialog.Cancel>
            <button type="button" className="danger-solid" disabled={working} onClick={confirm}>
              {working ? 'Deleting…' : 'Delete table'}
            </button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
