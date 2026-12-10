import { dashboardService } from '../../api'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { PageHeader } from '../../components/PageHeader'
import { useAsync } from '../../utils/useAsync'

export function DashboardPage() {
  const snapshot = useAsync(() => dashboardService.snapshot(), [])

  return (
    <main className="content">
      <PageHeader
        title="Dashboard"
        subtitle="What needs a person across Harbor & Vine Kitchen."
      />
      <section className="panel">
        <h2>Pending actions</h2>
        <p>
          Unmatched locations, stale sources, and definition changes will be collected here.
          This overview is built last.
        </p>
      </section>
      {!snapshot.data && snapshot.status === 'error' ? <ErrorState message={snapshot.error ?? 'The dashboard could not be loaded.'} /> : null}
      {!snapshot.data && snapshot.status !== 'error' ? <LoadingState label="Loading the model…" /> : null}
      {snapshot.data ? (
        <dl className="stats">
          <Stat label="Locations" value={snapshot.data.location_count} detail={`${snapshot.data.active_location_count} active`} />
          <Stat label="Sources" value={snapshot.data.source_count} detail={`${snapshot.data.stale_source_count} stale`} />
          <Stat label="Raw locations" value={snapshot.data.raw_location_count} detail={`${snapshot.data.mapping_count} matched`} />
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
