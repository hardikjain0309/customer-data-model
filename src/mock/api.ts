import type {
  AssignMappingInput,
  DashboardSnapshot,
  LocationOption,
  LocationRow,
  MetricView,
  SourceDetail,
  SourceSummary,
  TableView,
  WriteResult,
} from '../api/types'
import type { Source } from '../model'
import { ApiError } from '../utils/apiError'
import { withLatency } from '../utils/latency'
import { getModel } from './store'
import type { CdmTable, LocationMapping, MemoryModel, Metric } from './types'

function requireSource(model: MemoryModel, sourceId: string): Source {
  const source = model.sources.find(item => item.id === sourceId)
  if (!source) throw new ApiError('That source does not exist.')
  return source
}

function mappingFor(model: MemoryModel, sourceId: string, externalId: string): LocationMapping | undefined {
  return model.locationMappings.find(item => item.source_id === sourceId && item.external_id === externalId)
}

function sourceName(model: MemoryModel, sourceId: string): string {
  return model.sources.find(item => item.id === sourceId)?.name ?? sourceId
}

function locationName(model: MemoryModel, locationId: string | null): string | null {
  if (!locationId) return null
  return model.locations.find(item => item.id === locationId)?.name ?? null
}

function rawName(model: MemoryModel, sourceId: string, externalId: string): string {
  const source = model.sources.find(item => item.id === sourceId)
  return source?.raw_locations.find(item => item.external_id === externalId)?.name ?? externalId
}

function metricsForSource(model: MemoryModel, sourceId: string): Metric[] {
  return model.metrics.filter(metric => metric.bindings.some(binding => binding.source_id === sourceId))
}

function tablesForMetrics(model: MemoryModel, metricIds: Set<string>): CdmTable[] {
  return model.tables.filter(table => table.columns.some(column => metricIds.has(column.metric_id)))
}

function tablesFedBySource(model: MemoryModel, sourceId: string): CdmTable[] {
  const metricIds = new Set(metricsForSource(model, sourceId).map(metric => metric.id))
  return tablesForMetrics(model, metricIds)
}

function refreshSentence(tables: CdmTable[]): string | null {
  if (tables.length === 0) return null
  const names = tables.map(table => table.name).join(', ')
  const noun = tables.length === 1 ? 'table recomputes' : 'tables recompute'
  return `${tables.length} ${noun} on the next refresh: ${names}.`
}

function summarizeSource(model: MemoryModel, source: Source): SourceSummary {
  let matched = 0
  let suggested = 0
  let unmatched = 0
  for (const raw of source.raw_locations) {
    const status = mappingFor(model, source.id, raw.external_id)?.status
    if (status === 'matched') matched += 1
    else if (status === 'suggested') suggested += 1
    else unmatched += 1
  }
  return {
    id: source.id,
    name: source.name,
    system_type: source.system_type,
    status: source.status,
    status_reason: source.status_reason,
    last_sync_at: source.last_sync_at,
    expected_cadence: source.expected_cadence,
    locations_covered: source.locations_covered,
    locations_total: source.locations_total,
    raw_location_count: source.raw_locations.length,
    matched_count: matched,
    suggested_count: suggested,
    unmatched_count: unmatched,
    metric_count: metricsForSource(model, source.id).length,
  }
}

function toMetricView(model: MemoryModel, metric: Metric): MetricView {
  return {
    id: metric.id,
    name: metric.name,
    description: metric.description,
    status: metric.status,
    bindings: metric.bindings.map(binding => ({
      source_id: binding.source_id,
      source_name: sourceName(model, binding.source_id),
      formula: binding.formula,
    })),
    versions: metric.versions.map(version => ({
      version: version.version,
      changed_at: version.changed_at,
      note: version.note,
    })),
    tables: tablesForMetrics(model, new Set([metric.id])).map(table => ({ id: table.id, name: table.name })),
  }
}

