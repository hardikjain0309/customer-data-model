import type { Location, Source } from '../model'

export type MatchConfidence = 'high' | 'medium' | 'low'

/**
 * Which parts of the raw location agreed with the location's address. `words` and `name_words` mean
 * only individual words of the raw address or the raw name did.
 */
export type MatchSignal = 'address' | 'street' | 'city' | 'words' | 'name_words'

/**
 * A link from one raw location on one source to one canonical location.
 * A raw location can carry many suggestions but at most one matched row.
 * With no matched row its sales land nowhere.
 */
export interface LocationMapping {
  /** `${source_id}:${external_id}:${location_id}`. One row per pair. */
  id: string
  source_id: string
  external_id: string
  location_id: string
  status: 'matched' | 'suggested'
  /** Kept when a suggestion is matched, so removing the match restores the suggestion. Null when picked by hand. */
  confidence: MatchConfidence | null
  signals: MatchSignal[]
  /** For a `words` signal, the words both addresses share. Empty otherwise. */
  shared_words: string[]
  /** For a `name_words` signal, the words of the raw name found in the location's address. Empty otherwise. */
  name_shared_words: string[]
}

/** Derived per raw location, never stored. */
export type RawLocationStatus = 'matched' | 'suggested' | 'unmatched'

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
