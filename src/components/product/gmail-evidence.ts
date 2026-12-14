import type { Participation } from './season-data'
import { isTrackingEvidence, providerForEvidence, type TrackingEvidence } from './tracking-providers.ts'
export function applyMailEvidence(entries: Participation[], events: TrackingEvidence[]): Participation[] {
  let result = entries
  for (const event of events.filter(isTrackingEvidence).sort((a,b) => Date.parse(a.receivedAt) - Date.parse(b.receivedAt))) {
    const provider = providerForEvidence(event)
    if (!provider || event.season !== '2026/2027') continue
    const entry = result.find(p => p.id === provider.id)
    if (!entry && ['results','round-submitted','admitted'].includes(event.phase)) continue
    // A cabinet is not an application. A late welcome email must not undo the
    // student's mark or block an earlier submission found on a later sync.
    if (event.phase === 'account-created' && entry && entry.status !== 'planned') continue
    const supersedesAccount = entry?.syncEvidence?.phase === 'account-created' && event.phase !== 'account-created'
    if (!supersedesAccount && entry?.syncEvidence && isTrackingEvidence(entry.syncEvidence) && Date.parse(event.receivedAt) <= Date.parse(entry.syncEvidence.receivedAt)) continue
    if (entry?.syncEvidence && event.phase === 'account-created' && entry.syncEvidence.phase !== 'account-created') continue
    if (entry?.syncEvidence && ['submitted','waiting-round'].includes(event.phase) && ['admitted','results','round-submitted'].includes(entry.syncEvidence.phase)) continue
    const syncEvidence: TrackingEvidence = { messageId: event.messageId, receivedAt: event.receivedAt, phase: event.phase, season: event.season, opportunityId: provider.id, source: `gmail-${provider.id}` }
    const applicationPhase = event.phase === 'results' ? 'results' : event.phase === 'round-submitted' ? 'waiting-results' : ['waiting-round','admitted'].includes(event.phase) ? 'waiting-round' : 'registration'
    const status: Participation['status'] = ['results','round-submitted'].includes(event.phase) ? 'waiting' : event.phase === 'account-created' ? 'planned' : 'registered'
    const updated: Participation = { ...(entry || { id: provider.id, stages: {} }), status, applicationPhase, syncEvidence }
    result = entry ? result.map(p => p.id === provider.id ? updated : p) : [...result, updated]
  }
  return result
}
