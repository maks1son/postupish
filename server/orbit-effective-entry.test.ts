import assert from 'node:assert/strict'
import test from 'node:test'
import { getEntryPhase } from '../src/components/product/application-phase.ts'
import { schedules, type Participation } from '../src/components/product/season-data.ts'
import { applicationState, seasonTiming } from '../src/components/product/season-status.ts'
import type { EvidencePhase, TrackingEvidence } from '../src/components/product/tracking-providers.ts'
import { effectiveEntry, verifiedTracking } from '../src/components/product/tracking-state.ts'

const now = new Date(2026, 11, 14, 12)
const proof = (phase: EvidencePhase): TrackingEvidence => ({
  opportunityId: 'hse', source: 'gmail-hse', messageId: 'fixture-' + phase,
  season: '2026/2027', receivedAt: '2026-11-18T10:00:00Z', phase,
})
const manual: Participation = {
  id: 'hse', status: 'active', applicationPhase: 'round', stages: { 'round-one': 'done' },
}

test('no proof, another provider or an account alone leaves manual marks intact and editable', () => {
  for (const syncEvidence of [
    undefined, proof('account-created'), { ...proof('waiting-round'), season: '2025/2026' },
    { ...proof('waiting-round'), source: 'gmail-spbu', opportunityId: 'spbu' },
  ]) {
    const raw = { ...manual, syncEvidence }
    const entry = effectiveEntry(raw)
    assert.equal(entry, raw)
    assert.equal(applicationState(entry), 'manual')
    assert.equal(getEntryPhase(entry).locked, false)
  }
})

test('a stale manual finish cannot suppress a confirmed registration or imply admission', () => {
  const raw: Participation = {
    id: 'hse', status: 'finished', applicationPhase: 'finished',
    stages: { final: 'done' }, syncEvidence: proof('waiting-round'),
  }
  const original = structuredClone(raw)
  const entry = effectiveEntry(raw)
  assert.deepEqual(raw, original)
  assert.deepEqual(effectiveEntry(entry), entry)
  assert.equal(entry.status, 'registered')
  assert.equal(entry.applicationPhase, 'waiting-round')
  assert.deepEqual(entry.stages, { registration: 'done' })
  assert.equal(getEntryPhase(entry).label, 'Регистрация подтверждена')
  assert.equal(getEntryPhase(entry).locked, true)
  assert.equal(seasonTiming('hse', entry, now).upcoming?.date, '2027-02-05')
  assert.equal(verifiedTracking(entry).evidence?.phase, 'waiting-round')
})

test('waiting for confirmation, admission, and waiting for results remain distinct', () => {
  const pending = effectiveEntry({ ...manual, syncEvidence: proof('submitted') })
  assert.equal(applicationState(pending), 'submitted')
  assert.equal(pending.stages.registration, undefined)
  assert.equal(pending.applicationPhase, 'registration')
  const admitted = effectiveEntry({ ...manual, syncEvidence: proof('admitted') })
  assert.equal(getEntryPhase(admitted).label, 'Допуск к туру подтверждён')
  assert.deepEqual(admitted.stages, { registration: 'done', 'round-one': 'done' })
  const sent = effectiveEntry({ ...manual, syncEvidence: proof('round-submitted') })
  assert.equal(sent.status, 'waiting')
  assert.equal(sent.applicationPhase, 'waiting-results')
  assert.equal(sent.stages['round-one'], 'done')
  assert.equal(sent.stages['round-two'], undefined)
  assert.deepEqual(manual.stages, { 'round-one': 'done' })
})

test('a verified notice does not borrow a previous manual link to a specific round', () => {
  const raw: Participation = {
    ...manual, status: 'waiting', applicationPhase: 'waiting-results',
    submittedRound: 'round-two', syncEvidence: proof('round-submitted'),
  }
  assert.equal(effectiveEntry(raw).submittedRound, undefined)
  assert.equal(raw.submittedRound, 'round-two')
  assert.equal(effectiveEntry({ ...raw, syncEvidence: proof('account-created') }).submittedRound, 'round-two')
})

test('published results close the personal path, not the public calendar or any inferred round', () => {
  const raw: Participation = {
    id: 'hse', status: 'waiting', applicationPhase: 'results', stages: {}, syncEvidence: proof('results'),
  }
  const timetable = structuredClone(schedules.hse)
  const entry = effectiveEntry(raw)
  assert.equal(entry.status, 'finished')
  assert.equal(entry.applicationPhase, 'results')
  assert.equal(getEntryPhase(entry).label, 'Результаты опубликованы')
  assert.equal(seasonTiming('hse', entry, now).upcoming, undefined)
  assert.equal(seasonTiming('hse', undefined, now).upcoming?.kind, 'final')
  assert.deepEqual(entry.stages, { registration: 'done' })
  assert.deepEqual(schedules.hse, timetable)
  assert.equal(raw.status, 'waiting')
  assert.deepEqual(raw.stages, {})
})
