import type { Location, Source } from '../model'
import { ApiError } from '../utils/apiError'
import type { MemoryModel } from './types'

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
 * Locations and sources are copied as given.
 * Mappings, metrics, and tables belong to the Customer Data Model. They are
 * seeded in a later step and start empty.
 */
export function generateInitialModel(locations: Location[], sources: Source[]): MemoryModel {
  return {
    locations,
    sources,
    locationMappings: [],
    metrics: [],
    tables: [],
  }
}
