import test from 'node:test'
import assert from 'node:assert/strict'
import {
  TRACKING_SEASON,
  isTrackingEvidence,
  providerForEvidence,
  type TrackingEvidence,
} from '../src/components/product/tracking-providers.ts'
import { verifiedTracking } from '../src/components/product/tracking-state.ts'
import type { Participation } from '../src/components/product/season-data.ts'

test('providerForEvidence recognizes extension-based sources for supported olympiads', () => {
  const hseEvidence: TrackingEvidence = {
    opportunityId: 'hse',
    messageId: 'cabinet-hse-vp-9941',
    receivedAt: '2026-10-15T10:00:00.000Z',
    phase: 'waiting-round',
    season: TRACKING_SEASON,
    source: 'extension-hse',
  }
  const provider = providerForEvidence(hseEvidence)
  assert.ok(provider)
  assert.equal(provider?.id, 'hse')
  assert.equal(isTrackingEvidence(hseEvidence), true)

  const spbuEvidence: TrackingEvidence = {
    opportunityId: 'spbu',
    messageId: 'cabinet-spbu-3184',
    receivedAt: '2026-11-01T12:00:00.000Z',
    phase: 'submitted',
    season: TRACKING_SEASON,
    source: 'extension-spbu',
  }
  assert.equal(providerForEvidence(spbuEvidence)?.id, 'spbu')
  assert.equal(isTrackingEvidence(spbuEvidence), true)
})

test('extension evidence with mismatched opportunityId and source is strictly rejected', () => {
  const forged: TrackingEvidence = {
    opportunityId: 'hse',
    messageId: 'cabinet-forged-001',
    receivedAt: '2026-10-15T10:00:00.000Z',
    phase: 'waiting-round',
    season: TRACKING_SEASON,
    source: 'extension-spbu', // mismatched!
  }
  assert.equal(providerForEvidence(forged), undefined)
  assert.equal(isTrackingEvidence(forged), false)
})

test('verifiedTracking properly calculates status and stages from extension evidence', () => {
  const entry: Participation = {
    id: 'hse',
    status: 'planned',
    stages: {},
    syncEvidence: {
      opportunityId: 'hse',
      messageId: 'cabinet-hse-9941',
      receivedAt: '2026-10-15T10:00:00.000Z',
      phase: 'waiting-round',
      season: TRACKING_SEASON,
      source: 'extension-hse',
      participantCode: 'ВП-2026-9941',
      cabinetUrl: 'https://olymp.hse.ru/mmo/cabinet',
    },
  }

  const result = verifiedTracking(entry)
  assert.equal(result.phase, 'waiting-round')
  assert.equal(result.label, 'Регистрация подтверждена')
  assert.equal(result.status, 'registered')
  assert.equal(result.stages.registration, 'done')
})

test('extension evidence handles results phase without manual controls', () => {
  const entry: Participation = {
    id: 'lomonosov',
    status: 'registered',
    stages: { registration: 'done' },
    syncEvidence: {
      opportunityId: 'lomonosov',
      messageId: 'cabinet-msu-lom-7719',
      receivedAt: '2026-11-05T14:00:00.000Z',
      phase: 'results',
      season: TRACKING_SEASON,
      source: 'extension-lomonosov',
    },
  }

  const result = verifiedTracking(entry)
  assert.equal(result.phase, 'results')
  assert.equal(result.label, 'Результаты опубликованы')
  assert.equal(result.status, 'waiting')
})
