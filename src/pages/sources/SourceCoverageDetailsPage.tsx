import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { sourcesService } from '../../api'
import type { CoverageRowView } from '../../api'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { ErrorIcon } from '../../components/ErrorIcon'
import { PageHeader } from '../../components/PageHeader'
import { SourceStatusPill } from '../../components/StatusPill'
import { formatDateTime, formatShortDate } from '../../utils/format'
import { useAsync } from '../../utils/useAsync'

type Filter = 'all' | 'gaps'

const STATUS_LABEL = { received: 'Received', partial: 'Partial', missing: 'Missing' } as const

function notReceived(row: CoverageRowView): number {
  return row.partial + row.missing
}

/** One line per day, so the tooltip reads as a list. */
function gapTooltip(row: CoverageRowView): string {
  const lines = row.days
    .filter(day => day.status !== 'received')
    .map(day => `${formatShortDate(day.date)}: ${day.status === 'partial' ? 'partial' : 'not received'}`)
  return [`Not received on ${lines.length} ${lines.length === 1 ? 'day' : 'days'}`, ...lines].join('\n')
}

export function SourceCoverageDetailsPage() {
  const { sourceId } = useParams()
  const coverage = useAsync(() => {
    if (!sourceId) return Promise.reject(new Error('Missing source.'))
    return sourcesService.coverage(sourceId)
  }, [sourceId])
  const [filter, setFilter] = useState<Filter>('all')

  const backTo = sourceId ? `/sources/${sourceId}` : '/sources'
  if (!coverage.data && coverage.status === 'error') {
    return (
      <main className="content">
        <Link className="back-link" to="/sources">Sources</Link>
        <ErrorState message={coverage.error ?? 'That source does not exist.'} />
      </main>
    )
  }
  if (!coverage.data) {
    return (
      <main className="content">
        <LoadingState label="Loading coverage…" />
      </main>
    )
  }

  const data = coverage.data
  const withGaps = data.rows.filter(row => notReceived(row) > 0)
  const visible = filter === 'gaps' ? withGaps : data.rows
  const missingDays = data.rows.reduce((sum, row) => sum + row.missing, 0)
  const partialDays = data.rows.reduce((sum, row) => sum + row.partial, 0)
  const first = data.window[0]
  const last = data.window[data.window.length - 1]

  return (
    <main className="content">
      <Link className="back-link" to={backTo}>{data.source_name}</Link>
      <PageHeader
        title={`${data.source_name} coverage`}
        subtitle={first && last
          ? `Which days ${data.source_name} sent data for each location, ${formatShortDate(first)} to ${formatShortDate(last)}.`
          : `Which days ${data.source_name} sent data for each location.`}
      />

      <dl className="facts">
        <div>
          <dt>Status</dt>
          <dd>
            <SourceStatusPill status={data.status} />
            <span className="subline">Last sync {formatDateTime(data.last_sync_at)}</span>
          </dd>
        </div>
        <div>
          <dt>Locations with gaps</dt>
          <dd>
            {withGaps.length} of {data.rows.length}
            <span className="subline">{withGaps.length === 0 ? 'Every reported location is complete' : 'Missed or partial on at least one day'}</span>
          </dd>
        </div>
        <div>
          <dt>Location-days not received</dt>
          <dd>
            {missingDays + partialDays}
            <span className="subline">{missingDays} missing · {partialDays} partial</span>
          </dd>
        </div>
        <div>
          <dt>Not reported at all</dt>
          <dd>
            {data.unreported.length} {data.unreported.length === 1 ? 'location' : 'locations'}
            <span className="subline">{data.unreported.length === 0 ? 'Every location appears' : 'Listed below the table'}</span>
          </dd>
        </div>
      </dl>

      <section>
        <div className="matcher-toolbar">
          <div className="segmented" role="group" aria-label="Filter locations by coverage">
            {([
              { id: 'all', label: 'All locations', count: data.rows.length },
              { id: 'gaps', label: 'Some days not received', count: withGaps.length },
            ] as const).map(item => (
              <button
                key={item.id}
                type="button"
                className={filter === item.id ? 'segment active' : 'segment'}
                aria-pressed={filter === item.id}
                onClick={() => setFilter(item.id)}
              >
                {item.label}
                <span className="segment-count">{item.count}</span>
              </button>
            ))}
          </div>
          <ul className="graph-legend" aria-label="Legend">
            <li><span className="coverage-cell received" />Received</li>
            <li><span className="coverage-cell partial" />Partial</li>
            <li><span className="coverage-cell missing" />Not received</li>
          </ul>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Location</th>
                <th scope="col">Last {data.window.length} days</th>
                <th scope="col" className="num">Days received</th>
                <th scope="col" className="num">Days not received</th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={4} className="empty-row">Every location was received on every day in the window.</td>
                </tr>
              ) : null}
              {visible.map(row => (
                <tr key={row.location_id}>
                  <td>
                    <div className="primary-cell">
                      {row.location_name}
                      {row.is_active ? null : <span className="combo-closed">Closed</span>}
                    </div>
                    <div className="subline">{row.city}, {row.state}</div>
                  </td>
                  <td>
                    <ol className="coverage-strip" aria-label={`${row.received} of ${row.days.length} days received`}>
                      {row.days.map(day => (
                        <li
                          key={day.date}
                          className={`coverage-cell ${day.status}`}
                          title={`${formatShortDate(day.date)}: ${STATUS_LABEL[day.status]}`}
                        />
                      ))}
                    </ol>
                  </td>
                  <td className="num">{row.received}</td>
                  <td className="num">
                    <span className="cell-with-icon">
                      {notReceived(row)}
                      {notReceived(row) > 0 ? <ErrorIcon tone="warning" multiline tooltip={gapTooltip(row)} /> : null}
                    </span>
                    {row.partial > 0 ? <div className="subline">{row.partial} partial</div> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {data.unreported.length > 0 ? (
        <section className="panel">
          <h2>Not reported by {data.source_name}</h2>
          <p>
            {data.source_name} sends nothing for these locations. That may be expected if they do not use it.
          </p>
          <ul className="chips coverage-unreported">
            {data.unreported.map(location => <li key={location.id}>{location.name}</li>)}
          </ul>
        </section>
      ) : null}
    </main>
  )
}
