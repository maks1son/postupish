import assert from 'node:assert/strict'
import { test } from 'node:test'
import { canAutoTrack, resolveAudience } from '../src/components/product/season-audience.ts'
import { readSeasonFamilies, saveSeasonScope, SEASON_SCOPE_KEY } from '../src/components/product/season-preferences.ts'
import { seasonAdmissionOnly } from '../src/components/product/season-catalog.ts'
import { eligibility } from '../src/components/product/season-eligibility.ts'
import { seasonForFamilies, seasonFamilies, type SeasonFamilyId } from '../src/components/product/season-taxonomy.ts'

test('An explicit route can narrow an overlapping registration, but cannot mutate the saved subjects or hide their other events', () => {
  const interests = ['Химия', 'Финграм']
  const following: SeasonFamilyId[] = ['economics']
  const snapshot = structuredClone({ interests, following })
  const focus = resolveAudience(interests, following, ['chemistry'])
  const saved = resolveAudience(interests, following)
  assert.deepEqual({ interests, following }, snapshot)
  assert.deepEqual(focus.get('hse')?.familyIds, ['chemistry'])
  assert.deepEqual(saved.get('hse')?.familyIds, ['economics'])
  assert.equal(eligibility(focus.get('hse')!, '7').fits, null)
  assert.equal(eligibility(saved.get('hse')!, '7').fits, true)
  assert.equal(focus.has('mos-economics'), true)
  assert.equal(focus.has('mos-finance'), true)
  assert.equal(focus.has('lomonosov-business'), true)
  assert.equal(focus.has('mos-physics'), false)
  assert.deepEqual(resolveAudience(interests, following), saved)
})

test('Two saved topics make one application with the union of profiles; genuine separate registrations are not merged', () => {
  const chosen: SeasonFamilyId[] = ['economics', 'chemistry']
  const audience = resolveAudience([], chosen)
  const shared = audience.get('hse')!
  assert.equal(Array.from(audience.values()).filter(m => m.id === 'hse').length, 1)
  assert.deepEqual(new Set(shared.familyIds), new Set(chosen))
  for (const title of ['Финансовая грамотность', 'Экономика', 'Химия']) {
    assert.equal(shared.profiles.filter(p => p.title === title).length, 1)
  }
  assert(audience.get('mos-economics') && audience.get('mos-finance'))
  assert(audience.get('finatlon') && audience.get('finatlon-digital'))
})

test('Selecting a family does not promise entry, import an exception, or add a publication instead of an event', () => {
  const family = resolveAudience(['Финграм'])
  for (const id of ['finatlon', 'finatlon-digital', 'plekhanov']) {
    const event = family.get(id)!
    assert.equal(canAutoTrack(event, '5'), false, id)
    assert.equal(canAutoTrack(event, '11'), true, id)
  }
  assert.equal(canAutoTrack(family.get('mos-finance')!, '5'), true)
  assert.equal(canAutoTrack(family.get('mos-economics')!, '5'), true)
  const all = seasonForFamilies(seasonFamilies.map(f => f.id))
  for (const event of all) {
    assert.equal(canAutoTrack(event), false, event.id)
    for (const grade of ['5', '7', '9', '11']) {
      if (!canAutoTrack(event, grade)) continue
      assert.equal(eligibility(event, grade).state, 'eligible', event.id)
      assert.notEqual(event.opportunity.category, 'Программы', event.id)
      assert.notEqual(event.opportunity.sourceKind, 'directory', event.id)
      assert.equal(seasonAdmissionOnly.has(event.id), false, event.id)
    }
  }
  assert.equal(resolveAudience([]).size, 0)
})

function preferences(raw: string) {
  const values = new Map([[SEASON_SCOPE_KEY, raw]])
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value) },
    removeItem: (key: string) => { values.delete(key) },
  }
}

test('A saved subject selection is read without migrating hidden ids; only an explicit edit changes it', () => {
  const original = ' [ "future-subject", "economics", "future-subject-2" ] '
  const store = preferences(original)
  const read = () => readSeasonFamilies(SEASON_SCOPE_KEY, store)
  const stored = () => store.getItem(SEASON_SCOPE_KEY)!
  assert.deepEqual(read(), ['economics'])
  assert.equal(stored(), original)
  assert.equal(saveSeasonScope(['physics'], store), true)
  assert.deepEqual(read(), ['physics'])
  assert.deepEqual(JSON.parse(stored()), ['physics', 'future-subject', 'future-subject-2'])
  assert.equal(saveSeasonScope(undefined, store), true)
  assert.equal(read(), undefined, 'follow the current profile')
  assert.deepEqual(JSON.parse(stored()), ['future-subject', 'future-subject-2'])
  assert.equal(saveSeasonScope([], store), true)
  assert.deepEqual(read(), [], 'show all, not just profile')
  assert.deepEqual(JSON.parse(stored()), ['future-subject', 'future-subject-2'])
})

test('Unrecognized season preference formats are never replaced with an empty projection', () => {
  for (const raw of ['[', '{"next":true}', 'null']) {
    const store = preferences(raw)
    assert.equal(readSeasonFamilies(SEASON_SCOPE_KEY, store), undefined)
    assert.equal(saveSeasonScope(['economics'], store), false)
    assert.equal(store.getItem(SEASON_SCOPE_KEY), raw)
  }
  const ordinary = preferences('["economics"]')
  assert.equal(saveSeasonScope(undefined, ordinary), true)
  assert.equal(ordinary.getItem(SEASON_SCOPE_KEY), null)
  const full = { ...ordinary, setItem() { throw new Error('storage full') } }
  assert.equal(saveSeasonScope(['physics'], full), false)
})

