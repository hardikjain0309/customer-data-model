import type { SetupProgress } from '../api'

export function SetupScreen({
  progress,
  error,
  onRetry,
}: {
  progress: SetupProgress
  error: string | null
  onRetry: () => void
}) {
  return (
    <main className="setup">
      <p className="setup-kicker">Harbor &amp; Vine Kitchen</p>
      {error ? (
        <>
          <h1>Setup stopped</h1>
          <p className="error-text" role="alert">{error}</p>
          <button type="button" onClick={onRetry}>Try again</button>
        </>
      ) : (
        <>
          <h1>Please wait while we setup your account...</h1>
          <div
            className="progress-track"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress.percent}
            aria-label="Account setup"
          >
            <div className="progress-fill" style={{ width: `${progress.percent}%` }} />
          </div>
          <p className="setup-detail">{progress.detail}</p>
        </>
      )}
    </main>
  )
}
