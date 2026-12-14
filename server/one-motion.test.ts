import assert from 'node:assert/strict'
import test from 'node:test'
import { approach, fraction, keepPlace, storyDistance } from '../src/components/product/season/premiere/playhead.ts'
import { actPositions, apertureAt } from '../src/components/product/season/premiere/aperture.ts'

test('only an explicitly opened, playing story that fits can claim scroll distance', () => {
  for (const height of [260, 514, 790, 840, 1440]) {
    assert.equal(storyDistance(height, height + 12, false), 0)
    assert.equal(storyDistance(height, height - 1, true), 0)
    assert.ok(storyDistance(height, height, true) >= 420)
  }
  assert.equal(storyDistance(0, 0, true), 0)
})

test('pause releases all the distance; the same beat returns on resume and rotation', () => {
  const film = { start: 17, height: 790, distance: storyDistance(790, 790, true) }
  const short = { start: 17, height: 310, distance: storyDistance(310, 310, true) }
  const still = { ...film, distance: 0 }
  for (const ratio of [0, .13, .32, .48, .72, .85, 1]) {
    const top = film.start + film.distance * ratio
    const frozen = keepPlace(film, still, top, ratio)
    assert.equal(frozen, still.start)
    assert.equal(keepPlace(still, film, frozen, ratio), top)
    const turned = keepPlace(film, short, top, ratio)
    assert.ok(Math.abs((turned - short.start) / short.distance - ratio) < 1e-8)
  }
})

test('a change in motion preference does not lose a single list row or the gallery', () => {
  const playing = { start: 0, height: 840, distance: 1176 }
  const reduced = { start: 0, height: 840, distance: 0 }
  for (const offset of [2, 80, 519, 820, 1440, 9742]) {
    const y = playing.distance + offset
    const next = keepPlace(playing, reduced, y, .48)
    assert.equal(next, offset)
    assert.equal(keepPlace(reduced, playing, next, .85), y)
  }
})

test('playing, reduced and offline share chapter boundaries; motion is reversible', () => {
  for (const [name, progress] of Object.entries(actPositions)) assert.equal(apertureAt(progress), name)
  assert.equal(apertureAt(.319999), 'wide')
  assert.equal(apertureAt(.32), 'mid')
  assert.equal(apertureAt(.719999), 'mid')
  assert.equal(apertureAt(.72), 'end')
  assert.equal(fraction(-1), 0)
  assert.equal(fraction(2), 1)
  for (const [a, b] of [[0, 1], [1, 0], [.48, .85], [.85, .48]]) {
    let pose = a
    for (let frame = 0; frame < 60; frame++) {
      const updated = approach(pose, b, 1000 / 120)
      assert.ok(Math.abs(updated - b) <= Math.abs(pose - b))
      assert.ok(updated >= Math.min(a, b) && updated <= Math.max(a, b))
      pose = updated
    }
    assert.equal(pose, b)
  }
})
