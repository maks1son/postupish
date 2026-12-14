import { opportunities, type Opportunity } from './opportunities-data.ts'
import { band, eventBands, gazpromFinalProfiles, profileBands, stageBands, youngerEntries, type Band } from './season-eligibility-rules.ts'
import { seasonAdmissionOnly } from './season-catalog.ts'
import type { Stage } from './season-data.ts'
import { seasonFamilies, seasonForFamilies, type SeasonMatch, type SeasonProfile } from './season-taxonomy.ts'

/**
 * A match in a particular family is narrower than a whole event. Never use a
 * neighbouring profile's grade range as a reason to recommend a shared entry.
 * «eligible» only means the school year matches, NOT that the student passed
 * selection, is in the correct region or has already sent an application.
 */
export type EligibilityState = 'eligible' | 'ineligible' | 'conditional' | 'unknown'
export type Eligibility = {
  state: EligibilityState
  fits: boolean | null
  label: string
  reason: string
  requiresAdmission: boolean
  eligibleProfiles: string[]
  conditionalProfiles: string[]
  unknownProfiles: string[]
  ineligibleProfiles: string[]
}
type Scope = Opportunity | SeasonMatch
type StageRef = Pick<Stage, 'id' | 'title' | 'kind'>
type Verdict = Pick<Eligibility, 'state' | 'label' | 'reason'>

const dash = /[‐‑‒–—−]/gu
const clean = (s: string) => s.normalize('NFKC').replace(dash, '–').replace(/\s+/gu, ' ').trim()
function schoolYear(grade?: string) {
  const numeric = typeof grade === 'string' ? grade.trim() : ''
  return numeric && /^(?:[1-9]|1[01])$/u.test(numeric) ? Number(numeric) : undefined
}

// Only parse a leading, self-contained declaration, never an aside about
// another round, a duration, number of hours or an age limit in years.
function openingBand(note?: string): Band | undefined {
  if (!note) return
  const opening = /^(\d{1,2})(?:\s*[-–]\s*(\d{1,2}))?(?:[-–]х)? класс(?:ы|а|ов)?( и СПО(?: после 9 класса)?)?(?=$|\.|;| ·|, младшие могут)/iu.exec(clean(note))
  if (!opening) return
  const min = Number(opening[1]), max = Number(opening[2] ?? opening[1])
  if (min < 1 || max > 11 || min > max) return
  const range = band(min, max)
  if (opening[3]) range.label += opening[3]
  return range
}

/** Compatibility for unscoped cards. For recommendations use eligibility(). */
export function gradeFit(note: string, grade: string) {
  const range = openingBand(note)
  if (!range) return null
  const year = schoolYear(grade)
  const exception = year && year < range.min && /младшие могут/iu.test(note)
  return { label: range.label, fits: !year || exception ? null : year >= range.min && year <= range.max }
}

function titleBand(title: string) {
  for (const part of title.split('·')) {
    const range = openingBand(part)
    if (range) return range
  }
  return undefined
}

export function stageFitsGrade(title: string, grade?: string) {
  const year = schoolYear(grade)
  if (!year) return true
  const range = titleBand(title)
  return !range || (year >= range.min && year <= range.max)
}

const byId = new Map(opportunities.map(item => [item.id, item]))
// Resolve once; calendar and focus cards may call this hundreds of times.
const allMatches = new Map(seasonForFamilies(seasonFamilies.map(f => f.id)).map(m => [m.id, m]))

function generalBand(item: Opportunity) {
  if (item.id.startsWith('vos-')) return band(9)
  return eventBands[item.id] ?? openingBand(item.dateNote) ?? openingBand(item.description)
}

// Only these organizers declare limits per profile in the taxonomy.
// Other notes may describe the task difficulty rather than admission.
function profileBand(item: Opportunity, profile: SeasonProfile) {
  if (item.id === 'hse' || item.id === 'spbu') return openingBand(profile.note)
  return profileBands[item.id]?.[profile.title]
}

