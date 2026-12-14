import { test } from 'node:test'
import assert from 'node:assert/strict'
import { eligibility, eligibilityById, type Eligibility } from '../src/components/product/season-eligibility.ts'
import { gradeFit, seasonTiming, stageFitsGrade } from '../src/components/product/season-status.ts'
import { schedules, type Participation } from '../src/components/product/season-data.ts'
import { seasonFamilies, seasonForFamilies } from '../src/components/product/season-taxonomy.ts'

const clock = () => new Date(2026, 11, 14, 12)
const selection = (family: string, id: string) => {
  const match = seasonForFamilies([family]).find(m => m.id === id)
  assert.ok(match, family + '/' + id)
  return match
}
const at = (id: string, grade: string, stageId: string) => {
  const stage = schedules[id].find(s => s.id === stageId)
  assert.ok(stage, id + '/' + stageId)
  return eligibilityById(id, grade, stage)
}

test('reads a leading school-grade range with СПО, not an age, a date or an aside about one round', () => {
  for (const note of ['6–11 классы и СПО.', '6 — 11 классы и СПО', '6-11\u00a0классы и СПО. До 21 января']) {
    assert.deepEqual(gradeFit(note, '5'), { label: '6–11 классы и СПО', fits: false })
    assert.equal(gradeFit(note, '6')?.fits, true)
    assert.equal(gradeFit(note, '11')?.fits, true)
    assert.equal(gradeFit(note, 'СПО')?.fits, null)
  }
  assert.equal(gradeFit('9–11 классы и СПО после 9 класса.', '8')?.fits, false)
  assert.equal(gradeFit('8–11 классы, младшие могут выступать за 8 класс.', '5')?.fits, null)
  for (const note of ['10–11 лет', 'Финал для 9–11 классов.', '7–8 классы только на практике',
    'С 9 по 11 декабря', '11–5 классы.', '0–8 классы.', '7–18 классы.']) assert.equal(gradeFit(note, '5'), null)
  assert.equal(stageFitsGrade('Практика · 5–8 классы · РОБОСТЕП', '9'), false)
  assert.equal(stageFitsGrade('Запись на тур 3 · 11 класс', '11'), true)
  assert.equal(stageFitsGrade('Тур 2 · 08:00 МСК', '5'), true)
})

test('higher-class exceptions never become an automatic recommendation; СПО is not a school grade', () => {
  for (const [id, min] of [['finatlon', 6], ['finatlon-digital', 6], ['plekhanov', 8]] as const) {
    const fit = eligibilityById(id, '5')
    assert.equal(fit.state, 'conditional')
    assert.equal(fit.fits, null)
    assert.match(fit.label, new RegExp('^' + min + '–11 классы и СПО'))
    for (let year = 5; year < min; year++) {
      const lower = eligibilityById(id, String(year))
      assert.equal(lower.fits, null)
      assert.equal(lower.reason, `В ${year} классе допуск не подтверждён. Уточни, можно ли писать за старший класс.`)
      assert.equal(eligibilityById(id, String(year), { id: 'qualifying', kind: 'round', title: 'Отбор' }).reason, lower.reason)
      const final = eligibilityById(id, String(year), { id: 'final', kind: 'final', title: 'Финал' })
      assert.equal(final.requiresAdmission, true)
      assert.match(final.reason, /тот же класс, что и на отборе/)
    }
    assert.equal(eligibilityById(id, String(min)).fits, true)
    assert.equal(eligibilityById(id, '11').fits, true)
    assert.equal(eligibilityById(id, 'СПО').fits, null)
    assert.match(eligibilityById(id, 'СПО').reason, /курс/)
    const personal = seasonTiming(id, undefined, clock(), '5')
    assert.equal(personal.registrationOpen, false)
    assert.deepEqual(personal.milestones, [])
    assert.deepEqual(personal.stages, seasonTiming(id, undefined, clock()).stages)
    assert.ok(personal.stages.length)
  }
  assert.equal(eligibilityById('bauman-engineering', '5').state, 'conditional')
  assert.equal(eligibilityById('bauman-physics', '8').fits, true)
  assert.equal(eligibilityById('mos-philology', '5').state, 'conditional')
  assert.equal(eligibilityById('mos-finance', '4').state, 'conditional')
  assert.equal(eligibilityById('mos-economics', '4').state, 'conditional')
  assert.equal(eligibilityById('innopolis-math', '6').state, 'conditional')
  assert.equal(eligibilityById('innopolis-ai', '6').fits, false)
  assert.equal(eligibilityById('euler', '5').fits, true)
  assert.equal(eligibilityById('euler', '9').fits, false)
})

