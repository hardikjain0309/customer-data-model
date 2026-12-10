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
 * Low: neither, but a meaningful word (see `meaningfulWords`) of the raw address or the raw name
 * appears in the location's full address.
 * Comparison ignores case and repeated spaces. Without an address, only the name can suggest.
 */
function suggestLocationMappings(locations: Location[], sources: Source[]): LocationMapping[] {
  const locationWords = new Map(
    locations.map(location => [location.id, meaningfulWords(`${location.address}, ${location.city}, ${location.state}`)]),
  )
  const rows: LocationMapping[] = []
  for (const source of sources) {
    for (const raw of source.raw_locations) {
      const address = raw.address ? normalize(raw.address) : null
      const parts = address ? address.split(',').map(part => part.trim()) : []
      const addressWords = raw.address ? meaningfulWords(raw.address) : []
      const nameWords = meaningfulWords(raw.name)
      for (const location of locations) {
        const signals = address ? addressSignals(address, parts, location) : []
        const target = locationWords.get(location.id) ?? []
        const sharedAddress = signals.length === 0 ? addressWords.filter(word => target.includes(word)) : []
        const sharedName = signals.length === 0 ? nameWords.filter(word => target.includes(word)) : []
        if (signals.length === 0 && sharedAddress.length === 0 && sharedName.length === 0) continue
        const wordSignals: MatchSignal[] = [
          ...(sharedAddress.length > 0 ? ['words' as const] : []),
          ...(sharedName.length > 0 ? ['name_words' as const] : []),
        ]
        rows.push({
          id: mappingId(source.id, raw.external_id, location.id),
          source_id: source.id,
          external_id: raw.external_id,
          location_id: location.id,
          status: 'suggested',
          confidence: signals.includes('address') ? 'high' : signals.length > 0 ? 'medium' : 'low',
          signals: signals.length > 0 ? signals : wordSignals,
          shared_words: sharedAddress,
          name_shared_words: sharedName,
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

/** Words too common in addresses to say anything about which restaurant this is. */
const COMMON_ADDRESS_WORDS = new Set([
  'st', 'street', 'ave', 'avenue', 'rd', 'road', 'blvd', 'boulevard', 'dr', 'drive', 'ln', 'lane', 'way', 'pl',
  'place', 'ct', 'court', 'hwy', 'pkwy', 'n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw', 'north', 'south', 'east',
  'west', 'suite', 'ste', 'unit', 'usa',
])
const STATE_CODES = new Set([
  'al', 'ak', 'az', 'ar', 'ca', 'co', 'ct', 'de', 'fl', 'ga', 'hi', 'id', 'il', 'in', 'ia', 'ks', 'ky', 'la', 'me',
  'md', 'ma', 'mi', 'mn', 'ms', 'mo', 'mt', 'ne', 'nv', 'nh', 'nj', 'nm', 'ny', 'nc', 'nd', 'oh', 'ok', 'or', 'pa',
  'ri', 'sc', 'sd', 'tn', 'tx', 'ut', 'vt', 'va', 'wa', 'wv', 'wi', 'wy', 'dc',
])

/** Whole words of three or more characters, minus street suffixes, directions and state codes. */
function meaningfulWords(value: string): string[] {
  const words = normalize(value).split(/[^a-z0-9]+/)
  return [...new Set(words.filter(word => word.length >= 3 && !COMMON_ADDRESS_WORDS.has(word) && !STATE_CODES.has(word)))]
}

function normalize(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase()
}
