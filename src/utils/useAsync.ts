import { useEffect, useState } from 'react'

export interface AsyncState<T> {
  status: 'loading' | 'refreshing' | 'ready' | 'error'
  error: string | null
  data: T | null
  reload: () => void
}

/**
 * Runs an API call when deps change.
 * `fn` is read on each run; it is not a dependency, so callers can pass an inline function.
 */
export function useAsync<T>(fn: () => Promise<T>, deps: readonly unknown[]): AsyncState<T> {
  const [tick, setTick] = useState(0)
  const [state, setState] = useState<Omit<AsyncState<T>, 'reload'>>({
    status: 'loading',
    error: null,
    data: null,
  })

  useEffect(() => {
    let cancelled = false
    setState(current => ({
      status: current.data ? 'refreshing' : 'loading',
      error: null,
      data: current.data,
    }))
    fn()
      .then(data => {
        if (!cancelled) setState({ status: 'ready', error: null, data })
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setState(current => ({
          status: 'error',
          error: err instanceof Error ? err.message : 'Something went wrong.',
          data: current.data,
        }))
      })
    return () => {
      cancelled = true
    }
  }, [...deps, tick])

  return {
    ...state,
    reload: () => setTick(value => value + 1),
  }
}
