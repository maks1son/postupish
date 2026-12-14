import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applicationState, gradeFit, seasonTiming, stageHandled } from '../src/components/product/season-status.ts'
import { participationFrom, schedules, type Participation, type Stage } from '../src/components/product/season-data.ts'

const clock = () => new Date(2026, 11, 14, 12)
const stage = (data: Partial<Stage>): Stage => ({ title: 'Отбор', id: 'round', kind: 'round', dateLabel: 'декабрь', ...data })
test('season makes the ongoing selection visible and registration no longer urgent after a manual submission', () => {
  const fixtures = { item: [stage({ start: '2026-12-10', end: '2026-12-15' }), stage({ id: 'registration', kind: 'registration', title: 'Регистрация', start: '2026-12-09', end: '2026-12-14' })] }
  const fresh = seasonTiming('item', undefined, clock(), fixtures, [])
  assert.equal(fresh.registrationOpen, true)
  assert.equal(fresh.today?.caption, 'Отбор')
  const entry: Participation = { id: 'item', status: 'registered', stages: { registration: 'done' } }
  const submitted = seasonTiming('item', entry, clock(), fixtures, [])
  assert.equal(submitted.applied, 'manual')
  assert.equal(submitted.registrationOpen, false)
  assert.equal(submitted.upcoming?.date, '2026-12-15')
})
test('date-only stays valid that evening, a known time expires at its stated timezone', () => {
  const december14 = new Date('2026-12-14T20:00:00+03:00')
  const windows = [{ id: 'item', start: '2026-12-12', end: '2026-12-14', label: 'до 14 декабря' }]
  assert.equal(seasonTiming('item', undefined, december14, {}, windows).registrationOpen, true)
  const timed = windows.map(w => ({ ...w, closesAt: '2026-12-14T19:00:00+03:00' }))
  assert.equal(seasonTiming('item', undefined, december14, {}, timed).registrationOpen, false)
})
test('an announced closing date without a start is not an open registration; no dates are invented', () => {
  const withoutStart = seasonTiming('item', undefined, clock(), {}, [{ id: 'item', end: '2026-12-16', label: 'до 16 декабря' }])
  assert.equal(withoutStart.registrationOpen, false)
  assert.equal(withoutStart.registrationUnknown, true)
  assert.match(withoutStart.upcoming!.caption, /старт не подтверждён/)
  const unknown = seasonTiming('item', undefined, clock(), { item: [stage({ dateLabel: 'уточняется' })] }, [])
  assert.equal(unknown.status, 'unknown')
  assert.equal(unknown.upcoming, undefined)
})
test('selecting a season does not mark its entries as submitted', () => {
  assert.equal(applicationState({ id: 'item', status: 'planned', stages: {} }), 'none')
  assert.equal(applicationState(undefined), 'none')
})

test('a submitted single qualifier is not re-suggested, without mutating its saved stage or skipping a final', () => {
  const qualifier = stage({ id: 'qualifying', start: '2026-12-10', end: '2026-12-15' })
  const final = stage({ id: 'final', kind: 'final', start: '2027-02-01' })
  const entry: Participation = { id: 'item', status: 'active', applicationPhase: 'round', stages: { qualifying: 'active' } }
  const fixtures = { item: [qualifier, final] }
  const timing = seasonTiming('item', entry, clock(), fixtures, [])
  assert.equal(timing.today, undefined)
  assert.equal(timing.upcoming?.kind, 'final')
  assert.equal(timing.stages.length, 2)
  assert.equal(entry.stages.qualifying, 'active')
  assert.equal(stageHandled('another-id', entry, qualifier, fixtures.item), false)
  assert.equal(stageHandled('item', entry, final, fixtures.item), false)
  assert.equal(stageHandled('item', { ...entry, applicationPhase: 'registration' }, qualifier, fixtures.item), false)
  assert.equal(stageHandled('item', { ...entry, applicationPhase: 'waiting-results' }, qualifier, [qualifier]), true)
  assert.equal(stageHandled('item', { ...entry, applicationPhase: 'waiting-results' }, qualifier, fixtures.item), false)
})