function lowerGradeException(id: string, year: number, stage?: StageRef, profile?: string) {
  if (id === 'itmo' && profile === 'Физика' && year >= 5)
    return 'В 5–6 классе можно участвовать только вне конкурса.'
  if (id === 'rsosh-2' || id === 'gazprom')
    return 'Задания можно выбрать за старший класс. Уточни допуск и сохрани класс участия до финала.'
  if (id === 'rsosh-21' && profile === 'Математика и криптография')
    return 'Олимпиада открытая, но задания рассчитаны на старшие классы. Сверь допуск.'
  if (id === 'rsosh-22' && (profile === 'Иностранный язык' || profile === 'Русский язык'))
    return 'Младшие могут выступать по заданиям 9–10 классов.'
  if (id === 'rsosh-22' && profile === 'Физика' && year >= 7)
    return 'В 7–8 классе можно выполнить вариант за 9 класс.'
  if (id === 'rsosh-10') return 'Младшие могут писать за 11 класс. Сверь условия участия.'
  if (id === 'rsosh-55' && profile === 'Химия' && year === 7)
    return 'На региональных площадках отбор с 8 класса. Уточни условия своей площадки.'
  if (id === 'rsosh-29' && profile === 'Математика') return 'Задания для 11 класса. Сверь допуск на отбор.'
  if (id === 'rsosh-41' && stage?.kind !== 'final') return 'Попробовать отбор может любой. Перейти в финал можно с 8 класса или из СПО.'
  if ((id === 'rsosh-58' || id === 'rsosh-59') && stage?.kind !== 'final')
    return 'Младшие тоже могут участвовать в отборе. Задания рассчитаны на старшие классы.'
  if (id === 'rsosh-60') return 'Чтобы писать за старший класс, свяжись с поддержкой олимпиады.'
  if (id === 'rosatom' && profile === 'Информатика') return 'Младшие могут писать за 9 класс. Укажи его в анкете.'
  if (id.startsWith('lomonosov-') && year >= 5)
    return stage?.kind === 'final' ? 'Проверь допуск и тот же класс участия, что на отборе.'
      : 'Можно выступать за старший класс. В финале класс участия не меняется.'
  if (id === 'herzen-geography' || id === 'herzen-languages')
    return 'Это ориентир по сложности, а не запрет. Уточни условия для своего класса.'
  if (id === 'mos-history' && year === 5 && stage?.kind === 'final')
    return 'Проверь допуск: финал только для тех, кто выступал за 6 класс или старше.'
  if (id === 'mos-math-junior' && year === 5 && stage?.kind !== 'final')
    return 'В 5 классе можно попробовать декабрьские задания. Сам праздник для 6–7 классов.'
  const younger = youngerEntries[id]
  if (younger && year >= younger.from) return stage?.kind === 'final'
    ? 'Сверь допуск и класс, за который ты проходил отбор.' : younger.note
  if (id === 'finatlon' || id === 'finatlon-digital' || id === 'plekhanov')
    return stage?.kind === 'final' ? 'Проверь допуск: в финале нужен тот же класс, что и на отборе.'
      : `В ${year} классе допуск не подтверждён. Уточни, можно ли писать за старший класс.`
  if (id === 'innopolis-math' && year === 6) return 'Для 6 класса в правилах есть оговорка. Сверь допуск по математике.'
  if (id === 'hse-data') return 'Дальше нужен допуск. Проверь, за какой класс ты писал первый тур.'
  if (id === 'hse' && year >= 5) return 'Старший класс участия можно выбрать отдельно для каждого профиля.'
  if (['hse-code', 'spbu', 'izumrud', 'zvezda'].includes(id) && year >= 5)
    return 'Можно выбрать задания за старший класс. Проверь допуск: в финале класс участия не меняется.'
  if (id === 'mos-social' && year >= 5)
    return 'Участники могут писать за старших. Уточни, разрешён ли вход в отбор до 8 класса.'
  if (id.startsWith('bauman-')) return 'Младшие могут выступать за 8 класс. Сверь правила профиля.'
  if (id === 'ranepa') return 'Можно выступить за старший класс. Сверь профиль и зачётную группу.'
  if (id === 'mos-economics' && stage?.kind === 'final') return 'Нужны отбор за 7 класс или старше и допуск в финал.'
  if ((id === 'mos-finance' || id === 'mos-economics') && stage?.kind !== 'final') return 'Младшие могут выбрать задания за 5 класс.'
  if (id.startsWith('vos-')) return 'Проверь класс участия на предыдущем этапе и допуск в своём регионе.'
  return ''
}

