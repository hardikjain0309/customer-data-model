import { getSourceCoverage, getSourceDetail, listSourceOptions, listSourceSummaries } from '../mock/api'
import type { SourceCoverage, SourceDetail, SourceOption, SourceSummary } from './types'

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

  coverage(sourceId: string): Promise<SourceCoverage> {
    return getSourceCoverage(sourceId)
  }
}

export const sourcesService = new SourcesService()
