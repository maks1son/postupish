import assert from 'node:assert/strict'
import { test } from 'node:test'
import { personalDay } from '../src/components/product/orbit/personal-day.ts'
import { resolveAudience } from '../src/components/product/season-audience.ts'
import type { Participation } from '../src/components/product/season-data.ts'
import { compileSeasonQueue, partitionQueue, queueGroup, type QueueEntry } from '../src/components/product/season-queue.ts'
import { seasonFamilies } from '../src/components/product/season-taxonomy.ts'

const monday = new Date('2026-12-14T12:00:00')
const dashboard = (input: Partial<Parameters<typeof personalDay>[0]> = {}) => personalDay({
  interests: ['Экономика'], grade: '11', now: monday, participation: [], savedIds: [], ...input,
})
const plans = (...ids: string[]): Participation[] => ids.map(id => ({ id, status: 'planned', stages: {} }))
const ids = (rows: readonly QueueEntry[]) => rows.map(row => row.id)
const sorted = (rows: readonly QueueEntry[]) => ids(rows).sort()

test('14 Dec: economics links are two disjoint filters, not two labels for the same six rows', () => {
  const rows = compileSeasonQueue(['economics'], [], monday, '11')
  const { urgent, ongoing, admission, current } = partitionQueue(rows)
  assert.deepEqual(ids(urgent), ['mos-economics', 'mos-finance', 'sibiriada'])
  assert.deepEqual(sorted(ongoing), ['finatlon', 'finatlon-digital', 'gazprom'])
  assert.equal(admission.length, 0)
  assert.deepEqual(ids(current), [...ids(urgent), ...ids(ongoing)])
  assert.deepEqual(ids(partitionQueue(rows, '2026-12').current), ids(urgent))
  assert.deepEqual(ids(partitionQueue(rows, '2027-01').current), ids(ongoing))
  assert.equal(partitionQueue(rows, '2027-02').current.length, 0)
  for (const interest of ['Экономика', 'Финграм', 'Предпринимательство']) {
    const day = dashboard({ interests: [interest] })
    assert.deepEqual(day.subjects.map(s => s.id), ['economics'])
    const linked = day.topicQueue('economics')
    assert.deepEqual(ids(linked.urgent), ids(urgent))
    assert.deepEqual(ids(linked.ongoing), ids(ongoing))
  }
})

test('personal links use the real cutoff and completed stages, not a calendar-day or fixed-count snapshot', () => {
  const cutoff = Date.parse('2026-12-14T23:59:00+03:00')
  const before = dashboard({ now: new Date(cutoff - 1000) })
  const after = dashboard({ now: new Date(cutoff) })
  assert.equal(before.focus?.item.id, 'mos-economics')
  assert.equal(after.focus?.item.id, 'mos-finance')
  assert(ids(before.topicQueue('economics').urgent).includes('mos-economics'))
  assert(!ids(after.topicQueue('economics').current).includes('mos-economics'))
  const participation: Participation[] = [
    { id: 'mos-economics', status: 'registered', stages: { registration: 'done' } },
    { id: 'mos-finance', status: 'active', stages: { registration: 'done', qualifying: 'done' } },
  ]
  const snapshot = structuredClone(participation)
  const day = dashboard({ participation })
  assert.equal(day.focus?.item.id, 'mos-economics')
  assert.equal(day.focus.step?.kind, 'round')
  assert.equal(day.focus.submitting, false)
  assert.deepEqual(ids(day.topicQueue('economics').urgent), ['mos-economics', 'sibiriada'])
  assert.deepEqual(participation, snapshot)
})

test('a saved exception is not a fifth-grader’s action; the unfiltered timetable remains accessible', () => {
  const legacy = ['finatlon', 'finatlon-digital', 'plekhanov']
  const day = dashboard({ grade: '5', savedIds: legacy, participation: plans(...legacy), subscriptions: ['economics'] })
  const queue = day.topicQueue('economics')
  assert.deepEqual(ids(queue.urgent), ['mos-economics', 'mos-finance'])
  assert.equal(queue.ongoing.length, 0)
  assert.deepEqual(day.season.map(row => row.item.id).sort(), [...legacy].sort())
  for (const row of [...day.bookmarks, ...day.season]) {
    assert(!row.step && !row.urgent && !row.eligible)
    assert(row.caption)
  }
  for (const row of [day.focus, ...day.registrations, ...day.events, ...day.ideas]) {
    if (row) assert(!legacy.includes(row.item.id))
  }
  const fifth = compileSeasonQueue(['economics'], [], monday, '5')
  for (const id of legacy) {
    const row = fifth.find(r => r.id === id)
    assert(row?.timing.stages.length)
    assert.notEqual(row.gradeMatch.fits, true)
    assert.equal(queueGroup(row), null)
  }
  const visitor = dashboard({ grade: '' })
  assert.equal(visitor.focus, undefined)
  assert.equal(visitor.registrations.length, 0)
  assert(ids(visitor.topicQueue('economics').ongoing).includes('finatlon'))
})

