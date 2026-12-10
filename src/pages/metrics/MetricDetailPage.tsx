import { Link, useParams } from 'react-router-dom'
import { metricsService } from '../../api'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { PageHeader } from '../../components/PageHeader'
import { MetricStatusPill, SourceStatusPill } from '../../components/StatusPill'
import { formatDateTime } from '../../utils/format'
import { useAsync } from '../../utils/useAsync'

export function MetricDetailPage() {
  const { metricId } = useParams()
  const metric = useAsync(() => {
    if (!metricId) return Promise.reject(new Error('Missing metric.'))
    return metricsService.get(metricId)
  }, [metricId])

  if (!metric.data && metric.status === 'error') {
    return (
      <main className="content">
        <Link className="back-link" to="/metrics">Metrics</Link>
        <ErrorState message={metric.error ?? 'That metric does not exist.'} />
      </main>
    )
  }
  if (!metric.data) {
    return (
      <main className="content">
        <LoadingState label="Loading metric…" />
      </main>
    )
  }

  const detail = metric.data

  return (
    <main className="content">
      <Link className="back-link" to="/metrics">Metrics</Link>
      <PageHeader
        title={detail.name}
        subtitle={detail.description}
        actions={<Link className="button-link" to={`/metrics/${detail.id}/edit`}>Edit</Link>}
      />
      <p><MetricStatusPill status={detail.status} /></p>

      <section>
        <h2>Formulas</h2>
        {detail.bindings.length === 0 ? <p>This metric does not bind to a source yet.</p> : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Source</th>
                  <th scope="col">Source status</th>
                  <th scope="col">Formula</th>
                </tr>
              </thead>
              <tbody>
                {detail.bindings.map(binding => (
                  <tr key={binding.source_id}>
                    <td><Link to={`/sources/${binding.source_id}`}>{binding.source_name}</Link></td>
                    <td>
                      <SourceStatusPill status={binding.source_status} />
                      <div className="subline">{binding.source_status_reason}</div>
                    </td>
                    <td><code className="formula">{binding.formula}</code></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel">
        <h2>Used by</h2>
        {detail.tables.length === 0 ? <p>No tables use this metric yet.</p> : (
          <ul className="ref-list">
            {detail.tables.map(table => (
              <li key={table.id}><Link to={`/tables/${table.id}`}>{table.name}</Link></li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel">
        <h2>Versions</h2>
        {detail.versions.length === 0 ? <p>No version history yet.</p> : (
          <ol className="versions">
            {detail.versions.map(version => (
              <li key={version.version}>
                <strong>v{version.version}</strong>
                <span className="subline">{formatDateTime(version.changed_at)}</span>
                <p>{version.note}</p>
              </li>
            ))}
          </ol>
        )}
      </section>
    </main>
  )
}
