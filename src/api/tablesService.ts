import { createTable, deleteTable, getTable, listTables, updateTable } from '../mock/api'
import type { TableInput, TableView, TableWriteResult, WriteResult } from './types'

export class TablesService {
  list(): Promise<TableView[]> {
    return listTables()
  }

  get(tableId: string): Promise<TableView> {
    return getTable(tableId)
  }

  create(input: TableInput): Promise<TableWriteResult> {
    return createTable(input)
  }

  update(tableId: string, input: TableInput): Promise<TableWriteResult> {
    return updateTable(tableId, input)
  }

  remove(tableId: string): Promise<WriteResult> {
    return deleteTable(tableId)
  }
}

export const tablesService = new TablesService()
