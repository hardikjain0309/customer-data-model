import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { mappingsService } from '../../api'
import type { LocationOption, MatchConfidence, SourcedRawLocationView, SourceRefs } from '../../api'
import { ErrorState } from '../../components/AsyncState'
import { ConfirmUnmatchDialog } from '../../components/ConfirmUnmatchDialog'
import { EffectNote } from '../../components/EffectNote'
import { LocationCombobox } from '../../components/LocationCombobox'
import { MatchStatusPill } from '../../components/StatusPill'
import { errorMessage } from '../../utils/apiError'
import { formatConfidence, formatMoney } from '../../utils/format'

/** The location a person is about to match a raw location to. `auto` while it is still the system's pick. */
interface Draft {
  location_id: string | null
  auto: boolean
}

type Category = 'high' | 'medium' | 'low' | 'manual' | 'none' | 'matched'
type Filter = 'all' | Category

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'high', label: 'High selected' },
  { id: 'medium', label: 'Medium selected' },
  { id: 'low', label: 'Low selected' },
  { id: 'manual', label: 'Picked by hand' },
  { id: 'none', label: 'Nothing selected' },
  { id: 'matched', label: 'Matched' },
]

function selectedConfidence(row: SourcedRawLocationView, draft: Draft | undefined): MatchConfidence | null {
  if (!draft?.location_id) return null
  return row.suggestions.find(item => item.location_id === draft.location_id)?.confidence ?? null
}

function categoryOf(row: SourcedRawLocationView, draft: Draft | undefined): Category {
  if (row.status === 'matched') return 'matched'
  if (!draft?.location_id) return 'none'
  return selectedConfidence(row, draft) ?? 'manual'
}

/** Raw location ids are only unique within a source. */
function rowKey(row: SourcedRawLocationView): string {
  return `${row.source_id}:${row.external_id}`
}

function matchesSearch(row: SourcedRawLocationView, query: string): boolean {
  if (!query) return true
  const haystack = `${row.name} ${row.external_id} ${row.address ?? ''} ${row.match?.location_name ?? ''}`.toLowerCase()
  return haystack.includes(query)
}

/** Only a single high suggestion is picked for the user. Two highs mean the data disagrees. */
function autoPick(row: SourcedRawLocationView): Draft | undefined {
  const highs = row.suggestions.filter(item => item.confidence === 'high')
  return highs.length === 1 ? { location_id: highs[0].location_id, auto: true } : undefined
}

