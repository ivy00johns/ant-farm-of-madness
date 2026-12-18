import test from 'node:test'
import assert from 'node:assert/strict'
import { create, grow, tick, random } from '../sim.js'
import {
  habitats,
  advanceHabitats,
  habitatCap,
  duckCap,
  nestCap,
  MAX_FOOTPRINTS,
  footprintCrops,
  harvestGarden,
  habitatJob,
} from '../habitats.js'

test('Surplus fruit grows gardens and new vegetation from footprints', () => {
  const w = create()
  grow(w)
  w.t = 10
  w.rain = 0
  w.crisis = 1e9
  w.civic.due = 1e9
  w.boom.next = 1e9
  w.harbor.start = 1e9
  w.harbor.nextCrop = 1e9
  w.harbor.stock = [3, 0, 0]
  w.people.forEach((p) => (p.wait = 1e9))
  const h = habitats(w)
  for (let i = 0; i < 1800; i++) {
    w.t += 1
    if (i % 20 === 19) w.harbor.stock[0] = 3
    advanceHabitats(w)
    if (h.gardens.length >= 4 && h.gardens.every((g) => g.stage === 3)) break
  }
  assert(h.gardens.length >= 4)
  assert(h.gardens.every((g) => g.stage === 3))
  assert.equal(h.gardens.some((g) => g.id === 0), true)
  w.people[0].x = h.gardens[0].x
  w.people[0].z = h.gardens[0].z + 0.2
  w.people[0].dest = { x: h.gardens[0].x + 2, z: h.gardens[0].z }
  w.people[0].food = 2
  for (let i = 0; i < 40; i++) {
    w.people[0].x += 0.2
    w.t += 0.2
    advanceHabitats(w)
  }
  assert(h.footprints.length > 0)
  assert(h.footprints.some((f) => f.kind !== 'footprint'))
  assert(footprintCrops(w).every((p) => p.stage >= 1 && p.stage <= 3))
  w.t += 120
  assert(footprintCrops(w).every((p) => p.stage === 3))
})

test('Gardens are bounded, avoid plots and paths, and keep growing at fast speed', () => {
  for (const seed of [0, 1, 2]) {
    const w = create(seed)
    grow(w)
    const r = random(seed + 21)
    for (let i = 0; i < 40000; i++) tick(w, 0.05, r)
    const h = w.habitat
    assert(h.gardens.length <= habitatCap)
    assert(h.nests.length <= nestCap)
    assert(h.ducks.length <= duckCap)
    assert(h.footprints.length <= MAX_FOOTPRINTS)
    assert.equal(h.ducks.length <= duckCap, true)
    for (const g of h.gardens) {
      assert(Math.abs(g.x) <= 15 && Math.abs(g.z) <= 14)
      assert(!w.sites.some((s) => Math.hypot(s.x - g.x, s.z - g.z) < 1.8))
      assert(![[-9, 12.5], [-5.6, 12.5], [-2.2, 12.5]].some(([sx, sz]) => Math.hypot(sx - g.x, sz - g.z) < 1.9))
      assert(Math.abs(g.x - (9 + 2.25 * Math.sin(g.z * 0.24 + seed * 1.4))) >= 2.3)
    }
    assert(w.events.length <= 100)
  }
})

test('Ducks feed from fruit, nest, hatch, compete and migrate, without losing supply', () => {
  const w = create()
  grow(w)
  w.t = 10
  w.rain = 0
  w.crisis = 1e9
  w.civic.due = 1e9
  w.boom.next = 1e9
  w.harbor.start = 1e9
  w.harbor.nextCrop = 1e9
  w.harbor.stock = [1, 0, 0]
  w.people.forEach((p) => (p.wait = 1e9))
  const h = habitats(w)
  for (let i = 0; i < 500; i++) {
    w.t += 1
    advanceHabitats(w)
    if (h.gardens.length >= 2 && h.nests.length >= 2) break
  }
  assert(h.nests.length >= 1)
  assert(h.ducks.length >= 1)
  w.harbor.stock[0] = 2
  const foodBefore = h.nests.reduce((n, x) => n + x.food, 0)
  for (let i = 0; i < 50; i++) {
    w.t += 1
    advanceHabitats(w)
  }
  assert(h.nests.reduce((n, x) => n + x.food, 0) > foodBefore || h.ducks.length > 1 || h.ducks.some((d) => d.nextFeed > w.t))
  assert(w.harbor.stock[0] >= 0)
  const duckCount = h.ducks.length
  const more = create()
  grow(more)
  more.t = 10
  more.harbor.stock = [8, 0, 0]
  const mh = habitats(more)
  mh.gardens.push({ id: 0, x: 3, z: -3, planted: 0, stage: 3, since: 0 })
  mh.nests.push({ id: 1, x: 4, z: -2, since: 0, food: 0, ducks: [], nextHatch: 0 })
  mh.nests.push({ id: 2, x: 2, z: -2, since: 0, food: 2, ducks: [], nextHatch: 0 })
  for (let i = 0; i < 90; i++) {
    more.t += 1
    advanceHabitats(more)
  }
  assert(mh.ducks.length > 0)
  const sumBefore = more.harbor.stock[0] + mh.nests.reduce((n, x) => n + x.food, 0)
  for (let i = 0; i < 60; i++) {
    more.t += 1
    advanceHabitats(more)
  }
  assert(more.harbor.stock[0] >= 0)
  assert(mh.ducks.length <= duckCap)
  assert(more.harbor.stock[0] + mh.nests.reduce((n, x) => n + x.food, 0) <= sumBefore)
  more.harbor.stock[0] = 0
  for (let i = 0; i < 120; i++) {
    more.t += 1
    advanceHabitats(more)
  }
  assert(mh.migrated > 0)
  assert(mh.ducks.some((d) => !d.away))
})

test('Villagers harvest full gardens and leave them to regrow', () => {
  const w = create()
  grow(w)
  w.t = 50
  w.harbor.stock = [2, 0, 0]
  const h = habitats(w)
  h.gardens.push({ id: 0, x: 3, z: -3, planted: 0, stage: 3, since: 0 })
  const a = w.people[0]
  Object.assign(a, { x: 3, z: -2.2, food: 2, wait: 0, dest: null })
  const job = habitatJob(w, a, () => 0)
  assert.equal(job.id, 0)
  assert.equal(harvestGarden(w, a), true)
  assert.equal(a.food, 4)
  assert.equal(h.gardens[0].stage, 2)
  assert.equal(h.harvested, 1)
  assert.equal(harvestGarden(w, a), false)
  w.t += 39
  advanceHabitats(w)
  assert.equal(h.gardens[0].stage, 2)
  w.t += 3
  advanceHabitats(w)
  assert.equal(h.gardens[0].stage, 3)
  const r = random(4)
  let tending = false
  for (let i = 0; i < 6000 && !tending; i++) {
    tick(w, 0.05, r)
    tending = w.people.some((p) => p.action === 'Tending')
  }
  assert.equal(tending, true)
})
