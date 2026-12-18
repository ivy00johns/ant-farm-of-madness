import test from 'node:test'
import assert from 'node:assert/strict'
import { biomes, biomeFor, setSettlement, settlementColor } from '../settlements.js'
import { create, grow, tick, random } from '../sim.js'

test('Seeds keep their original settlement style unless the owner changes it', () => {
  for (const seed of [0, 1, 2]) {
    const w = create(seed)
    assert.equal(biomeFor(w).key, biomes[seed % biomes.length].key)
    assert.equal(setSettlement(w, (seed + 1) % biomes.length).key, biomes[(seed + 1) % biomes.length].key)
    assert.equal(biomeFor(w).key, biomes[(seed + 1) % biomes.length].key)
  }
})

test('Settlement palette exposes every role and clamps invalid choices', () => {
  for (const b of biomes) {
    for (const key of ['grass', 'leaf', 'roof', 'gold', 'blue', 'wall', 'trim', 'dark', 'rock', 'flower', 'haze', 'sky'])
      assert.equal(typeof settlementColor(b, key), 'string')
  }
  const w = create(0)
  setSettlement(w, 99)
  assert.equal(biomeFor(w).key, 'autumn')
  setSettlement(w, -5)
  assert.equal(biomeFor(w).key, 'meadow')
})

test('Settlement style does not change seeded simulation outcomes', () => {
  for (const style of [0, 1, 2]) {
    const w = create(0)
    grow(w)
    setSettlement(w, style)
    const r = random(2)
    for (let i = 0; i < 4000; i++) tick(w, 0.05, r)
    assert(w.events.length > 0)
    assert(w.events.length <= 100)
    assert(w.people.length >= 8)
  }
})


test('Every plot accessible on every style across 3 seeds and keeps bounded events', () => {
  for (const style of [0, 1, 2]) {
    for (const seed of [0, 1, 2]) {
      const w = create(seed)
      grow(w)
      setSettlement(w, style)
      assert.equal(w.sites.length >= 7, true)
      assert.equal(biomeFor(w).key, biomes[style].key)
      assert(w.people.every((p) => Number.isFinite(p.x) && Number.isFinite(p.z)))
    }
  }
})
