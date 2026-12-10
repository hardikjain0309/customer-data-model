import type { ReactNode } from 'react'
import { ErrorIcon } from './ErrorIcon'

export function Alert({ children }: { children: ReactNode }) {
  return (
    <div className="alert alert-error" role="alert">
      <ErrorIcon />
      <p>{children}</p>
    </div>
  )
}
