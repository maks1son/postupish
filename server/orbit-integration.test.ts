import assert from 'node:assert/strict'
import test from 'node:test'
import { getEntryPhase } from '../src/components/product/application-phase.ts'
import { personalDay } from '../src/components/product/orbit/personal-day.ts'
import { workspaceFrom, workspaceKey, writeWorkspaceChanges } from '../src/components/product/orbit/workspace.ts'
import { participationFrom, type Participation } from '../src/components/product/season-data.ts'
import { applicationState, seasonTiming, stageFitsGrade } from '../src/components/product/season-status.ts'

const proof = {
  opportunityId: 'hse', season: '2026/2027', source: 'gmail-hse',
  messageId: 'fixture', receivedAt: '2026-09-10T12:00:00Z', phase: 'waiting-round',
} as const
const confirmed = {
  id: 'hse', status: 'registered', applicationPhase: 'waiting-round',
  stages: { registration: 'done', 'round-one': 'active' }, syncEvidence: proof,
} as const
const plan = { id: 'hse', status: 'planned', stages: { 'round-one': 'done' } } as const

test('a duplicate subscription cannot erase a verified status or a previously completed stage', () => {
  for (const raw of [[plan, confirmed], [confirmed, plan]]) {
    const entries = participationFrom(raw)
    assert.equal(entries.length, 1)
    assert.equal(applicationState(entries[0]), 'confirmed')
    assert.equal(getEntryPhase(entries[0]).locked, true)
    assert.deepEqual(entries[0].syncEvidence, proof)
    assert.deepEqual(entries[0].stages, { registration: 'done', 'round-one': 'done' })
    assert.deepEqual(participationFrom(entries), entries)
  }
  assert.equal(confirmed.stages['round-one'], 'active')
})

test('an account alone neither confirms a manual mark nor cancels a real submission', () => {
  const account = { ...plan, stages: {}, syncEvidence: { ...proof, phase: 'account-created' } }
  const manual = { id: 'hse', status: 'registered', applicationPhase: 'registration' }
  const submitted = { ...confirmed, syncEvidence: { ...proof, phase: 'submitted' } }
  assert.equal(applicationState(participationFrom([plan, account])[0]), 'none')
  for (const raw of [[manual, account], [account, manual]]) {
    const [entry] = participationFrom(raw)
    assert.equal(applicationState(entry), 'manual')
    assert.equal(getEntryPhase(entry).locked, false)
    assert.equal(getEntryPhase(entry).origin, 'Твоя отметка')
    assert.equal(entry.syncEvidence?.phase, 'account-created')
  }
  const [pending] = participationFrom([account, submitted, manual])
  assert.equal(applicationState(pending), 'submitted')
  assert.equal(getEntryPhase(pending).locked, true)
  assert.equal(applicationState(participationFrom([confirmed, submitted])[0]), 'confirmed')
  const [other] = participationFrom([{ ...confirmed, id: 'spbu' }])
  assert.equal(applicationState(other), 'manual')
  assert.equal(getEntryPhase(other).locked, false)
})

test('changing another mark preserves archived data, but an explicit untrack stays removed', () => {
  const key = 'postupish.participation.v1'
  const legacy = { id: 'old-event', status: 'waiting', stages: { old: 'done' } }
  const raw = [plan, { ...confirmed, stages: { ...confirmed.stages, old: 'done' } }, legacy]
  let stored = JSON.stringify(raw)
  const read = () => stored
  const write = (_: string, value: string) => { stored = value }
  const before = participationFrom(raw)
  const committed = { [key]: before }
  const next = [...before, { id: 'mos-economics', status: 'planned', stages: {} }]
  assert.equal(writeWorkspaceChanges(committed, { [key]: next }, write, read), true)
  const saved = JSON.parse(stored)
  assert.equal(saved.length, 3)
  assert.equal(saved[0].stages.old, 'done')
  assert.deepEqual(saved[2], legacy)
  assert.deepEqual(participationFrom(saved), next)
  assert.equal(writeWorkspaceChanges(committed, { [key]: next.slice(1) }, write, read), true)
  assert.deepEqual(JSON.parse(stored), [next[1], legacy])
})