function noBand(item?: Opportunity): Verdict {
  if (item?.id === 'constellation') return {
    state: 'conditional', label: '11–17 лет · музыкальная подготовка',
    reason: 'Нужно обучение в «Сириусе» или диплом конкурса прошлых лет. Сверь условия.',
  }
  if (item?.id.startsWith('sirius-')) return {
    state: 'unknown', label: 'По программе', reason: 'Класс и условия зависят от выбранной смены.',
  }
  if (item?.id === 'volunteer-wish') return {
    state: 'unknown', label: 'По роли и региону', reason: 'Сверь возраст для выбранной роли и срок набора.',
  }
  if (item?.id === 'rsosh-33') return {
    state: 'conditional', label: 'По профилю · также СПО',
    reason: 'Сверь класс заданий. Для участия за старший класс предупреди организатора заранее.',
  }
  if (item?.id === 'volunteer-do-good') return {
    state: 'conditional', label: 'Участники «Благо твори»',
    reason: 'Проверь членство и подтверждённые часы на Добро.рф.',
  }
  if (item?.id === 'volunteer-kurs') return {
    state: 'conditional', label: 'Школы Калининградской области',
    reason: 'Для участия нужен школьный отряд из региона.',
  }
  if (item?.id === 'family-theatre') return {
    state: 'conditional', label: 'Для коллективов', reason: 'Сверь состав труппы и возраст участников.',
  }
  if (item?.id === 'school-spring' || item?.id.startsWith('theatre-')) {
    const label = item.id === 'school-spring' ? '12–18 лет' : '7–17 лет'
    return { state: 'conditional', label, reason: 'Проверь возраст и правила участия: класса недостаточно.' }
  }
  if (item && seasonAdmissionOnly.has(item.id))
    return { state: 'conditional', label: 'По допуску', reason: 'Сверь условия и приглашение у организатора.' }
  return { state: 'unknown', label: 'Класс не уточнён', reason: 'Проверь требования к классу у организатора.' }
}