function toTableView(model: MemoryModel, table: CdmTable): TableView {
  const columns = table.columns.map(column => ({
    name: column.name,
    metric_id: column.metric_id,
    metric_name: model.metrics.find(metric => metric.id === column.metric_id)?.name ?? null,
  }))
  const sourceIds = new Set<string>()
  for (const column of table.columns) {
    const metric = model.metrics.find(item => item.id === column.metric_id)
    for (const binding of metric?.bindings ?? []) sourceIds.add(binding.source_id)
  }
  return {
    id: table.id,
    name: table.name,
    description: table.description,
    columns,
    sources: [...sourceIds].map(id => ({ id, name: sourceName(model, id) })),
  }
}

export function listLocationRows(): Promise<LocationRow[]> {
  return withLatency(() => {
    const model = getModel()
    return model.locations.map(location => ({
      id: location.id,
      name: location.name,
      city: location.city,
      state: location.state,
      address: location.address,
      is_active: location.is_active,
      closed_at: location.closed_at,
      mappings: model.locationMappings
        .filter(mapping => mapping.location_id === location.id && mapping.status !== 'unmatched')
        .map(mapping => ({
          id: mapping.id,
          source_id: mapping.source_id,
          source_name: sourceName(model, mapping.source_id),
          external_id: mapping.external_id,
          raw_name: rawName(model, mapping.source_id, mapping.external_id),
          status: mapping.status,
          confidence: mapping.confidence,
        })),
    }))
  })
}

export function listLocationOptions(): Promise<LocationOption[]> {
  return withLatency(() => {
    const model = getModel()
    return model.locations
      .map(location => ({
        id: location.id,
        name: location.name,
        city: location.city,
        state: location.state,
        is_active: location.is_active,
      }))
      .sort((a, b) => a.name.localeCompare(b.name))
  })
}

export function listSourceSummaries(): Promise<SourceSummary[]> {
  return withLatency(() => {
    const model = getModel()
    return model.sources.map(source => summarizeSource(model, source))
  })
}

export function getSourceDetail(sourceId: string): Promise<SourceDetail> {
  return withLatency(() => {
    const model = getModel()
    const source = requireSource(model, sourceId)
    const summary = summarizeSource(model, source)
    const metrics = metricsForSource(model, source.id)
    const unmatchedSales = source.raw_locations.reduce((sum, raw) => {
      const status = mappingFor(model, source.id, raw.external_id)?.status
      return status === 'matched' ? sum : sum + raw.last_30d_sales
    }, 0)
    return {
      ...summary,
      description: source.description,
      columns_available: [...source.columns_available],
      unmatched_sales: unmatchedSales,
      metrics: metrics.map(metric => ({ id: metric.id, name: metric.name })),
      tables: tablesFedBySource(model, source.id).map(table => ({ id: table.id, name: table.name })),
      raw_locations: source.raw_locations.map(raw => {
        const mapping = mappingFor(model, source.id, raw.external_id)
        return {
          external_id: raw.external_id,
          name: raw.name,
          address: raw.address,
          last_30d_sales: raw.last_30d_sales,
          last_30d_orders: raw.last_30d_orders,
          mapping: mapping
            ? {
                id: mapping.id,
                status: mapping.status,
                location_id: mapping.location_id,
                location_name: locationName(model, mapping.location_id),
                confidence: mapping.confidence,
              }
            : null,
        }
      }),
    }
  })
}

export function listMetrics(): Promise<MetricView[]> {
  return withLatency(() => {
    const model = getModel()
    return model.metrics.map(metric => toMetricView(model, metric))
  })
}

export function getMetric(metricId: string): Promise<MetricView> {
  return withLatency(() => {
    const model = getModel()
    const metric = model.metrics.find(item => item.id === metricId)
    if (!metric) throw new ApiError('That metric does not exist.')
    return toMetricView(model, metric)
  })
}

export function listTables(): Promise<TableView[]> {
  return withLatency(() => {
    const model = getModel()
    return model.tables.map(table => toTableView(model, table))
  })
}

