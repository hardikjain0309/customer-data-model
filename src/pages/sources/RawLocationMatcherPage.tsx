import { Link } from 'react-router-dom'
import { locationsService, mappingsService } from '../../api'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { PageHeader } from '../../components/PageHeader'
import { formatMoney } from '../../utils/format'
import { useAsync } from '../../utils/useAsync'
import { RawLocationsMatcher } from './RawLocationsMatcher'

/** Mounted under both Locations and Sources, so it reads as a sub-page of whichever section opened it. */
export function RawLocationMatcherPage({ parent }: { parent: 'locations' | 'sources' }) {
  const overview = useAsync(() => mappingsService.overview(), [])
  const locations = useAsync(() => locationsService.options(), [])

  const error = (!overview.data && overview.status === 'error' ? overview.error : null)
    ?? (!locations.data && locations.status === 'error' ? locations.error : null)

  const rows = overview.data?.rows ?? []
  const unmatched = rows.filter(row => row.status !== 'matched')
  const unmatchedSources = new Set(unmatched.map(row => row.source_id)).size
  const unmatchedSales = unmatched.reduce((sum, row) => sum + row.last_30d_sales, 0)

  return (
    <main className="content">
      {parent === 'locations'
        ? <Link className="back-link" to="/locations">Locations</Link>
        : <Link className="back-link" to="/sources">Sources</Link>}
      <PageHeader
        title="Raw Location Matcher"
        subtitle="Every source's raw locations in one place. Pick the location each one belongs to and match many at once, across sources."
      />
      {error ? <ErrorState message={error} /> : null}
      {!error && (!overview.data || !locations.data) ? <LoadingState label="Loading raw locations…" /> : null}
      {overview.data && locations.data ? (
        <>
          <dl className="facts">
            <div>
              <dt>Unmatched</dt>
              <dd>
                {unmatched.length} of {rows.length} raw locations
                <span className="subline">
                  {unmatched.length === 0 ? 'Every raw location is matched.' : `Across ${unmatchedSources} of ${overview.data.sources.length} sources`}
                </span>
              </dd>
            </div>
            <div>
              <dt>Unmatched sales, last 30 days</dt>
              <dd>
                {formatMoney(unmatchedSales)}
                <span className="subline">Not counted toward any location</span>
              </dd>
            </div>
          </dl>
          <RawLocationsMatcher
            rows={overview.data.rows}
            sources={overview.data.sources}
            locations={locations.data}
            showSource
            onChanged={overview.reload}
          />
        </>
      ) : null}
    </main>
  )
}
