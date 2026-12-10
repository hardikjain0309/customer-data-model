import { Link } from 'react-router-dom'
import { sourcesService } from '../../api'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { PageHeader } from '../../components/PageHeader'
import { SourceStatusPill } from '../../components/StatusPill'
import { formatSystemType } from '../../utils/format'
import { useAsync } from '../../utils/useAsync'

export function SourcesPage() {
  const sources = useAsync(() => sourcesService.list(), [])

  return (
    <main className="content">
      <PageHeader
        title="Sources"
        subtitle="Connected systems. Coverage is days received. Mapped is raw locations tied to a canonical location."
      />
      {!sources.data && sources.status === 'error' ? <ErrorState message={sources.error ?? 'Sources could not be loaded.'} /> : null}
      {!sources.data && sources.status !== 'error' ? <LoadingState label="Loading sources…" /> : null}
      {sources.data ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Source</th>
                <th scope="col">Status</th>
                <th scope="col">Coverage</th>
                <th scope="col">Mapped</th>
                <th scope="col">Metrics</th>
              </tr>
            </thead>
            <tbody>
              {sources.data.map(source => (
                <tr key={source.id}>
                  <td>
                    <div className="primary-cell">
                      <Link to={`/sources/${source.id}`}>{source.name}</Link>
                    </div>
                    <div className="subline">{formatSystemType(source.system_type)}</div>
                  </td>
                  <td>
                    <SourceStatusPill status={source.status} />
                    <div className="subline">{source.status_reason}</div>
                  </td>
                  <td>{source.locations_covered} / {source.locations_total}</td>
                  <td>
                    {source.matched_count} / {source.raw_location_count}
                    {source.suggested_count > 0 ? (
                      <div className="subline">{source.suggested_count} suggested</div>
                    ) : null}
                  </td>
                  <td>{source.metric_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </main>
  )
}
