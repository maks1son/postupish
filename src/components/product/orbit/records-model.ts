import type { DiplomaFields } from '../diploma-fields'

export type Achievement = {
  id: string
  title: string
  organizer: string
  date: string
  result: string
  diploma?: DiplomaFields
  scanHidden?: boolean
  pinned?: boolean
}

export type StoredDocument = {
  id: string
  name: string
  file: File
  achievementId: string
}

export type Records = { achievements: Achievement[]; documents: StoredDocument[] }

export const schoolGrades = ['5', '6', '7', '8', '9', '10', '11']

export function searchTerm(text: string) {
  return text.toLocaleLowerCase('ru').replaceAll('ё', 'е').trim()
}

/** A school year such as 2026/27 already counts in autumn 2026. */
export function inRecentYears(item: Achievement, currentYear: number) {
  if (item.date) {
    const year = Number(item.date.slice(0, 4))
    return year >= currentYear - 2 && year <= currentYear
  }
  const years = item.diploma?.year?.match(/\b20\d{2}\b/g)
  return !!years?.some(year => Number(year) >= currentYear - 2 && Number(year) <= currentYear)
}

export function matchesAward(item: Achievement, term: string) {
  const diploma = item.diploma
  return !term || searchTerm([item.title, item.result, item.organizer, diploma?.profile, diploma?.kind,
    diploma?.year, diploma?.grade && diploma.grade + ' класс'].join(' ')).includes(term)
}

export function fileCount(count: number) {
  const units = count % 10
  const many = count % 100 >= 11 && count % 100 <= 14
  return count + (many ? ' файлов' : units === 1 ? ' файл' : units >= 2 && units <= 4 ? ' файла' : ' файлов')
}

/**
 * Folders are a view over the existing links, never a migration. A scan
 * from an older, missing award is still accessible in «Без привязки».
 * Neither a matching filename nor a matching title is a relationship.
 */
export function documentIndex({ achievements, documents }: Records) {
  const awards = new Map(achievements.map(item => [item.id, item]))
  const byAward = new Map<string, StoredDocument[]>()
  for (const file of documents) {
    const id = awards.has(file.achievementId) ? file.achievementId : ''
    const files = byAward.get(id)
    if (files) files.push(file)
    else byAward.set(id, [file])
  }
  return { awards, byAward }
}

/** A reload may return to a folder, never to a different folder just
 * because the sort order changed. The per-visit salt keeps identifiers
 * and filenames out of the address and the browser's history state. */
export async function folderMark(key: string, id: string) {
  const bytes = new TextEncoder().encode(key + '\0' + id)
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('')
}

export async function rememberedFolder(records: Records, key: string, mark: string) {
  const ids = [...documentIndex(records).byAward.keys()]
  const marks = await Promise.all(ids.map(id => folderMark(key, id)))
  return ids[marks.indexOf(mark)] ?? null
}

export function matchingFiles(files: StoredDocument[], awards: Map<string, Achievement>, term: string) {
  if (!term) return files
  return files.filter(file => {
    const award = awards.get(file.achievementId)
    return searchTerm(file.name + ' ' + file.file.name).includes(term) || !!award && matchesAward(award, term)
  })
}

export class RecordConflict extends Error {}

// All mutations run against a fresh snapshot in the same IndexedDB
// transaction. Unrelated records and fields we don't edit are retained.
function checkDocument(current: Records, previous: StoredDocument) {
  const now = current.documents.find(item => item.id === previous.id)
  if (!now || now.achievementId !== previous.achievementId || now.name !== previous.name ||
    now.file.name !== previous.file.name || now.file.size !== previous.file.size ||
    now.file.lastModified !== previous.file.lastModified || now.file.type !== previous.file.type) throw new RecordConflict()
}

function checkAchievement(current: Records, previous: Achievement) {
  const now = current.achievements.find(item => item.id === previous.id)
  if (!now || now.title !== previous.title || now.result !== previous.result ||
    now.date !== previous.date || now.organizer !== previous.organizer ||
    JSON.stringify(now.diploma) !== JSON.stringify(previous.diploma)) throw new RecordConflict()
}

export function moveDocument(current: Records, previous: StoredDocument, achievementId: string) {
  checkDocument(current, previous)
  if (achievementId && !current.achievements.some(item => item.id === achievementId)) throw new RecordConflict()
  return { ...current, documents: current.documents.map(file => file.id === previous.id ? { ...file, achievementId } : file) }
}

export function saveAchievement(current: Records, achievement: Achievement, editing: Achievement | null,
  attachment: { source: StoredDocument } | { upload: StoredDocument; replace?: StoredDocument } | null): Records {
  if (editing && achievement.id !== editing.id) throw new RecordConflict()
  if (editing) checkAchievement(current, editing)
  else if (current.achievements.some(item => item.id === achievement.id)) throw new RecordConflict()
  const next = {
    ...current,
    achievements: editing
      ? current.achievements.map(item => item.id !== editing.id ? item : {
          ...item, ...achievement,
          // Pinning is independent of the editor and can change in another tab.
          pinned: item.pinned,
          diploma: achievement.diploma ? { ...item.diploma, ...achievement.diploma } : item.diploma,
        })
      : [achievement, ...current.achievements],
  }
  if (!attachment) return next
  if ('source' in attachment) {
    const { source } = attachment
    if (source.achievementId && current.achievements.some(item => item.id === source.achievementId)) throw new RecordConflict()
    return moveDocument(next, source, achievement.id)
  }
  const { upload, replace } = attachment
  if (current.documents.some(file => file.id === upload.id)) throw new RecordConflict()
  // Only the scan the student chose to replace moves out of the folder.
  // Never detach other pages of a multi-file award or delete the original.
  if (replace && (!editing || replace.achievementId !== editing.id)) throw new RecordConflict()
  const files = replace ? moveDocument(next, replace, '').documents : next.documents
  return { ...next, documents: [{ ...upload, achievementId: achievement.id }, ...files] }
}

export function removeRecord(current: Records, record: Achievement | StoredDocument, previousFiles: StoredDocument[]): Records {
  if ('file' in record) {
    checkDocument(current, record)
    return { ...current, documents: current.documents.filter(item => item.id !== record.id) }
  }
  checkAchievement(current, record)
  const before = new Set(previousFiles.filter(file => file.achievementId === record.id).map(file => file.id))
  const now = current.documents.filter(file => file.achievementId === record.id)
  if (now.length !== before.size || now.some(file => !before.has(file.id))) throw new RecordConflict()
  return {
    ...current,
    achievements: current.achievements.filter(item => item.id !== record.id),
    documents: current.documents.map(file => file.achievementId === record.id ? { ...file, achievementId: '' } : file),
  }
}
