import assert from 'node:assert/strict'
import { test } from 'node:test'
import { personalDay, dateText, startTip, type DayRow } from '../src/components/product/orbit/personal-day.ts'
import { seasonFamilies } from '../src/components/product/season-taxonomy.ts'
import { seasonAdmissionOnly } from '../src/components/product/season-catalog.ts'
import { gradeFit, seasonTiming } from '../src/components/product/season-status.ts'
import { daysUntil, type Participation } from '../src/components/product/season-data.ts'

type DayInput = Parameters<typeof personalDay>[0]
const economicsClose = Date.parse('2026-12-14T23:59:00+03:00')
const base: DayInput = {
  interests: ['Экономика'], grade: '11', participation: [], savedIds: [],
  now: new Date('2026-12-14T17:24:11+03:00'),
}
const day = (input: Partial<DayInput> = {}) => personalDay({ ...base, ...input })
const entry = (id = 'mos-economics', status: Participation['status'] = 'planned', more: Partial<Participation> = {}): Participation =>
  ({ id, status, stages: {}, ...more })
const plain = (value: string) => value.replace(/\s+/g, ' ')

test('overview includes financial literacy and entrepreneurship in one economics family', () => {
  const economics = day()
  for (const interests of [['Финграм'], ['Предпринимательство'], ['Экономика', 'Финансовая грамотность', 'Предпринимательство']]) {
    const other = day({ interests })
    assert.deepEqual(other.subjects.map(s => s.id), ['economics'])
    assert.deepEqual(other.registrations.map(r => r.item.id).sort(), economics.registrations.map(r => r.item.id).sort())
    assert.equal(other.focus?.item.id, 'mos-economics')
    assert(other.registrations.some(r => r.item.id === 'mos-finance'))
    assert(other.ideas.some(r => r.item.id === 'lomonosov-business'))
  }
})

test('personal tracking, bookmarks and dismissals retain one registration per opportunity', () => {
  const added = day({ participation: [entry(), entry(), entry('sibiriada')], savedIds: ['mos-economics', 'sibiriada'] })
  assert.equal(added.season.length, 2)
  assert.equal(added.bookmarks.length, 2)
  assert.equal(added.registrations.filter(r => r.item.id === 'sibiriada').length, 1)
  assert(!added.registrations.some(r => r.item.id === added.focus?.item.id))
  const removed = day({ dismissedIds: ['mos-economics'], savedIds: ['mos-economics'] })
  assert(![removed.focus, ...removed.registrations, ...removed.events, ...removed.ideas].some(r => r?.item.id === 'mos-economics'))
  assert(removed.bookmarks.some(r => r.item.id === 'mos-economics'))
})

test('overview distinguishes registration, submitted work and results without changing a saved stage', () => {
  const applied = day({ participation: [entry('mos-economics', 'registered', { applicationPhase: 'registration', stages: { registration: 'done' } })] })
  assert.equal(applied.focus?.item.id, 'mos-economics')
  assert.equal(applied.focus.submitting, false)
  assert.equal(applied.focus.step?.kind, 'round')
  assert.match(applied.focus.status, /твоя отметка/iu)
  const legacy = entry('mos-economics', 'active', { applicationPhase: 'round', stages: { registration: 'done', qualifying: 'active' } })
  const submitted = day({ participation: [legacy] })
  assert.notEqual(submitted.focus?.item.id, 'mos-economics')
  assert(!submitted.registrations.some(r => r.item.id === 'mos-economics'))
  assert.notEqual(submitted.season[0].step?.kind, 'round')
  assert.match(submitted.season[0].status, /Работа сдана.*твоя отметка/iu)
  assert.equal(legacy.stages.qualifying, 'active')
  const results = day({ participation: [entry('mos-economics', 'finished', { applicationPhase: 'results' })] })
  assert.equal(results.season[0].result, true)
  assert.equal(results.season[0].step, undefined)
})

test('a blank profile may explore open entries but gets no made-up personal task or invitation', () => {
  const blank = day({ interests: [] })
  assert.equal(blank.focus, undefined)
  assert(blank.registrations.length > 0)
  assert.equal(day({ interests: ['Неизвестный предмет'] }).focus, undefined)
  const restricted = day({ interests: [], participation: [entry('vos-economics')] })
  assert.equal(restricted.focus, undefined)
  assert.equal(restricted.registrations.length, 0)
})

test('the organizer cutoff is absolute; local time follows the device, never an invented hour', () => {
  const monday = day()
  assert(monday.focus?.step)
  const when = dateText(monday.focus.step, base.now)
  const clock = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' }).format(economicsClose)
  const date = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' }).format(economicsClose)
  assert.equal(plain(when.time), '23:59 МСК')
  assert.equal(plain(when.localDateTime), clock === '23:59' ? '' : date + ', ' + clock)
  const untimed = monday.registrations.find(r => r.item.id === 'sibiriada')
  assert(untimed?.step)
  assert.equal(dateText(untimed.step, base.now).time, '')
  assert.match(plain(startTip(monday.focus, '11', base.now)), /120 минут\. Начни не позднее 22:00 МСК/)
  const lastSecond = new Date(economicsClose - 1000)
  const open = day({ now: lastSecond })
  assert.equal(open.focus?.item.id, 'mos-economics')
  assert.match(startTip(open.focus, '11', lastSecond), /меньше/)
  const now = new Date(economicsClose)
  const next = day({ now })
  assert.equal(next.focus?.item.id, 'mos-finance')
  assert.match(plain(startTip(next.focus, '11', now)), /150 минут.*21:30 МСК/)
  assert.match(plain(startTip(next.focus, '7', now)), /120 минут.*22:00 МСК/)
  assert.equal(startTip(next.focus, '', now), '')
})

test('class-specific tests show only the selected grade’s round after registration', () => {
  for (const grade of ['9', '10', '11']) {
    const d = day({ grade, interests: [], participation: [entry('sibiriada', 'registered')] })
    assert.match(d.focus?.caption ?? '', new RegExp(grade + ' класс'))
  }
})

test('all families × 3 grades × 6 dates: no stale, restricted or duplicate registration prompts', () => {
  const dates = ['2026-10-28', '2026-12-14', '2026-12-15', '2027-01-21', '2027-03-19', '2027-08-08']
  for (const family of seasonFamilies) for (const grade of ['9', '10', '11']) for (const date of dates) {
    const now = new Date(date + 'T12:00:00')
    const result = day({ grade, now, interests: [family.title] })
    const rows = [result.focus, ...result.registrations, ...result.events].filter((r): r is DayRow => !!r)
    assert.equal(rows.length, new Set(rows.map(r => r.item.id)).size)
    for (const row of rows) {
      assert(!seasonAdmissionOnly.has(row.item.id))
      assert.notEqual(gradeFit(row.item.dateNote, grade)?.fits, false)
      assert(seasonTiming(row.item.id, row.entry, now).registrationOpen)
      assert(row.step?.registration)
      assert(row.step.closesAt ? Date.parse(row.step.closesAt) > now.getTime() : daysUntil(row.step.date, now) >= 0)
    }
  }
})