test('missing profiles, grade, old seasons and age-only restrictions do not assert eligibility or hide public dates', () => {
  for (const value of ['', undefined, ' ', '0', '12', '5.0', 'СПО', 'выпускник']) {
    assert.equal(eligibilityById('mos-economics', value).fits, null)
    assert.equal(eligibilityById('spbu', value).fits, null)
  }
  assert.equal(eligibilityById('not-in-catalogue', '11').state, 'unknown')
  assert.equal(eligibilityById('rsosh-17', '9').fits, null)
  assert.equal(eligibilityById('school-spring', '8').state, 'conditional')
  assert.match(eligibilityById('school-spring', '8').reason, /возраст/)
  assert.equal(eligibilityById('theatre-word', '8').fits, null)
  assert.equal(seasonTiming('finatlon', undefined, clock(), '').registrationOpen, true)
  assert.equal(seasonTiming('finatlon', undefined, clock(), 'СПО').registrationOpen, false)
})

test('one application may have different eligible profiles, including two families at once', () => {
  const econ = selection('economics', 'spbu')
  const bio = selection('biology', 'spbu')
  const dual = seasonForFamilies(['biology', 'economics']).filter(m => m.id === 'spbu')
  assert.equal(dual.length, 1)
  assert.equal(eligibility(econ, '5').state, 'conditional')
  assert.match(eligibility(econ, '5').reason, /старший класс/)
  assert.equal(eligibility(econ, '4').state, 'ineligible')
  assert.equal(eligibility(econ, 'СПО').state, 'conditional')
  assert.equal(eligibility(bio, '5').fits, true)
  assert.deepEqual(eligibility(dual[0], '5').eligibleProfiles, ['Биология'])
  assert.equal(eligibility(econ, '8').fits, true)
  assert.equal(seasonTiming(econ, undefined, clock(), '5').upcoming, undefined)
  assert.ok(seasonTiming(bio, undefined, clock(), '5').upcoming)
  for (const [id, grade] of [['ranepa', '6'], ['hse', '7']]) {
    const selected = eligibility(selection('economics', id), grade)
    assert.deepEqual(selected.eligibleProfiles, ['Финансовая грамотность'])
    assert.ok(selected.conditionalProfiles.includes('Экономика'))
    assert.match(selected.label, /Финансовая грамотность/)
  }
  assert.equal(eligibility(selection('engineering', 'zvezda'), '6').state, 'conditional')
  assert.match(eligibility(selection('engineering', 'zvezda'), 'СПО').reason, /10 или 11/)
  assert.equal(eligibility(selection('engineering', 'zvezda'), '7').fits, true)
  assert.equal(eligibilityById('izumrud', '5').state, 'conditional')
  assert.equal(eligibilityById('izumrud', '8').fits, true)
  assert.match(eligibilityById('nto', '6').reason, /НТО Юниоры/)
  assert.equal(eligibility(selection('chemistry', 'zvezda'), '6').fits, true)
})

