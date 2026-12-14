import { getEntryPhase } from '../application-phase.ts'
import { interestScore } from '../interest-match.ts'
import { opportunities, type Opportunity } from '../opportunities-data.ts'
import { resolveAudience, type SeasonAudience } from '../season-audience.ts'
import { seasonAdmissionOnly } from '../season-catalog.ts'
import { daysUntil, openRegistrations, type Participation } from '../season-data.ts'
import { eligibility } from '../season-eligibility.ts'
import { compileSeasonQueue, partitionQueue } from '../season-queue.ts'
import { seasonTiming } from '../season-status.ts'
import { familiesForInterests, seasonFamilies, type SeasonFamilyId } from '../season-taxonomy.ts'
import { effectiveEntry } from '../tracking-state.ts'

type DayInput = {
  interests: string[]
  grade?: string
  subscriptions?: readonly SeasonFamilyId[]
  audience?: SeasonAudience
  savedIds: string[]
  dismissedIds?: string[]
  participation: Participation[]
  now: Date
}
type Milestone = ReturnType<typeof seasonTiming>['milestones'][number]
export type DayRow = {
  item: Opportunity
  entry?: Participation
  step?: Milestone
  familyIds: SeasonFamilyId[]
  eligible: boolean
  applied: boolean
  saved: boolean
  result: boolean
  status: string
  caption: string
  submitting: boolean
  parallelRound: boolean
  score: number
  urgent: boolean
}

const moscowClock = new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', hour: '2-digit', minute: '2-digit' })
const localClock = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' })
const dateShort = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' })
const dateLong = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' })

// A day without an hour is not midnight. Explicit cut-offs come from the
// organizer and may fall on a different civil day in the student's region.
export function dateText(step: Milestone, now: Date, short = false) {
  const date = new Date(step.date + 'T12:00:00')
  const diff = daysUntil(step.date, now)
  const day = diff === 0 ? 'Сегодня' : diff === 1 ? 'Завтра' : (short ? dateShort : dateLong).format(date)
  const ends = step.closesAt && Date.parse(step.closesAt)
  const time = ends && step.closesAt?.startsWith(step.date) ? moscowClock.format(ends) + ' МСК' : ''
  const localDateTime = time && ends && localClock.format(ends) !== moscowClock.format(ends)
    ? dateLong.format(ends).replace(' ', ' ') + ', ' + localClock.format(ends) : ''
  return { day, time, localDateTime, local: localDateTime ? localDateTime + ' у тебя' : '' }
}

function statusText(entry: Participation) {
  const { origin, label } = getEntryPhase(entry)
  if (origin === 'Без отметки') return label
  return label + ' · ' + (origin === 'Твоя отметка' ? 'твоя отметка' : origin)
}

function dayRow(
  item: Opportunity, entry: Participation | undefined, saved: boolean, score: number,
  familyIds: SeasonFamilyId[], timing: ReturnType<typeof seasonTiming>, decision: ReturnType<typeof eligibility>,
): DayRow {
  const result = entry?.status === 'finished'
  const applied = timing.applied !== 'none'
  const eligible = decision.fits === true
  const pending = result || !eligible ? [] : timing.milestones
  const canRegister = !seasonAdmissionOnly.has(item.id) && item.category !== 'Программы' && item.sourceKind !== 'directory'
  const window = canRegister ? pending.find(s => s.registration) : undefined
  const first = pending.find(s => s.kind !== 'registration' || canRegister)
  // Resolve same-day registration and test as a single task. A later
  // registration must never push a nearer action out of the spotlight.
  const step = window && window.date === first?.date ? window : first
  const submitting = !!step?.registration && canRegister
  const parallelRound = submitting && pending.some(s => s.kind === 'round' && s.date === step?.date && s.today)
  const caption = result ? 'Нет предстоящих действий'
    : !eligible ? decision.reason || decision.label
    : !step ? 'Новые даты не указаны'
    : parallelRound ? 'Регистрация и сдача работы'
    : submitting ? 'Приём заявок'
    : step.caption
  return {
    item, entry, saved, score, familyIds, eligible, applied, result, step, parallelRound, submitting, caption,
    status: entry ? statusText(entry) : saved ? 'В избранном' : 'По интересам',
    urgent: step?.status === 'urgent' && !step.requiresAdmission,
  }
}

function chronological(a: DayRow, b: DayRow) {
  return (a.step?.date || '9999').localeCompare(b.step?.date || '9999') ||
    Number(b.applied) - Number(a.applied) || Number(!!b.entry) - Number(!!a.entry) ||
    Number(b.saved) - Number(a.saved) ||
    (a.step?.closesAt || '9999').localeCompare(b.step?.closesAt || '9999') ||
    b.score - a.score || a.item.title.localeCompare(b.item.title, 'ru')
}

