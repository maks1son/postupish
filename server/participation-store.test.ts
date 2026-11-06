import test from 'node:test'
import assert from 'node:assert/strict'
import { readParticipation } from '../src/components/product/season-data.ts'
test('stored participations reject prototype status names and deduplicate IDs without losing valid entries', t => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  t.after(() => { if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor); else Reflect.deleteProperty(globalThis, 'localStorage') })
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => JSON.stringify([
    { id:'hse', status:'registered', stages:{ registration:'done', invalid:'done' } },
    { id:'hse', status:'planned', stages:{} },
    { id:'spbu', status:'toString', stages:{} },
    { id:'missing', status:'planned', stages:{} },
  ]) } })
  const entries = readParticipation()
  assert.equal(entries.length, 1); assert.equal(entries[0].id, 'hse'); assert.deepEqual(entries[0].stages, { registration:'done' })
})
