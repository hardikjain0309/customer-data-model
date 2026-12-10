import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { locationsService, mappingsService, metricsService, sourcesService, tablesService } from '../../api'
import type { LocationOption, MatchConfidence, MetricView, RawLocationsOverview, SourceOption, TableView } from '../../api'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { EmptyState } from '../../components/EmptyState'
import { PageHeader } from '../../components/PageHeader'
import { formatSystemType } from '../../utils/format'
import { checkFormula } from '../../utils/formula'
import { useAsync } from '../../utils/useAsync'
import { LayeredGraph, type EdgeTone, type GraphColumn, type GraphEdge } from './LayeredGraph'

type View = 'locations' | 'tables'

const VIEWS: { id: View; label: string }[] = [
  { id: 'locations', label: 'Locations' },
  { id: 'tables', label: 'Tables' },
]

export function ModelVisualizerPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const view: View = searchParams.get('view') === 'tables' ? 'tables' : 'locations'

  return (
    <main className="content">
      <PageHeader
        title="Model visualizer"
        subtitle="How data flows through the model. Locations: which raw locations count toward which restaurant. Tables: which source columns reach which table column."
      />
      <div className="segmented tabs" role="tablist" aria-label="Graph">
        {VIEWS.map(item => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={view === item.id}
            className={view === item.id ? 'segment active' : 'segment'}
            onClick={() => setSearchParams(item.id === 'locations' ? {} : { view: item.id }, { replace: true })}
          >
            {item.label}
          </button>
        ))}
      </div>
      {view === 'locations' ? <LocationsGraph /> : <TablesGraph />}
    </main>
  )
}

type MatchFilter = 'matched' | 'unmatched'

const CONFIDENCE_EDGE: Record<MatchConfidence, EdgeTone> = { high: 'good', medium: 'warn', low: 'low' }

function LocationsGraph() {
  const overview = useAsync(() => mappingsService.overview(), [])
  const locations = useAsync(() => locationsService.options(), [])
  const [sourceId, setSourceId] = useState('all')
  const [chosenMatch, setMatch] = useState<MatchFilter | null>(null)
  /** Opens on matched, unless nothing is matched yet. */
  const match: MatchFilter = chosenMatch
    ?? (overview.data?.rows.some(row => row.status === 'matched') ? 'matched' : 'unmatched')

  const graph = useMemo(
    () => (overview.data && locations.data ? buildLocationGraph(overview.data, locations.data, sourceId, match) : null),
    [overview.data, locations.data, sourceId, match],
  )

  const counts = useMemo(() => {
    const rows = (overview.data?.rows ?? []).filter(row => sourceId === 'all' || row.source_id === sourceId)
    const matched = rows.filter(row => row.status === 'matched').length
    return { matched, unmatched: rows.length - matched }
  }, [overview.data, sourceId])

  const error = (!overview.data && overview.status === 'error' ? overview.error : null)
    ?? (!locations.data && locations.status === 'error' ? locations.error : null)
  if (error) return <ErrorState message={error} />
  if (!overview.data || !graph) return <LoadingState label="Loading locations…" />

  return (
    <section>
      <div className="matcher-toolbar">
        <select aria-label="Show one source" value={sourceId} onChange={event => setSourceId(event.target.value)}>
          <option value="all">All sources</option>
          {overview.data.sources.map(source => <option key={source.id} value={source.id}>{source.name}</option>)}
        </select>
        <div className="segmented" role="group" aria-label="Filter raw locations">
          {(['matched', 'unmatched'] as MatchFilter[]).map(item => (
            <button
              key={item}
              type="button"
              className={match === item ? 'segment active' : 'segment'}
              aria-pressed={match === item}
              onClick={() => setMatch(item)}
            >
              {item === 'matched' ? 'Matched' : 'Unmatched'}
              <span className="segment-count">{counts[item]}</span>
            </button>
          ))}
        </div>
        <ul className="graph-legend" aria-label="Legend">
          <li><span className="legend-line good" />High confidence</li>
          <li><span className="legend-line warn" />Medium confidence</li>
          <li><span className="legend-line low" />Low confidence</li>
          <li><span className="legend-line manual" />Picked by hand</li>
          <li><span className="legend-swatch bad" />Unmatched</li>
        </ul>
      </div>
      {counts[match] === 0 ? (
        <p className="muted graph-empty">
          {match === 'matched'
            ? 'No raw locations are matched yet. Match them from a source or the Raw Location Matcher.'
            : 'Every raw location is matched.'}
        </p>
      ) : null}
      <LayeredGraph key={`${sourceId}:${match}`} columns={graph.columns} edges={graph.edges} />
    </section>
  )
}

