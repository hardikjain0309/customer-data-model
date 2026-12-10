import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { metricsService } from '../../api'
import type { MetricView } from '../../api'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { ConfirmBulkDeleteMetricsDialog } from '../../components/ConfirmBulkDeleteMetricsDialog'
import { ConfirmDeleteMetricDialog } from '../../components/ConfirmDeleteMetricDialog'
import { EffectNote } from '../../components/EffectNote'
import { EmptyState } from '../../components/EmptyState'
import { ErrorIcon } from '../../components/ErrorIcon'
import { PageHeader } from '../../components/PageHeader'
import { SourceStatusPill } from '../../components/StatusPill'
import { errorMessage } from '../../utils/apiError'
import { formatSystemTypes } from '../../utils/format'
import { useAsync } from '../../utils/useAsync'

type Filter = 'all' | 'unreferenced'

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'unreferenced', label: 'Not referenced' },
]

/** Effects handed over by the editor after a save, shown once. */
interface ArrivalState {
  effects?: string[]
}

export function MetricsPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const filter: Filter = searchParams.get('filter') === 'unreferenced' ? 'unreferenced' : 'all'
  const metrics = useAsync(() => metricsService.list(), [])
  const [effects, setEffects] = useState<string[] | null>(() => (location.state as ArrivalState | null)?.effects ?? null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [selection, setSelection] = useState<Set<string>>(() => new Set())

  useEffect(() => {
    if (location.state) navigate(`${location.pathname}${location.search}`, { replace: true, state: null })
  }, [location.state, location.pathname, location.search, navigate])

  useEffect(() => {
    const ids = new Set(metrics.data?.map(metric => metric.id) ?? [])
    setSelection(previous => new Set([...previous].filter(id => ids.has(id))))
  }, [metrics.data])

  const all = metrics.data ?? []
  const unreferencedCount = all.filter(metric => metric.tables.length === 0).length
  const counts: Record<Filter, number> = { all: all.length, unreferenced: unreferencedCount }
  const visible = filter === 'unreferenced' ? all.filter(metric => metric.tables.length === 0) : all
  const selectedVisible = visible.filter(metric => selection.has(metric.id))
  const allSelected = visible.length > 0 && selectedVisible.length === visible.length
  const selectedMetrics = all.filter(metric => selection.has(metric.id))

  function changeFilter(next: Filter) {
    setSelection(new Set())
    setSearchParams(next === 'all' ? {} : { filter: next }, { replace: true })
  }

  function toggle(metricId: string, checked: boolean) {
    setSelection(previous => {
      const next = new Set(previous)
      if (checked) next.add(metricId)
      else next.delete(metricId)
      return next
    })
  }

  function toggleAllVisible(checked: boolean) {
    setSelection(previous => {
      const next = new Set(previous)
      for (const metric of visible) {
        if (checked) next.add(metric.id)
        else next.delete(metric.id)
      }
      return next
    })
  }

  async function write(run: () => Promise<{ effects: string[] }>) {
    setBusy(true)
    setActionError(null)
    try {
      const result = await run()
      setEffects(result.effects)
      metrics.reload()
    } catch (err) {
      setEffects(null)
      setActionError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  function remove(metric: MetricView) {
    return write(() => metricsService.remove(metric.id))
  }

  function removeSelected() {
    return write(async () => {
      const result = await metricsService.removeMany(selectedMetrics.map(metric => metric.id))
      setSelection(new Set())
      return result
    })
  }

  const createButton = <Link className="button-link" to="/metrics/new">Create new metric</Link>
  const hasMetrics = all.length > 0

  return (
    <main className="content">
      <PageHeader
        title="Metrics"
        subtitle="Business definitions. Each source that supplies a metric has its own formula, written with that source's columns."
        actions={hasMetrics ? createButton : undefined}
      />
      <EffectNote effects={effects} />
      {actionError ? <ErrorState message={actionError} /> : null}
      {!metrics.data && metrics.status === 'error' ? <ErrorState message={metrics.error ?? 'Metrics could not be loaded.'} /> : null}
      {!metrics.data && metrics.status !== 'error' ? <LoadingState label="Loading metrics…" /> : null}
      {metrics.data && !hasMetrics ? (
        <EmptyState title="No metrics yet" action={createButton}>
          Definitions will be seeded into the model. Until then, nothing here binds a source column to a number.
        </EmptyState>
      ) : null}
      {metrics.data && hasMetrics ? (
        <>
          <div className="matcher-toolbar">
            <div className="segmented" role="group" aria-label="Filter metrics by table reference">
              {FILTERS.map(item => (
                <button
                  key={item.id}
                  type="button"
                  className={filter === item.id ? 'segment active' : 'segment'}
                  aria-pressed={filter === item.id}
                  onClick={() => changeFilter(item.id)}
                >
                  {item.label}
                  <span className="segment-count">{counts[item.id]}</span>
                </button>
              ))}
            </div>
          </div>

          {selection.size > 0 ? (
            <div className="bulk-bar" role="region" aria-label="Bulk actions">
              <span>
                <strong>{selection.size} selected</strong>
                {selectedMetrics.some(metric => metric.tables.length > 0) ? (
                  <span className="bulk-breakdown">
                    {selectedMetrics.filter(metric => metric.tables.length > 0).length} referenced by tables
                  </span>
                ) : null}
              </span>
              <span className="bulk-actions">
                <button type="button" className="ghost" disabled={busy} onClick={() => setSelection(new Set())}>
                  Clear
                </button>
                <ConfirmBulkDeleteMetricsDialog metrics={selectedMetrics} disabled={busy} onConfirm={removeSelected} />
              </span>
            </div>
          ) : null}

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col" className="check-cell">
                    <input
                      type="checkbox"
                      aria-label={filter === 'unreferenced' ? 'Select every metric not referenced by a table' : 'Select every metric'}
                      checked={allSelected}
                      ref={element => {
                        if (element) element.indeterminate = selectedVisible.length > 0 && !allSelected
                      }}
                      disabled={visible.length === 0 || busy}
                      onChange={event => toggleAllVisible(event.target.checked)}
                    />
                  </th>
                  <th scope="col">Name</th>
                  <th scope="col">Sources</th>
                  <th scope="col">System types</th>
                  <th scope="col">Source status</th>
                  <th scope="col">Table references</th>
                  <th scope="col"><span className="visually-hidden">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="empty-row">Every metric is referenced by at least one table.</td>
                  </tr>
                ) : null}
                {visible.map(metric => (
                  <tr key={metric.id} className={selection.has(metric.id) ? 'row-checked' : undefined}>
                    <td className="check-cell">
                      <input
                        type="checkbox"
                        aria-label={`Select ${metric.name}`}
                        checked={selection.has(metric.id)}
                        disabled={busy}
                        onChange={event => toggle(metric.id, event.target.checked)}
                      />
                    </td>
                    <td>
                      <div className="primary-cell">
                        <Link to={`/metrics/${metric.id}`}>{metric.name}</Link>
                      </div>
                      {metric.description ? <div className="subline">{metric.description}</div> : null}
                    </td>
                    <td>
                      {metric.bindings.map(binding => (
                        <div key={binding.source_id}>
                          <Link to={`/sources/${binding.source_id}`}>{binding.source_name}</Link>
                        </div>
                      ))}
                    </td>
                    <td>{formatSystemTypes(metric.bindings.map(binding => binding.system_type))}</td>
                    <td><AggregateSourceStatus metric={metric} /></td>
                    <td>
                      {metric.tables.length === 0 ? (
                        <span className="cell-with-icon error-inline">
                          Not referenced
                          <ErrorIcon tooltip="No table has a column for this metric" />
                        </span>
                      ) : metric.tables.map(table => (
                        <div key={table.id}>
                          <Link to={`/tables/${table.id}`}>{table.name}</Link>
                        </div>
                      ))}
                    </td>
                    <td className="row-actions">
                      <Link className="button-link ghost" to={`/metrics/${metric.id}/edit`} aria-label={`Edit ${metric.name}`}>
                        Edit
                      </Link>
                      <ConfirmDeleteMetricDialog
                        metricName={metric.name}
                        tables={metric.tables}
                        disabled={busy}
                        onConfirm={() => remove(metric)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </main>
  )
}

/** Stale if any source is stale: a metric is only as current as its stalest source. */
function AggregateSourceStatus({ metric }: { metric: MetricView }) {
  const stale = metric.bindings.filter(binding => binding.source_status === 'stale')
  if (stale.length === 0) return <SourceStatusPill status="fresh" />
  const total = metric.bindings.length
  const detail = total === 1
    ? stale[0].source_status_reason
    : stale.length === total
      ? `All ${total} sources are stale`
      : `${stale.length} ${stale.length === 1 ? 'source is' : 'sources are'} stale`
  return (
    <>
      <SourceStatusPill status="stale" />
      <div className="subline">{detail}</div>
    </>
  )
}
