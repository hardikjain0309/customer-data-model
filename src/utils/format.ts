import type { SystemType } from '../model'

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

export function formatCadence(cadence: 'hourly' | 'daily'): string {
  return cadence === 'hourly' ? 'Hourly' : 'Daily'
}

/** Confidence is stored from 0 to 1. */
export function formatConfidence(confidence: number): string {
  return `${Math.round(confidence * 100)}%`
}
