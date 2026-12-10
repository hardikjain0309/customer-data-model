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

const shortDate = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' })

/** "2026-10-07" as "Wed, Oct 7". Dates carry no time, so they are read as UTC to avoid shifting a day. */
export function formatShortDate(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00Z`)
  return Number.isNaN(date.getTime()) ? isoDate : shortDate.format(date)
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return dateTime.format(date)
}

export function formatSystemType(type: SystemType): string {
  return SYSTEM_LABELS[type]
}

/** Each distinct system type once, in the order given. */
export function formatSystemTypes(types: SystemType[]): string {
  const distinct = [...new Set(types)]
  if (distinct.length === 0) return '—'
  return distinct.map(type => SYSTEM_LABELS[type]).join(', ')
}

export function formatCadence(cadence: 'hourly' | 'daily'): string {
  return cadence === 'hourly' ? 'Hourly' : 'Daily'
}

const CONFIDENCE_LABELS: Record<MatchConfidence, string> = { high: 'High', medium: 'Medium', low: 'Low' }

export function formatConfidence(confidence: MatchConfidence): string {
  return CONFIDENCE_LABELS[confidence]
}

function quoteWords(words: string[]): string {
  return words.map(word => `“${word.charAt(0).toUpperCase()}${word.slice(1)}”`).join(', ')
}

export function formatSignals(signals: MatchSignal[], sharedWords: string[] = [], nameWords: string[] = []): string {
  if (signals.includes('address')) return 'Address matches exactly'
  if (signals.includes('street') && signals.includes('city')) return 'Same street and city'
  if (signals.includes('street')) return 'Same street'
  if (signals.includes('city')) return 'Same city'
  const reasons = [
    sharedWords.length > 0 ? `Address shares ${quoteWords(sharedWords)}` : null,
    nameWords.length > 0 ? `Name ${sharedWords.length > 0 ? 'has' : 'shares'} ${quoteWords(nameWords)}` : null,
  ].filter(Boolean)
  return reasons.length > 0 ? reasons.join(' · ') : 'Shares a word'
}
