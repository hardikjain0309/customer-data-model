import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { locationsService, mappingsService, sourcesService } from '../../api'
import type { LocationOption, RawLocationView } from '../../api'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { EffectNote } from '../../components/EffectNote'
import { PageHeader } from '../../components/PageHeader'
import { MappingStatusPill, SourceStatusPill } from '../../components/StatusPill'
import { errorMessage } from '../../utils/apiError'
import { formatCadence, formatDateTime, formatMoney, formatSystemType } from '../../utils/format'
import { useAsync } from '../../utils/useAsync'

export function SourceDetailPage() {
  const { sourceId } = useParams()
  const source = useAsync(() => {
    if (!sourceId) return Promise.reject(new Error('Missing source.'))
    return sourcesService.get(sourceId)
  }, [sourceId])
  const locations = useAsync(() => locationsService.options(), [])
  const [effects, setEffects] = useState<string[] | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [pendingId, setPendingId] = useState<string | null>(null)

  async function onAssign(externalId: string, locationId: string) {
    if (!sourceId) return
    setPendingId(externalId)
    setActionError(null)
    try {
      const result = await mappingsService.assign({
        source_id: sourceId,
        external_id: externalId,
        location_id: locationId,
      })
      setEffects(result.effects)
      source.reload()
    } catch (err) {
      setEffects(null)
      setActionError(errorMessage(err))
    } finally {
      setPendingId(null)
    }
  }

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

  return (
    <main className="content">
      <Link className="back-link" to="/sources">Sources</Link>
      <PageHeader title={detail.name} subtitle={detail.description} />
      <EffectNote effects={effects} />
      {actionError ? <ErrorState message={actionError} /> : null}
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
        <div>
          <dt>Coverage</dt>
          <dd>{detail.locations_covered} / {detail.locations_total} locations</dd>
        </div>
        <div>
          <dt>Matched</dt>
          <dd>
            {detail.matched_count} matched
            {detail.suggested_count > 0 ? ` · ${detail.suggested_count} suggested` : ''}
            {` · ${detail.unmatched_count} unmatched`}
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
        <h2>Used by</h2>
        {detail.metrics.length === 0 ? <p>No metrics bind to this source yet.</p> : (
          <ul className="ref-list">
            {detail.metrics.map(metric => (
              <li key={metric.id}><Link to={`/metrics/${metric.id}`}>{metric.name}</Link></li>
            ))}
          </ul>
        )}
        {detail.tables.length === 0 ? <p>No tables are fed by this source yet.</p> : (
          <ul className="ref-list">
            {detail.tables.map(table => (
              <li key={table.id}><Link to={`/tables/${table.id}`}>{table.name}</Link></li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2>Raw locations</h2>
        <p className="lede">Match each raw location to a canonical location. Remove a match from Locations.</p>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Raw location</th>
                <th scope="col">Sales, last 30 days</th>
                <th scope="col">Match</th>
                <th scope="col">Match to</th>
              </tr>
            </thead>
            <tbody>
              {detail.raw_locations.map(row => (
                <RawLocationMapper
                  key={row.external_id}
                  row={row}
                  locations={locations.data ?? []}
                  pending={pendingId === row.external_id}
                  onAssign={locationId => onAssign(row.external_id, locationId)}
                />
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  )
}

function RawLocationMapper({
  row,
  locations,
  pending,
  onAssign,
}: {
  row: RawLocationView
  locations: LocationOption[]
  pending: boolean
  onAssign: (locationId: string) => void
}) {
  const currentId = row.mapping?.status === 'unmatched' ? '' : (row.mapping?.location_id ?? '')
  const [selected, setSelected] = useState(currentId)

  useEffect(() => {
    setSelected(currentId)
  }, [currentId])

  const alreadyMatched = row.mapping?.status === 'matched' && selected === row.mapping.location_id
  const label = pending
    ? 'Saving…'
    : row.mapping?.status === 'suggested' && selected === row.mapping.location_id
      ? 'Confirm'
      : row.mapping?.location_id
        ? 'Update'
        : 'Match'

  return (
    <tr>
      <td>
        <div className="primary-cell">{row.name}</div>
        <div className="subline">{row.external_id}</div>
        {row.address ? <div className="subline">{row.address}</div> : null}
      </td>
      <td className="num">{formatMoney(row.last_30d_sales)}</td>
      <td>
        <MappingStatusPill status={row.mapping?.status ?? 'unmatched'} confidence={row.mapping?.confidence} />
        {row.mapping?.location_name ? <div className="subline">{row.mapping.location_name}</div> : null}
      </td>
      <td>
        <form
          className="map-form"
          onSubmit={event => {
            event.preventDefault()
            if (!selected || alreadyMatched) return
            onAssign(selected)
          }}
        >
          <select
            value={selected}
            aria-label={`Match ${row.name}`}
            disabled={pending}
            onChange={event => setSelected(event.target.value)}
          >
            <option value="">Select a location</option>
            {locations.map(location => (
              <option key={location.id} value={location.id}>
                {location.name} — {location.city}{location.is_active ? '' : ' (closed)'}
              </option>
            ))}
          </select>
          <button type="submit" disabled={pending || !selected || alreadyMatched}>{label}</button>
        </form>
      </td>
    </tr>
  )
}
