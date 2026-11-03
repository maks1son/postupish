import type { Participation } from './season-data'
// Personal progress requires evidence. Calendar dates and old manual marks are not proof.
export function verifiedTracking(entry: Participation) {
  const evidence = entry.id === 'hse' && entry.syncEvidence?.season === '2026/2027' && ['waiting-round', 'results'].includes(entry.syncEvidence.phase) ? entry.syncEvidence : undefined
  const hasResults = evidence?.phase === 'results'
  return {
    evidence,
    phase: evidence ? (hasResults ? 'results' : 'waiting-round') : 'pending',
    label: evidence ? (hasResults ? 'Результаты опубликованы' : 'Регистрация подтверждена') : 'Ожидаем подтверждение',
    status: (evidence ? (hasResults ? 'waiting' : 'registered') : 'planned') as Participation['status'],
    stages: (evidence ? { registration: 'done' } : {}) as Participation['stages'],
  }
}