test('a known registration range does not give a different profile the same calendar', () => {
  const gazprom = seasonForFamilies(['economics', 'physics']).filter(m => m.id === 'gazprom')
  assert.equal(gazprom.length, 1)
  assert.equal(gazprom[0].opportunity.checkedAt, '14 декабря 2026')
  const finals = new Date(2027, 0, 20, 12)
  const shared = seasonTiming(gazprom[0], undefined, finals, '11')
  assert.deepEqual(shared.milestones.map(x => x.date), ['2027-02-06', '2027-02-21'])
  assert.deepEqual(shared.milestones.map(x => x.requiresAdmission), [true, true])
  assert.equal(shared.stages.filter(s => s.kind === 'registration').length, 1)
  assert.equal(shared.stages.filter(s => s.kind === 'final').length, 6)
  assert.equal(shared.eligibleStages.filter(s => s.kind === 'final').length, 2)
  for (const [family, start] of Object.entries({
    math: '2027-02-28', physics: '2027-02-21', chemistry: '2027-01-31', economics: '2027-02-06',
    engineering: '2027-01-30', projects: '2027-01-30', informatics: '2027-02-20', medicine: '2027-01-31',
  })) {
    const subject = selection(family, 'gazprom')
    const open = seasonTiming(subject, undefined, clock(), '11')
    assert.ok(open.today)
    assert.equal(open.registrationOpen, true)
    assert.equal(open.today.date, '2027-01-15')
    for (const grade of ['', '11']) {
      const timeline = seasonTiming(subject, undefined, finals, grade)
      assert.deepEqual(timeline.milestones.map(t => t.date), [start], family)
    }
  }
  assert.equal(eligibility(selection('physics', 'gazprom'), '11',
    schedules.gazprom.find(s => s.id === 'final-economics')!).state, 'ineligible')
  const it = selection('informatics', 'hse')
  const first = schedules.hse.find(s => s.id === 'round-one')!
  assert.equal(eligibility(it, '11', first).fits, false)
  assert.equal(eligibility(selection('economics', 'hse'), '11', first).fits, true)
  const atStart = seasonTiming(it, undefined, new Date(2026, 8, 29), '11')
  assert.ok(!atStart.eligibleStages.some(s => s.id === 'round-one'))
  assert.ok(atStart.stages.some(s => s.id === 'round-one'))
  assert.ok(atStart.eligibleStages.some(s => s.id === 'round-two'))
})

test('МОШ, Физтех and Сибириада narrow each stage independently', () => {
  for (const id of ['mos-finance', 'mos-economics']) {
    assert.equal(at(id, '5', 'qualifying').fits, true)
    assert.notEqual(at(id, '5', 'final').fits, true)
    assert.equal(at(id, '11', 'final').requiresAdmission, true)
  }
  assert.equal(at('mos-economics', '6', 'final').state, 'conditional')
  assert.equal(at('mos-economics', '7', 'final').fits, true)
  assert.equal(at('mos-finance', '8', 'final').fits, false)
  assert.equal(at('mos-finance', '9', 'final').fits, true)
  assert.equal(at('mos-astronomy', '7', 'final').fits, true)
  assert.equal(at('mos-astronomy', '7', 'final-practical').state, 'conditional')
  assert.equal(at('mos-astronomy', '8', 'final-practical').fits, true)
  assert.equal(at('mos-ecology', '9', 'final-junior').fits, true)
  assert.notEqual(at('mos-ecology', '9', 'final').fits, true)
  assert.equal(at('mos-ecology', '10', 'final-junior').fits, false)
  assert.equal(at('mos-ecology', '10', 'final').fits, true)
  assert.equal(at('mos-art', '5', 'qualifying').requiresAdmission, false)
  assert.equal(at('mos-art', '5', 'practice-junior').requiresAdmission, true)
  assert.match(at('mos-art', '9', 'practice').reason, /теоретическом туре/)
  assert.equal(at('mos-robotics', '5', 'junior').requiresAdmission, true)
  assert.equal(at('mos-robotics', '5', 'practical').fits, false)
  assert.equal(at('mos-robotics', '5', 'final-practical').fits, true)
  assert.equal(at('mos-robotics', '5', 'final-practical').requiresAdmission, true)
  assert.notEqual(at('mos-philology', '9', 'final-oral').fits, true)
  assert.equal(at('mos-philology', '10', 'final-oral').fits, true)
  for (const id of ['mipt-math', 'mipt-physics']) {
    for (const step of ['registration-2', 'round-2', 'onsite', 'onsite-results']) {
      assert.equal(at(id, '10', step).fits, false)
      assert.equal(at(id, '11', step).fits, true)
    }
  }
  for (let grade = 7; grade <= 11; grade++) {
    const timing = seasonTiming('sibiriada', undefined, clock(), String(grade))
    assert.deepEqual(timing.eligibleStages.filter(s => s.id.startsWith('qualifying-')).map(s => s.id), ['qualifying-' + grade])
  }
  assert.match(eligibilityById('sibiriada', '5').reason, /отдельное/)
  assert.equal(at('mipt-biology', '10', 'round-two').state, 'conditional')
})

