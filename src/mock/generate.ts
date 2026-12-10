import type { Location, Source } from '../model'
import { ApiError } from '../utils/apiError'
import type { LocationMapping, MatchSignal, MemoryModel } from './types'

function asRecords<T>(value: unknown, label: string): T[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new ApiError(`${label} could not be read.`)
  }
  return value as T[]
}

export async function readScaffoldingLocations(): Promise<Location[]> {
  const file = await import('../data/locations.json')
  return asRecords<Location>(file.default, 'Locations')
}

export async function readScaffoldingSources(): Promise<Source[]> {
  const file = await import('../data/sources.json')
  return asRecords<Source>(file.default, 'Sources')
}

/**
 * Builds the in-memory model from the scaffolding files.
 * Locations and sources are copied as given. Location mappings start as
 * suggestions only; nothing is matched until a person confirms it.
 */
export function generateInitialModel(locations: Location[], sources: Source[]): MemoryModel {
  return {
    locations,
    sources,
    locationMappings: suggestLocationMappings(locations, sources),
    metrics: [],
    tables: [],
  }
}

export function mappingId(sourceId: string, externalId: string, locationId: string): string {
  return `${sourceId}:${externalId}:${locationId}`
}

/**
 * High: the raw address is the location's full address.
 * Medium: the raw address contains the location's street line, or names its city.
 * Comparison ignores case and repeated spaces. Raw locations without an address get no suggestion.
 */
function suggestLocationMappings(locations: Location[], sources: Source[]): LocationMapping[] {
  const rows: LocationMapping[] = []
  for (const source of sources) {
    for (const raw of source.raw_locations) {
      if (!raw.address) continue
      const address = normalize(raw.address)
      const parts = address.split(',').map(part => part.trim())
      for (const location of locations) {
        const signals = addressSignals(address, parts, location)
        if (signals.length === 0) continue
        rows.push({
          id: mappingId(source.id, raw.external_id, location.id),
          source_id: source.id,
          external_id: raw.external_id,
          location_id: location.id,
          status: 'suggested',
          confidence: signals.includes('address') ? 'high' : 'medium',
          signals,
        })
      }
    }
  }
  return rows
}

function addressSignals(address: string, parts: string[], location: Location): MatchSignal[] {
  if (address === normalize(`${location.address}, ${location.city}, ${location.state}`)) return ['address']
  const signals: MatchSignal[] = []
  if (address.includes(normalize(location.address))) signals.push('street')
  if (parts.includes(normalize(location.city))) signals.push('city')
  return signals
}

function normalize(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase()
}
