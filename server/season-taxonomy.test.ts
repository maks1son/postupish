import assert from 'node:assert/strict'
import { test } from 'node:test'
import { interestOptions, opportunities } from '../src/components/product/opportunities-data.ts'
import { rsoshEntries } from '../src/components/product/rsosh-2026.ts'
import { familiesForInterests, matchesSeasonQuery, seasonFamilies, seasonForFamilies } from '../src/components/product/season-taxonomy.ts'
import { ntoProfiles, profileSchedules, profileSources } from '../src/components/product/season-profiles.ts'

const all = seasonFamilies.map(f => f.id)
const matches = seasonForFamilies(all)
const entry = (id: string) => {
  const match = matches.find(m => m.id === id)
  assert.ok(match, 'Missing registration: ' + id)
  return match
}

test('every selectable interest and every register term has a route; user shorthand is normalized, not recursively expanded', () => {
  assert.equal(new Set(all).size, 27)
  for (const interest of interestOptions) assert.ok(familiesForInterests([interest]).length, interest)
  for (const row of rsoshEntries) {
    for (const title of row.levels.flatMap(s => s.split(', '))) {
      if (title !== '—') assert.ok(familiesForInterests([title]).length, title)
    }
  }
  assert.deepEqual(familiesForInterests(['Финансовая грамотность']), ['economics'])
  assert.deepEqual(familiesForInterests(['  ЭКОН + финграм ', 'Финансовая грамотность', 'основы бизнеса']), ['economics'])
  assert.deepEqual(familiesForInterests(['ВОЛОНТЕРСТВО', 'Волонтёрство']), ['volunteering'])
  assert.deepEqual(familiesForInterests(['Русский язык и литература']), ['russian', 'literature'])
  assert.deepEqual(familiesForInterests(['Химия']), ['chemistry'])
  assert.deepEqual(familiesForInterests(['Китайский язык']), ['languages'])
  assert.deepEqual(familiesForInterests(['', 'Другой интерес']), [])
  assert.deepEqual(seasonForFamilies([]), [])
})

test('no catalog holes, no duplicate registration ids, no fabricated deadline required', () => {
  const seen = new Set(matches.map(item => item.id))
  assert.equal(matches.length, seen.size)
  for (const id of all) assert.ok(seasonForFamilies([id]).length, id)
  for (const item of opportunities) {
    if (item.id !== 'lomonosov') assert.ok(seen.has(item.id), item.id)
  }
  assert.ok(matches.some(m => !m.opportunity.date))
  assert.equal(entry('rsosh-4').profiles[0].title, 'Аграрная генетика')
  assert.ok(entry('rsosh-4').familyIds.includes('biology'))
  assert.ok(entry('rsosh-17').familyIds.includes('economics'))
})

test('a shared HSE entry preserves the profiles, levels and grade groups; separate forms remain separate', () => {
  const economics = seasonForFamilies(['economics'])
  const hse = economics.find(item => item.id === 'hse')!
  assert.equal(economics.filter(item => item.id === 'hse').length, 1)
  assert.deepEqual(hse.profiles.map(p => [p.title, p.level]), [
    ['Финансовая грамотность', 'I'], ['Экономика', 'I'], ['Основы бизнеса', 'II'],
  ])
  assert.match(hse.profiles[0].note!, /7–11/)
  assert.match(hse.profiles[1].note!, /9–11/)
  const mixed = seasonForFamilies(['informatics', 'economics', 'economics', 'math'])
  assert.equal(mixed.filter(m => m.id === 'hse').length, 1)
  assert.ok(mixed.some(m => m.id === 'hse-code'))
  assert.ok(!mixed.find(m => m.id === 'hse')!.profiles.some(p => p.title === 'Промышленное программирование'))
  assert.equal(entry('hse-code').profiles[0].level, 'II')
  assert.ok(economics.some(m => m.id === 'mos-finance'))
  assert.ok(economics.some(m => m.id === 'mos-economics'))
  assert.ok(!economics.some(m => m.id === 'mos-arabic'))
  assert.deepEqual(entry('innopolis-math').profiles.map(p => p.title), ['Математика'])
  assert.deepEqual(entry('bauman-math').profiles.map(p => p.title), ['Математика'])
  assert.deepEqual(entry('herzen-pedagogy').profiles.map(p => p.title), ['Образование и педагогика'])
})

