import { Fragment, useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { locationsService, sourcesService } from '../../api'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { ErrorIcon } from '../../components/ErrorIcon'
import { PageHeader } from '../../components/PageHeader'
import { SourceStatusPill } from '../../components/StatusPill'
import { formatCadence, formatDateTime, formatMoney, formatSystemType } from '../../utils/format'
import { useAsync } from '../../utils/useAsync'
import { RawLocationsMatcher } from './RawLocationsMatcher'

export function SourceDetailPage() {
  const { sourceId } = useParams()
  const source = useAsync(() => {
    if (!sourceId) return Promise.reject(new Error('Missing source.'))
    return sourcesService.get(sourceId)
  }, [sourceId])
  const locations = useAsync(() => locationsService.options(), [])
  const matcherRows = useMemo(() => {
    const data = source.data
    return data ? data.raw_locations.map(row => ({ ...row, source_id: data.id, source_name: data.name })) : []
  }, [source.data])
  const matcherSources = useMemo(
    () => (source.data
      ? [{ id: source.data.id, name: source.data.name, metrics: source.data.metrics, tables: source.data.tables }]
      : []),
    [source.data],
  )

  if (!source.data && source.status === 'error') {
    return (
      <main className="content">
        <Link className="back-link" to="/sources">Sources</Link>
        <ErrorState message={source.error ?? 'That source does not exist.'} />
      </main>
    )
  }
  if (!locations.data && locations.status === 'error') {
    return (
      <main className="content">
        <ErrorState message={locations.error ?? 'Locations could not be loaded.'} />
      </main>
    )
  }
  if (!source.data || !locations.data) {
    return (
      <main className="content">
        <LoadingState label="Loading source…" />
      </main>
    )
  }

  const detail = source.data
  const withoutSuggestion = detail.unmatched_count - detail.suggested_count

  return (
    <main className="content">
      <Link className="back-link" to="/sources">Sources</Link>
      <PageHeader title={detail.name} subtitle={detail.description} />
      <dl className="facts">
        <div>
          <dt>Type</dt>
          <dd>{formatSystemType(detail.system_type)}</dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd>
            <SourceStatusPill status={detail.status} />
            <span className="subline">{detail.status_reason}</span>
          </dd>
        </div>
        <div className={detail.locations_with_gaps > 0 ? 'fact-warning' : undefined}>
          <dt>Coverage</dt>
          <dd>
            {detail.locations_covered} / {detail.locations_total} locations
            {detail.locations_with_gaps > 0 ? (
              <span className="fact-flag">
                <ErrorIcon tone="warning" />
                {detail.locations_with_gaps} {detail.locations_with_gaps === 1 ? 'location has' : 'locations have'} gaps
              </span>
            ) : (
              <span className="subline">No gaps in the last 14 days</span>
            )}
            <Link className="button-link ghost fact-action" to={`/sources/${detail.id}/coverage`}>
              View daily coverage →
            </Link>
          </dd>
        </div>
        <div>
          <dt>Matched</dt>
          <dd>
            {detail.matched_count} of {detail.raw_location_count} raw locations
            {detail.unmatched_count > 0 ? (
              <span className="subline">
                {detail.suggested_count} unmatched with a suggestion · {withoutSuggestion} with none
              </span>
            ) : null}
          </dd>
        </div>
        <div>
          <dt>Sync</dt>
          <dd>{formatCadence(detail.expected_cadence)} · {formatDateTime(detail.last_sync_at)}</dd>
        </div>
        <div>
          <dt>Unmatched sales, last 30 days</dt>
          <dd>{formatMoney(detail.unmatched_sales)}</dd>
        </div>
      </dl>

      <section className="panel">
        <h2>Columns</h2>
        <ul className="chips">
          {detail.columns_available.map(column => (
            <li key={column}><code>{column}</code></li>
          ))}
        </ul>
      </section>

      <section className="panel">
        <h2>Referred by metrics</h2>
        {detail.metrics.length === 0 ? <p>No metrics bind to this source yet.</p> : (
          <ul className="ref-list">
            {detail.metrics.map(metric => (
              <li key={metric.id}><Link to={`/metrics/${metric.id}`}>{metric.name}</Link></li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel">
        <h2>Referred by tables</h2>
        {detail.tables.length === 0 ? (
          <p>
            {detail.metrics.length === 0
              ? 'No tables yet. A table refers to this source through a metric that binds to it.'
              : 'No table uses the metrics above yet.'}
          </p>
        ) : (
          <ul className="ref-list">
            {detail.tables.map(table => (
              <li key={table.id}>
                <Link to={`/tables/${table.id}`}>{table.name}</Link>
                <span className="subline">
                  Through{' '}
                  {table.metrics.map((metric, index) => (
                    <Fragment key={metric.id}>
                      {index > 0 ? ', ' : null}
                      <Link to={`/metrics/${metric.id}`}>{metric.name}</Link>
                    </Fragment>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <RawLocationsMatcher
        key={detail.id}
        rows={matcherRows}
        sources={matcherSources}
        locations={locations.data}
        onChanged={source.reload}
      />
    </main>
  )
}
