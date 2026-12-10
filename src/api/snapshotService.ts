import { currentModelCounts, exportModelSnapshot, importModelSnapshot, readSnapshot } from '../mock/snapshot'
import type { ModelSnapshotCounts, ModelSnapshotFile } from '../mock/snapshot'
import type { WriteResult } from './types'

/** Testing only. Not part of the production API. */
export class SnapshotService {
  counts(): Promise<ModelSnapshotCounts> {
    return currentModelCounts()
  }

  download(): Promise<ModelSnapshotFile> {
    return exportModelSnapshot()
  }

  /** Checks a parsed file without applying it. Throws with a readable reason. */
  inspect(parsed: unknown): ModelSnapshotCounts {
    return readSnapshot(parsed).counts
  }

  upload(parsed: unknown): Promise<WriteResult> {
    return importModelSnapshot(parsed)
  }
}

export const snapshotService = new SnapshotService()
