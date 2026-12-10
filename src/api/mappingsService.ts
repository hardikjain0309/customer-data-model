import { assignMapping, bulkAssignAcrossSources, bulkAssignMappings, listAllRawLocations, removeMapping } from '../mock/api'
import type {
  AssignMappingInput,
  BulkAssignMappingInput,
  CrossSourceBulkAssignInput,
  RawLocationsOverview,
  WriteResult,
} from './types'

export class MappingsService {
  /** Every raw location on every source, with what an unmatch would touch per source. */
  overview(): Promise<RawLocationsOverview> {
    return listAllRawLocations()
  }

  assign(input: AssignMappingInput): Promise<WriteResult> {
    return assignMapping(input)
  }

  bulkAssign(input: BulkAssignMappingInput): Promise<WriteResult> {
    return bulkAssignMappings(input)
  }

  bulkAssignAcrossSources(input: CrossSourceBulkAssignInput): Promise<WriteResult> {
    return bulkAssignAcrossSources(input)
  }

  remove(mappingId: string): Promise<WriteResult> {
    return removeMapping(mappingId)
  }
}

export const mappingsService = new MappingsService()