test('edits retain unlisted universities, subjects and bookmarks without reselecting visible removals', () => {
  const bookmarks = 'postupish.selections.v1', scopes = 'postupish.season-subscriptions.v1'
  const raw = { profile: { grade: 9, universityIds: ['msu', 'old-university'] }, tasks: [{ id: 'task' }] }
  const user = workspaceFrom(raw, () => ['msu'])
  const next = { ...user, profile: { ...user.profile, name: 'Ира', universityIds: [] } }
  const keys: Record<string, string> = {
    [workspaceKey]: JSON.stringify(raw),
    [bookmarks]: JSON.stringify(['hse', 'hse', 'old-bookmark']),
    [scopes]: JSON.stringify(['economics', 'old-topic']),
  }
  const initial = { [workspaceKey]: user, [bookmarks]: ['hse'], [scopes]: ['economics'] }
  const current = { [workspaceKey]: next, [bookmarks]: ['spbu'], [scopes]: [] }
  let writes = 0
  const write = (key: string, data: string) => { writes++; keys[key] = data }
  const read = (key: string) => keys[key]
  assert.equal(writeWorkspaceChanges(initial, initial, write, read), true)
  assert.equal(writes, 0)
  assert.equal(writeWorkspaceChanges(initial, current, write, read), true)
  const fromDisk = JSON.parse(keys[workspaceKey])
  assert.deepEqual(fromDisk.profile.universityIds, ['old-university'])
  assert.deepEqual(fromDisk.tasks, raw.tasks)
  assert.deepEqual(JSON.parse(keys[bookmarks]), ['spbu', 'old-bookmark'])
  assert.deepEqual(JSON.parse(keys[scopes]), ['old-topic'])
  assert.deepEqual(next.profile.universityIds, [])
  assert.equal(writeWorkspaceChanges(initial, current, write, read), true)
  assert.equal(writes, 3)
})

test('the overview and personal agenda agree for every class-specific economics test', () => {
  const entry: Participation = { id: 'sibiriada', status: 'registered', stages: { registration: 'done' } }
  const now = new Date(2026, 11, 19, 12)
  const source = seasonTiming(entry.id, entry, now)
  for (const grade of ['7', '8', '9', '10', '11']) {
    const timing = seasonTiming(entry.id, entry, now, grade)
    const focus = personalDay({ grade, now, interests: [], savedIds: [], participation: [entry] }).focus
    assert.equal(timing.upcoming?.date, '2026-12-' + (31 - Number(grade)))
    assert.equal(timing.upcoming?.caption, 'Онлайн-тест · ' + grade + ' класс')
    assert.deepEqual(timing.upcoming, focus?.step)
    assert.deepEqual(timing.stages, source.stages)
  }
  assert.equal(seasonTiming(entry.id, entry, now, '').upcoming?.date, source.upcoming?.date)
})

test('only explicit grade labels filter personal dates; other classes do not become urgent or live', () => {
  assert.equal(stageFitsGrade('Финал · 8–9 классы · предварительно', '10'), false)
  assert.equal(stageFitsGrade('Финал · 8–9 классы · предварительно', '9'), true)
  assert.equal(stageFitsGrade('Финал · по расписанию профиля', '9'), true)
  assert.equal(stageFitsGrade('Тур · 11 класс', ''), true)
  const now = new Date(2026, 11, 20, 12)
  const today = seasonTiming('sibiriada', undefined, now, '7')
  assert.equal(today.today, undefined)
  assert.equal(today.status, 'next')
  assert.equal(today.upcoming?.date, '2026-12-24')
  const finals = seasonTiming('mos-ecology', undefined, now, '9')
  assert.equal(finals.upcoming?.date, '2027-02-28')
})
