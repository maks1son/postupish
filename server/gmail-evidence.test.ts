import test from 'node:test'
import assert from 'node:assert/strict'
import { applyMailEvidence } from '../src/components/product/gmail-evidence.ts'
const registration = { messageId: 'fixture-registration', receivedAt: '2026-09-01T12:00:00Z', phase: 'waiting-round', source: 'gmail-hse', season: '2026/2027' } as const
const results = { ...registration, messageId: 'fixture-results', receivedAt: '2026-11-01T12:00:00Z', phase: 'results' } as const
test('registration creates participation and later personal results update it', () => { const entries = applyMailEvidence([], [results, registration]); assert.equal(entries.length, 1); assert.equal(entries[0].applicationPhase, 'results'); assert.equal(entries[0].status, 'waiting') })
test('a result announcement without an existing participation does not create a registration', () => assert.deepEqual(applyMailEvidence([], [results]), []))
test('same evidence does not override a manual correction', () => { const entries = applyMailEvidence([], [registration]); entries[0].applicationPhase = 'round'; entries[0].status = 'active'; assert.equal(applyMailEvidence(entries, [registration]), entries) })
test('registration does not downgrade existing active participation', () => { const entries = applyMailEvidence([{ id: 'hse', status: 'active', stages: {}, applicationPhase: 'round' }], [registration]); assert.equal(entries[0].status, 'active'); assert.equal(entries[0].applicationPhase, 'round') })
test('finished participation remains finished on later result email', () => { const entries = applyMailEvidence([{ id: 'hse', status: 'finished', stages: {}, applicationPhase: 'finished' }], [results]); assert.equal(entries[0].applicationPhase, 'finished'); assert.equal(entries[0].status, 'finished') })
