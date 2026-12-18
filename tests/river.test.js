import test from 'node:test'
import assert from 'node:assert/strict'
import { create, grow, tick, dock, random, boatZ } from '../sim.js'
import { parseTurn, installTurn, snapshot } from '../brain.js'
test('Docking needs contact and two workers cannot unload the same ship twice', () => {
  const w = create()
  grow(w)
  const r = random(2)
  w.t = 16
  w.people.forEach((a) => (a.wait = 100))
  tick(w, 0.05, r)
  for (const a of w.people.slice(0, 2))
    Object.assign(a, dock(w), { wait: 0, dest: null })
  const plans = parseTurn(
    '0|P1 D T1|Unpack that duck.|He is my manager.\n1|P1 D T0|Look at his hat.|He owns this dock.',
    8,
  )
  installTurn(w, plans, snapshot(w))
  tick(w, 0.05, r)
  assert.equal(w.harbor.voyages, 0)
  assert.equal(w.people[0].action, 'Docking')
  w.harbor.next = 2
  tick(w, 0.05, r)
  assert.equal(w.harbor.voyages, 1)
  assert.equal(w.harbor.route, 2)
  assert.equal(w.harbor.stock[0], 1)
  assert.ok(Math.abs(boatZ(w.t, w.harbor) - 7) < 0.01)
})
test('Raid saves preserve stolen food and duck escapes if nobody arrives', () => {
  let w = create()
  grow(w)
  w.t = 16
  w.people.forEach((a) => (a.wait = 100))
  w.harbor.voyages = 2
  const sum = () => w.people.reduce((a, b) => a + b.food, 0)
  const n = sum()
  tick(w, 0.05)
  assert(w.harbor.raid)
  assert.equal(sum() + w.harbor.stolen, n)
  w = JSON.parse(JSON.stringify(w))
  w.t = 47
  tick(w, 0.05)
  assert.equal(w.harbor.rescues, 0)
  assert(w.harbor.plunder > 0)
  assert.equal(w.harbor.voyages, 3)
  assert.equal(w.harbor.stock[0], 0)
})
test('All three settlements can trade, cross the new bridge and dance after reload', () => {
  for (let i = 0; i < 3; i++) {
    let w = create(i)
    grow(w)
    const r = random(3)
    for (let n = 0; n < 18000; n++) {
      tick(w, 0.05, r)
      if (n === 6000) w = JSON.parse(JSON.stringify(w))
    }
    assert(w.harbor.stock.every(Boolean))
    assert(w.harbor.bridge)
    assert(w.harbor.dances > 0)
    assert(w.harbor.rescues > 0)
    assert(w.harbor.history.length <= 5)
    assert(w.people.length === 16)
  }
})