test('a competition-level receipt is not a personal invitation to a particular final; preserve all manual marks', () => {
  const entry: Participation = {
    id: 'hse', status: 'registered', stages: { registration: 'done', 'round-one': 'done', 'round-two': 'active' },
    syncEvidence: { source: 'gmail-hse', opportunityId: 'hse', phase: 'admitted', season: '2026/2027',
      messageId: 'test-generic-admission', receivedAt: '2026-11-18T12:00:00Z' },
  }
  const before = structuredClone(entry)
  const timing = seasonTiming(selection('economics', 'hse'), entry, clock(), '11')
  assert.equal(timing.upcoming?.kind, 'final')
  assert.equal(timing.upcoming?.requiresAdmission, true)
  assert.match(timing.upcoming!.caption, /допуск/)
  assert.deepEqual(entry, before)
  for (const id of ['vos-economics', 'vos-physics', 'vos-russian']) {
    assert.equal(eligibilityById(id, '5').state, 'conditional')
    assert.equal(eligibilityById(id, '11').requiresAdmission, true)
    assert.equal(seasonTiming(id, undefined, clock(), '11').upcoming?.requiresAdmission, true)
    assert.equal(seasonTiming(id, undefined, clock(), '5').upcoming, undefined)
  }
  for (const id of ['mos-engineering', 'mos-research', 'mos-it']) {
    assert.equal(at(id, '11', 'qualifying').requiresAdmission, false)
    assert.equal(at(id, '11', 'practical').requiresAdmission, true)
    assert.equal(at(id, '11', 'team').requiresAdmission, true)
  }
})

test('DANO has a public first round; later rounds need an eligible task group and admission', () => {
  assert.equal(eligibilityById('hse-code', '5').state, 'conditional')
  assert.equal(eligibilityById('hse-code', '9').fits, true)
  for (const id of ['registration', 'round-one']) {
    assert.equal(at('hse-data', '5', id).fits, true)
    assert.equal(at('hse-data', '5', id).requiresAdmission, false)
  }
  for (const id of ['round-two', 'final-tasks', 'final-project']) {
    assert.equal(at('hse-data', '5', id).state, 'conditional')
    assert.equal(at('hse-data', '11', id).requiresAdmission, true)
    assert.equal(at('hse-data', '11', id).fits, true)
    assert.match(at('hse-data', 'СПО', id).reason, /11 класс/)
  }
  assert.equal(seasonTiming('hse-data', undefined, clock(), '5').upcoming, undefined)
  assert.equal(seasonTiming('hse-data', undefined, clock(), '11').upcoming?.requiresAdmission, true)
})

