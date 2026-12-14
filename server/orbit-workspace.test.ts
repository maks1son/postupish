import assert from 'node:assert/strict'
import test from 'node:test'
import { workspaceFrom, writeWorkspaceChanges } from '../src/components/product/orbit/workspace.ts'

test('older local profiles can be edited without losing the student’s tasks or unrelated fields', () => {
  const legacy = {
    profile: { name: 'Ира', grade: 9, interests: ['Финграм', 'Финграм', null, 'Музыка'], complete: true, extra: 'saved' },
    tasks: [{ title: 'Проверить даты', reminder: 'утро' }], custom: { flag: true },
  }
  const user = workspaceFrom(legacy, () => [])
  assert.equal(user.profile.grade, '9')
  assert.deepEqual(user.profile.interests, ['Финграм', 'Музыка'])
  assert.deepEqual(user.tasks, legacy.tasks)
  assert.equal(user.profile.complete, true)
  const saved = JSON.parse(JSON.stringify({ ...user, profile: { ...user.profile, name: 'Ирина' } }))
  assert.equal(saved.profile.extra, 'saved')
  assert.deepEqual(saved.custom, legacy.custom)
  assert.equal(workspaceFrom({ profile: legacy.profile }, () => []).profile.name, 'Ира')
  assert.deepEqual(workspaceFrom(null, () => []).profile.interests, [])
})

test('read-only visits write nothing and changing lists does not rewrite a profile or status', () => {
  const initial = { profile: { name: 'Маша' }, marks: ['hse'], selections: [] as string[] }
  const committed = { ...initial }
  const writes: string[] = []
  const write = (key: string) => { writes.push(key) }
  assert.equal(writeWorkspaceChanges(committed, { ...initial }, write), true)
  assert.deepEqual(writes, [])
  const next = { ...initial, selections: ['mos-economics'] }
  assert.equal(writeWorkspaceChanges(committed, next, write), true)
  assert.equal(writeWorkspaceChanges(committed, next, write), true)
  assert.deepEqual(writes, ['selections'])
})

test('a failed profile save does not drop a changed calendar; only the unsaved key is retried', () => {
  const committed = { profile: {}, calendar: [] as string[] }
  const next = { profile: { avatar: 'example' }, calendar: ['hse'] }
  assert.equal(writeWorkspaceChanges(committed, next, key => {
    if (key === 'profile') throw Error('quota')
  }), false)
  assert.deepEqual(committed, { profile: {}, calendar: ['hse'] })
  const retry: string[] = []
  assert.equal(writeWorkspaceChanges(committed, next, key => retry.push(key)), true)
  assert.deepEqual(retry, ['profile'])
})