export function buildLocationGraph(
  overview: RawLocationsOverview,
  locations: LocationOption[],
  sourceId: string,
  match: MatchFilter,
): { columns: GraphColumn[]; edges: GraphEdge[] } {
  const sourceOrder = new Map(overview.sources.map((source, index) => [source.id, index]))
  const rows = overview.rows
    .filter(row => sourceId === 'all' || row.source_id === sourceId)
    .filter(row => (match === 'matched' ? row.status === 'matched' : row.status !== 'matched'))
    .sort((a, b) =>
      (sourceOrder.get(a.source_id) ?? 0) - (sourceOrder.get(b.source_id) ?? 0)
      || (a.match ? 0 : 1) - (b.match ? 0 : 1)
      || (a.match?.location_name ?? '').localeCompare(b.match?.location_name ?? '')
      || a.name.localeCompare(b.name),
    )

  const sources = overview.sources.filter(source => sourceId === 'all' || source.id === sourceId)
  const edges: GraphEdge[] = []
  const incoming = new Map<string, number>()
  for (const row of rows) {
    const rawId = `r:${row.source_id}:${row.external_id}`
    edges.push({ id: `${row.source_id}>${rawId}`, source: `s:${row.source_id}`, target: rawId })
    if (row.match) {
      edges.push({
        id: `${rawId}>${row.match.location_id}`,
        source: rawId,
        target: `l:${row.match.location_id}`,
        tone: row.match.confidence ? CONFIDENCE_EDGE[row.match.confidence] : 'manual',
      })
      incoming.set(row.match.location_id, (incoming.get(row.match.location_id) ?? 0) + 1)
    }
  }

  const sourceStats = new Map<string, { total: number; unmatched: number }>()
  for (const row of overview.rows) {
    const stats = sourceStats.get(row.source_id) ?? { total: 0, unmatched: 0 }
    stats.total += 1
    if (row.status !== 'matched') stats.unmatched += 1
    sourceStats.set(row.source_id, stats)
  }

  return {
    edges,
    columns: [
      {
        title: 'Sources',
        align: 'first',
        nodes: sources.map(source => {
          const stats = sourceStats.get(source.id) ?? { total: 0, unmatched: 0 }
          return {
            id: `s:${source.id}`,
            title: source.name,
            subtitle: `${stats.total} raw · ${stats.unmatched} unmatched`,
            tone: stats.unmatched > 0 ? 'warn' : 'default',
            href: `/sources/${source.id}`,
          }
        }),
      },
      {
        title: 'Raw locations',
        nodes: rows.map(row => ({
          id: `r:${row.source_id}:${row.external_id}`,
          title: row.name,
          subtitle: row.match ? `Matched · ${row.source_name}` : `Unmatched · ${row.source_name}`,
          tone: row.match ? 'default' : 'bad',
          href: `/sources/${row.source_id}`,
        })),
      },
      {
        title: 'Locations',
        nodes: locations.map(location => {
          const count = incoming.get(location.id) ?? 0
          return {
            id: `l:${location.id}`,
            title: location.name,
            subtitle: `${location.city}, ${location.state}${location.is_active ? '' : ' · Closed'} · ${count} matched`,
            tone: !location.is_active ? 'muted' : count === 0 && match !== 'unmatched' ? 'warn' : 'default',
          }
        }),
      },
    ],
  }
}

