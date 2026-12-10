import type {
  AssignMappingInput,
  BulkAssignMappingInput,
  CrossSourceBulkAssignInput,
  DashboardSnapshot,
  LocationOption,
  LocationRow,
  MatchSuggestionView,
  MetricBindingInput,
  MetricInput,
  MetricView,
  MetricWriteResult,
  RawLocationsOverview,
  RawLocationView,
  SourceCoverage,
  SourceDetail,
  SourceOption,
  SourceSummary,
  TableInput,
  TableView,
  TableWriteResult,
  WriteResult,
} from '../api/types'
import type { Location, RawLocation, Source } from '../model'
import { ApiError } from '../utils/apiError'
import { formatMoney } from '../utils/format'
import { checkFormula, normalizeFormula } from '../utils/formula'
import { identifierProblem } from '../utils/identifier'
import { withLatency } from '../utils/latency'
import { mappingId } from './generate'
import { getModel } from './store'
import type { CdmTable, LocationMapping, MatchConfidence, MemoryModel, Metric, MetricBinding, TableColumn } from './types'

const CONFIDENCE_RANK: Record<MatchConfidence, number> = { high: 0, medium: 1, low: 2 }

function requireSource(model: MemoryModel, sourceId: string): Source {
  const source = model.sources.find(item => item.id === sourceId)
  if (!source) throw new ApiError('That source does not exist.')
  return source
}

/** A raw location has at most one matched row. Suggestions never count as a match. */
function matchedFor(model: MemoryModel, sourceId: string, externalId: string): LocationMapping | undefined {
  return model.locationMappings.find(
    item => item.status === 'matched' && item.source_id === sourceId && item.external_id === externalId,
  )
}

function suggestionsFor(model: MemoryModel, sourceId: string, externalId: string): MatchSuggestionView[] {
  return model.locationMappings
    .filter(item => item.status === 'suggested' && item.source_id === sourceId && item.external_id === externalId)
    .map(item => ({
      location_id: item.location_id,
      location_name: locationName(model, item.location_id),
      confidence: item.confidence ?? 'medium',
      signals: [...item.signals],
      shared_words: [...item.shared_words],
      name_shared_words: [...item.name_shared_words],
    }))
    .sort((a, b) =>
      CONFIDENCE_RANK[a.confidence] - CONFIDENCE_RANK[b.confidence] || a.location_name.localeCompare(b.location_name),
    )
}

function sourceName(model: MemoryModel, sourceId: string): string {
  return model.sources.find(item => item.id === sourceId)?.name ?? sourceId
}

