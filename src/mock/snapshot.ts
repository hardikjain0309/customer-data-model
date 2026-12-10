import type { WriteResult } from '../api/types'
import { ApiError } from '../utils/apiError'
import { withLatency } from '../utils/latency'
import { getModel, replaceModel } from './store'
import type { MemoryModel } from './types'

/**
 * Testing aid, not a product feature. The file is trusted: only the outer shape is checked,
 * so a hand-edited snapshot can put the model in states the UI never would.
 */
export interface ModelSnapshotFile {
  kind: typeof SNAPSHOT_KIND
  exported_at: string
  model: MemoryModel
}

export interface ModelSnapshotCounts {
  locations: number
  sources: number
  locationMappings: number
  metrics: number
  tables: number
}

const SNAPSHOT_KIND = 'cdm-model-snapshot'
const REQUIRED = ['locations', 'sources'] as const
const OPTIONAL = ['locationMappings', 'metrics', 'tables'] as const

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function countsOf(model: MemoryModel): ModelSnapshotCounts {
  return {
    locations: model.locations.length,
    sources: model.sources.length,
    locationMappings: model.locationMappings.length,
    metrics: model.metrics.length,
    tables: model.tables.length,
  }
}

function listOf(container: Record<string, unknown>, key: string, required: boolean): Record<string, unknown>[] {
  const value = container[key]
  if (value === undefined && !required) return []
  if (!Array.isArray(value)) {
    throw new ApiError(`The file has no "${key}" list, so it is not a model snapshot.`)
  }
  const bad = value.findIndex(item => !isRecord(item) || typeof item.id !== 'string')
  if (bad !== -1) throw new ApiError(`Item ${bad + 1} in "${key}" has no id.`)
  return value as Record<string, unknown>[]
}

/** Accepts the exported wrapper or a bare model. Fills missing optional lists with nothing. */
export function readSnapshot(parsed: unknown): { model: MemoryModel; counts: ModelSnapshotCounts } {
  if (!isRecord(parsed)) throw new ApiError('The file is not a JSON object.')
  const container = isRecord(parsed.model) ? parsed.model : parsed
  const lists: Record<string, Record<string, unknown>[]> = {}
  for (const key of REQUIRED) lists[key] = listOf(container, key, true)
  for (const key of OPTIONAL) lists[key] = listOf(container, key, false)
  for (const [index, source] of lists.sources.entries()) {
    if (!Array.isArray(source.raw_locations) || !Array.isArray(source.coverage)) {
      throw new ApiError(`Source ${index + 1} needs "raw_locations" and "coverage" lists.`)
    }
  }
  const model = lists as unknown as MemoryModel
  return { model, counts: countsOf(model) }
}

export function exportModelSnapshot(): Promise<ModelSnapshotFile> {
  return withLatency(() => ({
    kind: SNAPSHOT_KIND,
    exported_at: new Date().toISOString(),
    model: structuredClone(getModel()),
  }))
}

export function currentModelCounts(): Promise<ModelSnapshotCounts> {
  return withLatency(() => countsOf(getModel()))
}

export function importModelSnapshot(parsed: unknown): Promise<WriteResult> {
  return withLatency(() => {
    const { model, counts } = readSnapshot(parsed)
    replaceModel(structuredClone(model))
    return {
      effects: [
        `The model now has ${counts.locations} locations, ${counts.sources} sources, ${counts.locationMappings} location mappings, ${counts.metrics} metrics and ${counts.tables} tables from the file.`,
        'Everything changed in this session before the upload was replaced.',
      ],
    }
  })
}
