import type { ReactNode } from 'react'
import { ErrorIcon } from './ErrorIcon'

/** `error` is for data that is wrong or missing now; `warning` is for things that will be if left alone. */
export function Alert({ tone = 'error', children }: { tone?: 'error' | 'warning'; children: ReactNode }) {
  return (
    <div className={`alert alert-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <ErrorIcon />
      <p>{children}</p>
    </div>
  )
}
