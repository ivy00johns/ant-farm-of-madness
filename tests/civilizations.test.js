import { test } from 'node:test'
import assert from 'node:assert/strict'
import { create, grow, tick, random, names, roles } from '../sim.js'
import { settle, advanceRealm, crew, provinces, beds, regionRows } from '../civilizations.js'
import { snapshot, installTurn, parseTurn, turnPrompt } from '../brain.js'
import { shot } from '../replay.js'
function world(seed = 0) {
  const w = create(seed)
  grow(w)
  settle(w)
  return w
}
function advance(w, n) {
  for (let i = 0; i < n * 4; i++) {
    w.t += 0.25
    advanceRealm(w)
  }
}
test('Three valleys grow and compete over multiple seasons without input or model', () => {
  for (let seed = 0; seed < 3; seed++) {
    const w = world(seed),
      c = w.realm
    advance(w, 800)
    assert(c.folk.length >= 60 && c.folk.length <= 96)
    assert.equal(new Set(c.folk.map((a) => a.name)).size, c.folk.length)
    assert(
      c.towns.every((t) => t.founded !== null && t.houses > 0 && t.harvest.every((n) => n > 0)),
    )
    assert(c.births > 0 && c.disputes && c.shipments && c.migrations > 18)
    const previous = c.migrations
    advance(w, 1800)
    assert(c.migrations > previous)
    assert(
      c.towns.every(
        (t) => t.stock.every((n) => n >= 0 && n <= 64) && crew(c, t.id).length <= beds(t),
      ),
    )
    assert(c.log.length <= 32 && w.events.length <= 100)
    assert.equal(c.orders, 0)
    const events = w.events.filter((e) => e.type === 'realm')
    assert(events.every((e, i) => !e.quote && (!i || events[i - 1].t - e.t >= 18)))
  }
})
test('Regional decisions ride a validated batch, signed by a current sponsor once', () => {
  const w = world(),
    state = snapshot(w)
  assert.match(turnPrompt(state, names, roles), /Applecross/)
  assert.throws(() => turnPrompt({ ...state, regions: [['private']] }, names, roles))
  const plans = parseTurn('2|P1 V1 T0 F|Who taxes the taxman?|His mother.', 8)
  installTurn(w, plans, state)
  const c = w.realm
  assert.equal(c.orders, 1)
  assert.equal(c.towns[2].policy, 1)
  installTurn(w, plans, state)
  installTurn(w, [{ ...plans[0], i: 1, region: [2, 1] }], snapshot(w))
  assert.equal(c.orders, 1)
  assert.equal(w.people[2].agenda[0].action, 'Talking')
  advance(w, 3)
  assert(c.towns[2].dispatched && c.towns[2].founded === null)
  advance(w, 40)
  assert(c.towns[2].founded !== null)
  assert.equal(c.towns[2].source, 'FreeLLMAPI')
  assert.equal(shot({ valleyFrame: {} }, { province: 2 }, 0.5).x, provinces[2].x)
})
test('A caravan has to arrive, even across a save, and cannot pay twice', () => {
  const w = world(),
    c = w.realm
  for (let i = 0; i < 2400 && !c.folk.some((a) => a.trip?.cargo); i++) advance(w, 1)
  const carrier = c.folk.find((a) => a.trip?.cargo)
  assert(carrier)
  const copy = JSON.parse(JSON.stringify(w))
  assert.equal(settle(copy).folk.length, c.folk.length)
  const previous = c.shipments
  advance(w, 45)
  advance(copy, 45)
  assert(c.shipments > previous)
  assert.deepEqual(w.realm, copy.realm)
  assert.deepEqual(regionRows(w), regionRows(copy))
})
test('Legacy tick activates the regional layer only after initialization', () => {
  const w = create(),
    r = random(7)
  grow(w)
  for (let i = 0; i < 100; i++) tick(w, 0.05, r)
  assert.equal(w.realm, undefined)
  settle(w)
  for (let i = 0; i < 1700; i++) tick(w, 0.05, r)
  assert(w.realm.towns.some((t) => t.houses > 0))
  assert(w.realm.folk.some((a) => Math.abs(a.x) > 18))
})
test('Unadorned AI plans influence a founded town without inventing a direct order', () => {
  const w = world()
  // Route length and meal times vary. Exercise both sides of the hunger guard.
  for (let second = 0; second < 120 && !w.realm.towns.some((t) => t.founded !== null); second++)
    advance(w, 1)
  const t = w.realm.towns.find((t) => t.founded !== null)
  assert(t)
  const plans = parseTurn(t.patron + '|P0 T1 S1 F|How many loaves?|One very large one.', 8)
  t.hunger = 1
  const original = t.policy
  installTurn(w, plans, snapshot(w))
  assert.equal(t.policy, original)
  assert.equal(w.realm.signals, 0)
  t.hunger = 0
  installTurn(w, plans, snapshot(w))
  assert.equal(t.policy, 2)
  assert.equal(w.realm.orders, 0)
  assert.equal(w.realm.signals, 1)
  assert.match(t.source, /Local via AI sharing/)
  const state = snapshot(w)
  advance(w, 80)
  installTurn(w, [{ ...plans[0], policy: 4 }], state)
  assert.equal(w.realm.orders, 0)
})
