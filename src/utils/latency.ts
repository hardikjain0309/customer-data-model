const MIN_LATENCY_MS = 200
const MAX_LATENCY_MS = 500

/** Holds a result long enough that loading states are real. */
export function withLatency<T>(work: () => T | Promise<T>): Promise<T> {
  const delay = MIN_LATENCY_MS + Math.floor(Math.random() * (MAX_LATENCY_MS - MIN_LATENCY_MS + 1))
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      Promise.resolve()
        .then(work)
        .then(resolve, reject)
    }, delay)
  })
}