function locationName(model: MemoryModel, locationId: string): string {
  return model.locations.find(item => item.id === locationId)?.name ?? locationId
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

/** Locations that now have more than one raw location from this source counted toward them. */
function doubleCountSentence(model: MemoryModel, source: Source, locationIds: string[]): string | null {
  const doubled = [...new Set(locationIds)].filter(locationId =>
    model.locationMappings.filter(
      item => item.status === 'matched' && item.source_id === source.id && item.location_id === locationId,
    ).length > 1,
  )
  if (doubled.length === 0) return null
  if (doubled.length === 1) {
    return `${locationName(model, doubled[0])} now has more than one ${source.name} raw location matched, so their sales add together. Check it is not counted twice.`
  }
  return `${doubled.length} locations now have more than one ${source.name} raw location matched, so their sales add together. Check they are not counted twice.`
}

function summarizeSource(model: MemoryModel, source: Source): SourceSummary {
  let matched = 0
  let suggested = 0
  let highConfidence = 0
  for (const raw of source.raw_locations) {
    if (matchedFor(model, source.id, raw.external_id)) {
      matched += 1
      continue
    }
    const suggestions = suggestionsFor(model, source.id, raw.external_id)
    if (suggestions.length > 0) suggested += 1
    if (suggestions.filter(item => item.confidence === 'high').length === 1) highConfidence += 1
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
    unmatched_count: source.raw_locations.length - matched,
    suggested_count: suggested,
    high_confidence_count: highConfidence,
    metric_count: metricsForSource(model, source.id).length,
  }
}

function toRawLocationView(model: MemoryModel, source: Source, raw: RawLocation): RawLocationView {
  const match = matchedFor(model, source.id, raw.external_id)
  const suggestions = suggestionsFor(model, source.id, raw.external_id)
  return {
    external_id: raw.external_id,
    name: raw.name,
    address: raw.address,
    last_30d_sales: raw.last_30d_sales,
    last_30d_orders: raw.last_30d_orders,
    status: match ? 'matched' : suggestions.length > 0 ? 'suggested' : 'unmatched',
    match: match
      ? {
          id: match.id,
          location_id: match.location_id,
          location_name: locationName(model, match.location_id),
          confidence: match.confidence,
        }
      : null,
    suggestions,
  }
}

function toMetricView(model: MemoryModel, metric: Metric): MetricView {
  return {
    id: metric.id,
    name: metric.name,
    description: metric.description,
    status: metric.status,
    bindings: metric.bindings.map(binding => {
      const source = requireSource(model, binding.source_id)
      return {
        source_id: source.id,
        source_name: source.name,
        system_type: source.system_type,
        source_status: source.status,
        source_status_reason: source.status_reason,
        formula: binding.formula,
      }
    }),
    versions: metric.versions.map(version => ({
      version: version.version,
      changed_at: version.changed_at,
      note: version.note,
    })),
    tables: tablesForMetrics(model, new Set([metric.id])).map(table => ({
      id: table.id,
      name: table.name,
      columns: table.columns.filter(column => column.metric_id === metric.id).map(column => column.name),
    })),
  }
}

function toTableView(model: MemoryModel, table: CdmTable): TableView {
  const columns = table.columns.map(column => {
    const metric = model.metrics.find(item => item.id === column.metric_id)
    return {
      name: column.name,
      metric_id: column.metric_id,
      metric_name: metric?.name ?? null,
      stale_sources: (metric?.bindings ?? [])
        .map(binding => requireSource(model, binding.source_id))
        .filter(source => source.status === 'stale')
        .map(source => ({ id: source.id, name: source.name })),
    }
  })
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
    const refs = new Map(model.sources.map(source => [source.id, {
      metrics: metricsForSource(model, source.id).map(metric => ({ id: metric.id, name: metric.name })),
      tables: tablesFedBySource(model, source.id).map(table => ({ id: table.id, name: table.name })),
    }]))
    return model.locations.map(location => ({
      id: location.id,
      name: location.name,
      city: location.city,
      state: location.state,
      address: location.address,
      is_active: location.is_active,
      closed_at: location.closed_at,
      mappings: model.locationMappings
        .filter(mapping => mapping.status === 'matched' && mapping.location_id === location.id)
        .map(mapping => ({
          id: mapping.id,
          source_id: mapping.source_id,
          source_name: sourceName(model, mapping.source_id),
          external_id: mapping.external_id,
          raw_name: rawName(model, mapping.source_id, mapping.external_id),
          confidence: mapping.confidence,
          last_30d_sales: model.sources
            .find(source => source.id === mapping.source_id)
            ?.raw_locations.find(raw => raw.external_id === mapping.external_id)?.last_30d_sales ?? 0,
          metrics: refs.get(mapping.source_id)?.metrics ?? [],
          tables: refs.get(mapping.source_id)?.tables ?? [],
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
        full_address: `${location.address}, ${location.city}, ${location.state}`,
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
    const unmatchedSales = source.raw_locations.reduce(
      (sum, raw) => (matchedFor(model, source.id, raw.external_id) ? sum : sum + raw.last_30d_sales),
      0,
    )
    return {
      ...summary,
      description: source.description,
      columns_available: [...source.columns_available],
      unmatched_sales: unmatchedSales,
      locations_with_gaps: source.coverage.filter(entry => entry.days.some(day => day.status !== 'received')).length,
      metrics: metrics.map(metric => ({ id: metric.id, name: metric.name })),
      tables: tablesFedBySource(model, source.id).map(table => ({
        id: table.id,
        name: table.name,
        metrics: metrics
          .filter(metric => table.columns.some(column => column.metric_id === metric.id))
          .map(metric => ({ id: metric.id, name: metric.name })),
      })),
      raw_locations: source.raw_locations.map(raw => toRawLocationView(model, source, raw)),
    }
  })
}

export function listSourceOptions(): Promise<SourceOption[]> {
  return withLatency(() => {
    const model = getModel()
    return model.sources.map(source => ({
      id: source.id,
      name: source.name,
      system_type: source.system_type,
      status: source.status,
      status_reason: source.status_reason,
      columns_available: [...source.columns_available],
    }))
  })
}

export function getSourceCoverage(sourceId: string): Promise<SourceCoverage> {
  return withLatency(() => {
    const model = getModel()
    const source = requireSource(model, sourceId)
    const window = [...new Set(source.coverage.flatMap(entry => entry.days.map(day => day.date)))].sort()
    const reported = new Set(source.coverage.map(entry => entry.location_id))
    const rows = source.coverage.map(entry => {
      const location = model.locations.find(item => item.id === entry.location_id)
      const days = [...entry.days].sort((a, b) => a.date.localeCompare(b.date))
      return {
        location_id: entry.location_id,
        location_name: location?.name ?? entry.location_id,
        city: location?.city ?? '',
        state: location?.state ?? '',
        is_active: location?.is_active ?? true,
        days: days.map(day => ({ date: day.date, status: day.status })),
        received: days.filter(day => day.status === 'received').length,
        partial: days.filter(day => day.status === 'partial').length,
        missing: days.filter(day => day.status === 'missing').length,
      }
    })
    return {
      source_id: source.id,
      source_name: source.name,
      status: source.status,
      status_reason: source.status_reason,
      last_sync_at: source.last_sync_at,
      window,
      rows,
      unreported: model.locations
        .filter(location => !reported.has(location.id))
        .map(location => ({ id: location.id, name: location.name })),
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
      unreferenced_metric_count: model.metrics.filter(metric => tablesForMetrics(model, new Set([metric.id])).length === 0).length,
      table_count: model.tables.length,
    }
  })
}

interface PlannedMatch {
  raw: RawLocation
  location: Location
  suggestion: LocationMapping | undefined
}

/** Checks one match without changing anything. Throws a message a person can act on. */
function planMatch(model: MemoryModel, source: Source, externalId: string, locationId: string): PlannedMatch {
  const raw = source.raw_locations.find(item => item.external_id === externalId)
  if (!raw) throw new ApiError(`${externalId} is not a raw location on ${source.name}.`)
  if (!locationId) throw new ApiError(`Choose a location for ${raw.name}.`)
  const location = model.locations.find(item => item.id === locationId)
  if (!location) throw new ApiError(`The location chosen for ${raw.name} does not exist.`)

  const existing = matchedFor(model, source.id, raw.external_id)
  if (existing) {
    const current = locationName(model, existing.location_id)
    if (existing.location_id === location.id) throw new ApiError(`${raw.name} is already matched to ${current}.`)
    throw new ApiError(
      `${raw.name} is already matched to ${current}. Unmatch it first to match it to ${location.name}.`,
    )
  }

  const suggestion = model.locationMappings.find(
    item => item.id === mappingId(source.id, raw.external_id, location.id) && item.status === 'suggested',
  )
  return { raw, location, suggestion }
}

function applyMatch(model: MemoryModel, source: Source, plan: PlannedMatch): void {
  if (plan.suggestion) {
    plan.suggestion.status = 'matched'
    return
  }
  model.locationMappings.push({
    id: mappingId(source.id, plan.raw.external_id, plan.location.id),
    source_id: source.id,
    external_id: plan.raw.external_id,
    location_id: plan.location.id,
    status: 'matched',
    confidence: null,
    signals: [],
    shared_words: [],
    name_shared_words: [],
  })
}

function compact(sentences: (string | null)[]): string[] {
  return sentences.filter((sentence): sentence is string => sentence !== null).slice(0, 3)
}

export function assignMapping(input: AssignMappingInput): Promise<WriteResult> {
  return withLatency(() => {
    const model = getModel()
    const source = requireSource(model, input.source_id)
    const plan = planMatch(model, source, input.external_id, input.location_id)
    applyMatch(model, source, plan)

    return {
      effects: compact([
        `Matched ${plan.raw.name} in ${source.name} to ${plan.location.name}. ${formatMoney(plan.raw.last_30d_sales)} in last-30-day sales now counts toward ${plan.location.name}.`,
        doubleCountSentence(model, source, [plan.location.id]),
        refreshSentence(tablesFedBySource(model, source.id)),
      ]),
    }
  })
}

/** All or nothing: if any row fails its precondition, no row is matched. */
export function bulkAssignMappings(input: BulkAssignMappingInput): Promise<WriteResult> {
  return withLatency(() => {
    const model = getModel()
    const source = requireSource(model, input.source_id)
    if (input.matches.length === 0) throw new ApiError('Select at least one raw location to match.')

    const seen = new Set<string>()
    const plans: PlannedMatch[] = []
    const failures: string[] = []
    for (const item of input.matches) {
      if (seen.has(item.external_id)) {
        failures.push(`${rawName(model, source.id, item.external_id)} was selected twice.`)
        continue
      }
      seen.add(item.external_id)
      try {
        plans.push(planMatch(model, source, item.external_id, item.location_id))
      } catch (err) {
        failures.push(err instanceof Error ? err.message : 'A row could not be matched.')
      }
    }
    if (failures.length > 0) {
      const more = failures.length > 1 ? ` ${failures.length - 1} more row${failures.length === 2 ? '' : 's'} also failed.` : ''
      throw new ApiError(`Nothing was matched. ${failures[0]}${more}`)
    }

    for (const plan of plans) applyMatch(model, source, plan)

    const sales = plans.reduce((sum, plan) => sum + plan.raw.last_30d_sales, 0)
    const noun = plans.length === 1 ? 'raw location' : 'raw locations'
    const notHigh = plans.filter(plan => plan.suggestion?.confidence !== 'high').length
    return {
      effects: compact([
        `Matched ${plans.length} ${noun} in ${source.name}. ${formatMoney(sales)} in last-30-day sales now counts toward their locations.`,
        doubleCountSentence(model, source, plans.map(plan => plan.location.id)),
        refreshSentence(tablesFedBySource(model, source.id)),
        notHigh > 0
          ? `${notHigh} of them did not follow a high-confidence suggestion. Unmatch any that are wrong.`
          : null,
      ]),
    }
  })
}

export function listAllRawLocations(): Promise<RawLocationsOverview> {
  return withLatency(() => {
    const model = getModel()
    return {
      sources: model.sources.map(source => ({
        id: source.id,
        name: source.name,
        metrics: metricsForSource(model, source.id).map(metric => ({ id: metric.id, name: metric.name })),
        tables: tablesFedBySource(model, source.id).map(table => ({ id: table.id, name: table.name })),
      })),
      rows: model.sources.flatMap(source =>
        source.raw_locations.map(raw => ({
          ...toRawLocationView(model, source, raw),
          source_id: source.id,
          source_name: source.name,
        })),
      ),
    }
  })
}

/** All or nothing across every source: if any row fails its precondition, no row is matched. */
export function bulkAssignAcrossSources(input: CrossSourceBulkAssignInput): Promise<WriteResult> {
  return withLatency(() => {
    const model = getModel()
    if (input.matches.length === 0) throw new ApiError('Select at least one raw location to match.')

    const seen = new Set<string>()
    const plans: { source: Source; plan: PlannedMatch }[] = []
    const failures: string[] = []
    for (const item of input.matches) {
      const key = `${item.source_id}:${item.external_id}`
      try {
        const source = requireSource(model, item.source_id)
        if (seen.has(key)) {
          failures.push(`${rawName(model, source.id, item.external_id)} in ${source.name} was selected twice.`)
          continue
        }
        seen.add(key)
        plans.push({ source, plan: planMatch(model, source, item.external_id, item.location_id) })
      } catch (err) {
        failures.push(err instanceof Error ? err.message : 'A row could not be matched.')
      }
    }
    if (failures.length > 0) {
      const more = failures.length > 1 ? ` ${failures.length - 1} more row${failures.length === 2 ? '' : 's'} also failed.` : ''
      throw new ApiError(`Nothing was matched. ${failures[0]}${more}`)
    }

    for (const { source, plan } of plans) applyMatch(model, source, plan)

    const bySource = new Map<string, { source: Source; locationIds: string[] }>()
    for (const { source, plan } of plans) {
      const entry = bySource.get(source.id) ?? { source, locationIds: [] }
      entry.locationIds.push(plan.location.id)
      bySource.set(source.id, entry)
    }
    const sales = plans.reduce((sum, { plan }) => sum + plan.raw.last_30d_sales, 0)
    const noun = plans.length === 1 ? 'raw location' : 'raw locations'
    const sourceNames = listNames([...bySource.values()].map(entry => entry.source.name))
    const doubled = [...bySource.values()]
      .map(entry => doubleCountSentence(model, entry.source, entry.locationIds))
      .find(sentence => sentence !== null) ?? null
    const tables = new Map<string, CdmTable>()
    for (const sourceId of bySource.keys()) {
      for (const table of tablesFedBySource(model, sourceId)) tables.set(table.id, table)
    }
    const notHigh = plans.filter(({ plan }) => plan.suggestion?.confidence !== 'high').length
    return {
      effects: compact([
        `Matched ${plans.length} ${noun} across ${sourceNames}. ${formatMoney(sales)} in last-30-day sales now counts toward their locations.`,
        doubled,
        refreshSentence([...tables.values()]),
        notHigh > 0 ? `${notHigh} of them did not follow a high-confidence suggestion. Unmatch any that are wrong.` : null,
      ]),
    }
  })
}

export function removeMapping(id: string): Promise<WriteResult> {
  return withLatency(() => {
    const model = getModel()
    const index = model.locationMappings.findIndex(item => item.id === id)
    const mapping = model.locationMappings[index]
    if (!mapping) throw new ApiError('That match does not exist.')
    if (mapping.status !== 'matched') throw new ApiError('That raw location is not matched to a location.')

    const source = requireSource(model, mapping.source_id)
    const name = rawName(model, mapping.source_id, mapping.external_id)
    const location = locationName(model, mapping.location_id)

    if (mapping.confidence) mapping.status = 'suggested'
    else model.locationMappings.splice(index, 1)

    return {
      effects: compact([
        `Removed the ${source.name} match for ${name} from ${location}. Those sales will not be counted until it is matched again.`,
        mapping.confidence ? `It is back on ${source.name} as a ${mapping.confidence}-confidence suggestion.` : null,
        refreshSentence(tablesFedBySource(model, source.id)),
      ]),
    }
  })
}

function listNames(names: string[]): string {
  if (names.length <= 1) return names.join('')
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

/** Checks a metric write against the model. Throws the first problem a person has to fix. */
function planMetric(model: MemoryModel, input: MetricInput, metricId: string | null): Omit<Metric, 'id' | 'status' | 'versions'> {
  const name = input.name.trim().replace(/\s+/g, ' ')
  if (!name) throw new ApiError('Give the metric a name.')
  const taken = model.metrics.find(
    metric => metric.id !== metricId && metric.name.toLowerCase() === name.toLowerCase(),
  )
  if (taken) throw new ApiError(`A metric named ${taken.name} already exists. Choose another name.`)
  if (input.bindings.length === 0) throw new ApiError('Select at least one source for this metric.')

  const seen = new Set<string>()
  const bindings: MetricBinding[] = input.bindings.map((binding: MetricBindingInput) => {
    const source = requireSource(model, binding.source_id)
    if (seen.has(source.id)) throw new ApiError(`${source.name} was selected twice.`)
    seen.add(source.id)
    const formula = normalizeFormula(binding.formula)
    if (!formula) throw new ApiError(`Write a formula for ${source.name}.`)
    const check = checkFormula(formula, source.columns_available)
    if (check.unknown.length > 0) {
      const noun = check.unknown.length === 1 ? 'a column' : 'columns'
      throw new ApiError(`The ${source.name} formula uses ${check.unknown.join(', ')}, which ${source.name} does not have as ${noun}.`)
    }
    if (check.syntaxError) throw new ApiError(`The ${source.name} formula cannot be read. ${check.syntaxError}`)
    if (check.columns.length === 0) throw new ApiError(`The ${source.name} formula must use at least one ${source.name} column.`)
    return { source_id: source.id, formula }
  })

  return { name, description: input.description.trim(), bindings }
}

function metricIdFor(model: MemoryModel, name: string): string {
  const base = `met_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'metric'}`
  let id = base
  for (let n = 2; model.metrics.some(metric => metric.id === id); n += 1) id = `${base}_${n}`
  return id
}

/** One sentence per kind of change, in the order a reviewer would read them. */
function describeMetricChanges(model: MemoryModel, before: Metric, after: Omit<Metric, 'id' | 'status' | 'versions'>): string[] {
  const changes: string[] = []
  if (before.name !== after.name) changes.push(`Renamed from ${before.name}.`)
  const previous = new Map(before.bindings.map(binding => [binding.source_id, binding.formula]))
  const next = new Map(after.bindings.map(binding => [binding.source_id, binding.formula]))
  const added = after.bindings.filter(binding => !previous.has(binding.source_id)).map(binding => sourceName(model, binding.source_id))
  const removed = before.bindings.filter(binding => !next.has(binding.source_id)).map(binding => sourceName(model, binding.source_id))
  const changed = after.bindings
    .filter(binding => previous.has(binding.source_id) && previous.get(binding.source_id) !== binding.formula)
    .map(binding => sourceName(model, binding.source_id))
  if (changed.length > 0) changes.push(`Formula changed on ${listNames(changed)}.`)
  if (added.length > 0) changes.push(`Now also computed from ${listNames(added)}.`)
  if (removed.length > 0) changes.push(`No longer computed from ${listNames(removed)}.`)
  if (before.description !== after.description) changes.push('Description updated.')
  return changes
}

export function createMetric(input: MetricInput): Promise<MetricWriteResult> {
  return withLatency(() => {
    const model = getModel()
    const plan = planMetric(model, input, null)
    const metric: Metric = {
      id: metricIdFor(model, plan.name),
      status: 'active',
      ...plan,
      versions: [{ version: 1, bindings: plan.bindings.map(binding => ({ ...binding })), changed_at: new Date().toISOString(), note: 'Created.' }],
    }
    model.metrics.push(metric)
    const sources = listNames(plan.bindings.map(binding => sourceName(model, binding.source_id)))
    return {
      metric_id: metric.id,
      effects: [
        `Created ${metric.name}, computed from ${sources}.`,
        'No table uses it yet. Add it to a table to reach a dashboard.',
      ],
    }
  })
}

export function updateMetric(metricId: string, input: MetricInput): Promise<MetricWriteResult> {
  return withLatency(() => {
    const model = getModel()
    const metric = model.metrics.find(item => item.id === metricId)
    if (!metric) throw new ApiError('That metric does not exist. It may have been deleted.')
    const plan = planMetric(model, input, metric.id)
    const changes = describeMetricChanges(model, metric, plan)
    if (changes.length === 0) throw new ApiError('Nothing changed. Edit the name, a source or a formula before saving.')

    const version = (metric.versions[metric.versions.length - 1]?.version ?? 0) + 1
    const reason = input.note?.trim()
    Object.assign(metric, plan)
    metric.versions.push({
      version,
      bindings: plan.bindings.map(binding => ({ ...binding })),
      changed_at: new Date().toISOString(),
      note: reason ? `${changes.join(' ')} ${reason}` : changes.join(' '),
    })

    const formulasMoved = changes.some(change => !change.startsWith('Renamed') && change !== 'Description updated.')
    return {
      metric_id: metric.id,
      effects: compact([
        `${metric.name} updated to v${version}. ${changes.join(' ')}`,
        formulasMoved ? refreshSentence(tablesForMetrics(model, new Set([metric.id]))) : null,
      ]),
    }
  })
}

export function deleteMetric(metricId: string): Promise<WriteResult> {
  return deleteMetrics([metricId])
}

/** All or nothing: if any id is unknown, nothing is deleted. Tables lose the columns those metrics supplied. */
export function deleteMetrics(metricIds: string[]): Promise<WriteResult> {
  return withLatency(() => {
    const model = getModel()
    const ids = new Set(metricIds)
    if (ids.size === 0) throw new ApiError('Select at least one metric to delete.')
    const metrics = model.metrics.filter(metric => ids.has(metric.id))
    if (metrics.length !== ids.size) {
      const missing = ids.size - metrics.length
      throw new ApiError(
        ids.size === 1
          ? 'That metric does not exist. It may already have been deleted.'
          : `Nothing was deleted. ${missing} of the selected metrics no longer ${missing === 1 ? 'exists' : 'exist'}. Reload and try again.`,
      )
    }

    const affected = tablesForMetrics(model, ids)
    const emptied: string[] = []
    for (const table of affected) {
      table.columns = table.columns.filter(column => !ids.has(column.metric_id))
      if (table.columns.length === 0) emptied.push(table.name)
    }
    model.metrics = model.metrics.filter(metric => !ids.has(metric.id))

    const single = metrics.length === 1
    const noun = affected.length === 1 ? 'table' : 'tables'
    return {
      effects: compact([
        single ? `Deleted ${metrics[0].name}.` : `Deleted ${metrics.length} metrics: ${listNames(metrics.map(metric => metric.name))}.`,
        affected.length > 0
          ? `${single ? 'Its' : 'Their'} columns were removed from ${affected.length} ${noun}: ${affected.map(table => table.name).join(', ')}. Queries that select them will fail.`
          : `No table used ${single ? 'it' : 'them'}, so nothing downstream changed.`,
        emptied.length > 0 ? `${listNames(emptied)} now ${emptied.length === 1 ? 'has' : 'have'} no columns.` : null,
      ]),
    }
  })
}

/** Checks a table write against the model. Throws the first problem a person has to fix. */
function planTable(model: MemoryModel, input: TableInput, tableId: string | null): { name: string; columns: TableColumn[] } {
  const name = input.name.trim()
  const nameProblem = identifierProblem(name, 'table')
  if (nameProblem) throw new ApiError(nameProblem)
  const taken = model.tables.find(table => table.id !== tableId && table.name.toLowerCase() === name.toLowerCase())
  if (taken) throw new ApiError(`A table named ${taken.name} already exists. Choose another name.`)
  if (input.columns.length === 0) throw new ApiError('Add at least one column. A table with no columns cannot be queried.')

  const seen = new Set<string>()
  const columns = input.columns.map(column => {
    const columnName = column.name.trim()
    const problem = identifierProblem(columnName, 'column')
    if (problem) throw new ApiError(problem)
    if (seen.has(columnName)) throw new ApiError(`${columnName} is used for more than one column. Column names must be unique.`)
    seen.add(columnName)
    if (!model.metrics.some(metric => metric.id === column.metric_id)) {
      throw new ApiError(`The metric for ${columnName} no longer exists. Pick another metric.`)
    }
    return { name: columnName, metric_id: column.metric_id }
  })
  return { name, columns }
}

function tableIdFor(model: MemoryModel, name: string): string {
  const base = `tbl_${name}`
  let id = base
  for (let n = 2; model.tables.some(table => table.id === id); n += 1) id = `${base}_${n}`
  return id
}

function metricName(model: MemoryModel, metricId: string): string {
  return model.metrics.find(metric => metric.id === metricId)?.name ?? metricId
}

export function createTable(input: TableInput): Promise<TableWriteResult> {
  return withLatency(() => {
    const model = getModel()
    const plan = planTable(model, input, null)
    const table: CdmTable = { id: tableIdFor(model, plan.name), description: '', ...plan }
    model.tables.push(table)
    const noun = table.columns.length === 1 ? 'column' : 'columns'
    return {
      table_id: table.id,
      effects: [`Created ${table.name} with ${table.columns.length} ${noun}. Dashboard SQL can select from it on the next refresh.`],
    }
  })
}

export function updateTable(tableId: string, input: TableInput): Promise<TableWriteResult> {
  return withLatency(() => {
    const model = getModel()
    const table = model.tables.find(item => item.id === tableId)
    if (!table) throw new ApiError('That table does not exist. It may have been deleted.')
    const plan = planTable(model, input, table.id)

    const before = new Map(table.columns.map(column => [column.name, column.metric_id]))
    const after = new Map(plan.columns.map(column => [column.name, column.metric_id]))
    const added = plan.columns.filter(column => !before.has(column.name)).map(column => column.name)
    const removed = table.columns.filter(column => !after.has(column.name)).map(column => column.name)
    const remapped = plan.columns
      .filter(column => before.has(column.name) && before.get(column.name) !== column.metric_id)
      .map(column => `${column.name} now uses ${metricName(model, column.metric_id)}`)
    const renamed = table.name !== plan.name
    const reordered = !renamed && added.length === 0 && removed.length === 0 && remapped.length === 0
      && table.columns.map(column => column.name).join() !== plan.columns.map(column => column.name).join()
    if (!renamed && added.length === 0 && removed.length === 0 && remapped.length === 0 && !reordered) {
      throw new ApiError('Nothing changed. Edit the name or a column before saving.')
    }

    const previousName = table.name
    table.name = plan.name
    table.columns = plan.columns

    const changes = [
      added.length > 0 ? `Added ${listNames(added)}.` : null,
      remapped.length > 0 ? `${remapped.join('; ')}.` : null,
      removed.length > 0 ? `Removed ${listNames(removed)}.` : null,
      reordered ? 'Columns reordered.' : null,
    ].filter(Boolean).join(' ')
    return {
      table_id: table.id,
      effects: compact([
        `${table.name} updated.${changes ? ` ${changes}` : ''}`,
        renamed ? `Renamed from ${previousName}. Dashboard SQL that selects from ${previousName} will fail until it is updated.` : null,
        removed.length > 0 ? 'Dashboard SQL that selects the removed columns will fail.' : null,
      ]),
    }
  })
}

export function deleteTable(tableId: string): Promise<WriteResult> {
  return withLatency(() => {
    const model = getModel()
    const index = model.tables.findIndex(item => item.id === tableId)
    const table = model.tables[index]
    if (!table) throw new ApiError('That table does not exist. It may already have been deleted.')
    model.tables.splice(index, 1)
    return {
      effects: [
        `Deleted ${table.name}. The metrics it used are unchanged.`,
        `Dashboard SQL that selects from ${table.name} will fail.`,
      ],
    }
  })
}
