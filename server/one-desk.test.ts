import assert from 'node:assert/strict'
import { test } from 'node:test'
import { deskEntries, seasonDesk, type Entry, type Filter } from '../src/components/product/season/desk.ts'
import { seasonFamilies } from '../src/components/product/season-taxonomy.ts'
import { queueGroup } from '../src/components/product/season-queue.ts'

const now = new Date('2026-12-14T12:00:00+03:00')
const ids = (rows: readonly Entry[]) => rows.map(r => r.id)

test('Each clicked counter has exactly its list; admission-only dates explain the difference', () => {
  const all = deskEntries(['economics', 'informatics'], [], now, '11')
  const keys: Filter[] = ['all', 'urgent', 'ongoing', 'current', 'open', 'applied', 'mine', 'unknown']
  const menu = seasonDesk(all, '', '', 'all')
  for (const key of keys) {
    const filtered = seasonDesk(all, '', '', key)
    assert.equal(filtered.visible.length, menu.counts(key), key)
    assert.equal(ids(filtered.visible).length, new Set(ids(filtered.visible)).size)
  }
  assert.equal(menu.counts('current'), menu.counts('urgent') + menu.counts('ongoing') + menu.admissionCount)
  assert(menu.admissionCount > 0)
  const current = seasonDesk(all, '', '', 'current').visible
  assert(current.slice(-menu.admissionCount).every(row => queueGroup(row) === 'admission'))
})

test('Dates seen by an older student stay searchable, but not actionable for a younger student', () => {
  const junior = deskEntries(['economics'], [], now, '5')
  const senior = deskEntries(['economics'], [], now, '11')
  assert.deepEqual(ids(junior).sort(), ids(senior).sort())
  for (const query of ['Финатлон', 'Плехановская']) {
    const search = seasonDesk(junior, query, '2027-01', 'all')
    assert(search.visible.length > 0)
    assert(search.visible.every(row => row.periodStage && row.publicDates?.upcoming && !row.forQueue))
    assert.equal(search.counts('open'), 0)
    assert.equal(search.counts('current'), 0)
    assert.equal(seasonDesk(senior, query, '2027-01', 'open').visible.length, search.visible.length)
  }
  const near = seasonDesk(junior, '', '', 'urgent')
  assert.equal(near.windowLabel, '14–15 декабря')
  assert.deepEqual(ids(near.visible), ['mos-economics', 'mos-finance'])
})

test('Joining a long registration and its active selection never creates two rows', () => {
  const rows = deskEntries(['economics'], [], now, '11')
  const original = ids(rows)
  const autumn = seasonDesk(rows, 'Финатлон', '2026-09', 'all')
  const winter = seasonDesk(rows, 'Финатлон', '2027-01', 'all')
  assert.equal(autumn.counts('ongoing'), 0)
  assert.equal(winter.counts('ongoing'), 2)
  assert.equal(winter.counts('all'), 2)
  assert.deepEqual(ids(autumn.visible).sort(), ids(winter.visible).sort())
  const opened = seasonDesk(rows, 'Финатлон', '2027-01', 'open')
  assert.equal(opened.visible.length, 2)
  for (const row of opened.visible) assert.equal(row.periodStage?.kind, 'registration')
  assert.deepEqual(ids(rows), original)
})

test('Search × month × membership preserves a public exception without reviving an urgent reminder', () => {
  const marks = [{ id: 'finatlon', status: 'planned' as const, stages: {} }]
  const before = structuredClone(marks)
  const rows = deskEntries([], marks, now, '5')
  const results = seasonDesk(rows, 'Финатлон', '2027-01', 'mine')
  assert.deepEqual(ids(results.visible), ['finatlon'])
  assert.equal(results.counts('current'), 0)
  assert.deepEqual(marks, before)
  assert.equal(seasonDesk(rows, '', '', 'all').visible.length, deskEntries(seasonFamilies.map(f => f.id), marks, now, '5').length)
})

test('A live filter never uses an earlier public registration as a later opening', () => {
  const rows = deskEntries([], [], now, '11')
  for (const month of ['2026-09', '2026-11', '2026-12', '2027-01', '2027-02']) {
    const open = seasonDesk(rows, '', month, 'open')
    for (const row of open.visible) {
      assert.equal(row.periodStage?.kind, 'registration')
      assert(row.timing.milestones.some(m => m.registration && m.stageId === row.periodStage?.id))
    }
  }
})
