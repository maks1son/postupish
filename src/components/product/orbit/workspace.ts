export type Profile = {
  name: string
  grade: string
  region: string
  interests: string[]
  universityIds: string[]
  goal: string
  format: string
  complete: boolean
  avatar?: string
}

export type Workspace = { profile: Profile; tasks: unknown[] }
export const workspaceKey = 'postupish.workspace.v1'

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
}

/**
 * Some early local profiles have no task list or contain a numeric class.
 * Read valid fields independently. Retain the old task list and any fields
 * outside this editor when the student saves changes to their profile.
 */
export function workspaceFrom(value: unknown, selectUniversities: (ids: unknown) => string[]): Workspace {
  const saved = record(value)
  const data = record(saved.profile)
  const string = (k: string) => typeof data[k] === 'string' ? data[k] : ''
  const grade = Number.isInteger(data.grade) && Number(data.grade) > 0 && Number(data.grade) <= 11
    ? String(data.grade) : string('grade')
  const interests = Array.isArray(data.interests)
    ? [...new Set(data.interests.filter((id): id is string => typeof id === 'string'))] : []
  return {
    ...saved,
    tasks: Array.isArray(saved.tasks) ? saved.tasks : [],
    profile: {
      ...data,
      name: string('name'), grade, region: string('region'), format: string('format'),
      goal: string('goal'), avatar: string('avatar'), complete: data.complete === true,
      interests, universityIds: selectUniversities(data.universityIds),
    },
  }
}

// A catalogue can temporarily omit a university, event or stage from a
// previous season. An edit applies to the visible selection only. Comparing
// with the last *visible* state also makes explicit removals stay removed.
function keepHiddenIds(stored: unknown, before: unknown, next: unknown) {
  if (!Array.isArray(before) || !Array.isArray(next) || !Array.isArray(stored)) return next
  const visible = new Set(before)
  return [...new Set([...next, ...stored.filter(id => typeof id === 'string' && !visible.has(id))])]
}

function forStorage(key: string, stored: unknown, before: unknown, next: unknown) {
  if (key === 'postupish.selections.v1' || key === 'postupish.season-subscriptions.v1') {
    return keepHiddenIds(stored, before, next)
  }
  if (key === workspaceKey) {
    const workspace = record(next)
    const profile = record(workspace.profile)
    const universityIds = keepHiddenIds(record(record(stored).profile).universityIds,
      record(record(before).profile).universityIds, profile.universityIds)
    return { ...workspace, profile: { ...profile, universityIds } }
  }
  if (key !== 'postupish.participation.v1' || !Array.isArray(stored) || !Array.isArray(before) || !Array.isArray(next)) return next
  const visible = new Map(before.map(row => [row.id, row.stages]))
  const updated = new Set(next.map(row => row.id))
  const hidden = stored.filter(row => typeof row?.id === 'string' && !visible.has(row.id) && !updated.has(row.id))
  const otherStages = new Map<string, Map<string, string>>()
  for (const row of stored) {
    const stages = visible.get(row?.id)
    if (!stages || !updated.has(row.id)) continue
    for (const [id, state] of Object.entries(record(row.stages))) {
      if (Object.hasOwn(stages, id) || (state !== 'done' && state !== 'active')) continue
      const extra = otherStages.get(row.id) ?? new Map<string, string>()
      if (extra.get(id) !== 'done') extra.set(id, state)
      otherStages.set(row.id, extra)
    }
  }
  return [...next.map(row => {
    const extra = otherStages.get(row.id)
    return extra ? { ...row, stages: { ...Object.fromEntries(extra), ...row.stages } } : row
  }), ...hidden]
}

/**
 * Opening a page is not a migration. In particular a catalogue filter must
 * never write its projection of the student's records back on initial mount.
 * Retry only unsaved parts; a large avatar must not prevent a calendar save.
 */
export function writeWorkspaceChanges(
  committed: Record<string, unknown>, current: Record<string, unknown>,
  write: (key: string, value: string) => void,
  read?: (key: string) => string | null,
) {
  let ok = true
  for (const [key, value] of Object.entries(current)) {
    if (committed[key] === value) continue
    try {
      const raw = read?.(key)
      let stored: unknown
      if (raw) {
        try { stored = JSON.parse(raw) } catch { /* An unreadable key has no usable selections. */ }
      }
      write(key, JSON.stringify(stored == null ? value : forStorage(key, stored, committed[key], value)))
      committed[key] = value
    } catch { ok = false }
  }
  return ok
}
