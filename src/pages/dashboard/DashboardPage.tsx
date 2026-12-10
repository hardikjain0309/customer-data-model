import { Link } from 'react-router-dom'
import { dashboardService } from '../../api'
import { Alert } from '../../components/Alert'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { PageHeader } from '../../components/PageHeader'
import { metricsUnreferenced, sourcesStale, sourcesWithUnmatched } from '../../utils/plural'
import { useAsync } from '../../utils/useAsync'

export function DashboardPage() {
  const snapshot = useAsync(() => dashboardService.snapshot(), [])

  return (
    <main className="content">
      <PageHeader
        title="Dashboard"
        subtitle="What needs a person across Harbor & Vine Kitchen."
      />
      {!snapshot.data && snapshot.status === 'error' ? <ErrorState message={snapshot.error ?? 'The dashboard could not be loaded.'} /> : null}
      {!snapshot.data && snapshot.status !== 'error' ? <LoadingState label="Loading the model…" /> : null}
      {snapshot.data && snapshot.data.sources_with_unmatched_count > 0 ? (
        <Alert>
          {sourcesWithUnmatched(snapshot.data.sources_with_unmatched_count)}.{' '}
          <Link to="/locations/raw-locations">Match them in the Raw Location Matcher</Link>
        </Alert>
      ) : null}
      {snapshot.data && snapshot.data.stale_source_count > 0 ? (
        <Alert tone="warning">
          {sourcesStale(snapshot.data.stale_source_count)}. Metrics and tables built on{' '}
          {snapshot.data.stale_source_count === 1 ? 'it' : 'them'} show old numbers.{' '}
          <Link to="/sources">See which on the Sources page</Link>
        </Alert>
      ) : null}
      {snapshot.data && snapshot.data.unreferenced_metric_count > 0 ? (
        <Alert tone="warning">
          {metricsUnreferenced(snapshot.data.unreferenced_metric_count)}. Refer to them on the{' '}
          <Link to="/tables">Tables</Link> page or delete them on the{' '}
          <Link to="/metrics?filter=unreferenced">Metrics</Link> page.
        </Alert>
      ) : null}
      {snapshot.data ? (
        <dl className="stats">
          <Stat label="Locations" value={snapshot.data.location_count} detail={`${snapshot.data.active_location_count} active`} />
          <Stat label="Sources" value={snapshot.data.source_count} detail={`${snapshot.data.stale_source_count} stale`} />
          <Stat label="Raw locations" value={snapshot.data.raw_location_count} detail={`${snapshot.data.matched_count} matched`} />
          <Stat label="Metrics" value={snapshot.data.metric_count} detail="Business definitions" />
          <Stat label="Tables" value={snapshot.data.table_count} detail="Datasets" />
        </dl>
      ) : null}
    </main>
  )
}

function Stat({ label, value, detail }: { label: string; value: number; detail: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        <strong>{value}</strong>
        <span>{detail}</span>
      </dd>
    </div>
  )
}
