import type { ReactNode } from 'react'
import type { SourceStatus } from '../model'
import type { MatchConfidence, MetricStatus, RawLocationStatus } from '../mock/types'
import { formatConfidence } from '../utils/format'

type Tone = 'good' | 'warn' | 'low' | 'neutral' | 'bad' | 'info'

export function StatusPill({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`pill pill-${tone}`}>{children}</span>
}

export function SourceStatusPill({ status }: { status: SourceStatus }) {
  return <StatusPill tone={status === 'fresh' ? 'good' : 'warn'}>{status === 'fresh' ? 'Fresh' : 'Stale'}</StatusPill>
}

export function MatchStatusPill({ status }: { status: RawLocationStatus }) {
  if (status === 'matched') return <StatusPill tone="good">Matched</StatusPill>
  if (status === 'suggested') return <StatusPill tone="warn">Suggested</StatusPill>
  return <StatusPill tone="bad">Unmatched</StatusPill>
}

/** Null means a person picked the location without a suggestion. */
export function ConfidencePill({ confidence }: { confidence: MatchConfidence | null }) {
  if (confidence === 'high') return <StatusPill tone="good">{formatConfidence(confidence)}</StatusPill>
  if (confidence === 'medium') return <StatusPill tone="warn">{formatConfidence(confidence)}</StatusPill>
  if (confidence === 'low') return <StatusPill tone="low">{formatConfidence(confidence)}</StatusPill>
  return <StatusPill tone="neutral">No suggestion</StatusPill>
}

export function MetricStatusPill({ status }: { status: MetricStatus }) {
  return (
    <StatusPill tone={status === 'active' ? 'good' : 'warn'}>
      {status === 'active' ? 'Active' : 'Deprecated'}
    </StatusPill>
  )
}
