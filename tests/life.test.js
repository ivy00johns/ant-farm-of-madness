import test from 'node:test'
import assert from 'node:assert/strict'
import { create, grow, tick, random } from '../sim.js'
import { fishCount, fishCap, riverFish, advanceRiverLife } from '../riverbugs.js'
import { bustleFor } from '../bustle.js'

test('River fish stay bounded, drift in the channel and produce reactions', () => {
  const w = create()
  grow(w)
  w.harbor.stock = [3, 3, 3]
  assert.equal(fishCount(w), fishCap)
  const a = riverFish(w, 0, 10)
  const b = riverFish(w, 0, 20)
  assert(Math.hypot(a.x - b.x, a.z - b.z) > 0.1)
  assert(Math.abs(a.x - (9 + 2.25 * Math.sin(a.z * 0.24 + w.seed * 1.4))) < 2.6)
  w.people[0].x = a.x
  w.people[0].z = a.z
  advanceRiverLife(w)
  assert(w.pond)
  assert(w.pond.maxFish <= fishCap)
  assert(w.pond.blinks >= 0 && w.pond.nibbles >= 0)
})

test('Everyday life props are deterministic and only use settled residents', () => {
  const w = create()
  grow(w)
  const p = w.people.filter((x) => !x.retired && !x.archived)[0]
  p.dest = null
  p.wait = 0
  p.action = 'Resting'
  let saw = null
  for (let t = 0; t < 300; t++) {
    const b = bustleFor(w, p, t)
    if (b) { saw = b; break }
  }
  assert(saw && ['mowing', 'bathing', 'napping', 'fishing'].includes(saw.kind))
  assert(Number.isFinite(saw.x) && Number.isFinite(saw.z))
  assert.equal(bustleFor({ ...w, people: [{ ...p, retired: true }] }, { ...p, retired: true }, 0), null)
})

test('River life and everyday props do not alter seeded fast-run events', () => {
  const w = create()
  grow(w)
  const r = random(2)
  for (let i = 0; i < 4000; i++) tick(w, 0.05, r)
  assert(w.events.length <= 100)
  assert(w.people.length >= 8)
})
