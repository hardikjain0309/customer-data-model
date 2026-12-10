import { listLocationOptions, listLocationRows } from '../mock/api'
import type { LocationOption, LocationRow } from './types'

export class LocationsService {
  list(): Promise<LocationRow[]> {
    return listLocationRows()
  }

  options(): Promise<LocationOption[]> {
    return listLocationOptions()
  }
}

export const locationsService = new LocationsService()
