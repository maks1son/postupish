import type { Participation } from './season-data'
type Evidence = { messageId: string; receivedAt: string; phase: 'waiting-round' | 'results'; source: 'gmail-hse'; season: string }
export function applyMailEvidence(entries: Participation[], events: Evidence[]): Participation[] {
  let result = entries
  for (const event of [...events].sort((a, b) => a.receivedAt.localeCompare(b.receivedAt))) {
    if (event.source !== 'gmail-hse' || event.season !== '2026/2027') continue
    const entry = result.find(p => p.id === 'hse')
    if (!entry && event.phase !== 'waiting-round') continue
    if (entry?.syncEvidence && event.receivedAt <= entry.syncEvidence.receivedAt) continue
    const syncEvidence = { messageId: event.messageId, receivedAt: event.receivedAt, phase: event.phase, season: event.season }
    const phase = entry?.status === 'finished' ? entry.applicationPhase : event.phase === 'waiting-round' && entry && ['active', 'waiting'].includes(entry.status) ? entry.applicationPhase : event.phase
    const status = event.phase === 'results' ? (entry?.status === 'finished' ? 'finished' : 'waiting') : entry && ['active', 'waiting', 'finished'].includes(entry.status) ? entry.status : 'registered'
    const updated: Participation = { ...(entry || { id: 'hse', stages: {} }), status, applicationPhase: phase, syncEvidence }
    result = entry ? result.map(p => p.id === 'hse' ? updated : p) : [...result, updated]
  }
  return result
}
