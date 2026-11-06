import type { Participation } from './season-data'
import { evidenceLabels, isTrackingEvidence, providerForEvidence } from './tracking-providers.ts'
// Dates and legacy manual marks are not personal evidence.
export function verifiedTracking(entry: Participation) {
  const candidate = entry.syncEvidence
  const provider = candidate ? providerForEvidence(candidate) : undefined
  const evidence = isTrackingEvidence(candidate) && provider?.id === entry.id && Object.hasOwn(evidenceLabels, candidate.phase) ? candidate : undefined
  const result = evidence?.phase === 'results' || evidence?.phase === 'round-submitted'
  const registered = evidence && !['account-created','submitted'].includes(evidence.phase)
  return {
    evidence,
    phase: !evidence ? 'pending' : evidence.phase === 'results' ? 'results' : evidence.phase === 'round-submitted' ? 'waiting-results' : ['account-created','submitted'].includes(evidence.phase) ? 'registration' : 'waiting-round',
    label: evidence ? evidenceLabels[evidence.phase] : 'Ожидаем подтверждение',
    status: (result ? 'waiting' : evidence && evidence.phase !== 'account-created' ? 'registered' : 'planned') as Participation['status'],
    stages: (registered ? { registration: 'done' } : {}) as Participation['stages'],
  }
}
