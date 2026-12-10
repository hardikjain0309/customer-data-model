import type { CoverageDayStatus, SourceStatus, SystemType } from '../model'
import type { MatchConfidence, MatchSignal, MetricStatus, RawLocationStatus } from '../mock/types'

export type { MatchConfidence, MatchSignal, RawLocationStatus }

export interface WriteResult {
  effects: string[]
}

export interface AssignMappingInput {
  source_id: string
  external_id: string
  location_id: string
}

export interface BulkAssignMappingInput {
  source_id: string
  matches: { external_id: string; location_id: string }[]
}

export interface CrossSourceBulkAssignInput {
  matches: { source_id: string; external_id: string; location_id: string }[]
}

/** A matched raw location, as listed under its canonical location. */
export interface LocationMappingView {
  id: string
  source_id: string
  source_name: string
  external_id: string
  raw_name: string
  confidence: MatchConfidence | null
  last_30d_sales: number
  /** What an unmatch would touch through this mapping's source. */
  metrics: NamedRef[]
  tables: NamedRef[]
}

export interface LocationRow {
  id: string
  name: string
  city: string
  state: string
  address: string
  is_active: boolean
  closed_at: string | null
  mappings: LocationMappingView[]
}

export interface LocationOption {
  id: string
  name: string
  city: string
  state: string
  /** Street, city and state, as one line. */
  full_address: string
  is_active: boolean
}

export interface SourceSummary {
  id: string
  name: string
  system_type: SystemType
  status: SourceStatus
  status_reason: string
  last_sync_at: string
  expected_cadence: 'hourly' | 'daily'
  locations_covered: number
  locations_total: number
  raw_location_count: number
  matched_count: number
  /** Raw locations with no match. Their sales land nowhere. */
  unmatched_count: number
  /** Of the unmatched, how many have at least one suggestion. */
  suggested_count: number
  /** Of the unmatched, how many have exactly one high-confidence suggestion. */
  high_confidence_count: number
  metric_count: number
}

export interface MatchSuggestionView {
  location_id: string
  location_name: string
  confidence: MatchConfidence
  signals: MatchSignal[]
  shared_words: string[]
  name_shared_words: string[]
}

export interface RawLocationView {
  external_id: string
  name: string
  address: string | null
  last_30d_sales: number
  last_30d_orders: number
  status: RawLocationStatus
  match: {
    id: string
    location_id: string
    location_name: string
    confidence: MatchConfidence | null
  } | null
  /** Strongest first. Still listed while matched, and come back into play if the match is removed. */
  suggestions: MatchSuggestionView[]
}

export interface NamedRef {
  id: string
  name: string
}

/** A raw location together with the source it came from. */
export interface SourcedRawLocationView extends RawLocationView {
  source_id: string
  source_name: string
}

/** What an unmatch would touch on one source. */
export interface SourceRefs {
  id: string
  name: string
  metrics: NamedRef[]
  tables: NamedRef[]
}

export interface RawLocationsOverview {
  sources: SourceRefs[]
  rows: SourcedRawLocationView[]
}

export interface SourceDetail extends SourceSummary {
  description: string
  columns_available: string[]
  /** Last-30-day sales on raw locations that are not matched. */
  unmatched_sales: number
  /** Reported locations that missed, or only partly sent, at least one day in the coverage window. */
  locations_with_gaps: number
  metrics: NamedRef[]
  tables: SourceTableRef[]
  raw_locations: RawLocationView[]
}

/** A table fed by a source, through the metrics on it that bind to that source. */
export interface SourceTableRef extends NamedRef {
  metrics: NamedRef[]
}

/** What the metric editor needs to pick a source and write against it. */
export interface SourceOption {
  id: string
  name: string
  system_type: SystemType
  status: SourceStatus
  status_reason: string
  columns_available: string[]
}

export interface MetricBindingInput {
  source_id: string
  formula: string
}

export interface MetricInput {
  name: string
  description: string
  bindings: MetricBindingInput[]
  /** Why it changed. Kept on the version. Ignored on create. */
  note?: string
}

export interface MetricWriteResult extends WriteResult {
  metric_id: string
}

export interface CoverageDayView {
  date: string
  status: CoverageDayStatus
}

export interface CoverageRowView {
  location_id: string
  location_name: string
  city: string
  state: string
  is_active: boolean
  days: CoverageDayView[]
  received: number
  partial: number
  missing: number
}

export interface SourceCoverage {
  source_id: string
  source_name: string
  status: SourceStatus
  status_reason: string
  last_sync_at: string
  /** Every date in the window, oldest first. */
  window: string[]
  rows: CoverageRowView[]
  /** Locations this source sends nothing for at all. */
  unreported: NamedRef[]
}

export interface MetricBindingView {
  source_id: string
  source_name: string
  system_type: SystemType
  source_status: SourceStatus
  source_status_reason: string
  formula: string
}

/** A table that uses a metric, with the columns on it that the metric supplies. */
export interface MetricTableRef extends NamedRef {
  columns: string[]
}

export interface MetricVersionView {
  version: number
  changed_at: string
  note: string
}

export interface MetricView {
  id: string
  name: string
  description: string
  status: MetricStatus
  bindings: MetricBindingView[]
  versions: MetricVersionView[]
  tables: MetricTableRef[]
}

export interface TableColumnView {
  name: string
  metric_id: string
  metric_name: string | null
  /** Sources behind the metric that are stale. Empty when every source is fresh. */
  stale_sources: NamedRef[]
}

export interface TableColumnInput {
  name: string
  metric_id: string
}

export interface TableInput {
  name: string
  columns: TableColumnInput[]
}

export interface TableWriteResult extends WriteResult {
  table_id: string
}

export interface TableView {
  id: string
  name: string
  description: string
  columns: TableColumnView[]
  sources: NamedRef[]
}

export interface DashboardSnapshot {
  location_count: number
  active_location_count: number
  source_count: number
  stale_source_count: number
  /** Sources with at least one raw location that is not matched. */
  sources_with_unmatched_count: number
  raw_location_count: number
  matched_count: number
  metric_count: number
  /** Metrics no table has a column for. Nothing downstream can read them. */
  unreferenced_metric_count: number
  table_count: number
}
