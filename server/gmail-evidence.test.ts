import test from 'node:test'
import assert from 'node:assert/strict'
import { applyMailEvidence } from '../src/components/product/gmail-evidence.ts'
const registration = { messageId: 'fixture-registration', receivedAt: '2026-09-01T12:00:00Z', phase: 'waiting-round', source: 'gmail-hse', season: '2026/2027' } as const
const results = { ...registration, messageId: 'fixture-results', receivedAt: '2026-11-01T12:00:00Z', phase: 'results' } as const
test('registration creates participation and later personal results update it', () => { const entries = applyMailEvidence([], [results, registration]); assert.equal(entries.length, 1); assert.equal(entries[0].applicationPhase, 'results'); assert.equal(entries[0].status, 'waiting') })
test('a result announcement without an existing participation does not create a registration', () => assert.deepEqual(applyMailEvidence([], [results]), []))
test('already processed evidence is idempotent', () => { const entries = applyMailEvidence([], [registration]); entries[0].applicationPhase = 'round'; entries[0].status = 'active'; assert.equal(applyMailEvidence(entries, [registration]), entries) })
test('registration replaces unverified legacy manual status', () => { const entries = applyMailEvidence([{ id: 'hse', status: 'active', stages: {}, applicationPhase: 'round' }], [registration]); assert.equal(entries[0].status, 'registered'); assert.equal(entries[0].applicationPhase, 'waiting-round') })
test('personal result replaces unverified legacy finished status', () => { const entries = applyMailEvidence([{ id: 'hse', status: 'finished', stages: {}, applicationPhase: 'finished' }], [results]); assert.equal(entries[0].applicationPhase, 'results'); assert.equal(entries[0].status, 'waiting') })
test('different olympiads receive isolated evidence and no duplicate entries', () => { const spbu={...registration,opportunityId:'spbu',source:'gmail-spbu',phase:'account-created'} as const;const msu={...registration,opportunityId:'lomonosov',source:'gmail-lomonosov',phase:'submitted'} as const;const entries=applyMailEvidence([], [registration,spbu,msu]);assert.deepEqual(entries.map(p=>p.id),['hse','spbu','lomonosov']);assert.equal(entries[1].status,'planned');assert.equal(entries[2].status,'registered');assert.equal(applyMailEvidence(entries,[registration,spbu,msu]),entries) })
test('forged provider pairing cannot update another olympiad',()=>assert.deepEqual(applyMailEvidence([], [{...registration,opportunityId:'spbu',source:'gmail-hse'}]),[]))
test('a late welcome email cannot undo a manual submission; registration evidence can confirm it', () => {
  const manual = { id: 'hse', status: 'registered', applicationPhase: 'registration', stages: { registration: 'done' } } as const
  const account = { ...registration, messageId: 'fixture-welcome', phase: 'account-created' } as const
  const entries = [manual]
  assert.equal(applyMailEvidence(entries, [account]), entries)
  const [confirmed] = applyMailEvidence(entries, [registration])
  assert.equal(confirmed.syncEvidence?.phase, 'waiting-round')
  assert.equal(confirmed.applicationPhase, 'waiting-round')
  assert.deepEqual(confirmed.stages, manual.stages)
})
test('finding an earlier submission after a welcome email advances only that application', () => {
  const account = { ...registration, messageId: 'fixture-welcome', phase: 'account-created', receivedAt: '2026-10-01T00:00:00Z' } as const
  const entries = applyMailEvidence([], [account])
  const submitted = { ...registration, phase: 'submitted' } as const
  const updated = applyMailEvidence(entries, [submitted])
  assert.equal(updated.length, 1)
  assert.equal(updated[0].syncEvidence?.phase, 'submitted')
  assert.equal(applyMailEvidence(updated, [account]), updated)
})
test('late account notice does not overwrite a submitted application',()=>{const submitted={...registration,opportunityId:'spbu',source:'gmail-spbu',phase:'submitted'} as const;const account={...submitted,receivedAt:'2026-10-01T12:00:00Z',phase:'account-created'} as const;const entries=applyMailEvidence([], [submitted,account]);assert.equal(entries[0].syncEvidence?.phase,'submitted')})
test('malformed, future-season and impossible evidence cannot change a participation',()=>{
  const invalid = [null, {}, {...registration,messageId:''}, {...registration,receivedAt:'not-a-date'}, {...registration,phase:'finished'}, {...registration,receivedAt:'2027-09-01T12:00:00Z'}, {...registration,source:'gmail-unknown'}]
  assert.deepEqual(applyMailEvidence([], invalid as any), [])
})
