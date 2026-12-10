import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { metricsService, sourcesService } from '../../api'
import type { MetricView, SourceOption } from '../../api'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { PageHeader } from '../../components/PageHeader'
import { SourceStatusPill } from '../../components/StatusPill'
import type { SystemType } from '../../model'
import { errorMessage } from '../../utils/apiError'
import { formatSystemType } from '../../utils/format'
import { checkFormula, normalizeFormula } from '../../utils/formula'
import { useAsync } from '../../utils/useAsync'

type Step = 1 | 2
type SystemFilter = 'all' | SystemType

export function MetricEditorPage() {
  const { metricId } = useParams()
  const sources = useAsync(() => sourcesService.options(), [])
  const metric = useAsync<MetricView | null>(
    () => (metricId ? metricsService.get(metricId) : Promise.resolve(null)),
    [metricId],
  )
  const backTo = metricId ? `/metrics/${metricId}` : '/metrics'
  const backLabel = metricId ? (metric.data?.name ?? 'Metric') : 'Metrics'

  const error = (!sources.data && sources.status === 'error' ? sources.error : null)
    ?? (metric.status === 'error' ? metric.error : null)
  if (error) {
    return (
      <main className="content">
        <Link className="back-link" to={backTo}>{backLabel}</Link>
        <ErrorState message={error} />
      </main>
    )
  }
  if (!sources.data || metric.status === 'loading') {
    return (
      <main className="content">
        <LoadingState label={metricId ? 'Loading metric…' : 'Loading sources…'} />
      </main>
    )
  }

  return (
    <MetricEditor
      key={metric.data?.id ?? 'new'}
      sources={sources.data}
      metric={metric.data}
      backTo={backTo}
      backLabel={backLabel}
    />
  )
}

