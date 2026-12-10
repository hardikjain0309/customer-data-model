import { useState } from 'react'
import { Link } from 'react-router-dom'
import { dashboardService, locationsService, mappingsService } from '../../api'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { ConfirmUnmatchDialog } from '../../components/ConfirmUnmatchDialog'
import { EffectNote } from '../../components/EffectNote'
import { PageHeader } from '../../components/PageHeader'
import { StatusPill } from '../../components/StatusPill'
import { errorMessage } from '../../utils/apiError'
import { formatConfidence } from '../../utils/format'
import { useAsync } from '../../utils/useAsync'

export function LocationsPage() {
  const locations = useAsync(() => locationsService.list(), [])
  const snapshot = useAsync(() => dashboardService.snapshot(), [locations.data])
  const [effects, setEffects] = useState<string[] | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [pendingId, setPendingId] = useState<string | null>(null)

  async function onRemove(mappingId: string) {
    setPendingId(mappingId)
    setActionError(null)
    try {
      const result = await mappingsService.remove(mappingId)
      setEffects(result.effects)
      locations.reload()
    } catch (err) {
      setEffects(null)
      setActionError(errorMessage(err))
    } finally {
      setPendingId(null)
    }
  }

  return (
    <main className="content">
      <PageHeader
        title="Locations"
        subtitle="Canonical restaurants. Unmatch a raw location here. Change its match from the source details or the raw location matcher."
        actions={<Link className="button-link" to="/locations/raw-locations">Open Raw Location Matcher</Link>}
      />
      {snapshot.data ? (
        <MatcherCallout unmatched={snapshot.data.raw_location_count - snapshot.data.matched_count} total={snapshot.data.raw_location_count} />
      ) : null}
      <EffectNote effects={effects} />
      {actionError ? <ErrorState message={actionError} /> : null}
      {!locations.data && locations.status === 'error' ? <ErrorState message={locations.error ?? 'Locations could not be loaded.'} /> : null}
      {!locations.data && locations.status !== 'error' ? <LoadingState label="Loading locations…" /> : null}
      {locations.data ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Location</th>
                <th scope="col">City</th>
                <th scope="col">Status</th>
                <th scope="col">Matched raw locations</th>
              </tr>
            </thead>
            <tbody>
              {locations.data.map(location => (
                <tr key={location.id}>
                  <td>
                    <div className="primary-cell">{location.name}</div>
                    <div className="subline">{location.address}</div>
                  </td>
                  <td>{location.city}, {location.state}</td>
                  <td>
                    {location.is_active
                      ? <StatusPill tone="good">Active</StatusPill>
                      : <StatusPill tone="neutral">Closed</StatusPill>}
                  </td>
                  <td>
                    {location.mappings.length === 0 ? (
                      <span className="muted">None</span>
                    ) : (
                      <ul className="mapping-list">
                        {location.mappings.map(mapping => (
                          <li key={mapping.id}>
                            <span>
                              <Link to={`/sources/${mapping.source_id}`}>{mapping.source_name}</Link>
                              {' · '}
                              {mapping.raw_name}
                              <span className="subline">
                                {mapping.confidence
                                  ? `From a ${formatConfidence(mapping.confidence).toLowerCase()}-confidence suggestion`
                                  : 'Picked by hand'}
                              </span>
                            </span>
                            <ConfirmUnmatchDialog
                              rawName={mapping.raw_name}
                              locationName={location.name}
                              sourceName={mapping.source_name}
                              sales={mapping.last_30d_sales}
                              metrics={mapping.metrics}
                              tables={mapping.tables}
                              disabled={pendingId !== null}
                              onConfirm={() => onRemove(mapping.id)}
                            />
                          </li>
                        ))}
                      </ul>
                    )}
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

/** Matching happens across sources in the matcher; this page only shows the result. */
function MatcherCallout({ unmatched, total }: { unmatched: number; total: number }) {
  const done = unmatched === 0
  return (
    <div className={done ? 'callout callout-done' : 'callout'}>
      <div>
        <h2>
          {done
            ? 'Every raw location is matched'
            : `${unmatched} of ${total} raw locations are not matched to a location`}
        </h2>
        <p>
          {done
            ? 'Review matches across every source at once in the Raw Location Matcher.'
            : 'Their sales count toward no restaurant. Match them across every source at once, using suggestions ranked by address.'}
        </p>
      </div>
    </div>
  )
}