export function RawLocationsMatcher({
  rows,
  sources,
  locations,
  showSource = false,
  onChanged,
}: {
  rows: SourcedRawLocationView[]
  /** Every source a row can come from, with what an unmatch there would touch. */
  sources: SourceRefs[]
  locations: LocationOption[]
  /** Adds a Source column and filter, for raw locations from more than one source. */
  showSource?: boolean
  onChanged: () => void
}) {
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const [selection, setSelection] = useState<Set<string>>(() => new Set())
  const [filter, setFilter] = useState<Filter>('all')
  const [sourceFilter, setSourceFilter] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [pending, setPending] = useState<string | null>(null)
  const [effects, setEffects] = useState<string[] | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const feedbackRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setDrafts(previous => {
      const next: Record<string, Draft> = {}
      for (const row of rows) {
        if (row.status === 'matched') continue
        const draft = previous[rowKey(row)] ?? autoPick(row)
        if (draft) next[rowKey(row)] = draft
      }
      return next
    })
    setSelection(previous => {
      const open = new Set(rows.filter(row => row.status !== 'matched').map(rowKey))
      return new Set([...previous].filter(id => open.has(id)))
    })
  }, [rows])

  const categories = useMemo(() => {
    const map = new Map<string, Category>()
    for (const row of rows) map.set(rowKey(row), categoryOf(row, drafts[rowKey(row)]))
    return map
  }, [rows, drafts])

  const sourcesById = useMemo(() => new Map(sources.map(source => [source.id, source])), [sources])
  const query = search.trim().toLowerCase()
  /** Rows the source filter and search let through; the category filter counts over these. */
  const scoped = useMemo(
    () => rows.filter(row => (sourceFilter === 'all' || row.source_id === sourceFilter) && matchesSearch(row, query)),
    [rows, sourceFilter, query],
  )

  const counts = useMemo(() => {
    const result: Record<Filter, number> = { all: scoped.length, high: 0, medium: 0, low: 0, manual: 0, none: 0, matched: 0 }
    for (const row of scoped) result[categories.get(rowKey(row)) ?? 'none'] += 1
    return result
  }, [scoped, categories])

  const sourceCounts = useMemo(() => {
    const result = new Map<string, number>()
    for (const row of rows) result.set(row.source_id, (result.get(row.source_id) ?? 0) + 1)
    return result
  }, [rows])

  const visible = filter === 'all' ? scoped : scoped.filter(row => categories.get(rowKey(row)) === filter)
  const selectable = visible.filter(row => row.status !== 'matched' && drafts[rowKey(row)]?.location_id)
  const selectedVisible = selectable.filter(row => selection.has(rowKey(row)))
  const allSelected = selectable.length > 0 && selectedVisible.length === selectable.length

  const selectedRows = rows.filter(row => selection.has(rowKey(row)))
  const selectedSourceCount = new Set(selectedRows.map(row => row.source_id)).size
  const hiddenSelected = selectedRows.length - selectedVisible.length
  const breakdown = { high: 0, medium: 0, low: 0, manual: 0 }
  for (const row of selectedRows) {
    const category = categories.get(rowKey(row))
    if (category === 'high' || category === 'medium' || category === 'low' || category === 'manual') breakdown[category] += 1
  }

  function changeFilter(next: Filter) {
    setFilter(next)
    setSelection(new Set())
  }

  function changeSourceFilter(next: string) {
    setSourceFilter(next)
    setSelection(new Set())
  }

  function changeDraft(key: string, locationId: string | null) {
    setDrafts(previous => ({ ...previous, [key]: { location_id: locationId, auto: false } }))
    if (!locationId) {
      setSelection(previous => {
        const next = new Set(previous)
        next.delete(key)
        return next
      })
    }
  }

  function toggleRow(key: string, checked: boolean) {
    setSelection(previous => {
      const next = new Set(previous)
      if (checked) next.add(key)
      else next.delete(key)
      return next
    })
  }

  function toggleAllVisible(checked: boolean) {
    setSelection(previous => {
      const next = new Set(previous)
      for (const row of selectable) {
        if (checked) next.add(rowKey(row))
        else next.delete(rowKey(row))
      }
      return next
    })
  }

  async function run(key: string, write: () => Promise<{ effects: string[] }>) {
    setPending(key)
    setActionError(null)
    try {
      const result = await write()
      setEffects(result.effects)
      onChanged()
    } catch (err) {
      setEffects(null)
      setActionError(errorMessage(err))
    } finally {
      setPending(null)
      feedbackRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    }
  }

  function matchOne(row: SourcedRawLocationView) {
    const locationId = drafts[rowKey(row)]?.location_id
    if (!locationId) return
    void run(rowKey(row), () =>
      mappingsService.assign({ source_id: row.source_id, external_id: row.external_id, location_id: locationId }),
    )
  }

  function matchSelected() {
    const matches = selectedRows.flatMap(row => {
      const locationId = drafts[rowKey(row)]?.location_id
      return locationId ? [{ source_id: row.source_id, external_id: row.external_id, location_id: locationId }] : []
    })
    const sourceIds = [...new Set(matches.map(match => match.source_id))]
    void run('bulk', async () => {
      const result = sourceIds.length === 1
        ? await mappingsService.bulkAssign({
            source_id: sourceIds[0],
            matches: matches.map(({ external_id, location_id }) => ({ external_id, location_id })),
          })
        : await mappingsService.bulkAssignAcrossSources({ matches })
      setSelection(new Set())
      return result
    })
  }

  /** The raw location was wrong where it was, so it comes back with nothing picked rather than the same pick. */
  async function unmatchOne(row: SourcedRawLocationView) {
    const match = row.match
    if (!match) return
    await run(`unmatch:${rowKey(row)}`, async () => {
      const result = await mappingsService.remove(match.id)
      setDrafts(previous => ({ ...previous, [rowKey(row)]: { location_id: null, auto: false } }))
      return result
    })
  }

  const busy = pending !== null
  const autoCount = Object.values(drafts).filter(draft => draft.auto).length

  return (
    <section>
      {showSource ? null : <h2>Raw locations</h2>}
      <p className="lede">
        Pick the location each raw location belongs to, then match it. To move a matched raw location, unmatch it
        first.
        {autoCount > 0 ? ` ${autoCount} high-confidence picks were selected for you and are highlighted.` : ''}
      </p>

      <div ref={feedbackRef}>
        <EffectNote effects={effects} />
        {actionError ? <ErrorState message={actionError} /> : null}
      </div>

      <div className="matcher-toolbar">
        {showSource ? (
          <select
            aria-label="Filter raw locations by source"
            value={sourceFilter}
            onChange={event => changeSourceFilter(event.target.value)}
          >
            <option value="all">All sources ({rows.length})</option>
            {sources.map(source => (
              <option key={source.id} value={source.id}>
                {source.name} ({sourceCounts.get(source.id) ?? 0})
              </option>
            ))}
          </select>
        ) : null}
        <input
          type="search"
          className="matcher-search"
          placeholder="Search name, id, address or location"
          aria-label="Search raw locations"
          value={search}
          onChange={event => setSearch(event.target.value)}
        />
        <div className="segmented" role="group" aria-label="Filter raw locations by what is selected">
          {FILTERS.map(item => (
            <button
              key={item.id}
              type="button"
              className={filter === item.id ? 'segment active' : 'segment'}
              aria-pressed={filter === item.id}
              onClick={() => changeFilter(item.id)}
            >
              {item.label}
              <span className="segment-count">{counts[item.id]}</span>
            </button>
          ))}
        </div>
      </div>

      {selection.size > 0 ? (
        <div className="bulk-bar" role="region" aria-label="Bulk match">
          <span>
            <strong>
              {selection.size} selected
              {showSource && selectedSourceCount > 1 ? ` across ${selectedSourceCount} sources` : ''}
            </strong>
            <span className="bulk-breakdown">
              {[
                breakdown.high ? `${breakdown.high} high` : null,
                breakdown.medium ? `${breakdown.medium} medium` : null,
                breakdown.low ? `${breakdown.low} low` : null,
                breakdown.manual ? `${breakdown.manual} picked by hand` : null,
                hiddenSelected > 0 ? `${hiddenSelected} hidden by search` : null,
              ].filter(Boolean).join(' · ')}
            </span>
          </span>
          <span className="bulk-actions">
            <button type="button" className="ghost" disabled={busy} onClick={() => setSelection(new Set())}>
              Clear
            </button>
            <button type="button" disabled={busy} onClick={matchSelected}>
              {pending === 'bulk' ? 'Matching…' : `Match ${selection.size}`}
            </button>
          </span>
        </div>
      ) : null}

      <div className="table-wrap">
        <table className="data-table matcher-table">
          <thead>
            <tr>
              <th scope="col" className="check-cell">
                <input
                  type="checkbox"
                  aria-label="Select every row shown that has a location picked"
                  checked={allSelected}
                  ref={element => {
                    if (element) element.indeterminate = selectedVisible.length > 0 && !allSelected
                  }}
                  disabled={selectable.length === 0 || busy}
                  onChange={event => toggleAllVisible(event.target.checked)}
                />
              </th>
              {showSource ? <th scope="col">Source</th> : null}
              <th scope="col">Raw location</th>
              <th scope="col" className="num">Sales, last 30 days</th>
              <th scope="col">Status</th>
              <th scope="col">Match to</th>
              <th scope="col"><span className="visually-hidden">Action</span></th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td colSpan={showSource ? 7 : 6} className="empty-row">No raw locations in this view.</td>
              </tr>
            ) : null}
            {visible.map(row => (
              <RawLocationRow
                key={rowKey(row)}
                row={row}
                showSource={showSource}
                draft={drafts[rowKey(row)]}
                locations={locations}
                checked={selection.has(rowKey(row))}
                busy={busy}
                pending={pending === rowKey(row)}
                onToggle={checked => toggleRow(rowKey(row), checked)}
                onDraft={locationId => changeDraft(rowKey(row), locationId)}
                onMatch={() => matchOne(row)}
                unmatch={row.match ? (
                  <ConfirmUnmatchDialog
                    rawName={row.name}
                    locationName={row.match.location_name}
                    sourceName={row.source_name}
                    sales={row.last_30d_sales}
                    metrics={sourcesById.get(row.source_id)?.metrics ?? []}
                    tables={sourcesById.get(row.source_id)?.tables ?? []}
                    disabled={busy}
                    onConfirm={() => unmatchOne(row)}
                  />
                ) : null}
              />
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function RawLocationRow({
  row,
  showSource,
  draft,
  locations,
  checked,
  busy,
  pending,
  onToggle,
  onDraft,
  onMatch,
  unmatch,
}: {
  row: SourcedRawLocationView
  showSource: boolean
  draft: Draft | undefined
  locations: LocationOption[]
  checked: boolean
  busy: boolean
  pending: boolean
  onToggle: (checked: boolean) => void
  onDraft: (locationId: string | null) => void
  onMatch: () => void
  unmatch: ReactNode
}) {
  const matched = row.status === 'matched'
  const hasPick = Boolean(draft?.location_id)
  const auto = !matched && draft?.auto === true
  const confidence = selectedConfidence(row, draft)
  const highCount = row.suggestions.filter(item => item.confidence === 'high').length

  return (
    <tr className={auto ? 'row-auto' : checked ? 'row-checked' : undefined}>
      <td className="check-cell">
        <input
          type="checkbox"
          aria-label={showSource ? `Select ${row.name} in ${row.source_name}` : `Select ${row.name}`}
          checked={checked}
          disabled={matched || !hasPick || busy}
          onChange={event => onToggle(event.target.checked)}
        />
      </td>
      {showSource ? (
        <td><Link to={`/sources/${row.source_id}`}>{row.source_name}</Link></td>
      ) : null}
      <td>
        <div className="primary-cell">{row.name}</div>
        <div className="subline">{row.external_id}</div>
        <div className="subline">{row.address ?? 'No address from this source'}</div>
      </td>
      <td className="num">{formatMoney(row.last_30d_sales)}</td>
      <td>
        <MatchStatusPill status={row.status} />
        {!matched && row.suggestions.length > 0 ? (
          <div className="subline">
            {row.suggestions.length} suggestion{row.suggestions.length === 1 ? '' : 's'}
          </div>
        ) : null}
      </td>
      <td>
        {matched && row.match ? (
          <>
            <div className="primary-cell">{row.match.location_name}</div>
            <div className="subline">
              {row.match.confidence ? `From a ${formatConfidence(row.match.confidence).toLowerCase()}-confidence suggestion` : 'Picked by hand'}
            </div>
          </>
        ) : (
          <>
            <LocationCombobox
              label={`Location for ${row.name}`}
              value={draft?.location_id ?? null}
              options={locations}
              suggestions={row.suggestions}
              disabled={busy}
              onChange={onDraft}
            />
            {auto ? <div className="auto-tag">Auto-selected · high confidence</div> : null}
            {!auto && hasPick && confidence === null ? (
              <div className="subline">Not one of the suggestions</div>
            ) : null}
            {!hasPick && highCount > 1 ? (
              <div className="subline">{highCount} locations share this exact address. Pick one.</div>
            ) : null}
            {!hasPick && row.suggestions.length === 0 ? (
              <div className="subline">No suggestion. Search by name or city.</div>
            ) : null}
          </>
        )}
      </td>
      <td>
        {matched ? unmatch : (
          <button type="button" disabled={!hasPick || busy} onClick={onMatch}>
            {pending ? 'Matching…' : 'Match'}
          </button>
        )}
      </td>
    </tr>
  )
}