export function getTable(tableId: string): Promise<TableView> {
  return withLatency(() => {
    const model = getModel()
    const table = model.tables.find(item => item.id === tableId)
    if (!table) throw new ApiError('That table does not exist.')
    return toTableView(model, table)
  })
}

export function getDashboard(): Promise<DashboardSnapshot> {
  return withLatency(() => {
    const model = getModel()
    return {
      location_count: model.locations.length,
      active_location_count: model.locations.filter(location => location.is_active).length,
      source_count: model.sources.length,
      stale_source_count: model.sources.filter(source => source.status === 'stale').length,
      sources_with_unmatched_count: model.sources.filter(source => summarizeSource(model, source).unmatched_count > 0).length,
      raw_location_count: model.sources.reduce((sum, source) => sum + source.raw_locations.length, 0),
      matched_count: model.locationMappings.filter(mapping => mapping.status === 'matched').length,
      metric_count: model.metrics.length,
      table_count: model.tables.length,
    }
  })
}

export function assignMapping(input: AssignMappingInput): Promise<WriteResult> {
  return withLatency(() => {
    const model = getModel()
    if (!input.location_id) throw new ApiError('Choose a location to map this raw location to.')
    const source = requireSource(model, input.source_id)
    const raw = source.raw_locations.find(item => item.external_id === input.external_id)
    if (!raw) throw new ApiError('That raw location is not on this source.')
    const location = model.locations.find(item => item.id === input.location_id)
    if (!location) throw new ApiError('That location does not exist.')

    const existing = mappingFor(model, source.id, raw.external_id)
    if (existing?.status === 'matched' && existing.location_id === location.id) {
      throw new ApiError(`${raw.name} is already matched to ${location.name}.`)
    }

    const previousLocation = existing?.location_id
      ? model.locations.find(item => item.id === existing.location_id)
      : undefined
    const previousStatus = existing?.status

    if (existing) {
      existing.location_id = location.id
      existing.status = 'matched'
      existing.confidence = null
    } else {
      model.locationMappings.push({
        id: `${source.id}:${raw.external_id}`,
        source_id: source.id,
        external_id: raw.external_id,
        location_id: location.id,
        status: 'matched',
        confidence: null,
      })
    }

    let primary: string
    if (previousStatus === 'matched' && previousLocation && previousLocation.id !== location.id) {
      primary = `Moved ${raw.name} in ${source.name} from ${previousLocation.name} to ${location.name}. Sales now count toward ${location.name} instead of ${previousLocation.name}.`
    } else if (previousStatus === 'suggested' && previousLocation?.id === location.id) {
      primary = `Confirmed ${raw.name} in ${source.name} as ${location.name}. Sales from this raw location now count toward ${location.name}.`
    } else {
      primary = `Matched ${raw.name} in ${source.name} to ${location.name}. Sales from this raw location now count toward ${location.name}.`
    }

    const effects = [primary]
    const downstream = refreshSentence(tablesFedBySource(model, source.id))
    if (downstream) effects.push(downstream)
    return { effects }
  })
}

export function removeMapping(mappingId: string): Promise<WriteResult> {
  return withLatency(() => {
    const model = getModel()
    const mapping = model.locationMappings.find(item => item.id === mappingId)
    if (!mapping) throw new ApiError('That match does not exist.')
    if (!mapping.location_id || mapping.status === 'unmatched') {
      throw new ApiError('That raw location is not matched to a location.')
    }

    const source = requireSource(model, mapping.source_id)
    const name = rawName(model, mapping.source_id, mapping.external_id)
    const location = locationName(model, mapping.location_id) ?? 'that location'
    const wasMatched = mapping.status === 'matched'

    mapping.location_id = null
    mapping.status = 'unmatched'
    mapping.confidence = null

    const effects = [
      wasMatched
        ? `Removed the ${source.name} match for ${name} from ${location}. Those sales will not be counted until it is matched again.`
        : `Cleared the suggested match from ${name} in ${source.name} to ${location}.`,
    ]
    const downstream = refreshSentence(tablesFedBySource(model, source.id))
    if (downstream) effects.push(downstream)
    return { effects }
  })
}