test('a specific search does not expand to the full family', () => {
  const search = (q: string) => matches.filter(match => matchesSeasonQuery(q, match)).map(m => m.id)
  assert.deepEqual(search(' МОШ · ФИНГРАМ '), ['mos-finance'])
  assert.deepEqual(search('финграм'), search('Финансовая грамотность'))
  assert.equal(search('финграм').includes('mos-economics'), false)
  assert.equal(search('финграм').includes('rsosh-17'), false)
  assert.ok(search('финграм').includes('hse'))
  assert.ok(search('НТО ИИ').includes('nto'))
  assert.ok(search('Волонтерство').includes('volunteer-do-good'))
  assert.equal(search('   ').length, matches.length)
})

test('supplemental records are merged by id, never by title, including across subjects', () => {
  const base = { ...opportunities[0], title: 'Одна олимпиада', id: 'one', tags: ['История'], date: undefined }
  const also = { ...base, tags: ['Экономика'] }
  const second = { ...base, id: 'two' }
  const result = seasonForFamilies(['history', 'economics'], [base, also, second])
  assert.deepEqual(result.map(r => r.id), ['one', 'two'])
  assert.deepEqual(result[0].familyIds, ['history', 'economics'])
  assert.deepEqual(base.tags, ['История'])
  assert.equal(result[0].opportunity.date, undefined)
})

test('Lomonosov: 28 registrations, not 30 languages or a duplicate umbrella; preserve legacy ids and precise closing time', () => {
  const msu = matches.filter(m => m.id.startsWith('lomonosov-'))
  assert.equal(msu.length, 28)
  assert.ok(!matches.some(m => m.id === 'lomonosov'))
  for (const oldId of ['math', 'informatics', 'russian', 'english', 'robotics', 'ecology']) entry('lomonosov-' + oldId)
  assert.deepEqual(entry('lomonosov-english').profiles.map(p => p.title), ['Английский язык', 'Немецкий язык', 'Французский язык'])
  assert.deepEqual(msu.filter(m => !m.profiles[0].level).map(m => m.id), ['lomonosov-business'])
  assert.match(entry('lomonosov-business').profiles[0].note!, /Пробный профиль/)
  assert.equal(profileSchedules['lomonosov-ecology'][0].closesAt, '2026-11-20T12:00:00+03:00')
  for (const { id } of msu) {
    const [registration, round, preliminary, result, final] = profileSchedules[id]
    assert.equal(registration.closesAt, round.closesAt)
    assert.equal(preliminary.end, '2026-12-25')
    assert.equal(result.end, '2026-12-30')
    assert.equal(final.start, undefined)
    assert.ok(profileSources[id].some(s => s.includes('grafik-provedeniya')))
  }
})

test('NTO: one registration, profile-dependent subjects, actual and tentative finals, no 34 false personal reminders', () => {
  assert.equal(entry('nto').profiles.length, 34)
  assert.equal(ntoProfiles.filter(p => p.level === 'II').length, 7)
  assert.equal(ntoProfiles.filter(p => p.level === 'III').length, 16)
  assert.equal(ntoProfiles.filter(p => p.provisional).length, 2)
  assert.equal(new Set(ntoProfiles.map(p => p.source)).size, 34)
  for (const profile of ntoProfiles) {
    assert.ok(profile.start < profile.end)
    assert.ok(profile.city && profile.subjects.length && profile.note)
    assert.equal(new URL(profile.source).hostname, 'ntcontest.ru')
  }
  const mixed = seasonForFamilies(['informatics', 'economics', 'engineering']).filter(m => m.id === 'nto')
  assert.equal(mixed.length, 1)
  assert.equal(mixed[0].profiles.filter(p => p.title === 'Программная инженерия в финансовых технологиях').length, 1)
  assert.deepEqual(profileSchedules.nto.filter(s => s.kind === 'final').map(s => s.start), [undefined])
})
