import { getSourceDetail, listSourceOptions, listSourceSummaries } from '../mock/api'
import type { SourceDetail, SourceOption, SourceSummary } from './types'

export class SourcesService {
  list(): Promise<SourceSummary[]> {
    return listSourceSummaries()
  }

  get(sourceId: string): Promise<SourceDetail> {
    return getSourceDetail(sourceId)
  }

  options(): Promise<SourceOption[]> {
    return listSourceOptions()
  }
}

export const sourcesService = new SourcesService()
