import type { SystemType } from '../model'
import type { MatchConfidence, MatchSignal } from '../mock/types'

const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

const dateTime = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})

const SYSTEM_LABELS: Record<SystemType, string> = {
  pos: 'POS',
  labor: 'Labor',
  accounting: 'Accounting',
  inventory: 'Inventory',
  loyalty: 'Loyalty',
  marketplace: 'Marketplace',
  catering: 'Catering',
}

export function formatMoney(value: number): string {
  return money.format(value)
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return dateTime.format(date)
}

export function formatSystemType(type: SystemType): string {
  return SYSTEM_LABELS[type]
}

/** One label when every source is the same kind of system, otherwise Mixed. */
export function formatSystemTypes(types: SystemType[]): string {
  const distinct = [...new Set(types)]
  if (distinct.length === 0) return '—'
  return distinct.length === 1 ? SYSTEM_LABELS[distinct[0]] : 'Mixed'
}

export function formatCadence(cadence: 'hourly' | 'daily'): string {
  return cadence === 'hourly' ? 'Hourly' : 'Daily'
}

export function formatConfidence(confidence: MatchConfidence): string {
  return confidence === 'high' ? 'High' : 'Medium'
}

export function formatSignals(signals: MatchSignal[]): string {
  if (signals.includes('address')) return 'Address matches exactly'
  if (signals.includes('street') && signals.includes('city')) return 'Same street and city'
  if (signals.includes('street')) return 'Same street'
  return 'Same city'
}
