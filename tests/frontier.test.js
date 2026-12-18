import test from 'node:test'
import assert from 'node:assert/strict'
import { create, grow, tick, random } from '../sim.js'
import { parseTurn, installTurn, snapshot, clearTurn } from '../brain.js'
import { plant, assignment } from '../gossip.js'
import {
  ports,
  sites,
  vessel,
  customer,
  checkout,
  advance,
  whaleAt,
} from '../frontier.js'

function quiet(w) {
  w.t = 10
  w.rain = 0
  w.crisis = w.t + 10000
  w.civic.due = w.t + 10000
  w.boom.next = w.t + 10000
  w.boom.nextShow = w.t + 10000
  w.harbor.start = w.t + 10000
  w.harbor.nextCrop = w.t + 10000
  w.people.forEach((a) => (a.wait = 1e6))
  return random(9)
}
function orderTrip(route = 1, mate = 3, price = 2) {
  const w = create()
  grow(w)
  const r = quiet(w)
  tick(w, 0.05, r)
  const plans = parseTurn(
    '0|P0 E' +
      route +
      ':' +
      mate +
      ':' +
      price +
      ' T' +
      mate +
      '|I packed the wrong spoon.|You packed three spoons.\n' +
      mate +
      '|P0 T0|I packed the wrong spoon.|You packed three spoons.',
    8,
  )
  w.people[0].food = 4
  w.people[mate].food = 4
  installTurn(w, plans, snapshot(w))
  w.people[0].wait = 0
  w.people[mate].wait = 0
  tick(w, 0.05, r)
  return { w, r }
}
function sail(w, r) {
  for (let i = 0; i < 3000; i++) {
    tick(w, 0.05, r)
    if (w.frontier.trip?.left != null) return w.frontier.trip
  }
  assert.fail('crew never boarded')
}
function returnHome(w, r) {
  for (let i = 0; i < 5000 && w.frontier.trip; i++) tick(w, 0.05, r)
  assert.equal(w.frontier.trip, undefined)
}

test('Model-ordered pair sails, survives a mid-voyage reload and opens a priced shop', () => {
  const { w, r } = orderTrip(1, 3, 2)
  assert.equal(w.frontier.trip.route, 1)
  assert.equal(w.frontier.trip.ai, true)
  assert.equal(w.frontier.trip.price, 2)
  const q = sail(w, r)
  assert(q.left != null)
  assert(w.people[0].away && w.people[3].away)
  assert.equal(w.people[0].food, 3)
  assert.equal(w.people[3].food, 3)
  assert.equal(w.people[0].action, 'Exploring')
  assert(w.people[0].z <= -1.5)
  const copy = JSON.parse(JSON.stringify(w))
  returnHome(w, r)
  const shop = w.frontier.shops[0]
  assert.equal(shop.route, 1)
  assert.equal(shop.owner, 0)
  assert.equal(shop.price, 2)
  assert.equal(shop.level, 1)
  assert(shop.stock >= 2)
  assert.equal(w.frontier.visits[1], 1)
  assert.equal(w.frontier.returns, 1)
  assert.equal(w.frontier.aiReturns, 1)
  assert.equal(w.people[0].away, undefined)
  assert.equal(w.people[0].coins, 5)
  assert.equal(w.people[0].bonds[3], 1)
  assert.equal(w.people[3].bonds[0], 1)
  const discovery = w.events.find((e) =>
    e.msg.includes('discovered Opal Narrows'),
  )
  assert(discovery)
  assert.equal(discovery.type, 'journey')
  assert.equal(discovery.place, 1)
  assert.equal(discovery.score, 14)
  assert(discovery.msg.includes(shop.stock + ' echo crystals aboard'))
  assert.equal(w.frontier.log.length <= 9, true)
  const rr = random(9)
  for (let i = 0; i < 5000 && copy.frontier.trip; i++) tick(copy, 0.05, rr)
  assert.equal(copy.frontier.trip, undefined)
  assert.equal(copy.frontier.shops.length, 1)
  assert.equal(copy.frontier.shops[0].route, 1)
  assert.equal(copy.frontier.shops[0].price, 2)
  assert.deepEqual(copy.frontier.visits, w.frontier.visits)
})

