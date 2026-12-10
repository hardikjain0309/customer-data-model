import { lazy, Suspense, useEffect, useState } from 'react'
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import { accountService, type SetupProgress } from './api'
import { AppShell } from './components/AppShell'
import { PageHeader } from './components/PageHeader'
import { SetupScreen } from './components/SetupScreen'
import { DashboardPage } from './pages/dashboard/DashboardPage'
import { LocationsPage } from './pages/locations/LocationsPage'
import { MetricDetailPage } from './pages/metrics/MetricDetailPage'
import { MetricEditorPage } from './pages/metrics/MetricEditorPage'
import { MetricsPage } from './pages/metrics/MetricsPage'
import { ModelSnapshotPage } from './pages/snapshot/ModelSnapshotPage'
import { RawLocationMatcherPage } from './pages/sources/RawLocationMatcherPage'
import { SourceCoverageDetailsPage } from './pages/sources/SourceCoverageDetailsPage'
import { SourceDetailPage } from './pages/sources/SourceDetailPage'
import { SourcesPage } from './pages/sources/SourcesPage'
import { TableDetailPage } from './pages/tables/TableDetailPage'
import { TableEditorPage } from './pages/tables/TableEditorPage'
import { TablesPage } from './pages/tables/TablesPage'
import { errorMessage } from './utils/apiError'
import { LoadingState } from './components/AsyncState'

const ModelVisualizerPage = lazy(() =>
  import('./pages/model/ModelVisualizerPage').then(module => ({ default: module.ModelVisualizerPage })),
)

export default function App() {
  const [progress, setProgress] = useState<SetupProgress>({ percent: 0, detail: 'Starting' })
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    setError(null)
    accountService.setup(next => {
      if (!cancelled) setProgress(next)
    }).then(
      () => {
        if (!cancelled) setReady(true)
      },
      (err: unknown) => {
        if (!cancelled) setError(errorMessage(err))
      },
    )
    return () => {
      cancelled = true
    }
  }, [attempt])

  if (!ready) {
    return (
      <SetupScreen
        progress={progress}
        error={error}
        onRetry={() => setAttempt(value => value + 1)}
      />
    )
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="locations" element={<LocationsPage />} />
          <Route path="locations/raw-locations" element={<RawLocationMatcherPage parent="locations" />} />
          <Route path="sources" element={<SourcesPage />} />
          <Route path="sources/raw-locations" element={<RawLocationMatcherPage parent="sources" />} />
          <Route path="sources/:sourceId" element={<SourceDetailPage />} />
          <Route path="sources/:sourceId/coverage" element={<SourceCoverageDetailsPage />} />
          <Route path="metrics" element={<MetricsPage />} />
          <Route path="metrics/new" element={<MetricEditorPage />} />
          <Route path="metrics/:metricId" element={<MetricDetailPage />} />
          <Route path="metrics/:metricId/edit" element={<MetricEditorPage />} />
          <Route path="tables" element={<TablesPage />} />
          <Route path="tables/new" element={<TableEditorPage />} />
          <Route path="tables/:tableId" element={<TableDetailPage />} />
          <Route path="tables/:tableId/edit" element={<TableEditorPage />} />
          <Route
            path="model"
            element={(
              <Suspense fallback={<main className="content"><LoadingState label="Loading visualizer…" /></main>}>
                <ModelVisualizerPage />
              </Suspense>
            )}
          />
          <Route path="snapshot" element={<ModelSnapshotPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

function NotFoundPage() {
  return (
    <main className="content">
      <PageHeader title="Page not found" subtitle="That page is not part of the Customer Data Model." />
      <Link to="/">Back to the dashboard</Link>
    </main>
  )
}
