import assert from 'node:assert/strict'
import test from 'node:test'
import {
  documentIndex, fileCount, folderMark, inRecentYears, matchingFiles, matchesAward, moveDocument, RecordConflict, rememberedFolder,
  removeRecord, saveAchievement, schoolGrades, searchTerm, type Achievement, type StoredDocument,
} from '../src/components/product/orbit/records-model.ts'

function award(id: string, grade: string): Achievement {
  const title = 'Одна олимпиада'
  return {
    id, title, result: 'Призёр', organizer: '', date: '',
    diploma: { title, grade, kind: 'Диплом', result: 'Призёр', degree: 'II', year: '2026/2027', profile: 'Финграм' },
  }
}

function scan(id: string, achievementId: string): StoredDocument {
  const file = new File([id], 'скан.pdf', { type: 'application/pdf', lastModified: 1 })
  return { id, file, name: file.name, achievementId }
}

function fixture() {
  return {
    achievements: [award('first', '5'), award('second', '11')],
    documents: [scan('a', 'first'), scan('b', 'second'), scan('c', 'first'), scan('d', ''), scan('e', 'old-id')],
    extra: 'preserve',
  }
}

test('document folders are derived, not persisted; same titles and filenames never merge', () => {
  const records = fixture()
  const { byAward, awards } = documentIndex(records)
  assert.deepEqual([...byAward].map(([id, files]) => [id, files.map(file => file.id)]),
    [['first', ['a', 'c']], ['second', ['b']], ['', ['d', 'e']]])
  assert.equal(records.documents.at(-1)?.achievementId, 'old-id')
  assert.deepEqual(matchingFiles(records.documents, awards, '5 класс').map(file => file.id), ['a', 'c'])
  assert.equal(matchingFiles(records.documents, awards, 'призер').length, 3)
  assert.equal(matchingFiles(records.documents, awards, 'скан.pdf').length, 5)
  assert.equal(matchingFiles(byAward.get('first')!, awards, '11 класс').length, 0)
})

test('filters include grades 5–11, ё/е and current academic years', () => {
  assert.deepEqual(schoolGrades, ['5', '6', '7', '8', '9', '10', '11'])
  const item = award('first', '5')
  assert.equal(matchesAward(item, searchTerm('  ПРИЗЕР  ')), true)
  assert.equal(matchesAward(item, searchTerm('ФИНГРАМ')), true)
  assert.equal(inRecentYears(item, 2026), true)
  assert.equal(inRecentYears(item, 2025), false)
  assert.equal(inRecentYears({ ...item, date: '2021-08-15' }, 2026), false)
  assert.equal(inRecentYears({ ...item, date: '2024-01-01' }, 2026), true)
  assert.equal(inRecentYears({ ...item, diploma: undefined }, 2026), false)
})

test('an unlinked document can become the second diploma without reuploading or rewriting the first', () => {
  const { documents, achievements } = fixture()
  const original = { achievements: [achievements[0]], documents: [documents[0], documents[3]] }
  const next = saveAchievement(original, achievements[1], null, { source: documents[3] })
  assert.deepEqual(next.achievements.map(a => a.id), ['second', 'first'])
  assert.equal(next.documents.length, 2)
  assert.equal(next.documents[0], original.documents[0])
  assert.equal(next.documents[1].file, original.documents[1].file)
  assert.equal(next.documents[1].achievementId, 'second')
  assert.equal(original.documents[1].achievementId, '')
  assert.throws(() => saveAchievement(next, award('third', '6'), null, { source: documents[3] }), RecordConflict)
})

test('replacing one scan keeps the previous file and all other pages; pin and extension fields survive', () => {
  const previous = fixture()
  const current = { ...previous, achievements: previous.achievements.map(item => ({ ...item, pinned: true, extra: 7 })) }
  const edit = previous.achievements[0]
  const next = saveAchievement(current, { ...edit, title: 'Новое название' }, edit,
    { upload: scan('new', 'first'), replace: previous.documents[2] })
  assert.deepEqual(next.documents.map(doc => [doc.id, doc.achievementId]),
    [['new', 'first'], ['a', 'first'], ['b', 'second'], ['c', ''], ['d', ''], ['e', 'old-id']])
  assert.equal(next.documents[3].file, previous.documents[2].file)
  assert.equal(next.achievements[0].pinned, true)
  assert.equal(Reflect.get(next.achievements[0], 'extra'), 7)
  const removed = removeRecord(next, next.achievements[0], next.documents)
  assert.equal(removed.documents.length, next.documents.length)
  assert.equal(Reflect.get(removed, 'extra'), 'preserve')
  assert.ok(removed.documents.every(file => file.achievementId !== 'first'))
  assert.equal(removed.achievements[0], current.achievements[1])
})

test('stale edits, moves and deletes cannot silently overwrite a different tab’s work', () => {
  const records = fixture()
  const edit = records.achievements[0]
  const changed = saveAchievement(records, { ...edit, title: 'Иначе' }, edit, null)
  assert.throws(() => saveAchievement(changed, edit, edit, null), RecordConflict)
  assert.throws(() => removeRecord(changed, edit, records.documents), RecordConflict)
  const moved = moveDocument(records, records.documents[0], 'second')
  assert.throws(() => moveDocument(moved, records.documents[0], ''), RecordConflict)
  assert.throws(() => removeRecord(moved, records.documents[0], records.documents), RecordConflict)
  assert.throws(() => removeRecord(moved, edit, records.documents), RecordConflict)
  assert.throws(() => saveAchievement(moved, edit, edit, { upload: scan('z', 'first'), replace: records.documents[0] }), RecordConflict)
})

test('an opaque visit restores only its own folder, not a row number or a removed award', async () => {
  const records = fixture()
  const key = 'visit-1'
  const mark = await folderMark(key, 'second')
  assert.notEqual(mark, await folderMark('visit-2', 'second'))
  assert.match(mark, /^[a-f0-9]{64}$/)
  assert.equal(await rememberedFolder(records, key, mark), 'second')
  assert.equal(await rememberedFolder({ ...records, documents: [...records.documents].reverse() }, key, mark), 'second')
  assert.equal(await rememberedFolder({ ...records, achievements: [] }, key, mark), null)
  assert.equal(await rememberedFolder(records, key, await folderMark(key, '')), '')
})

test('inconsistent identities cannot duplicate a scan or move the wrong achievement', () => {
  const records = fixture()
  const [a, b] = records.achievements
  assert.throws(() => saveAchievement(records, b, a, null), RecordConflict)
  assert.throws(() => saveAchievement(records, a, a, { upload: records.documents[0] }), RecordConflict)
})

test('folder counts use Russian forms including teens', () => {
  assert.deepEqual([0, 1, 3, 5, 11, 12, 21, 104, 111].map(fileCount),
    ['0 файлов', '1 файл', '3 файла', '5 файлов', '11 файлов', '12 файлов', '21 файл', '104 файла', '111 файлов'])
})