function TablesGraph() {
  const metrics = useAsync(() => metricsService.list(), [])
  const tables = useAsync(() => tablesService.list(), [])
  const sources = useAsync(() => sourcesService.options(), [])

  const graph = useMemo(
    () => (metrics.data && tables.data && sources.data ? buildTablesGraph(sources.data, metrics.data, tables.data) : null),
    [metrics.data, tables.data, sources.data],
  )

  const error = [metrics, tables, sources].find(state => !state.data && state.status === 'error')?.error
  if (error) return <ErrorState message={error} />
  if (!graph || !metrics.data || !tables.data) return <LoadingState label="Loading metrics and tables…" />

  if (metrics.data.length === 0) {
    return (
      <EmptyState title="Nothing to trace yet" action={<Link className="button-link" to="/metrics/new">Create new metric</Link>}>
        This graph follows source columns through metrics into table columns. Create a metric, then add it to a table.
      </EmptyState>
    )
  }

  return (
    <section>
      <div className="matcher-toolbar">
        <ul className="graph-legend" aria-label="Legend">
          <li><span className="legend-line" />Source to metric: columns the formula uses</li>
          <li><span className="legend-line" />Metric to table column: column name</li>
          <li><span className="legend-swatch warn" />Stale source or metric in no table</li>
        </ul>
      </div>
      <LayeredGraph columns={graph.columns} edges={graph.edges} />
    </section>
  )
}

function buildTablesGraph(
  sources: SourceOption[],
  metrics: MetricView[],
  tables: TableView[],
): { columns: GraphColumn[]; edges: GraphEdge[] } {
  const sourcesById = new Map(sources.map(source => [source.id, source]))
  const bound = new Set(metrics.flatMap(metric => metric.bindings.map(binding => binding.source_id)))
  const edges: GraphEdge[] = []

  for (const metric of metrics) {
    for (const binding of metric.bindings) {
      const columns = checkFormula(binding.formula, sourcesById.get(binding.source_id)?.columns_available ?? []).columns
      edges.push({
        id: `${binding.source_id}>${metric.id}`,
        source: `s:${binding.source_id}`,
        target: `m:${metric.id}`,
        label: columns.join(', '),
      })
    }
  }
  const columnNodes = tables.flatMap(table => table.columns.map(column => {
    const id = `c:${table.id}:${column.name}`
    edges.push({ id: `${column.metric_id}>${id}`, source: `m:${column.metric_id}`, target: id, label: column.name })
    return {
      id,
      title: `${table.name}.${column.name}`,
      subtitle: column.stale_sources.length > 0 ? `Stale: ${column.stale_sources.map(source => source.name).join(', ')}` : table.name,
      tone: column.stale_sources.length > 0 ? 'warn' as const : 'default' as const,
      href: `/tables/${table.id}`,
    }
  }))

  return {
    edges,
    columns: [
      {
        title: 'Sources',
        nodes: sources.map(source => ({
          id: `s:${source.id}`,
          title: source.name,
          subtitle: `${formatSystemType(source.system_type)}${source.status === 'stale' ? ' · Stale' : ''}${bound.has(source.id) ? '' : ' · No metrics'}`,
          tone: source.status === 'stale' ? 'warn' : bound.has(source.id) ? 'default' : 'muted',
          href: `/sources/${source.id}`,
        })),
      },
      {
        title: 'Metrics',
        nodes: metrics.map(metric => ({
          id: `m:${metric.id}`,
          title: metric.name,
          subtitle: metric.tables.length === 0
            ? 'Not in any table'
            : `${metric.tables.length} ${metric.tables.length === 1 ? 'table' : 'tables'}`,
          tone: metric.tables.length === 0 ? 'warn' : 'default',
          href: `/metrics/${metric.id}`,
        })),
      },
      { title: 'Table columns', nodes: columnNodes },
    ],
  }
}
