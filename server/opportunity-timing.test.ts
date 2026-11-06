import test from 'node:test'
import assert from 'node:assert/strict'
import { opportunities } from '../src/components/product/opportunities-data.ts'
import { schedules, openRegistrations } from '../src/components/product/season-data.ts'
import { compareUpcoming, nextScheduledStage, opportunityTiming } from '../src/components/product/opportunity-timing.ts'
const now = new Date('2026-11-06T10:00:00+03:00')
const item = (id: string) => opportunities.find(item => item.id === id)!

test('catalog IDs and stage IDs are unique and all schedule references resolve', () => {
  assert.equal(new Set(opportunities.map(item => item.id)).size, opportunities.length)
  for (const [id, stages] of Object.entries(schedules)) {
    assert.ok(item(id), id)
    assert.equal(new Set(stages.map(stage => stage.id)).size, stages.length, id)
    for (const stage of stages) {
      for (const date of [stage.start, stage.end].filter(Boolean) as string[]) {
        assert.equal(new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10), date)
      }
      if (stage.start && stage.end) assert.ok(stage.start <= stage.end, id)
    }
  }
})
test('ended registration is not first in the upcoming catalog', () => {
  assert.ok(compareUpcoming(item('hse-code'), item('bauman-math'), now) > 0)
  assert.equal(opportunityTiming(item('hse-code'), now).rank, 2)
})
test('an ongoing range sorts by its remaining boundary, not its past start', () => {
  assert.equal(opportunityTiming(item('mos-arabic'), now).date, '2026-11-09')
  assert.equal(opportunityTiming(item('mos-arabic'), now).status, 'Этап идёт')
})
test('after the registration deadline the next round is shown', () => {
  assert.equal(opportunityTiming(item('innopolis-math'), new Date('2026-11-23T15:01:00+03:00')).date, '2026-11-28')
})
test('registration closes at the organizer time, not local midnight', () => {
  const isOpen = (time: string) => openRegistrations(new Date(time)).some(item => item.id === 'innopolis-informatics')
  assert.equal(isOpen('2026-11-18T11:59:59+03:00'), true)
  assert.equal(isOpen('2026-11-18T12:00:00+03:00'), false)
  assert.equal(isOpen('2026-11-18T13:00:00+04:00'), false)
})
test('past single-day tours cannot remain the next stage forever', () => {
  assert.equal(nextScheduledStage('euler', new Date('2026-11-09T10:00:00+03:00'))?.id, 'qualifying-2')
  assert.equal(nextScheduledStage('euler', new Date('2027-01-01T10:00:00+03:00')), undefined)
})
test('date-only deadlines remain visible on their day without inventing a time', () => {
  assert.ok(openRegistrations(new Date(2026, 10, 8, 23, 59)).some(item => item.id === 'bauman-math'))
})
