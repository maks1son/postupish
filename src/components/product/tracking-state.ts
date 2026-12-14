import type { Participation } from './season-data'
import { evidenceLabels, isTrackingEvidence, providerForEvidence, type EvidencePhase } from './tracking-providers.ts'

const evidencePhases = {
  'account-created': 'registration',
  submitted: 'registration',
  'waiting-round': 'waiting-round',
  admitted: 'waiting-round',
  'round-submitted': 'waiting-results',
  results: 'results',
} as const satisfies Record<EvidencePhase, NonNullable<Participation['applicationPhase']>>

// Dates and legacy manual marks are not personal evidence.
export function verifiedTracking(entry: Participation) {
  const candidate = entry.syncEvidence
  const provider = candidate ? providerForEvidence(candidate) : undefined
  const evidence = isTrackingEvidence(candidate) && provider?.id === entry.id && Object.hasOwn(evidenceLabels, candidate.phase) ? candidate : undefined
  const result = evidence?.phase === 'results' || evidence?.phase === 'round-submitted'
  const registered = evidence && !['account-created','submitted'].includes(evidence.phase)
  return {
    evidence,
    phase: evidence ? evidencePhases[evidence.phase] : 'pending',
    label: evidence ? evidenceLabels[evidence.phase] : 'Ожидаем подтверждение',
    status: (result ? 'waiting' : evidence && evidence.phase !== 'account-created' ? 'registered' : 'planned') as Participation['status'],
    stages: (registered ? { registration: 'done' } : {}) as Participation['stages'],
  }
}

// For display and personal deadlines only. Keep the saved entry intact, even
// when an older manual conclusion conflicts with an organizer's current notice.
export function effectiveEntry(entry: Participation): Participation {
  const { evidence, status, stages } = verifiedTracking(entry)
  if (!evidence || evidence.phase === 'account-created') return entry
  const result = evidence.phase === 'results'
  const staleConclusion = !result && (entry.status === 'finished' ||
    entry.applicationPhase === 'finished' || entry.applicationPhase === 'results')
  const projection: Participation = {
    ...entry,
    status: result ? 'finished' : status,
    applicationPhase: evidencePhases[evidence.phase],
    // Neither results nor admission identify a completed round. Independent
    // manual marks survive unless they belong to the conflicting conclusion.
    stages: staleConclusion ? stages : { ...entry.stages, ...stages },
  }
  // This link belongs to a particular manual transition, not to the unrelated
  // notice. Keep it on disk so a later manual correction remains reversible.
  delete projection.submittedRound
  return projection
}
