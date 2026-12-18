import { test } from 'node:test'
import assert from 'node:assert/strict'
import { create, random, tick, fields, distance, reach, add } from '../sim.js'
import { installTurn, parseTurn } from '../brain.js'
for (const [i, f] of fields.entries())
  test('Foragers reach ' + f.name + ' and return across the valley', () => {
    let w = create(),
      r = random(7)
    w.trail = i
    for (const a of w.people) a.wait = 200
    const a = w.people[0]
    a.wait = 0
    installTurn(w, parseTurn('0|F T1 F F|Who ate the map?|It looked like toast.', 8))
    tick(w, 0.05, r)
    assert.equal(a.dest.field, i)
    for (let j = 0; j < 1400 && a.dest; j++) tick(w, 0.05, r)
    assert(distance(a, f) < 0.46, JSON.stringify([a.x, a.z, w.t]))
    assert(a.food >= 7)
    assert.equal(a.lastChoice.action, 'Foraging')
    assert(w.events.some((e) => e.msg.includes(f.name)))
    delete a.agenda
    a.plan = 'Walking'
    a.wait = 0
    tick(w, 0.05, r)
    for (let j = 0; j < 1400 && a.dest; j++) tick(w, 0.05, r)
    assert(Math.hypot(a.x, a.z) < 10)
  })
test('A new resident on the far bank walks home even after reloading', () => {
  let w = create(),
    r = random(4)
  let p = add(w, reach - 1, -reach + 1)
  p.wait = 0
  p.plan = 'Walking'
  for (let i = 0; i < 20; i++) tick(w, 0.05, r)
  w = JSON.parse(JSON.stringify(w))
  p = w.people[p.i]
  for (let i = 0; i < 1900 && p.dest; i++) tick(w, 0.05, r)
  assert(Math.hypot(p.x, p.z) < 10, JSON.stringify([p.x, p.z, w.t]))
})
