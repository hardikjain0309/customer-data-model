import { ApiError } from '../utils/apiError'
import type { MemoryModel } from './types'

let model: MemoryModel | null = null

export function isHydrated(): boolean {
  return model !== null
}

/** Keeps the first model for the session. Later calls do not wipe writes. */
export function hydrate(next: MemoryModel): void {
  if (model) return
  model = next
}

export function getModel(): MemoryModel {
  if (!model) throw new ApiError('Your account is still being set up.')
  return model
}
