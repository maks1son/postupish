import { daysUntil, registrationWindows, schedules, type Participation, type RegistrationWindow, type Stage } from './season-data.ts'
import { stageHasEnded } from './opportunity-timing.ts'
import { admissionRequired, eligibility, eligibilityById, hasProfileSchedule } from './season-eligibility.ts'
import type { SeasonMatch } from './season-taxonomy.ts'
import { verifiedTracking } from './tracking-state.ts'

export type SeasonStatus = 'urgent' | 'open' | 'next' | 'unknown' | 'closed'
export { gradeFit, stageFitsGrade } from './season-eligibility.ts'

export function applicationState(entry?: Participation): 'none' | 'manual' | 'submitted' | 'confirmed' {
  if (!entry) return 'none'
  const evidence = verifiedTracking(entry).evidence
  if (evidence?.phase === 'account-created' && entry.status === 'planned') return 'none'
  if (evidence?.phase === 'submitted') return 'submitted'
  if (evidence && evidence.phase !== 'account-created') return 'confirmed'
  if (entry.status !== 'planned' || (entry.applicationPhase && entry.applicationPhase !== 'documents')) return 'manual'
  return 'none'
}

/**
 * Legacy profiles may keep the original active stage after marking the work as sent.
 * A broad mark is not evidence that any particular one of several rounds was completed.
 * Keep the underlying record and all announced dates intact.
 */
export function stageHandled(
  id: string, entry: Participation | undefined, stage: Stage, stages: readonly Stage[] = schedules[id] ?? [],
) {
  if (!entry || entry.id !== id) return false
  if (entry.stages[stage.id] === 'done') return true
  if (stage.kind !== 'round' || stages.filter(s => s.kind === 'round').length !== 1) return false
  if (!stages.some(s => s.kind === 'round' && s.id === stage.id)) return false
  const evidence = verifiedTracking(entry).evidence
  // Creating an account is neither an application nor a submitted work.
  // That notice does not supersede a later, more specific personal mark.
  if (evidence && evidence.phase !== 'account-created') return evidence.phase === 'round-submitted'
  if (entry.applicationPhase === 'round') return true
  if (entry.applicationPhase === 'waiting-results' && entry.submittedRound === stage.id) return true
  return (entry.applicationPhase === 'waiting-results' || entry.applicationPhase === 'results') &&
    !stages.some(s => s.kind === 'final')
}

// Evidence records the competition, not the profile or round. A generic
// admission to the second qualifier must not become an invitation to a final.
export function stageCaption(stage: Stage, entry?: Participation) {
  return admissionRequired(entry?.id ?? '', stage) && !/допуск|приглашени/iu.test(stage.title)
    ? stage.title + ' · проверь допуск' : stage.title
}

function registrationStages(windows: readonly RegistrationWindow[], stages: readonly Stage[], id: string): Stage[] {
  return windows.filter(w => w.id === id && !stages.some(s => s.kind === 'registration' && s.start === w.start && s.end === w.end && s.closesAt === w.closesAt))
    .map(w => ({ id: 'window:' + w.end + ':' + w.label, title: 'Регистрация', dateLabel: w.label, kind: 'registration', start: w.start, end: w.end, closesAt: w.closesAt }))
}
export function seasonTiming(
  target: string | SeasonMatch, entry?: Participation, now = new Date(),
  gradeOrTimetable: string | Readonly<Record<string, readonly Stage[]>> = schedules,
  windows: readonly RegistrationWindow[] = registrationWindows,
) {
  const id = typeof target === 'string' ? target : target.id
  const grade = typeof gradeOrTimetable === 'string' ? gradeOrTimetable : undefined
  const timetable = typeof gradeOrTimetable === 'string' ? schedules : gradeOrTimetable
  const sources = [...(timetable[id] ?? []), ...registrationStages(windows, timetable[id] ?? [], id)]
  const stages = sources.filter((s, i) => sources.findIndex(old => old.kind === s.kind && old.start === s.start && old.end === s.end && old.closesAt === s.closesAt && old.title === s.title) === i)
  const applied = applicationState(entry)
  // Schedules and deliberate marks stay intact. Only confirmed grades feed
  // a student's deadlines; calling without a grade returns the public dates.
  const eligible = stages.filter(s => {
    if (!grade) return typeof target === 'string' || hasProfileSchedule(target, s)
    const result = typeof target === 'string' ? eligibilityById(id, grade, s) : eligibility(target, grade, s)
    return result.fits === true
  })
  const registrations = eligible.filter(s => s.kind === 'registration')
  const active = eligible.filter(s => (s.start || s.end) && !stageHasEnded(s, now) && !stageHandled(id, entry, s, stages))
    .filter(s => applied === 'none' || s.kind !== 'registration')
    .filter(() => entry?.status !== 'finished')
  const todayDate = (s?: string) => s ? daysUntil(s, now) : Infinity
  const knownOpen = (s: Stage) => s.kind === 'registration' && !!s.start && !!s.end && todayDate(s.start) <= 0
  const milestones = active.flatMap(s => {
    const started = !!s.start && todayDate(s.start) <= 0
    const registration = s.kind === 'registration'
    const date = registration ? (started ? s.end : s.start ?? s.end) : started ? s.end ?? s.start : s.start ?? s.end
    if (!date) return []
    const requiresAdmission = admissionRequired(id, s, grade)
    const caption = registration ? knownOpen(s) ? 'Приём заявок' : started ? 'Сверь окно регистрации'
      : !s.start ? 'Срок подачи · старт не подтверждён' : 'Регистрация начнётся'
      : requiresAdmission && !/допуск|приглашени/iu.test(s.title) ? s.title + ' · проверь допуск' : s.title
    return [{
      stageId: s.id, date, requiresAdmission, label: s.dateLabel, closesAt: s.closesAt, caption,
      status: (todayDate(date) <= 3 ? 'urgent' : knownOpen(s) ? 'open' : 'next') as SeasonStatus,
      registration: knownOpen(s), kind: s.kind,
      today: (s.kind === 'round' || s.kind === 'final') && started &&
        (s.closesAt ? true : s.end ? todayDate(s.end) >= 0 : todayDate(s.start) === 0),
    }]
  }).sort((a, b) => a.date.localeCompare(b.date))
  const registrationOpen = active.some(knownOpen)
  const today = milestones.find(m => m.today)
  const upcoming = milestones[0]
  const registrationUnknown = applied === 'none' && !registrationOpen && (registrations.length === 0 || registrations.some(s => (!s.start || !s.end) && !stageHasEnded(s, now)))
  const status: SeasonStatus = entry?.status === 'finished' ? 'closed' : today ? 'urgent' : upcoming?.status ?? (registrationUnknown || eligible.length === 0 ? 'unknown' : 'closed')
  return { status, eligibleStages: eligible, registrationUnknown, registrationOpen, applied, today, upcoming, stages, milestones }
}