function MetricEditor({
  sources,
  metric,
  backTo,
  backLabel,
}: {
  sources: SourceOption[]
  /** Null when creating. */
  metric: MetricView | null
  backTo: string
  backLabel: string
}) {
  const navigate = useNavigate()
  const editing = metric !== null
  const [step, setStep] = useState<Step>(editing ? 2 : 1)
  const [filter, setFilter] = useState<SystemFilter>('all')
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(metric?.bindings.map(binding => binding.source_id) ?? []),
  )
  const [formulas, setFormulas] = useState<Record<string, string>>(
    () => Object.fromEntries(metric?.bindings.map(binding => [binding.source_id, binding.formula]) ?? []),
  )
  const [name, setName] = useState(metric?.name ?? '')
  const [description, setDescription] = useState(metric?.description ?? '')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const editors = useRef(new Map<string, HTMLTextAreaElement>())

  const chosen = sources.filter(source => selected.has(source.id))
  const systemTypes = useMemo(() => [...new Set(sources.map(source => source.system_type))], [sources])
  const visible = filter === 'all' ? sources : sources.filter(source => source.system_type === filter)
  const hiddenSelected = chosen.filter(source => filter !== 'all' && source.system_type !== filter)

  const checks = new Map(chosen.map(source => [source.id, checkFormula(formulas[source.id] ?? '', source.columns_available)]))
  const formulaProblems = chosen.filter(source => {
    const check = checks.get(source.id)
    return !check || check.syntaxError !== null || check.unknown.length > 0 || check.columns.length === 0
  })
  const blocker = !name.trim()
    ? 'Name the metric to save it.'
    : formulaProblems.length > 0
      ? `Finish the formula for ${formulaProblems.map(source => source.name).join(', ')}.`
      : null

  function toggleSource(sourceId: string) {
    setSelected(previous => {
      const next = new Set(previous)
      if (next.has(sourceId)) next.delete(sourceId)
      else next.add(sourceId)
      return next
    })
  }

  function insertColumn(sourceId: string, column: string) {
    const element = editors.current.get(sourceId)
    const current = formulas[sourceId] ?? ''
    const start = element?.selectionStart ?? current.length
    const end = element?.selectionEnd ?? current.length
    const before = current.slice(0, start)
    const after = current.slice(end)
    const lead = before && !/[\s(]$/.test(before) ? ' ' : ''
    const trail = after && !/^[\s)]/.test(after) ? ' ' : ''
    const next = `${before}${lead}${column}${trail}${after}`
    setFormulas(previous => ({ ...previous, [sourceId]: next }))
    const caret = before.length + lead.length + column.length
    requestAnimationFrame(() => {
      element?.focus()
      element?.setSelectionRange(caret, caret)
    })
  }

  async function save() {
    if (blocker) return
    setSaving(true)
    setSaveError(null)
    const input = {
      name,
      description,
      note,
      bindings: chosen.map(source => ({ source_id: source.id, formula: normalizeFormula(formulas[source.id] ?? '') })),
    }
    try {
      const result = metric ? await metricsService.update(metric.id, input) : await metricsService.create(input)
      navigate('/metrics', { state: { effects: result.effects } })
    } catch (err) {
      setSaveError(errorMessage(err))
      setSaving(false)
    }
  }

  return (
    <main className="content">
      <Link className="back-link" to={backTo}>{backLabel}</Link>
      <PageHeader
        title={editing ? `Edit ${metric.name}` : 'Create new metric'}
        subtitle="Choose the sources that supply this metric, then write its formula for each one using that source's columns."
      />

      <ol className="stepper" aria-label="Steps">
        <li>
          <button
            type="button"
            className={step === 1 ? 'step active' : 'step'}
            aria-current={step === 1 ? 'step' : undefined}
            onClick={() => setStep(1)}
          >
            <span className="step-index">1</span>
            Select sources
            {chosen.length > 0 ? <span className="segment-count">{chosen.length}</span> : null}
          </button>
        </li>
        <li>
          <button
            type="button"
            className={step === 2 ? 'step active' : 'step'}
            aria-current={step === 2 ? 'step' : undefined}
            disabled={chosen.length === 0}
            onClick={() => setStep(2)}
          >
            <span className="step-index">2</span>
            Compose formulas
          </button>
        </li>
      </ol>

      {step === 1 ? (
        <section>
          <div className="matcher-toolbar">
            <div className="segmented" role="group" aria-label="Filter sources by system type">
              {(['all', ...systemTypes] as SystemFilter[]).map(type => (
                <button
                  key={type}
                  type="button"
                  className={filter === type ? 'segment active' : 'segment'}
                  aria-pressed={filter === type}
                  onClick={() => setFilter(type)}
                >
                  {type === 'all' ? 'All' : formatSystemType(type)}
                  <span className="segment-count">
                    {type === 'all' ? sources.length : sources.filter(source => source.system_type === type).length}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table matcher-table">
              <thead>
                <tr>
                  <th scope="col" className="check-cell"><span className="visually-hidden">Selected</span></th>
                  <th scope="col">Source</th>
                  <th scope="col">Status</th>
                  <th scope="col">Columns</th>
                </tr>
              </thead>
              <tbody>
                {visible.map(source => {
                  const checked = selected.has(source.id)
                  return (
                    <tr key={source.id} className={checked ? 'row-checked clickable' : 'clickable'} onClick={() => toggleSource(source.id)}>
                      <td className="check-cell">
                        <input
                          type="checkbox"
                          aria-label={`Use ${source.name}`}
                          checked={checked}
                          onClick={event => event.stopPropagation()}
                          onChange={() => toggleSource(source.id)}
                        />
                      </td>
                      <td>
                        <div className="primary-cell">{source.name}</div>
                        <div className="subline">{formatSystemType(source.system_type)}</div>
                      </td>
                      <td>
                        <SourceStatusPill status={source.status} />
                        {source.status === 'stale' ? <div className="subline">{source.status_reason}</div> : null}
                      </td>
                      <td>
                        <ul className="chips">
                          {source.columns_available.map(column => <li key={column}><code>{column}</code></li>)}
                        </ul>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className="editor-footer">
            <span className="muted">
              {chosen.length === 0
                ? 'Select at least one source.'
                : `${chosen.length} selected: ${chosen.map(source => source.name).join(', ')}.`}
              {hiddenSelected.length > 0 ? ` ${hiddenSelected.length} not shown by this filter.` : ''}
            </span>
            <span className="bulk-actions">
              <Link className="button-link ghost" to={backTo}>Cancel</Link>
              <button type="button" disabled={chosen.length === 0} onClick={() => setStep(2)}>
                Continue to formulas
              </button>
            </span>
          </div>
        </section>
      ) : (
        <section>
          <div className="panel">
            <h2>Definition</h2>
            <div className="field">
              <label htmlFor="metric-name">Name</label>
              <input
                id="metric-name"
                value={name}
                maxLength={80}
                placeholder="Net Sales"
                onChange={event => setName(event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="metric-description">What it means <span className="muted">(optional)</span></label>
              <textarea
                id="metric-description"
                rows={2}
                value={description}
                placeholder="Gross sales less discounts, comps and refunds. Excludes tax and tips."
                onChange={event => setDescription(event.target.value)}
              />
            </div>
          </div>

          {chosen.map(source => {
            const formula = formulas[source.id] ?? ''
            const check = checks.get(source.id)
            const problem = !formula.trim()
              ? null
              : check?.unknown.length
                ? `${source.name} has no ${check.unknown.length === 1 ? 'column' : 'columns'} ${check.unknown.join(', ')}.`
                : check?.syntaxError ?? (check?.columns.length === 0 ? `Use at least one ${source.name} column.` : null)
            const inputId = `formula-${source.id}`
            return (
              <div key={source.id} className="panel formula-panel">
                <div className="formula-head">
                  <div>
                    <h2>{source.name}</h2>
                    <span className="subline">
                      {formatSystemType(source.system_type)}
                      {source.status === 'stale' ? ` · Stale: ${source.status_reason}` : ''}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="ghost"
                    disabled={chosen.length === 1}
                    title={chosen.length === 1 ? 'A metric needs at least one source.' : undefined}
                    onClick={() => toggleSource(source.id)}
                  >
                    Remove source
                  </button>
                </div>
                <div className="field">
                  <span className="field-label" id={`${inputId}-columns`}>Columns · click to insert</span>
                  <ul className="chips" aria-labelledby={`${inputId}-columns`}>
                    {source.columns_available.map(column => (
                      <li key={column}>
                        <button
                          type="button"
                          className={check?.columns.includes(column) ? 'column-chip used' : 'column-chip'}
                          onClick={() => insertColumn(source.id, column)}
                        >
                          {column}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="field">
                  <label htmlFor={inputId}>Formula</label>
                  <textarea
                    id={inputId}
                    ref={element => {
                      if (element) editors.current.set(source.id, element)
                      else editors.current.delete(source.id)
                    }}
                    className={problem ? 'formula-input invalid' : 'formula-input'}
                    rows={2}
                    spellCheck={false}
                    value={formula}
                    placeholder={`e.g. ${source.columns_available.slice(0, 2).join(' - ')}`}
                    aria-invalid={problem ? true : undefined}
                    aria-describedby={`${inputId}-hint`}
                    onChange={event => setFormulas(previous => ({ ...previous, [source.id]: event.target.value }))}
                  />
                  <p id={`${inputId}-hint`} className={problem ? 'field-hint error' : 'field-hint'}>
                    {problem ?? (formula.trim()
                      ? `Uses ${check?.columns.join(', ')}.`
                      : 'Column names, numbers, + - * / and parentheses.')}
                  </p>
                </div>
              </div>
            )
          })}

          {editing ? (
            <div className="panel">
              <h2>Before you save</h2>
              <p>
                {metric.tables.length === 0
                  ? 'No table uses this metric yet, so saving changes nothing downstream.'
                  : `A formula change recomputes ${metric.tables.length === 1 ? '1 table' : `${metric.tables.length} tables`} on the next refresh: ${metric.tables.map(table => table.name).join(', ')}.`}
              </p>
              <div className="field">
                <label htmlFor="metric-note">Reason for the change <span className="muted">(optional, kept in version history)</span></label>
                <input
                  id="metric-note"
                  value={note}
                  maxLength={200}
                  placeholder="Exclude comps to match the P&L"
                  onChange={event => setNote(event.target.value)}
                />
              </div>
            </div>
          ) : null}

          {saveError ? <ErrorState message={saveError} /> : null}
          <div className="editor-footer">
            <span className="muted">{blocker ?? ''}</span>
            <span className="bulk-actions">
              <button type="button" className="ghost" disabled={saving} onClick={() => setStep(1)}>
                Back to sources
              </button>
              <button type="button" disabled={saving || blocker !== null} onClick={save}>
                {saving ? 'Saving…' : editing ? 'Save changes' : 'Create metric'}
              </button>
            </span>
          </div>
        </section>
      )}
    </main>
  )
}