test('admission-only rounds stay visible under all current dates, not in the two personal counts', () => {
  const now = new Date('2027-02-05T12:00:00')
  const day = dashboard({ now, participation: plans('hse') })
  const queue = day.topicQueue('economics')
  assert(ids(queue.admission).includes('hse'))
  assert(ids(queue.current).includes('hse'))
  assert(!ids(queue.urgent).includes('hse'))
  assert(!ids(queue.ongoing).includes('hse'))
  assert.notEqual(day.focus?.item.id, 'hse')
  assert.equal(day.season[0].step?.requiresAdmission, true)
  assert.match(day.season[0].caption, /допуск|приглашен/iu)
  const start = dashboard({ now: new Date('2026-12-16T12:00:00') }).topicQueue('economics')
  assert(ids(start.admission).includes('hse-data'))
  assert(!ids(start.urgent).includes('hse-data'))
})

test('a subscription wins over interests, and a single subject link never inherits a sibling profile date', () => {
  const participation = plans('gazprom')
  const physics = dashboard({ interests: ['Экономика'], subscriptions: ['physics'], participation })
  const economics = dashboard({ interests: ['Физика'], subscriptions: ['economics'], participation })
  assert.deepEqual(physics.subjects.map(s => s.id), ['physics', 'economics'])
  assert.deepEqual(physics.season[0].familyIds, ['physics'])
  assert.deepEqual(economics.season[0].familyIds, ['economics'])
  // The organizer now lists the same Jan 15 deadline for all six profiles.
  // Registration is shared. Only the finals depend on the chosen subject.
  for (const day of [physics, economics]) {
    assert.equal(day.season[0].step?.kind, 'registration')
    assert.equal(day.season[0].step?.date, '2027-01-15')
    for (const subject of ['physics', 'economics'] as const) {
      assert(ids(day.topicQueue(subject).ongoing).includes('gazprom'))
    }
  }
  const now = new Date('2027-01-20T12:00:00')
  const phys = dashboard({ now, interests: ['Экономика'], subscriptions: ['physics'], participation })
  const econ = dashboard({ now, interests: ['Физика'], subscriptions: ['economics'], participation })
  const refocused = dashboard({
    now, subscriptions: ['economics'], participation, audience: resolveAudience(['Экономика'], ['economics'], ['physics']),
  })
  assert.equal(phys.season[0].step?.date, '2027-02-21')
  assert.equal(econ.season[0].step?.date, '2027-02-06')
  assert.equal(refocused.season[0].step?.date, '2027-02-21')
  for (const day of [phys, econ, refocused]) {
    assert.equal(day.season[0].step?.requiresAdmission, true)
    assert.notEqual(day.focus?.item.id, 'gazprom')
  }
})

test('two themes with a shared application keep one entry and do not collapse genuinely different tests', () => {
  const participation = plans('finatlon-digital', 'finatlon-digital', 'finatlon')
  const scope = compileSeasonQueue(['economics', 'informatics', 'economics'], participation, monday, '11')
  const linked = partitionQueue(scope)
  assert.equal(ids(linked.current).filter(id => id === 'finatlon-digital').length, 1)
  assert(ids(linked.current).includes('finatlon'))
  const day = dashboard({ subscriptions: ['informatics', 'economics'], participation })
  assert.deepEqual(day.season.map(row => row.item.id).sort(), ['finatlon', 'finatlon-digital'])
  for (const id of ['informatics', 'economics'] as const) {
    assert(ids(day.topicQueue(id).ongoing).includes('finatlon-digital'))
  }
})

test('all subject families, both grades: a queue is disjoint, grade-safe, sorted and drillable by month', () => {
  for (const { id } of seasonFamilies) for (const grade of ['5', '11']) {
    for (const date of ['2026-11-15', '2026-12-14', '2027-01-21', '2027-02-05', '2027-04-04']) {
      const rows = compileSeasonQueue([id], [], new Date(date + 'T12:00:00'), grade)
      const { urgent, ongoing, admission, current } = partitionQueue(rows)
      assert.equal(ids(current).length, new Set(ids(current)).size)
      assert.deepEqual(ids(current), [...ids(urgent), ...ids(ongoing), ...ids(admission)])
      for (const queue of [urgent, ongoing, admission]) {
        const dates = queue.map(r => r.timing.upcoming.date)
        assert.deepEqual(dates, [...dates].sort())
      }
      for (const row of current) {
        assert.equal(row.gradeMatch.fits, true)
        const imminent = row.timing.upcoming.status === 'urgent'
        const step = imminent ? row.timing.upcoming : row.timing.today
        assert(step)
        assert.equal(queueGroup(row), step.requiresAdmission ? 'admission' : imminent ? 'urgent' : 'ongoing')
      }
      for (const month of new Set(current.map(r => r.timing.upcoming.date.slice(0, 7)))) {
        const selected = current.filter(r => r.timing.upcoming.date.startsWith(month))
        assert.deepEqual(ids(partitionQueue(rows, month).current), ids(selected))
      }
    }
  }
})
