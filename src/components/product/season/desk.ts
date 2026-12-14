import { seasonAdmissionOnly } from '../season-catalog.ts'
import type { Participation, Stage } from '../season-data.ts'
import { seasonTiming } from '../season-status.ts'
import { compileSeasonQueue, partitionQueue, queueGroup, type QueueEntry } from '../season-queue.ts'
import { matchesSeasonQuery, seasonFamilies, type SeasonFamilyId } from '../season-taxonomy.ts'

export type QueueFilter = 'urgent' | 'ongoing' | 'current'
export type Filter = 'all' | QueueFilter | 'open' | 'mine' | 'applied' | 'unknown'
export type Entry = QueueEntry & { periodStage?: Stage; publicDates?: QueueEntry['timing'] }

/** Show a public date as context when a personal stage is excluded, never
 * as a recommendation. Subscription and filtering never edit the catalogue. */
export function deskEntries(scope: readonly SeasonFamilyId[], participation: readonly Participation[], now: Date, grade: string): Entry[] {
  return compileSeasonQueue(scope.length ? scope : seasonFamilies.map(f => f.id), participation, now, grade)
    .map(row => grade && !row.timing.upcoming && row.timing.eligibleStages.length < row.timing.stages.length
      ? { ...row, publicDates: seasonTiming(row, row.entry, now) } : row)
}

const dateLabel = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' })
export const day = (date: string) => dateLabel.format(new Date(date + 'T00:00:00Z'))

function dates(rows: readonly Entry[]) {
  const first = rows[0]?.timing.upcoming?.date
  const last = rows.at(-1)?.timing.upcoming?.date
  if (!first || !last) return ''
  if (first === last) return day(first)
  return dateLabel.formatRange?.(new Date(first), new Date(last)) ?? day(first) + ' – ' + day(last)
}

const stagesInMonth = (stages: readonly Stage[], month: string) => stages.filter(stage => {
  const beginning = stage.start ?? stage.end
  const ending = stage.end ?? stage.start
  return beginning && ending && beginning.slice(0, 7) <= month && ending.slice(0, 7) >= month
}).sort((a, b) => (a.start ?? a.end ?? '').localeCompare(b.start ?? b.end ?? ''))

function rank(row: Entry) {
  if (!row.forQueue) return 6
  const group = queueGroup(row)
  if (group === 'urgent') return 0
  if (group === 'ongoing') return 1
  if (row.timing.registrationOpen) return 2
  if (row.timing.upcoming) return 3
  return row.timing.status === 'closed' ? 5 : 4
}

/**
 * Public browsing includes historical and conditional stages. Registration
 * filters and deadline counters, by contrast, must describe the very same
 * actionable stage as the row they reveal. A selection does not mutate data.
 */
export function seasonDesk(entries: readonly Entry[], query: string, month: string, filter: Filter) {
  const matches = entries.filter(match => matchesSeasonQuery(query, match))
  const inView: Entry[] = month ? matches.flatMap(match => {
    const stages = stagesInMonth(match.timing.stages, month)
    const next = match.timing.upcoming
    const periodStage = (next?.date.startsWith(month) && stages.find(s => s.id === next.stageId)) ||
      stages.find(s => match.timing.eligibleStages.includes(s)) || stages[0]
    return periodStage ? [{ ...match, periodStage }] : []
  }).sort((a, b) => (a.periodStage.start ?? a.periodStage.end ?? '').localeCompare(b.periodStage.start ?? b.periodStage.end ?? ''))
    : matches.sort((a, b) => rank(a) - rank(b) ||
      (a.timing.upcoming?.date ?? 'x').localeCompare(b.timing.upcoming?.date ?? 'x') ||
      a.opportunity.title.localeCompare(b.opportunity.title, 'ru'))
  const byPeriod = partitionQueue(matches, month)
  const groups = {
    ...byPeriod, all: inView,
    open: inView.flatMap(row => {
      if (!row.forQueue || !row.timing.registrationOpen) return []
      if (!month) return [row]
      const periodStage = stagesInMonth(row.timing.eligibleStages, month)
        .find(s => s.kind === 'registration' && row.timing.milestones.some(m => m.registration && m.stageId === s.id))
      return periodStage ? [{ ...row, periodStage }] : []
    }),
    mine: inView.filter(row => row.entry),
    applied: inView.filter(row => row.timing.applied !== 'none'),
    unknown: inView.filter(row => (row.publicDates ?? row.timing).registrationUnknown && !seasonAdmissionOnly.has(row.id)),
  }
  const counts = (key: Filter) => groups[key].length
  const visible = groups[filter]
  const windowLabel = filter === 'urgent' || filter === 'ongoing' ? dates(visible) : ''
  return { counts, visible, nearCount: counts('urgent'), admissionCount: byPeriod.admission.length, windowLabel }
}
