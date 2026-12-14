import { eligibility } from './season-eligibility.ts'
import type { Participation } from './season-data.ts'
import { seasonTiming } from './season-status.ts'
import { seasonForFamilies, type SeasonFamilyId, type SeasonMatch } from './season-taxonomy.ts'
import { effectiveEntry } from './tracking-state.ts'

/** One registration, possibly reached from several subjects or profiles. */
export type QueueEntry = SeasonMatch & {
  entry?: Participation
  gradeMatch: ReturnType<typeof eligibility>
  timing: ReturnType<typeof seasonTiming>
  /** A visitor can browse public dates. A known grade needs a positive match. */
  forQueue: boolean
}

export function compileSeasonQueue(
  ids: readonly SeasonFamilyId[], participation: readonly Participation[], now: Date, grade = '',
): QueueEntry[] {
  const following = new Map(participation.map(row => [row.id, row]))
  return seasonForFamilies(ids).map(match => {
    const raw = following.get(match.id)
    const entry = raw && effectiveEntry(raw)
    const gradeMatch = eligibility(match, grade)
    return {
      ...match, entry, gradeMatch,
      forQueue: !grade || gradeMatch.fits === true,
      // Pass the actual selected profiles, not just the umbrella olympiad.
      timing: seasonTiming(match, entry, now, grade),
    }
  })
}

/** A date within the short window wins over a simultaneous long round.
 * In particular, registration + a test on the same day is one deadline.
 * A public deadline is not proof of the student's admission. */
export function queueGroup({ timing, forQueue, gradeMatch }: Pick<QueueEntry, 'timing' | 'forQueue' | 'gradeMatch'>) {
  if (!forQueue || !timing.upcoming) return null
  const urgent = timing.upcoming.status === 'urgent'
  const milestone = urgent ? timing.upcoming : timing.today
  if (!milestone) return null
  // A known grade can match a final without entitling the pupil to sit it.
  // Keep the date in «Все текущие», never inflate either actionable count.
  if (gradeMatch.fits === true && milestone.requiresAdmission) return 'admission'
  return urgent ? 'urgent' : 'ongoing'
}

function byDate(a: QueueEntry, b: QueueEntry) {
  const x = a.timing.upcoming, y = b.timing.upcoming
  return (x?.date ?? 'x').localeCompare(y?.date ?? 'x') ||
    (x?.closesAt ?? 'x').localeCompare(y?.closesAt ?? 'x') ||
    a.opportunity.title.localeCompare(b.opportunity.title, 'ru')
}

/** Exactly the same rows drive the dashboard links, subject controls and list.
 * Month is the month of the next milestone, not a historic overlapping stage. */
export function partitionQueue<T extends QueueEntry>(rows: readonly T[], month = '') {
  const urgent: T[] = [], ongoing: T[] = [], admission: T[] = []
  for (const row of rows) {
    if (month && !row.timing.upcoming?.date.startsWith(month)) continue
    const group = queueGroup(row)
    if (group === 'urgent') urgent.push(row)
    else if (group === 'ongoing') ongoing.push(row)
    else if (group === 'admission') admission.push(row)
  }
  urgent.sort(byDate)
  ongoing.sort(byDate)
  admission.sort(byDate)
  return { urgent, ongoing, admission, current: [...urgent, ...ongoing, ...admission] }
}
