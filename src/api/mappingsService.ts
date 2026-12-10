import { assignMapping, bulkAssignMappings, removeMapping } from '../mock/api'
import type { AssignMappingInput, BulkAssignMappingInput, WriteResult } from './types'

export class MappingsService {
  assign(input: AssignMappingInput): Promise<WriteResult> {
    return assignMapping(input)
  }

  bulkAssign(input: BulkAssignMappingInput): Promise<WriteResult> {
    return bulkAssignMappings(input)
  }

  remove(mappingId: string): Promise<WriteResult> {
    return removeMapping(mappingId)
  }
}

export const mappingsService = new MappingsService()