function assess(item: Opportunity, range: Band | undefined, grade: string | undefined, stage?: StageRef, profile?: string): Verdict {
  const year = schoolYear(grade)
  if (item.id === 'mipt-science' && (year === 7 || year === 8))
    return { state: 'conditional', label: '7–8 классы · отдельный финал', reason: 'Финал в формате лагеря. Сверь допуск и даты своей группы.' }
  const college = grade && /СПО/iu.test(grade)
  if (college && item.id === 'zvezda' && profile === 'Техника и технологии') return {
    state: 'conditional', label: range?.label ?? 'Проверь курс СПО',
    reason: 'Первый курс СПО пишет за 10 или 11 класс, второй — за 11. Сверь курс и профиль.',
  }
  if (college && item.id === 'hse-data') return {
    state: 'conditional', label: 'СПО · задания за 11 класс',
    reason: 'В СПО пишут за 11 класс на любом курсе. После первого тура нужен допуск.',
  }
  if (college && item.id.startsWith('lomonosov-')) return {
    state: 'conditional', label: range?.label ?? 'По профилю',
    reason: item.id === 'lomonosov-geography' ? 'СПО: проверь условия участия за 10–11 класс.'
      : 'СПО: проверь условия участия за 11 класс.',
  }
  if (!range) return noBand(item)
  const { min, max, label } = range
  if (!year) {
    if (college) return {
      state: /СПО/u.test(label) || ['hse', 'hse-code', 'spbu'].includes(item.id) ? 'conditional' : 'unknown', label,
      reason: 'Уточни условия для СПО: курс не равен школьному классу.',
    }
    return { state: 'unknown', label, reason: 'Укажи класс, чтобы сверить условия.' }
  }
  if (item.id === 'rsosh-2' && profile === 'Экономика' && (year === 7 || year === 8))
    return { state: 'conditional', label, reason: 'Это общий диапазон олимпиады. Сверь порог по экономике отдельно.' }
  if (year < min) {
    const reason = lowerGradeException(item.id, year, stage, profile)
    if (reason) return { state: 'conditional', label, reason }
  }
  if (year < min || year > max) {
    let reason = stage ? 'Этот этап для другого класса.' : 'Твой класс вне указанного диапазона.'
    if (item.id === 'sibiriada' && year >= 2 && year < 7) reason = 'Для 2–6 классов есть отдельное соревнование.'
    if (item.id === 'nto' && year >= 5 && year <= 7) reason = 'Для 5–7 классов есть отдельный трек «НТО Юниоры».'
    return { state: 'ineligible', label, reason }
  }
  if (item.id === 'mos-art' && (stage?.id === 'practice' || stage?.id === 'practice-junior'))
    return { state: 'eligible', label, reason: 'Нужны участие в теоретическом туре и отдельная регистрация.' }
  return { state: 'eligible', label, reason: '' }
}

export function admissionRequired(id: string, stage?: StageRef, grade?: string) {
  if (seasonAdmissionOnly.has(id)) return true
  if (id === 'rsosh-57' && (stage?.id === 'main' || (!stage && grade === '11'))) return true
  if (!stage) return false
  // Two public mathematics dates use the catalog's 'final' presentation
  // even when a student needs venue registration, not a qualifying result.
  if (id === 'mos-math-junior' && stage.id === 'final') return false
  if (id === 'mos-math' && stage.id === 'final' && ['8', '9', '10'].includes(grade ?? '')) return false
  if (stage.kind === 'final' || /по допуску|по приглашению/iu.test(stage.title)) return true
  if (stage.kind === 'results') return false
  if (id === 'rsosh-28' && (stage.id === 'municipal' || stage.id === 'regional')) return true
  if (id === 'mos-robotics' && stage.id === 'junior') return true
  if (id === 'mos-art' && (stage.id === 'practice' || stage.id === 'practice-junior')) return true
  if (id === 'herzen-languages') return stage.id === 'round-two' || stage.id === 'round-three'
  if (id === 'school-spring') return stage.id === 'municipal' || stage.id === 'regional'
  if (id === 'nto') return stage.id === 'team'
  if (id === 'hse' || id === 'hse-data' || id === 'sibiriada') return stage.id === 'round-two'
  if (id === 'mos-engineering' || id === 'mos-it' || id === 'mos-research') return stage.id === 'practical'
  return false
}

// Profile-specific calendar gaps also apply while browsing without a grade.
// Keep the full public timetable available in .stages, never turn a sibling
// profile's confirmed date into a personal deadline.
export function hasProfileSchedule(match: SeasonMatch, stage: StageRef) {
  if (match.id === 'gazprom' && stage.kind === 'final')
    return match.profiles.some(p => p.title === gazpromFinalProfiles[stage.id])
  if (match.id === 'hse' && stage.id === 'round-one')
    return match.profiles.some(p => p.title !== 'Информатика')
  return true
}

function decision(v: Verdict, requiresAdmission: boolean, profiles: readonly { title: string; verdict: Verdict }[] = []): Eligibility {
  const titles = (state: EligibilityState) => profiles.filter(p => p.verdict.state === state).map(p => p.title)
  return {
    ...v, fits: v.state === 'eligible' ? true : v.state === 'ineligible' ? false : null,
    reason: v.reason || (requiresAdmission ? 'Проверь допуск у организатора.' : ''),
    requiresAdmission,
    eligibleProfiles: titles('eligible'), conditionalProfiles: titles('conditional'),
    unknownProfiles: titles('unknown'), ineligibleProfiles: titles('ineligible'),
  }
}

