import { seasonFamilies, type SeasonFamilyId } from './season-taxonomy.ts'

export const SEASON_SCOPE_KEY = 'postupish.season-selection.v1'
export const SEASON_SUBSCRIPTIONS_KEY = 'postupish.season-subscriptions.v1'
const inheritedKey = 'postupish.season-inherited.v1'
const known = new Set<string>(seasonFamilies.map(f => f.id))
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export function readSeasonFamilies(key: string, store?: Store) {
  try {
    const db = store ?? localStorage
    const raw = db.getItem(key)
    const value: unknown = JSON.parse(raw ?? 'null')
    if (!Array.isArray(value)) return
    const selected = seasonFamilies.map(f => f.id).filter(id => value.includes(id))
    // An empty custom list means «Все направления». It is different from
    // choosing «Из профиля» while a temporarily absent subject is retained.
    if (key === SEASON_SCOPE_KEY && !selected.length && value.length && db.getItem(inheritedKey) === raw) return
    return selected
  } catch { return undefined }
}

/** Only an explicit edit may change the saved selection. Keep the v1 array
 * readable by older builds and never overwrite a damaged or newer format. */
export function saveSeasonScope(selected: readonly SeasonFamilyId[] | undefined, store?: Store) {
  try {
    const db = store ?? localStorage
    const raw = db.getItem(SEASON_SCOPE_KEY)
    const previous: unknown = raw === null ? [] : JSON.parse(raw)
    if (!Array.isArray(previous)) return false
    const hidden = previous.filter(value => !known.has(value))
    if (selected === undefined && !hidden.length) {
      db.removeItem(SEASON_SCOPE_KEY)
      db.removeItem(inheritedKey)
      return true
    }
    const next = JSON.stringify([...(selected ?? []), ...hidden])
    // Record the exact hidden list only in the exceptional inherited case.
    // An independent change in another tab cannot inherit an old marker.
    if (selected === undefined) db.setItem(inheritedKey, next)
    else db.removeItem(inheritedKey)
    if (raw !== next) db.setItem(SEASON_SCOPE_KEY, next)
    return true
  } catch { return false }
}
