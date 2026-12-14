import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { actPositions, apertureAt, apertureSize, coverSize } from '../src/components/product/season/premiere/aperture.ts'
import { artIds } from '../src/components/product/season/art.ts'
import { premiereCast, premiereChunk } from '../src/components/product/season/premiere/cast.ts'
import { beats } from '../src/components/product/season/premiere/copy.ts'

test('each of the 27 stage worlds has exactly one owner and a three-act story', () => {
  const subjects = Object.values(premiereCast).flat()
  assert.equal(subjects.length, 27)
  assert.equal(new Set(subjects).size, subjects.length)
  assert.deepEqual([...subjects].sort(), [...artIds].sort())
  for (const id of artIds) {
    assert.ok(premiereChunk(id), id)
    assert.equal(new Set(beats[id]).size, 3, id)
    assert.ok(beats[id].every(text => text.trim().length > 2), id)
  }
  assert.equal(premiereChunk('missing'), undefined)
})

test('still stories and the live lens share the same three stops, including keyboard boundaries', () => {
  for (const [name, position] of Object.entries(actPositions)) assert.equal(apertureAt(position), name)
  assert.deepEqual([0, .319, .32, .719, .72, 1].map(apertureAt), ['wide', 'wide', 'mid', 'mid', 'end', 'end'])
})

test('all 27 worlds have a transparent cover and three distinct stills on the same sheet', () => {
  function frame(name: string, size: readonly [number, number]) {
    const file = new URL('../public/images/season-premiere/' + name + '.webp', import.meta.url)
    const bytes = readFileSync(file)
    assert.equal(bytes.toString('ascii', 8, 16), 'WEBPVP8X', name)
    assert.ok(bytes[20] & 0x10, name + ': no alpha')
    assert.deepEqual([bytes.readUIntLE(24, 3) + 1, bytes.readUIntLE(27, 3) + 1], size, name)
    assert.equal(2 * size[0], 3 * size[1], name)
    return bytes
  }
  for (const id of artIds) {
    frame(id, coverSize)
    const acts = Object.keys(actPositions).map(act => frame('open/' + act + '/' + id, apertureSize))
    assert.equal(acts.length, beats[id].length)
    acts.forEach((act, i) => assert.ok(!acts.slice(0, i).some(previous => previous.equals(act)), id))
  }
})
