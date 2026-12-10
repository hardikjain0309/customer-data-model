import { getSourceDetail, listSourceSummaries } from '../mock/api'
import type { SourceDetail, SourceSummary } from './types'

export class SourcesService {
  list(): Promise<SourceSummary[]> {
    return listSourceSummaries()
  }

  get(sourceId: string): Promise<SourceDetail> {
    return getSourceDetail(sourceId)
  }
}

export const sourcesService = new SourcesService()
