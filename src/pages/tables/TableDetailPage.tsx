import { Link, useParams } from 'react-router-dom'
import { tablesService } from '../../api'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { PageHeader } from '../../components/PageHeader'
import { useAsync } from '../../utils/useAsync'

export function TableDetailPage() {
  const { tableId } = useParams()
  const table = useAsync(() => {
    if (!tableId) return Promise.reject(new Error('Missing table.'))
    return tablesService.get(tableId)
  }, [tableId])

  if (!table.data && table.status === 'error') {
    return (
      <main className="content">
        <Link className="back-link" to="/tables">Tables</Link>
        <ErrorState message={table.error ?? 'That table does not exist.'} />
      </main>
    )
  }
  if (!table.data) {
    return (
      <main className="content">
        <LoadingState label="Loading table…" />
      </main>
    )
  }

  const detail = table.data

  return (
    <main className="content">
      <Link className="back-link" to="/tables">Tables</Link>
      <PageHeader title={detail.name} subtitle={detail.description} />

      <section>
        <h2>Columns</h2>
        {detail.columns.length === 0 ? <p>This table has no columns yet.</p> : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Column</th>
                  <th scope="col">Metric</th>
                </tr>
              </thead>
              <tbody>
                {detail.columns.map(column => (
                  <tr key={column.name}>
                    <td>{column.name}</td>
                    <td>
                      {column.metric_name
                        ? <Link to={`/metrics/${column.metric_id}`}>{column.metric_name}</Link>
                        : 'Missing metric'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel">
        <h2>Sources behind this table</h2>
        {detail.sources.length === 0 ? <p>No sources feed this table yet.</p> : (
          <ul className="ref-list">
            {detail.sources.map(source => (
              <li key={source.id}><Link to={`/sources/${source.id}`}>{source.name}</Link></li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel">
        <h2>Edit table</h2>
        <p>Columns are added and removed here. A column refers to one metric.</p>
      </section>
    </main>
  )
}
