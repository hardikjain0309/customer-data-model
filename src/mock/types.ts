import type { Location, Source } from '../model'

/** How sure the model is that a raw location is a canonical location. */
export type MappingStatus = 'matched' | 'suggested' | 'unmatched'

/**
 * One raw location on one source, and the canonical location it counts toward.
 * A missing row means the same thing as unmatched: that source's sales for the
 * restaurant do not land anywhere yet.
 */
export interface LocationMapping {
  id: string
  source_id: string
  external_id: string
  location_id: string | null
  status: MappingStatus
  /** 0–1 while status is suggested. Null when a person has mapped or cleared the row. */
  confidence: number | null
}

/** A metric's formula on a single source, written with that source's columns. */
export interface MetricBinding {
  source_id: string
  formula: string
}

export type MetricStatus = 'active' | 'deprecated'

export interface MetricVersion {
  version: number
  bindings: MetricBinding[]
  changed_at: string
  note: string
}

/**
 * A business definition. `bindings` is the current formula per source and stays
 * aligned with the latest entry in `versions`.
 */
export interface Metric {
  id: string
  name: string
  description: string
  status: MetricStatus
  bindings: MetricBinding[]
  versions: MetricVersion[]
}

/** A column on a customer table. The name is what SQL selects; the metric supplies the number. */
export interface TableColumn {
  name: string
  metric_id: string
}

export interface CdmTable {
  id: string
  name: string
  description: string
  columns: TableColumn[]
}

/** Session state. Locations and sources are the scaffolding. The rest is owned by the model. */
export interface MemoryModel {
  locations: Location[]
  sources: Source[]
  locationMappings: LocationMapping[]
  metrics: Metric[]
  tables: CdmTable[]
}
