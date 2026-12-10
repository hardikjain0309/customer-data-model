import { Link } from 'react-router-dom'
import { sourcesService } from '../../api'
import { Alert } from '../../components/Alert'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { ErrorIcon } from '../../components/ErrorIcon'
import { PageHeader } from '../../components/PageHeader'
import { SourceStatusPill } from '../../components/StatusPill'
import { formatSystemType } from '../../utils/format'
import { locationsUnmatched, sourcesWithUnmatched } from '../../utils/plural'
import { useAsync } from '../../utils/useAsync'

export function SourcesPage() {
  const sources = useAsync(() => sourcesService.list(), [])
  const unmatchedSourceCount = sources.data?.filter(source => source.unmatched_count > 0).length ?? 0

  return (
    <main className="content">
      <PageHeader
        title="Sources"
        subtitle="Connected systems. Coverage is days received. Matched is raw locations tied to a canonical location."
      />
      {unmatchedSourceCount > 0 ? (
        <Alert>
          {sourcesWithUnmatched(unmatchedSourceCount)}. Change them from each source's details page or the{' '}
          <Link to="/sources/raw-locations">Raw Location Matcher</Link>.
        </Alert>
      ) : null}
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
                <th scope="col">Matched</th>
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
                  <td>
                    <Link to={`/sources/${source.id}/coverage`} aria-label={`Daily coverage for ${source.name}`}>
                      {source.locations_covered} / {source.locations_total}
                    </Link>
                  </td>
                  <td>
                    <span className="cell-with-icon">
                      {source.matched_count} / {source.raw_location_count}
                      {source.unmatched_count > 0 ? (
                        <ErrorIcon tooltip={locationsUnmatched(source.unmatched_count)} />
                      ) : null}
                    </span>
                    {source.high_confidence_count > 0 ? (
                      <div className="subline">{source.high_confidence_count} ready at high confidence</div>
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
