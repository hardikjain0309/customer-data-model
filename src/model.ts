// Shapes of the two scaffolding files in src/data/.
// The scaffolding is a snapshot of a real customer as the systems report it.
// It is not tidy and it is not meant to be. Model on top of it; do not clean it.
//
// Everything the Customer Data Model owns (metrics, tables, location mappings,
// their versions, whatever your actions need) has no schema here. You design those.
// Tables are what the SQL behind the customer's dashboards is written against;
// dashboards themselves are downstream of this page and not part of it.

export interface Location {
  id: string
  name: string
  city: string
  state: string
  address: string
  is_active: boolean
  opened_at: string
  closed_at: string | null
}

export type SystemType = 'pos' | 'labor' | 'accounting' | 'inventory' | 'loyalty' | 'marketplace' | 'catering'
export type SourceStatus = 'fresh' | 'stale'
export type CoverageDayStatus = 'received' | 'partial' | 'missing'

export interface RawLocation {
  external_id: string          // the source's own id for the location
  name: string                 // the location's name as this source knows it
  address: string | null
  first_seen_at: string
  last_seen_at: string
  last_30d_sales: number
  last_30d_orders: number
}

export interface Source {
  id: string
  name: string
  system_type: SystemType
  description: string
  status: SourceStatus
  status_reason: string
  last_sync_at: string
  expected_cadence: 'hourly' | 'daily'
  locations_covered: number
  locations_total: number
  columns_available: string[]  // what a metric can bind to
  raw_locations: RawLocation[] // as ingestion sees them
  coverage: { location_id: string; days: { date: string; status: CoverageDayStatus }[] }[]
}