test('Rain and a bitter crew lose cargo and delay the crossing', () => {
  const { w, r } = orderTrip(2, 4, 3)
  w.people[0].bonds[4] = -2
  w.people[4].bonds[0] = -2
  const q = sail(w, r)
  assert.equal(q.leg, 14)
  w.rain = 50
  const beforeBack = q.back
  for (let i = 0; i < 1000 && !q.found; i++) tick(w, 0.05, r)
  assert(q.found)
  assert.equal(q.lost, true)
  assert.equal(q.back, beforeBack + 7)
  assert.equal(q.load, 3)
  assert(
    w.events.some((e) => e.msg.includes('salvaged after a rough crossing')),
  )
  returnHome(w, r)
  assert.equal(w.people[0].bonds[4], -3)
  assert.equal(w.people[4].bonds[0], -3)
  assert.equal(w.frontier.visits[2], 1)
  assert.equal(w.frontier.shops.length, 1)
  assert.equal(w.frontier.shops[0].stock, 3)
})

test('A fire cancels boarding, returns supplies and resets the crew safely', () => {
  const { w, r } = orderTrip(0, 2, 1)
  assert.equal(w.frontier.trip.left, undefined)
  w.sites[0].fire = 5
  tick(w, 0.05, r)
  assert.equal(w.frontier.trip, undefined)
  assert.equal(w.frontier.returns, 0)
  assert.equal(w.frontier.shops.length, 0)
  assert(w.frontier.log.some((e) => e.msg.includes('missed the tide')))
  assert(w.frontier.due >= w.t)
  assert(w.people[0].away === undefined)
  assert.notEqual(w.people[0].action, 'Exploring')
  assert.equal(w.people[0].food, 4)
  assert.equal(w.people[0].dest?.z === -2, false)
})

test('AI repricing applies to the current serial and stale batches are ignored', () => {
  const { w, r } = orderTrip(0, 2, 2)
  sail(w, r)
  returnHome(w, r)
  const f = w.frontier
  assert.equal(f.shops.length, 1)
  assert.equal(f.shops[0].owner, 0)
  assert.equal(f.shops[0].price, 2)
  assert.equal(f.serial, 1)
  w.people.forEach((a) => (a.wait = 1e6))
  const state = snapshot(w)
  const plans = parseTurn(
    '0|P0 E2:5:3 R3 T5|Try my new price.|It smells like a monopoly.\n5|P0 T0|Try my new price.|It smells like a monopoly.',
    8,
  )
  installTurn(w, plans, state)
  assert.equal(f.shops[0].price, 3)
  assert.equal(f.shops[0].quoted, w.t)
  assert.equal(f.order.route, 2)
  assert.equal(f.order.price, 3)
  assert.equal(f.order.leader, 0)
  assert.equal(f.order.mate, 5)
  const stale = snapshot(w)
  f.serial++
  const stalePlans = parseTurn(
    '0|P0 E1:6:1 R1 T6|Keep the old awning.|I liked the old awning.\n6|P0 T0|Keep the old awning.|I liked the old awning.',
    8,
  )
  installTurn(w, stalePlans, stale)
  assert.equal(f.shops[0].price, 3)
  assert.equal(f.order.route, 2)
  assert.equal(f.order.price, 3)
  clearTurn(w)
  assert.equal(f.order, undefined)
})

test('Market stalls sell goods, change villagers and let rivals poach', () => {
  const w = create()
  grow(w)
  w.t = 50
  const f = w.frontier
  f.shops = [
    { route: 0, owner: 1, price: 2, stock: 5, sold: 0, till: 0, level: 1, opened: 0 },
    { route: 1, owner: 7, price: 1, stock: 5, sold: 1, till: 0, level: 1, opened: 0 },
    { route: 2, owner: 4, price: 3, stock: 5, sold: 2, till: 4, level: 1, opened: 0 },
  ]
  w.tension = 20
  const a = w.people[2]
  Object.assign(a, { coins: 10, food: 1, regular: 1, shopAfter: 0, store: 0 })
  a.x = sites[0][0]
  a.z = sites[0][1] + 1.6
  assert.equal(customer(w, a, 0).route, 0)
  checkout(w, a)
  assert.equal(a.coins, 8)
  assert.equal(a.food, 4)
  assert.equal(a.bonds[1], 1)
  assert.equal(a.buys, 1)
  assert.equal(a.regular, 0)
  assert.equal(a.shopAfter, w.t + 34)
  assert.equal(f.shops[0].stock, 4)
  assert.equal(f.shops[0].sold, 1)
  assert.equal(f.shops[0].till, 2)
  assert.equal(f.poached, 1)
  assert.equal(f.shops[1].price, 1)
  assert.equal(w.people[7].bonds[1], -1)
  assert(w.events.some((e) => e.msg.includes('poached') && e.place === 'shops'))
  const b = w.people[3]
  Object.assign(b, { coins: 10, store: 1 })
  b.x = sites[1][0]
  b.z = sites[1][1] + 1.6
  checkout(w, b)
  assert(b.swift > w.t)
  const c = w.people[5]
  Object.assign(c, { coins: 10, store: 2 })
  c.x = sites[2][0]
  c.z = sites[2][1] + 1.6
  checkout(w, c)
  assert.equal(w.tension, 12)
  assert.equal(f.shops[2].level, 2)
  assert.equal(f.shops[2].till, 1)
  assert(w.events.some((e) => e.msg.includes('The awning is up!')))
  const s = f.shops[0]
  Object.assign(s, { level: 3, till: 5, stock: 3, price: 2 })
  const owner = w.people[1]
  const coins = owner.coins
  const d = w.people[6]
  Object.assign(d, { coins: 5, store: 0 })
  d.x = sites[0][0]
  d.z = sites[0][1] + 1.6
  checkout(w, d)
  assert.equal(s.till, 0)
  assert.equal(owner.coins, coins + 7)
  assert.equal(a.coins >= 0, true)
})

