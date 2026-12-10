import type { ReactNode } from 'react'
import type { SourceStatus } from '../model'
import type { MappingStatus, MetricStatus } from '../mock/types'
import { formatConfidence } from '../utils/format'

type Tone = 'good' | 'warn' | 'neutral' | 'bad'

export function StatusPill({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`pill pill-${tone}`}>{children}</span>
}

export function SourceStatusPill({ status }: { status: SourceStatus }) {
  return <StatusPill tone={status === 'fresh' ? 'good' : 'warn'}>{status === 'fresh' ? 'Fresh' : 'Stale'}</StatusPill>
}

export function MappingStatusPill({ status, confidence }: { status: MappingStatus; confidence?: number | null }) {
  if (status === 'matched') return <StatusPill tone="good">Matched</StatusPill>
  if (status === 'suggested') {
    const label = confidence == null ? 'Suggested' : `Suggested ${formatConfidence(confidence)}`
    return <StatusPill tone="warn">{label}</StatusPill>
  }
  return <StatusPill tone="bad">Unmatched</StatusPill>
}

export function MetricStatusPill({ status }: { status: MetricStatus }) {
  return (
    <StatusPill tone={status === 'active' ? 'good' : 'warn'}>
      {status === 'active' ? 'Active' : 'Deprecated'}
    </StatusPill>
  )
}
