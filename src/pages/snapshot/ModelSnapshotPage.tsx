import { useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { snapshotService } from '../../api'
import type { ModelSnapshotCounts } from '../../api'
import { Alert } from '../../components/Alert'
import { EffectNote } from '../../components/EffectNote'
import { PageHeader } from '../../components/PageHeader'
import { errorMessage } from '../../utils/apiError'
import { useAsync } from '../../utils/useAsync'

interface PendingFile {
  name: string
  parsed: unknown
  counts: ModelSnapshotCounts
}

const COUNT_LABELS: { key: keyof ModelSnapshotCounts; label: string }[] = [
  { key: 'locations', label: 'Locations' },
  { key: 'sources', label: 'Sources' },
  { key: 'locationMappings', label: 'Location mappings' },
  { key: 'metrics', label: 'Metrics' },
  { key: 'tables', label: 'Tables' },
]

function Counts({ counts }: { counts: ModelSnapshotCounts }) {
  return (
    <dl className="snapshot-counts">
      {COUNT_LABELS.map(item => (
        <div key={item.key}>
          <dt>{item.label}</dt>
          <dd>{counts[item.key]}</dd>
        </div>
      ))}
    </dl>
  )
}

function fileName(): string {
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')
  return `cdm-model-${stamp}.json`
}

export function ModelSnapshotPage() {
  const current = useAsync(() => snapshotService.counts(), [])
  const inputRef = useRef<HTMLInputElement>(null)
  const [downloading, setDownloading] = useState(false)
  const [downloadError, setDownloadError] = useState<string | null>(null)
  const [pending, setPending] = useState<PendingFile | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [applying, setApplying] = useState(false)
  const [effects, setEffects] = useState<string[] | null>(null)

  async function download() {
    setDownloading(true)
    setDownloadError(null)
    try {
      const snapshot = await snapshotService.download()
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = fileName()
      link.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      setDownloadError(errorMessage(err))
    } finally {
      setDownloading(false)
    }
  }

  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    setPending(null)
    setFileError(null)
    setEffects(null)
    if (!file) return
    try {
      const parsed: unknown = JSON.parse(await file.text())
      setPending({ name: file.name, parsed, counts: snapshotService.inspect(parsed) })
    } catch (err) {
      setFileError(err instanceof SyntaxError ? `${file.name} is not valid JSON.` : errorMessage(err))
    }
  }

  async function apply() {
    if (!pending) return
    setApplying(true)
    setFileError(null)
    try {
      const result = await snapshotService.upload(pending.parsed)
      setEffects(result.effects)
      setPending(null)
      current.reload()
    } catch (err) {
      setFileError(errorMessage(err))
    } finally {
      setApplying(false)
    }
  }

  return (
    <main className="content">
      <PageHeader
        title="Model snapshot"
        subtitle="Save the session's model to a JSON file, or load one back to pick up where you left off."
      />
      <Alert tone="warning">
        This page is only here to make testing easier. It is not part of the product and would not ship to production.
        Uploaded files are trusted and only loosely checked, so a hand-edited file can leave the app in a broken state.
        Reload the page to start over from the scaffolding.
      </Alert>

      <div className="snapshot-grid">
        <section className="panel">
          <h2>Download</h2>
          <p>Saves everything in memory right now: locations, sources, location mappings, metrics and tables.</p>
          {current.data ? <Counts counts={current.data} /> : <p className="muted">Loading the current model…</p>}
          <div className="snapshot-actions">
            <button type="button" onClick={download} disabled={downloading || !current.data}>
              {downloading ? 'Preparing…' : 'Download JSON'}
            </button>
          </div>
          {downloadError ? <p className="error-text">{downloadError}</p> : null}
        </section>

        <section className="panel">
          <h2>Upload</h2>
          <p>Replaces the whole in-memory model with a file. Changes made in this session are lost.</p>
          <input
            ref={inputRef}
            type="file"
            accept="application/json,.json"
            className="visually-hidden"
            onChange={chooseFile}
          />
          {pending ? (
            <>
              <p className="snapshot-file">{pending.name}</p>
              <Counts counts={pending.counts} />
              <div className="snapshot-actions">
                <button type="button" className="danger-solid" onClick={apply} disabled={applying}>
                  {applying ? 'Replacing…' : 'Replace model'}
                </button>
                <button type="button" className="ghost" onClick={() => setPending(null)} disabled={applying}>
                  Cancel
                </button>
              </div>
            </>
          ) : (
            <div className="snapshot-actions">
              <button type="button" className="ghost" onClick={() => inputRef.current?.click()}>
                Choose JSON file
              </button>
            </div>
          )}
          {fileError ? <p className="error-text">{fileError}</p> : null}
          <EffectNote effects={effects} />
        </section>
      </div>
    </main>
  )
}
