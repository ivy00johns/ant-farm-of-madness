import { test } from 'node:test'
import assert from 'node:assert/strict'
import { create, grow, tick, random, names, roles } from '../sim.js'
import { advanceCommerce, cargo, receipt } from '../commerce.js'
import { snapshot, turnPrompt, installTurn, parseTurn } from '../brain.js'
import { advance, checkout, customer, sites } from '../frontier.js'
import { newspaper, evidenceRecords } from '../newspaper.js'

function village(n = 1) {
  const w = create()
  grow(w)
  for (let route = 0; route < n; route++)
    w.frontier.shops.push({
      owner: route,
      route,
      sold: 0,
      till: 0,
      level: 3,
      price: 2,
      stock: 0,
      opened: 0,
    })
  advanceCommerce(w)
  return w
}
function step(w, time) {
  w.t = time
  advanceCommerce(w)
}
function send(w, i, command, state = snapshot(w)) {
  const target = i === 0 ? 1 : 0
  const plans = parseTurn(
    i + '|' + command + ' T' + target + ' F|Have you paid the picket?|Only the fence.',
    w.people.length,
  )
  installTurn(w, plans, state)
}
function dispute(w) {
  for (const t of [4, 8, 36]) step(w, t)
  assert.equal(w.commerce.routes[0].phase, 1)
}
test('A validated worker can close a stall, hold real freight through reload and form a cooperative', () => {
  const w = village()
  dispute(w)
  const state = snapshot(w),
    h = w.commerce.routes[0]
  send(w, 0, 'L0:0')
  assert.equal(h.phase, 1)
  send(w, h.worker, 'L0:0')
  assert.equal(h.phase, 2)
  send(w, 0, 'L0:1', state)
  assert.equal(h.phase, 2)
  w.frontier.shops[0].stock = 2
  assert.equal(customer(w, w.people[6], 0), undefined)
  w.frontier.trip = {
    route: 0,
    crew: [3, 4],
    left: 10,
    back: 35,
    leg: 8,
    load: 5,
    found: true,
    price: 1,
  }
  advance(w)
  assert.equal(h.held, 5)
  const copy = JSON.parse(JSON.stringify(w))
  grow(copy)
  send(copy, h.worker, 'L0:2')
  const s = copy.frontier.shops[0],
    a = copy.people[6],
    worker = copy.people[h.worker]
  assert.equal(s.stock, 7)
  assert.equal(copy.commerce.routes[0].held, 0)
  send(copy, 0, 'R3')
  assert.equal(s.price, 1)
  const before = worker.coins
  Object.assign(a, { x: sites[0][0], z: sites[0][1] + 1.6, store: 0 })
  checkout(copy, a)
  assert.equal(worker.coins, before + 1)
  assert.equal(copy.commerce.orders, 2)
  assert.equal(copy.commerce.strikes, 1)
  step(copy, 222)
  assert.equal(s.price, 2)
})
test('AI settlement pays the worker and keeps conversation in the normal agenda', () => {
  const w = village()
  dispute(w)
  const h = w.commerce.routes[0],
    s = w.frontier.shops[0]
  send(w, 0, 'L0:1')
  assert.equal(w.people[0].agenda[0].lines[0], 'Have you paid the picket?')
  assert.equal(h.phase, 3)
  assert.equal(w.civic.lastSpeech, 0)
  s.stock = 2
  const a = w.people[7],
    b = w.people[h.worker],
    old = b.coins,
    manager = w.people[0].coins
  Object.assign(a, { x: sites[0][0], z: sites[0][1] + 1.6, store: 0 })
  checkout(w, a)
  assert.equal(b.coins - old, 1)
  assert.equal(w.people[0].coins - manager, 1)
})
test('Charter succession invests inherited money without recycling resident identity or leaking text', () => {
  const w = village(),
    h = w.commerce.routes[0]
  h.bank = 8
  h.grudge = 2
  h.head = 'PRIVATE SENTINEL'
  send(w, 0, 'H0:1')
  const old = w.people.map((p) => p.name)
  step(w, 160)
  assert.equal(h.line[0].bank, 8)
  assert.equal(h.bank, 5)
  assert.equal(h.trade, 1)
  assert.equal(h.grudge, 2)
  assert.deepEqual(
    w.people.map((p) => p.name),
    old,
  )
  const d = snapshot(w)
  assert(!JSON.stringify(d).includes('SENTINEL'))
  assert(!turnPrompt(d, names, roles).includes('SENTINEL'))
  d.trade[0][3] = 'PRIVATE SENTINEL'
  assert.throws(() => turnPrompt(d, names, roles))
})
test('Boycotts slow shipments, pacts boost cargo and rivals pay for priority', () => {
  const w = village(3)
  const c = w.commerce
  assert.equal(c.routes[c.champion].bank, 2)
  const a = { route: 0, back: 30, load: 6 },
    b = { route: 1, back: 30, load: 3 }
  send(w, 0, 'K0:1')
  send(w, 1, 'K1:0')
  cargo(w, a)
  cargo(w, b)
  assert.equal(a.load, 1)
  assert.equal(a.back, 38)
  assert.equal(b.load, 4)
  assert.equal(b.back, 30)
  step(w, 30)
  assert.notEqual(c.routes[0].partner, undefined)
})
test('The Gazette preserves filing facts and expires receipts instead of substituting a later strike', () => {
  const w = village()
  dispute(w)
  const story = newspaper(w).stories.find((s) => s.kind === 'charter')
  assert(story)
  w.frontier.shops[0].sold = 88
  assert(evidenceRecords(w, story)[1].face.includes('0 sales'))
  for (let j = 0; j < 16; j++) receipt(w, w.commerce.routes[0], 'Receipt ' + j)
  assert.equal(w.commerce.log.length, 14)
  assert.deepEqual(evidenceRecords(w, story), [])
})
test('Local walkout respects the shared speech gate and resolves without the provider', () => {
  const w = village()
  dispute(w)
  w.civic.lastSpeech = 87
  step(w, 90)
  assert.equal(w.commerce.strikes, 1)
  assert.equal(w.civic.lastSpeech, 87)
  step(w, 155)
  assert.equal(w.commerce.routes[0].phase, 3)
})
test('A seeded village grows three rival ports and successive merchant families autonomously', () => {
  const w = create(),
    r = random(7)
  grow(w)
  for (let j = 0; j < 20000; j++) tick(w, 0.05, r)
  assert.equal(w.commerce.routes.length, 3)
  assert(w.commerce.strikes > 0)
  assert(
    w.commerce.routes.every(
      (h) => h.gen >= 2 && h.line.length <= 5 && h.bank >= 0 && h.supply >= 0 && h.exports > 0,
    ),
  )
  assert(w.commerce.log.length <= 14)
  assert.equal(w.commerce.orders, 0)
  assert(Buffer.byteLength(JSON.stringify(snapshot(w))) < 8192)
})
test('A passed-over sibling backs the poorest rival from the same inheritance', () => {
  const w = village(3)
  const [h, a, b] = w.commerce.routes
  h.bank = 10
  a.wealth = 0
  b.wealth = 8
  h.succession = 5
  send(w, h.owner, 'H0:0')
  step(w, 6)
  assert.equal(h.trade, 0)
  assert.equal(h.exile.port, 1)
  assert.notEqual(h.exile.name, h.head)
  assert.equal(a.wealth, 4)
  assert.equal(h.bank + h.wages + a.wealth, 10)
  assert(turnPrompt(snapshot(w), names, roles).includes(h.exile.name))
  assert.equal(h.grudge, 1)
})