function combined(item: Opportunity, profiles: readonly { title: string; verdict: Verdict }[]): Verdict {
  if (!profiles.length) return noBand(item)
  const first = profiles[0].verdict
  if (profiles.every(p => p.verdict.label === first.label && p.verdict.state === first.state)) return first
  const eligible = profiles.filter(p => p.verdict.state === 'eligible')
  if (eligible.length) {
    const all = eligible.length === profiles.length
    const label = all ? 'Класс подходит по всем профилям'
      : eligible.length === 1 ? eligible[0].title + ' · ' + eligible[0].verdict.label
      : eligible.length + ' из ' + profiles.length + ' профилей'
    return { state: 'eligible', label, reason: all ? '' : 'Класс подходит не по всем профилям.' }
  }
  const candidate = profiles.find(p => p.verdict.state === 'conditional') ?? profiles.find(p => p.verdict.state === 'unknown')
  return { ...(candidate?.verdict ?? first), label: 'По профилю' }
}

/** With a SeasonMatch, only use profiles selected through the current family. */
export function eligibility(input: Scope, grade?: string, stage?: StageRef): Eligibility {
  const scoped = 'opportunity' in input
  const item = scoped ? input.opportunity : input
  const profiles = scoped ? input.profiles : (allMatches.get(item.id)?.profiles ?? [])
  const { id } = item
  const admission = admissionRequired(id, stage, grade)
  const base = generalBand(item)
  const specific = stage && (stageBands[id]?.[stage.id] ?? titleBand(stage.title))
  const general = assess(item, base, grade, stage)
  const byProfile = id === 'hse' || id === 'spbu' || Object.hasOwn(profileBands, id)
  const evaluate = (rule: Band | undefined, profile?: SeasonProfile): Verdict => {
    // A missing profile rule is not permission to inherit a neighbouring
    // profile's range, even if an event-level description also mentions it.
    const match = profile && byProfile ? assess(item, rule, grade, stage, profile.title) : general
    // A profile may have different dates or skip this round altogether.
    if (id === 'hse' && stage?.id === 'round-one' && profile?.title === 'Информатика')
      return { state: 'ineligible', label: 'Информатика', reason: 'По информатике нет первого тура.' }
    if (id === 'gazprom' && stage?.kind === 'final') {
      const expected = gazpromFinalProfiles[stage.id]
      if (!expected) return { state: 'unknown', label: 'По профилю', reason: 'Уточни профиль этого финала.' }
      if (profile ? profile.title !== expected : scoped && !hasProfileSchedule(input, stage))
        return { state: 'ineligible', label: expected, reason: 'Это дата финала по другому профилю.' }
    }
    if (id === 'mipt-biology' && stage?.id === 'round-two' && match.state === 'eligible')
      return { state: 'conditional', label: 'Вторая попытка', reason: 'Только если ты не прошёл первую попытку.' }
    // A stage restriction supplements, not replaces, a registration rule.
    if (!specific || match.state === 'ineligible' || match.state === 'conditional') return match
    const narrowed = assess(item, specific, grade, stage, profile?.title)
    return narrowed.state === 'eligible' && match.state === 'unknown' ? match : narrowed
  }
  const choices = profiles.map(p => ({ title: p.title, verdict: evaluate(profileBand(item, p), p) }))
  const verdict = byProfile ? combined(item, choices) : evaluate(base)
  return decision(verdict, admission, choices)
}

export function eligibilityById(id: string, grade?: string, stage?: StageRef): Eligibility {
  const item = byId.get(id)
  return item ? eligibility(item, grade, stage) : decision(noBand(), admissionRequired(id, stage, grade))
}
