import { Link } from 'react-router-dom'
import { metricsService } from '../../api'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { EmptyState } from '../../components/EmptyState'
import { PageHeader } from '../../components/PageHeader'
import { MetricStatusPill } from '../../components/StatusPill'
import { useAsync } from '../../utils/useAsync'

export function MetricsPage() {
  const metrics = useAsync(() => metricsService.list(), [])

  return (
    <main className="content">
      <PageHeader
        title="Metrics"
        subtitle="Business definitions. Each source that supplies a metric has its own formula, written with that source's columns."
      />
      {!metrics.data && metrics.status === 'error' ? <ErrorState message={metrics.error ?? 'Metrics could not be loaded.'} /> : null}
      {!metrics.data && metrics.status !== 'error' ? <LoadingState label="Loading metrics…" /> : null}
      {metrics.data && metrics.data.length === 0 ? (
        <EmptyState title="No metrics yet">
          Definitions will be seeded into the model. Until then, nothing here binds a source column to a number.
        </EmptyState>
      ) : null}
      {metrics.data && metrics.data.length > 0 ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Metric</th>
                <th scope="col">Status</th>
                <th scope="col">Sources</th>
                <th scope="col">Used by</th>
              </tr>
            </thead>
            <tbody>
              {metrics.data.map(metric => (
                <tr key={metric.id}>
                  <td>
                    <div className="primary-cell">
                      <Link to={`/metrics/${metric.id}`}>{metric.name}</Link>
                    </div>
                    <div className="subline">{metric.description}</div>
                  </td>
                  <td><MetricStatusPill status={metric.status} /></td>
                  <td>{metric.bindings.map(binding => binding.source_name).join(', ') || 'None'}</td>
                  <td>{metric.tables.map(table => table.name).join(', ') || 'None'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </main>
  )
}
