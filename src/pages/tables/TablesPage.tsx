import { Link } from 'react-router-dom'
import { tablesService } from '../../api'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { EmptyState } from '../../components/EmptyState'
import { PageHeader } from '../../components/PageHeader'
import { useAsync } from '../../utils/useAsync'

export function TablesPage() {
  const tables = useAsync(() => tablesService.list(), [])

  return (
    <main className="content">
      <PageHeader
        title="Tables"
        subtitle="Datasets the dashboards query. Each column refers to one metric."
      />
      {!tables.data && tables.status === 'error' ? <ErrorState message={tables.error ?? 'Tables could not be loaded.'} /> : null}
      {!tables.data && tables.status !== 'error' ? <LoadingState label="Loading tables…" /> : null}
      {tables.data && tables.data.length === 0 ? (
        <EmptyState title="No tables yet">
          Sales, labor, and close datasets will be seeded onto the metrics. Until then, nothing here is ready to query.
        </EmptyState>
      ) : null}
      {tables.data && tables.data.length > 0 ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Table</th>
                <th scope="col">Columns</th>
                <th scope="col">Sources</th>
              </tr>
            </thead>
            <tbody>
              {tables.data.map(table => (
                <tr key={table.id}>
                  <td>
                    <div className="primary-cell">
                      <Link to={`/tables/${table.id}`}>{table.name}</Link>
                    </div>
                    <div className="subline">{table.description}</div>
                  </td>
                  <td>{table.columns.map(column => column.name).join(', ') || 'None'}</td>
                  <td>{table.sources.map(source => source.name).join(', ') || 'None'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </main>
  )
}
