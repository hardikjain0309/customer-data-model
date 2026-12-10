import { getTable, listTables } from '../mock/api'
import type { TableView } from './types'

export class TablesService {
  list(): Promise<TableView[]> {
    return listTables()
  }

  get(tableId: string): Promise<TableView> {
    return getTable(tableId)
  }
}

export const tablesService = new TablesService()