test('verified optional profile rules do not turn an unknown neighbour into an eligible recommendation', () => {
  const unknown = eligibility(selection('biology', 'rsosh-22'), '11')
  assert.notEqual(unknown.fits, true)
  assert.deepEqual(unknown.unknownProfiles, ['Биология'])
  assert.equal(eligibility(selection('physics', 'rsosh-22'), '6').fits, false)
  assert.equal(eligibility(selection('physics', 'rsosh-22'), '7').state, 'conditional')
  assert.equal(eligibility(selection('physics', 'rsosh-22'), '9').fits, true)
  assert.equal(eligibility(selection('chemistry', 'rsosh-55'), '7').state, 'conditional')
  assert.equal(eligibility(selection('chemistry', 'rsosh-55'), '8').fits, true)
  assert.equal(eligibility(selection('physics', 'rsosh-55'), '7').fits, true)
  assert.equal(eligibility(selection('math', 'rsosh-55'), '6').fits, true)
})

test('organizer supplements preserve every relevant family and do not inherit RSOSh levels', () => {
  const cases = [
    { id: 'gazprom', names: ['Математика', 'Химия', 'Экономика'], count: 6,
      families: ['math', 'informatics', 'physics', 'engineering', 'chemistry', 'medicine', 'economics', 'projects'] },
    { id: 'itmo', names: ['Научно-технический'], count: 4,
      families: ['math', 'informatics', 'physics', 'engineering', 'projects'] },
  ]
  for (const { id, names, count, families } of cases) {
    const all = seasonForFamilies(seasonFamilies.map(f => f.id)).filter(m => m.id === id)
    assert.equal(all.length, 1)
    assert.equal(all[0].profiles.length, count)
    assert.deepEqual(all[0].profiles.filter(p => !p.level).map(p => p.title), names)
    assert.deepEqual([...all[0].familyIds].sort(), [...families].sort())
    for (const family of families) {
      const alone = selection(family, id)
      assert.ok(alone.profiles.length)
      assert.deepEqual(alone.profiles.map(p => p.title),
        all[0].profiles.filter(p => p.familyIds.includes(family as typeof p.familyIds[number])).map(p => p.title))
    }
  }
  assert.equal(eligibility(selection('math', 'itmo'), '5').fits, true)
  assert.equal(eligibility(selection('informatics', 'itmo'), '5').fits, true)
  assert.equal(eligibility(selection('physics', 'itmo'), '5').state, 'conditional')
  assert.match(eligibility(selection('physics', 'itmo'), '5').reason, /вне конкурса/)
  assert.equal(eligibility(selection('physics', 'itmo'), '7').fits, true)
  assert.equal(eligibility(selection('projects', 'itmo'), '8').fits, false)
  assert.equal(eligibility(selection('projects', 'itmo'), '9').fits, true)
  assert.equal(eligibility(selection('chemistry', 'sechenov'), '5').fits, false)
  assert.equal(eligibility(selection('biology', 'sechenov'), '5').fits, true)
  assert.equal(eligibility(selection('economics', 'rsosh-2'), '7').state, 'conditional')
  assert.equal(eligibility(selection('economics', 'rsosh-2'), '9').fits, true)
  assert.equal(eligibility(selection('informatics', 'rosatom'), '8').state, 'conditional')
  assert.equal(eligibility(selection('physics', 'rosatom'), '8').fits, true)
})

