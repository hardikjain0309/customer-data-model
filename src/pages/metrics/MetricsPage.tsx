import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { metricsService } from '../../api'
import type { MetricView } from '../../api'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { ConfirmDeleteMetricDialog } from '../../components/ConfirmDeleteMetricDialog'
import { EffectNote } from '../../components/EffectNote'
import { EmptyState } from '../../components/EmptyState'
import { PageHeader } from '../../components/PageHeader'
import { errorMessage } from '../../utils/apiError'
import { formatSystemTypes } from '../../utils/format'
import { useAsync } from '../../utils/useAsync'

/** Effects handed over by the editor after a save, shown once. */
interface ArrivalState {
  effects?: string[]
}

export function MetricsPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const metrics = useAsync(() => metricsService.list(), [])
  const [effects, setEffects] = useState<string[] | null>(() => (location.state as ArrivalState | null)?.effects ?? null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)

  useEffect(() => {
    if (location.state) navigate(location.pathname, { replace: true, state: null })
  }, [location.state, location.pathname, navigate])

  async function remove(metric: MetricView) {
    setDeleting(metric.id)
    setActionError(null)
    try {
      const result = await metricsService.remove(metric.id)
      setEffects(result.effects)
      metrics.reload()
    } catch (err) {
      setEffects(null)
      setActionError(errorMessage(err))
    } finally {
      setDeleting(null)
    }
  }

  const createButton = <Link className="button-link" to="/metrics/new">Create new metric</Link>
  const hasMetrics = Boolean(metrics.data && metrics.data.length > 0)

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
      {metrics.data && metrics.data.length === 0 ? (
        <EmptyState title="No metrics yet" action={createButton}>
          Definitions will be seeded into the model. Until then, nothing here binds a source column to a number.
        </EmptyState>
      ) : null}
      {metrics.data && hasMetrics ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Sources</th>
                <th scope="col">System type</th>
                <th scope="col"><span className="visually-hidden">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {metrics.data.map(metric => (
                <tr key={metric.id}>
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
                  <td className="row-actions">
                    <Link className="button-link ghost" to={`/metrics/${metric.id}/edit`} aria-label={`Edit ${metric.name}`}>
                      Edit
                    </Link>
                    <ConfirmDeleteMetricDialog
                      metricName={metric.name}
                      tables={metric.tables}
                      disabled={deleting !== null}
                      onConfirm={() => remove(metric)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </main>
  )
}
