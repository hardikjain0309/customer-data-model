import * as Popover from '@radix-ui/react-popover'
import { Command } from 'cmdk'
import { useMemo, useState } from 'react'
import type { LocationOption, MatchSuggestionView } from '../api'
import { formatSignals } from '../utils/format'
import { ConfidencePill } from './StatusPill'

export function LocationCombobox({
  label,
  value,
  options,
  suggestions,
  disabled,
  onChange,
}: {
  label: string
  value: string | null
  options: LocationOption[]
  suggestions: MatchSuggestionView[]
  disabled?: boolean
  onChange: (locationId: string | null) => void
}) {
  const [open, setOpen] = useState(false)
  const byId = useMemo(() => new Map(options.map(option => [option.id, option])), [options])
  const suggestionById = useMemo(
    () => new Map(suggestions.map(suggestion => [suggestion.location_id, suggestion])),
    [suggestions],
  )
  const others = useMemo(() => options.filter(option => !suggestionById.has(option.id)), [options, suggestionById])

  const selected = value ? byId.get(value) : undefined
  const selectedSuggestion = value ? suggestionById.get(value) : undefined

  function choose(locationId: string | null) {
    onChange(locationId)
    setOpen(false)
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild disabled={disabled}>
        <button type="button" className="combo-trigger" aria-label={label}>
          {selected ? (
            <span className="combo-trigger-value">
              <span className="combo-trigger-name">{selected.name}</span>
              <ConfidencePill confidence={selectedSuggestion?.confidence ?? null} />
            </span>
          ) : (
            <span className="muted">Select a location</span>
          )}
          <span className="combo-caret" aria-hidden="true">▾</span>
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="combo-content" align="start" sideOffset={4} collisionPadding={12}>
          <Command label={label} loop>
            <Command.Input className="combo-input" placeholder="Search name, address or city" autoFocus />
            <Command.List className="combo-list">
              <Command.Empty className="combo-empty">No location matches that search.</Command.Empty>
              {suggestions.length > 0 ? (
                <Command.Group heading="Suggested" className="combo-group">
                  {suggestions.map(suggestion => {
                    const option = byId.get(suggestion.location_id)
                    if (!option) return null
                    return (
                      <LocationItem
                        key={option.id}
                        option={option}
                        selected={option.id === value}
                        reason={formatSignals(suggestion.signals, suggestion.shared_words, suggestion.name_shared_words)}
                        confidence={suggestion}
                        onSelect={() => choose(option.id)}
                      />
                    )
                  })}
                </Command.Group>
              ) : null}
              <Command.Group heading={suggestions.length > 0 ? 'Other locations' : 'All locations'} className="combo-group">
                {others.map(option => (
                  <LocationItem
                    key={option.id}
                    option={option}
                    selected={option.id === value}
                    onSelect={() => choose(option.id)}
                  />
                ))}
              </Command.Group>
              {value ? (
                <Command.Group className="combo-group">
                  <Command.Item value="__clear" className="combo-item combo-clear" onSelect={() => choose(null)}>
                    Clear selection
                  </Command.Item>
                </Command.Group>
              ) : null}
            </Command.List>
          </Command>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

function LocationItem({
  option,
  selected,
  reason,
  confidence,
  onSelect,
}: {
  option: LocationOption
  selected: boolean
  reason?: string
  confidence?: MatchSuggestionView
  onSelect: () => void
}) {
  return (
    <Command.Item
      value={option.id}
      keywords={[option.name, option.full_address]}
      className="combo-item"
      data-current={selected || undefined}
      onSelect={onSelect}
    >
      <span className="combo-item-main">
        <span className="combo-item-name">
          {option.name}
          {option.is_active ? null : <span className="combo-closed">Closed</span>}
        </span>
        <span className="combo-item-address">{option.full_address}</span>
        {reason ? <span className="combo-item-reason">{reason}</span> : null}
      </span>
      {confidence ? <ConfidencePill confidence={confidence.confidence} /> : null}
    </Command.Item>
  )
}