test('verified junior exceptions are profile-specific, never a global relaxation', () => {
  assert.equal(eligibilityById('mos-chemistry', '5').fits, false)
  assert.equal(eligibilityById('mos-chemistry', '6').state, 'conditional')
  assert.equal(eligibilityById('mos-chemistry', '8').fits, true)
  for (const id of ['mos-law', 'mos-engineering', 'mos-research', 'mos-it', 'mos-linguistics',
    'mos-physics', 'mos-informatics', 'mos-informatics-senior', 'mos-statistics', 'mos-geography',
    'mos-arabic', 'lomonosov-genetics', 'lomonosov-business']) {
    assert.equal(eligibilityById(id, '5').state, 'conditional', id)
  }
  assert.equal(eligibilityById('mos-security', '6').fits, false)
  for (const id of ['lomonosov-biology', 'lomonosov-math', 'lomonosov-journalism']) {
    assert.equal(eligibilityById(id, '5').fits, true, id)
    assert.match(eligibilityById(id, 'СПО').reason, /11 класс/)
  }
  assert.equal(eligibilityById('lomonosov-mechanics', '5').state, 'conditional')
  assert.equal(eligibilityById('lomonosov-mechanics', '7').fits, true)
  assert.match(eligibilityById('lomonosov-geography', 'СПО').reason, /10–11 класс/)
  assert.equal(eligibilityById('gazprom', '5').state, 'conditional')
  assert.equal(eligibilityById('gazprom', '8').fits, true)
  assert.match(eligibilityById('gazprom', 'СПО').label, /1–2 курсы СПО после 9/)
  assert.equal(at('mos-history', '5', 'final').state, 'conditional')
  assert.equal(at('mos-statistics', '7', 'final').state, 'conditional')
  assert.equal(at('mos-math-junior', '7', 'final').requiresAdmission, false)
  assert.equal(at('mos-math', '10', 'final').requiresAdmission, false)
  assert.equal(at('mos-math', '11', 'final').requiresAdmission, true)
  assert.equal(at('mos-math', '10', 'final-2').fits, false)
  assert.equal(eligibilityById('rsosh-57', '11').requiresAdmission, true)
  assert.equal(eligibilityById('rsosh-57', '11', { id: 'qualifying', kind: 'round', title: 'Отбор' }).fits, false)
  assert.equal(eligibilityById('rsosh-57', '10', { id: 'qualifying', kind: 'round', title: 'Отбор' }).fits, true)
})

test('all visible records: public dates intact; no school deadline from a rejected or uncertain grade, stage or profile', () => {
  const matches = seasonForFamilies(seasonFamilies.map(f => f.id))
  assert.equal(new Set(matches.map(row => row.id)).size, matches.length)
  assert.ok(matches.length >= 186)
  const check = (v: Eligibility) => {
    assert.equal(v.fits, v.state === 'eligible' ? true : v.state === 'ineligible' ? false : null)
    assert.ok(v.label)
    if (!v.fits || v.requiresAdmission) assert.ok(v.reason)
  }
  for (const match of matches) {
    const raw = seasonTiming(match.id, undefined, clock()).stages
    for (const grade of ['', ...Array.from({ length: 11 }, (_, i) => String(i + 1))]) {
      const decision = eligibility(match, grade)
      check(decision)
      assert.deepEqual(decision, eligibilityById(match.id, grade))
      if (!grade) assert.notEqual(decision.fits, true)
      const timing = seasonTiming(match, undefined, clock(), grade)
      assert.deepEqual(timing.stages, raw)
      for (const s of timing.stages) {
        const rule = eligibility(match, grade, s)
        check(rule)
        if (grade) assert.equal(timing.eligibleStages.includes(s), rule.fits === true)
        if (s.kind === 'final') {
          const publicMath = s.id === 'final' && (match.id === 'mos-math-junior' ||
            (match.id === 'mos-math' && ['8', '9', '10'].includes(grade)))
          assert.equal(rule.requiresAdmission, !publicMath)
        }
        for (const profile of match.profiles) {
          const scoped = eligibility({ ...match, profiles: [profile], familyIds: profile.familyIds }, grade, s)
          check(scoped)
          if (scoped.fits === true) assert.ok(rule.eligibleProfiles.includes(profile.title))
        }
      }
      if (grade && decision.fits !== true) assert.deepEqual(timing.milestones, [], match.id + '/' + grade)
      for (const step of timing.milestones) {
        const record = timing.eligibleStages.find(s => s.id === step.stageId)
        assert.ok(record)
        assert.equal(step.requiresAdmission, eligibility(match, grade, record).requiresAdmission)
      }
    }
  }
})
