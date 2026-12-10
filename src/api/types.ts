import type { SourceStatus, SystemType } from '../model'
import type { MappingStatus, MetricStatus } from '../mock/types'

export interface WriteResult {
  effects: string[]
}

export interface AssignMappingInput {
  source_id: string
  external_id: string
  location_id: string
}

export interface LocationMappingView {
  id: string
  source_id: string
  source_name: string
  external_id: string
  raw_name: string
  status: MappingStatus
  confidence: number | null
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
  suggested_count: number
  unmatched_count: number
  metric_count: number
}

export interface RawLocationView {
  external_id: string
  name: string
  address: string | null
  last_30d_sales: number
  last_30d_orders: number
  mapping: {
    id: string
    status: MappingStatus
    location_id: string | null
    location_name: string | null
    confidence: number | null
  } | null
}

export interface NamedRef {
  id: string
  name: string
}

export interface SourceDetail extends SourceSummary {
  description: string
  columns_available: string[]
  /** Last-30-day sales on raw locations that are not matched. */
  unmatched_sales: number
  metrics: NamedRef[]
  tables: NamedRef[]
  raw_locations: RawLocationView[]
}

export interface MetricBindingView {
  source_id: string
  source_name: string
  formula: string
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
  tables: NamedRef[]
}

export interface TableColumnView {
  name: string
  metric_id: string
  metric_name: string | null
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
  /** Sources with at least one raw location that is not matched or suggested. */
  sources_with_unmatched_count: number
  raw_location_count: number
  matched_count: number
  metric_count: number
  table_count: number
}
