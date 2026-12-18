import test from 'node:test'
import assert from 'node:assert/strict'
import { create, random, tick, add } from '../sim.js'

for (const seed of [0, 1, 2])
  test('Village ' + seed + ' builds, recovers and stays bounded', () => {
    let w = create(seed),
      r = random(5)
    let built = new Set(),
      high = 0,
      drop = false
    for (let i = 0; i < 12000; i++) {
      tick(w, 0.05, r)
      for (let site of w.sites) {
        assert(site.p >= 0 && site.p <= 1)
        if (site.p === 1) built.add(site.owner)
      }
      if (w.tension < high - 15) drop = true
      high = Math.max(w.tension, high)
    }
    assert(drop)
    assert.equal(built.size, 7)
    assert(w.events.length <= 100)
    assert(
      w.people.every(
        (a) => Number.isFinite(a.x) && Number.isFinite(a.z) && a.food >= 0,
      ),
    )
  })
test('Fire leaves ruins when nobody comes', () => {
  let w = create()
  w.people.forEach((a) => (a.wait = 20))
  w.sites[0].fire = 10
  for (let i = 0; i < 220; i++) tick(w, 0.05)
  assert.equal(w.sites[0].p, 0)
  assert.equal(w.sites[0].ruin, true)
})
test('Rumors travel by an encounter and do not repeat', () => {
  let w = create(),
    r = random(77),
    a = w.people[0]
  a.rumor = 'The orchard sings.'
  for (let i = 0; i < 900; i++) tick(w, 0.05, r)
  assert.equal(
    w.events.filter((e) => e.msg.includes('orchard sings')).length,
    1,
  )
})
test('Population is capped and isolated by world', () => {
  let w = create()
  for (let i = 0; i < 20; i++) add(w, 0, 0)
  assert.equal(w.people.length, 16)
  assert.equal(create().people.length, 8)
})