test('A sky whale buys only the cheapest stocked stall once per visit', () => {
  const w = create()
  grow(w)
  w.t = 100
  const f = w.frontier
  f.due = 1e9
  f.shops = [
    { route: 0, owner: 1, price: 2, stock: 4, sold: 0, till: 0, level: 2, opened: 0 },
    { route: 1, owner: 2, price: 1, stock: 3, sold: 0, till: 0, level: 2, opened: 0 },
    { route: 2, owner: 3, price: 2, stock: 1, sold: 5, till: 0, level: 2, opened: 0 },
  ]
  advance(w)
  assert.equal(f.sky, 100)
  assert(w.events.some((e) => e.msg.includes('sky whale spotted') && e.place === 'sky'))
  const owner = w.people[2]
  const coins = owner.coins,
    rep = owner.rep
  w.t = 116
  advance(w)
  assert.equal(f.offer, 1)
  assert.equal(f.shops[1].stock, 0)
  assert.equal(f.shops[1].sold, 3)
  assert.equal(owner.coins, coins + 3)
  assert.equal(owner.rep, rep + 1)
  assert(w.events.some((e) => e.msg.includes('fed a flying whale')))
  advance(w)
  assert.equal(f.shops[1].sold, 3)
  assert(whaleAt(f, 116))
  assert.equal(whaleAt(f, 133), null)
  assert.equal(whaleAt(f, 99), null)
})

test('Absent sailors stay out of gossip targeting and keep their state', () => {
  const { w, r } = orderTrip(0, 2, 1)
  const q = sail(w, r)
  assert(w.people[0].away && w.people[2].away)
  const food = [w.people[0].food, w.people[2].food]
  assert.equal(customer(w, w.people[0], 0), undefined)
  const rumor = plant(w, w.people[5], 'A spoon went missing near the dock.', w.people[0])
  const next = assignment(w, w.people[5])
  assert(next && next.b)
  assert.equal(next.b.away, undefined)
  assert.notEqual(next.b.i, 0)
  rumor.returning = true
  rumor.source = 0
  assert.equal(assignment(w, w.people[5]), undefined)
  rumor.done = 'Faded'
  for (let i = 0; i < 50; i++) tick(w, 0.05, r)
  assert(w.people[0].away && w.people[2].away)
  assert.deepEqual([w.people[0].food, w.people[2].food], food)
  const v = vessel(w.t, w.frontier.trip, w.seed)
  assert(Math.abs(w.people[0].x - (v.x + 0.48 * Math.sin(v.angle))) < 1e-6)
  assert(Math.abs(w.people[0].z - (v.z + 0.48 * Math.cos(v.angle))) < 1e-6)
  const copy = JSON.parse(JSON.stringify(w))
  assert.equal(copy.people[0].away, true)
  assert.equal(copy.people[0].action, 'Exploring')
  assert.equal(copy.frontier.trip.left, q.left)
})

test('A seeded run with expeditions and shops stays bounded', () => {
  for (const seed of [0, 1]) {
    let w = create(seed)
    grow(w)
    const r = random(seed + 11)
    for (let n = 0; n < 9000; n++) {
      tick(w, 0.05, r)
      if (n === 4500) w = JSON.parse(JSON.stringify(w))
    }
    const f = w.frontier
    assert(f.returns > 0)
    assert(f.shops.length >= 1 && f.shops.length <= 3)
    assert(f.log.length <= 9)
    assert(w.events.length <= 100)
    assert.equal(w.people.some((p) => p.away && !f.trip), false)
    if (f.trip?.left != null)
      assert(f.trip.crew.every((i) => w.people[i].away))
    if (f.trip && f.trip.left == null)
      assert(
        f.trip.crew.every((i) => {
          const p = w.people[i]
          return p.away || p.action === 'Boarding'
        }),
      )
  }
})
