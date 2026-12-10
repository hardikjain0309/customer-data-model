import { assignMapping, removeMapping } from '../mock/api'
import type { AssignMappingInput, WriteResult } from './types'

export class MappingsService {
  assign(input: AssignMappingInput): Promise<WriteResult> {
    return assignMapping(input)
  }

  remove(mappingId: string): Promise<WriteResult> {
    return removeMapping(mappingId)
  }
}

export const mappingsService = new MappingsService()