export function personalDay({ interests, grade, subscriptions = [], audience, savedIds, dismissedIds, participation, now }: DayInput) {
  // Following a new season does not rewrite profile interests. It does put
  // that subject on the dashboard, even if it wasn't selected on day one.
  const families = [...new Set([...subscriptions, ...familiesForInterests(interests)])]
  const subjects = families.map(id => seasonFamilies.find(f => f.id === id)!)
  const matches = audience ?? resolveAudience(interests, subscriptions)
  const dismissed = new Set(dismissedIds)
  const saved = new Set(savedIds)
  const following = new Map(participation.map(entry => [entry.id, entry]))
  const exploring = !interests.length && !families.length && !following.size && !saved.size
  const publicOpen = exploring ? new Set(openRegistrations(now).filter(w => w.start).map(w => w.id)) : undefined
  const rows: DayRow[] = []
  const seen = new Set<string>()
  for (const item of opportunities) {
    if (seen.has(item.id)) continue
    seen.add(item.id)
    const raw = following.get(item.id)
    const explicit = saved.has(item.id) || !!raw
    const match = matches.get(item.id)
    const relevant = !!match || (!families.length && interestScore(item.tags, interests) > 0)
    if (!explicit && ((!relevant && !publicOpen?.has(item.id)) || dismissed.has(item.id))) continue
    const decision = eligibility(match ?? item, grade)
    // Keep saved items and old participations readable after a grade change.
    // Unknowns and exceptions are never promoted to a personal recommendation.
    if (!explicit && decision.fits !== true) continue
    const entry = raw && effectiveEntry(raw)
    const timing = seasonTiming(match ?? item.id, entry, now, grade)
    const score = relevant && decision.fits === true ? 1 + interestScore(item.tags, interests) : 0
    rows.push(dayRow(item, entry, saved.has(item.id), score, match?.familyIds ?? [], timing, decision))
  }
  rows.sort(chronological)
  const season = rows.filter(r => r.entry)
  const bookmarks = rows.filter(r => r.saved)
  const relevant = rows.filter(r => r.eligible && (r.entry || !dismissed.has(r.item.id)))
  const registrations = relevant.filter(r => r.submitting)
  const events = relevant.filter(r => r.entry && r.step && !r.submitting)
  // A published final is useful context, but not proof of a personal invitation.
  // Among near deadlines, give priority to the student's own registrations.
  const candidates = exploring ? [] : relevant.filter(r => r.step && !r.step.requiresAdmission &&
    (r.submitting || r.entry && (r.applied || r.step.kind === 'registration')))
  const focus = candidates.find(r => r.urgent && r.entry) ?? candidates.find(r => r.urgent) ??
    candidates.find(r => r.entry) ?? candidates[0]
  const ideas = relevant.filter(r => r.score && !r.entry && !r.saved && !r.submitting && !r.step?.requiresAdmission && r.item.category === 'Олимпиады')
    .sort((a, b) => Number(!!b.step?.today) - Number(!!a.step?.today) || chronological(a, b))
  // Cross-listed entries can carry different stage/grade rules per profile.
  // Rebuild the selected family's exact queue instead of slicing a union.
  const topicQueue = (id: SeasonFamilyId) => partitionQueue(
    compileSeasonQueue([id], participation, now, grade),
  )
  return {
    focus, subjects, season, bookmarks, ideas, exploring, topicQueue,
    events: events.filter(r => r !== focus),
    registrations: registrations.filter(r => r !== focus),
  }
}

// Only quote a start recommendation that the catalog explicitly gives for
// this date. Never derive one from a generic duration or a different class.
export function startTip(row: DayRow, grade: string | undefined, now: Date) {
  const { step, item } = row
  if (!step?.closesAt || !(row.parallelRound || (step.kind === 'round' && step.today))) return ''
  const advice = /начни[^.]+/iu.exec(item.dateNote)?.[0]
  if (!advice || !advice.includes(dateLong.format(new Date(step.date + 'T12:00:00'))) || !advice.includes('МСК')) return ''
  const byGrade = [...advice.matchAll(/(\d\d:\d\d)(?: МСК)? \((\d{1,2})[–—-](\d{1,2})(?: классы)?, (\d+) мин\)/gu)]
  const specific = byGrade.find(([, , from, to]) => grade && +grade >= +from && +grade <= +to)
  const simple = !byGrade.length && /^начни не позднее (\d\d:\d\d) МСК \d/iu.exec(advice)
  const start = specific?.[1] ?? (simple && simple[1])
  const minutes = specific?.[4] ?? /На работу (\d+) минут/iu.exec(item.dateNote)?.[1]
  if (!start || !minutes) return ''
  const startAt = Date.parse(step.date + 'T' + start + ':00+03:00')
  if (startAt >= Date.parse(step.closesAt)) return ''
  if (startAt < now.getTime()) return 'До конца отбора осталось меньше ' + minutes + ' минут.'
  return 'На работу ' + minutes + ' минут. Начни не позднее ' + start + ' МСК' + (daysUntil(step.date, now) !== 0 ? ' ' + dateLong.format(new Date(step.date + 'T12:00:00')) : '') + '.'
}
