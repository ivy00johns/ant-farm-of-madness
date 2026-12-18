import { test } from 'node:test'
import assert from 'node:assert/strict'
import { create, tick, random } from '../sim.js'
import { interrupt, dialogue, attach, scene } from '../banter.js'

test('Only nearby listeners join, allies defend opposite sides and earn trust', () => {
  const w = create()
  for (const p of w.people) Object.assign(p, { x: 20, z: 0, bonds: {} })
  const [a, b, left, right] = w.people
  a.x = 0
  b.x = 1
  left.x = -4
  right.x = 6
  w.civic.allies = [
    [0, 3],
    [1, 2],
  ]
  const e = {
    type: 'theft',
    i: 0,
    other: 1,
    quote: { i: 1, text: 'Give it back.' },
    reply: { i: 0, text: 'Too late.' },
  }
  assert.equal(interrupt(w, e), undefined)
  left.x = -3
  right.x = 4
  const count = w.events.length
  assert.deepEqual(
    interrupt(w, e).map((q) => [q.i, q.side]),
    [
      [2, 1],
      [3, 0],
    ],
  )
  assert.equal(w.events.length, count)
  assert.equal(a.bonds[3], 1)
  assert.equal(b.bonds[2], 1)
  assert.equal(interrupt(w, e), undefined)
  w.t += 34.99
  assert.equal(interrupt(w, { ...e, type: 'chat', crowd: null }), undefined)
  w.t += 1
  assert.equal(interrupt(w, { ...e, crowd: null }), undefined)
  assert.equal(
    interrupt(w, { ...e, type: 'chat', crowd: null, overheard: 0 }),
    undefined,
  )
  assert(interrupt(w, { ...e, type: 'chat', crowd: null }))
})

test('An unassisted village remembers two loaves across three elections and a save', () => {
  let w = create(),
    r = random(2),
    last = -Infinity,
    seen = false
  for (let i = 0; i < 12000; i++) {
    const prev = w.events[0]
    tick(w, 0.05, r)
    if (prev === w.events[0]) continue
    for (const e of w.events) {
      if (e === prev || e.t !== w.t) break
      if (!e.crowd) continue
      assert(e.t - last >= 35)
      last = e.t
      assert(dialogue(e).length <= 5)
      assert(e.crowd.length <= 2)
      if (e.grudge?.thread !== 1) continue
      assert(!seen)
      seen = true
      assert.equal(e.grudge.age, 3)
      assert.match(
        e.crowd[0].text,
        /Three elections ago, Pip turned Juniper’s 2 loaves into 20/,
      )
      assert.match(e.answer.text, /18 loaves in debt/)
      assert.deepEqual(
        e.crowd.map((q) => q.side),
        [2, 0],
      )
      const req = scene(w, e)
      assert(!JSON.stringify(req).includes('loaves'))
      const copy = structuredClone(e)
      assert(
        attach(w.civic, copy, req, [
          'So who paid for lunch?',
          'I was hoping the voters would.',
        ]),
      )
      assert.equal(dialogue(copy).length, 5)
      assert.equal(dialogue(copy).at(-1).i, e.i)
    }
    if (w.civic.term === 2 && !w.saved) {
      w = JSON.parse(JSON.stringify(w))
      w.saved = true
    }
  }
  assert(seen)
})
