import { seasonAdmissionOnly } from './season-catalog.ts'
import { eligibility } from './season-eligibility.ts'
import { familiesForInterests, seasonForFamilies, type SeasonFamilyId, type SeasonMatch } from './season-taxonomy.ts'

export type SeasonAudience = ReadonlyMap<string, SeasonMatch>

/**
 * A subject narrows the profiles a student is looking at, NOT the catalogue.
 * Prefer an explicit route, then a subscription, then profile interests. The
 * latter two can never turn another subject's stage into this one's deadline.
 * A missing key falls back to the full opportunity. Nothing is written to the
 * underlying applications when browsing a different subject.
 */
export function resolveAudience(
  interests: readonly string[], subscriptions: readonly SeasonFamilyId[] = [], focus: readonly SeasonFamilyId[] = [],
): SeasonAudience {
  const matches = new Map<string, SeasonMatch>()
  const used = new Set<string>()
  for (const scope of [focus, subscriptions, familiesForInterests(interests)]) {
    if (!scope.length || used.has(scope.join())) continue
    used.add(scope.join())
    for (const match of seasonForFamilies(scope)) if (!matches.has(match.id)) matches.set(match.id, match)
  }
  return matches
}

/** Manual tracking remains available. A public listing or a special exception
 * is not a reason to add something to a student's applications automatically. */
export function canAutoTrack(match: SeasonMatch, grade?: string) {
  return match.opportunity.category !== 'Программы' && match.opportunity.sourceKind !== 'directory' &&
    !seasonAdmissionOnly.has(match.id) && eligibility(match, grade).fits === true
}