test('waiting for an explicitly submitted qualifier is reversible without destroying earlier stage marks', () => {
  const id = 'mos-economics'
  const qualifier = schedules[id].find(s => s.kind === 'round')!
  const original: Participation = {
    id, status: 'waiting', applicationPhase: 'waiting-results',
    stages: { registration: 'done', [qualifier.id]: 'active' }, submittedRound: qualifier.id,
  }
  const [waiting] = participationFrom([original])
  assert.equal(stageHandled(id, waiting, qualifier), true)
  assert.equal(seasonTiming(id, waiting, clock()).upcoming?.kind, 'final')
  assert.equal(stageHandled(id, waiting, qualifier, [qualifier, stage({ id: 'later' })]), false)
  const [cleared] = participationFrom([{ ...original, status: 'planned', applicationPhase: 'documents' }])
  assert.equal(cleared.submittedRound, undefined)
  assert.equal(stageHandled(id, cleared, qualifier), false)
  assert.equal(cleared.stages[qualifier.id], 'active')
  const [prior] = participationFrom([{ ...cleared, stages: { [qualifier.id]: 'done' } }])
  assert.equal(stageHandled(id, prior, qualifier), true)
  const [unrelated] = participationFrom([{ ...original, submittedRound: 'wrong' }])
  assert.equal(unrelated.submittedRound, undefined)
  assert.equal(stageHandled(id, unrelated, qualifier), false)
  assert.equal(original.submittedRound, qualifier.id)
})

test('a general phase is not enough to dismiss a specific one of several rounds', () => {
  const one = stage({ id: 'one', end: '2026-12-14' })
  const two = stage({ id: 'two', end: '2026-12-15' })
  const entry: Participation = { id: 'item', status: 'active', applicationPhase: 'round', stages: { one: 'done' } }
  assert.equal(stageHandled('item', entry, one, [one, two]), true)
  assert.equal(stageHandled('item', entry, two, [one, two]), false)
  assert.equal(seasonTiming('item', entry, clock(), { item: [one, two] }, []).upcoming?.date, '2026-12-15')
})

test('opening a cabinet never completes work; a later manual mark remains useful without upgrading it to confirmation', () => {
  const qualifier = stage({ id: 'qualifying', end: '2026-12-15' })
  const account = {
    messageId: 'demo-account', receivedAt: '2026-09-11T08:30:00Z', opportunityId: 'spbu',
    source: 'gmail-spbu', season: '2026/2027', phase: 'account-created',
  } as const
  const entry: Participation = { id: 'spbu', status: 'planned', syncEvidence: account, stages: {} }
  assert.equal(stageHandled('spbu', entry, qualifier, [qualifier]), false)
  const sent: Participation = { ...entry, status: 'active', applicationPhase: 'round' }
  assert.equal(stageHandled('spbu', sent, qualifier, [qualifier]), true)
  assert.equal(applicationState(sent), 'manual')
  const verified: Participation = { ...entry, syncEvidence: { ...account, phase: 'round-submitted' } }
  assert.equal(stageHandled('spbu', verified, qualifier, [qualifier]), true)
  assert.equal(stageHandled('spbu', verified, qualifier, [qualifier, stage({ id: 'other' })]), false)
})

test('verified grade range does not turn a profile-specific reference into a global restriction', () => {
  assert.deepEqual(gradeFit('7–8 классы. Регистрация открыта.', '11'), { label: '7–8 классы', fits: false })
  assert.equal(gradeFit('5–11 классы. Дата по профилю.', '11')?.fits, true)
  assert.equal(gradeFit('Финальный отбор только для 9–11 классов.', '8'), null)
})

test('known cutoff still controls ongoing status once it is tomorrow locally', () => {
  const localAfterMidnight = new Date(2026, 11, 15, 0, 58, 59)
  const exactCutoff = new Date(localAfterMidnight.getTime() + 1000)
  const event = stage({ start: '2026-12-08', end: '2026-12-14', closesAt: exactCutoff.toISOString() })
  const before = seasonTiming('item', undefined, localAfterMidnight, { item: [event] }, [])
  assert.equal(before.today?.caption, 'Отбор')
  const after = seasonTiming('item', undefined, exactCutoff, { item: [event] }, [])
  assert.equal(after.today, undefined)
  assert.equal(after.upcoming, undefined)
})
