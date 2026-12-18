import test from 'node:test'
import assert from 'node:assert/strict'
import { create, grow, tick, random } from '../sim.js'
import {
  businesses,
  businessSites,
  advanceBusinesses,
  businessAt,
  businessCap,
} from '../business.js'

function quiet(w) {
  w.t = 10
  w.rain = 0
  w.crisis = 1e9
  w.civic.due = 1e9
  w.boom.next = 1e9
  w.harbor.start = 1e9
  w.harbor.nextCrop = 1e9
  Object.assign(w.habitat, { next: 1e9, nextNest: 1e9, ducks: [], nests: [], lastNest: 1e9 })
  w.people.forEach((p) => (p.wait = 1e9))
}

function openAll(w) {
  w.people.forEach((p, i) => (p.coins = 20))
  w.frontier.shops = [0, 1, 2].map((route) => ({
    route, owner: route + 1, price: 2, stock: 6, sold: 0, till: 0, level: 1, opened: 0,
  }))
  businesses(w).next = 0
}

test('Crew savings open a rival business and spend real coins', () => {
  const w = create()
  grow(w)
  quiet(w)
  openAll(w)
  const owner = w.people[0]
  const coins = owner.coins
  advanceBusinesses(w)
  const b = businesses(w)
  assert.equal(b.venues.length, 1)
  const v = b.venues[0]
  assert.equal(v.kind, 'Bakery barge')
  assert.equal(v.owner, 0)
  assert.equal(v.crew[0], 0)
  assert.equal(v.crew.length, 2)
  assert.equal(v.crew[1] === 0, false)
  assert.equal(owner.coins, coins - businessSites[0].cost)
  assert.equal(v.stock, 2)
  assert.equal(v.level, 1)
  assert(w.events.some((e) => e.type === 'business' && e.msg.includes('opened a bakery barge')))
  assert.equal(businessAt(w, 'Bakery barge'), v)
})

test('Friendship and savings choose the hire and bookings pay both crew members', () => {
  const w = create()
  grow(w)
  quiet(w)
  openAll(w)
  w.people[0].bonds[5] = 3
  w.people[5].coins = 2
  w.people[6].coins = 18
  advanceBusinesses(w)
  const v = businesses(w).venues[0]
  assert.equal(v.crew[1], 5)
  w.people[2].coins = 8
  w.people[2].x = 0
  w.people[2].z = -1
  w.people[2].food = 1
  w.people[3].coins = 4
  w.people[3].x = 0
  w.people[3].z = -1
  w.people[3].food = 1
  const before = [w.people[0].coins, w.people[5].coins, w.people[2].coins]
  w.t += 20
  advanceBusinesses(w)
  assert(v.sold >= 1)
  assert(w.people[2].coins < before[2] || w.people[3].coins < 4)
  assert(w.people[2].food >= 2 || w.people[3].food >= 2)
  assert(w.people[0].coins + w.people[5].coins > before[0] + before[1] - 1)
})

test('Shortages change prices; a failed venue stays and can reopen later', () => {
  const w = create()
  grow(w)
  quiet(w)
  openAll(w)
  advanceBusinesses(w)
  const v = businesses(w).venues[0]
  w.frontier.shops[2].price = 3
  w.frontier.shops.forEach((s) => (s.stock = 2))
  w.people[2].coins = 9
  w.people[2].x = v.x
  w.people[2].z = v.z
  w.people[2].food = 1
  w.t += 20
  advanceBusinesses(w)
  assert.equal(v.price, 3)
  // Starve the stall of owners' bread and market loaves.
  v.stock = 0
  v.till = 0
  w.people[v.owner].food = 0
  w.people[v.crew[1]].food = 0
  w.people[v.owner].coins = 0
  w.frontier.shops.forEach((s) => (s.stock = 0))
  const b = businesses(w)
  for (let i = 0; i < 4; i++) {
    w.t += 20
    advanceBusinesses(w)
  }
  assert.equal(v.state, 'closed')
  assert(b.failed >= 1)
  assert(b.venues.includes(v))
  assert.equal(w.events.some((e) => e.msg.includes('closed for now')), true)
  const crewBefore = v.crew.slice()
  w.people[v.owner].coins = 5
  w.t += 90
  advanceBusinesses(w)
  assert.equal(v.state, 'open')
  assert.deepEqual(v.crew, crewBefore)
  assert.equal(w.people[v.owner].coins, 4)
})

test('Rival businesses stay bounded, conserve stock and survive seeded fast runs', () => {
  for (const seed of [0, 1]) {
    let w = create(seed)
    grow(w)
    const r = random(seed + 33)
    for (let n = 0; n < 20000; n++) {
      tick(w, 0.05, r)
      if (n === 9000) w = JSON.parse(JSON.stringify(w))
    }
    const b = w.business
    assert(b)
    assert(b.venues.length <= businessCap)
    assert(b.venues.every((v) => v.crew.length === 2 && v.crew[0] !== v.crew[1]))
    assert(new Set(b.venues.map((v) => v.kind)).size === b.venues.length)
    assert(b.venues.every((v) => v.stock >= 0 && v.price >= 1 && v.price <= 4))
    assert.equal(b.venues.some((v) => v.state === 'closed' && !v.closed), false)
    assert(w.people.every((p) => (p.coins ?? 4) >= 0))
    for (const v of b.venues) {
      assert(w.people[v.owner] !== undefined)
      assert(w.people[v.crew[1]] !== undefined)
    }
  }
})

test('Rival venues do not open or trade when fire is active or crews are away', () => {
  const w = create()
  grow(w)
  quiet(w)
  openAll(w)
  w.sites[0].fire = 3
  const before = w.people[0].coins
  advanceBusinesses(w)
  assert.equal(businesses(w).venues.length, 0)
  assert.equal(w.people[0].coins, before)
})
