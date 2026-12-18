import { test } from 'node:test'
import assert from 'node:assert/strict'
import { create, tick, random, distance, names } from '../sim.js'
import { plant, pressure, assignment, tell } from '../gossip.js'
import { scene, script } from '../banter.js'

test('A single duck whisper breaks a pact, swings the election, and comes home to roost', () => {
  let w = create(),
    r = random(11)
  w.civic.allies = [[0, 2]]
  let h = plant(w, w.people[1], 'Pip married a duck for the tax benefits.')
  assert.equal(h.target, 0)
  let length = 0,
    lastSpeech = 0,
    prev = w.events[0]
  for (let j = 0; j < 3600 && !h.exposed; j++) {
    tick(w, 0.05, r)
    if (h.chain.length !== length) {
      const link = h.chain.at(-1)
      assert(distance(w.people[link.from], w.people[link.to]) < 1.4)
      length = h.chain.length
    }
    if (w.events[0] !== prev) {
      for (const e of w.events.slice(0, w.events.indexOf(prev)).reverse()) {
        if (e.quote) {
          assert(e.t - lastSpeech >= 8)
          lastSpeech = e.t
        }
      }
      prev = w.events[0]
    }
    if (j === 360) {
      w = JSON.parse(JSON.stringify(w))
      h = w.rumors[0]
      prev = w.events[0]
    }
  }
  assert.equal(h.done, 'Exposed')
  assert(h.chain.some((l) => l.split && l.to === 2))
  assert.equal(new Set(h.chain.map((l) => l.to)).size, h.chain.length)
  assert.equal(new Set(h.chain.map((l) => l.version)).size, h.chain.length)
  assert(h.flip)
  const result = w.civic.history.find((e) => e.term === h.settled)
  assert.equal(result.rumors[0].wouldWin, 0)
  assert.notEqual(result.winner, 0)
  assert(h.changed.length > 0)
  assert.equal(w.people[0].bonds[1], -3)
  assert.equal(pressure(w, h.believers[0], 0), 0)
  assert(w.civic.receipts.some((m) => m.kind === 'exposed' && m.actor === 1))
})
test('Skeptics do not break alliances or change their votes', () => {
  const w = create()
  w.civic.allies = [[0, 2]]
  const a = w.people[1],
    h = plant(w, a, 'Pip pays a ghost.')
  const { id, b } = assignment(w, a)
  a.thread = id
  tell(w, a, b, () => 0.9999)
  assert.equal(b.i, 2)
  assert.deepEqual(w.civic.allies, [[0, 2]])
  assert(!h.believers.includes(2))
  assert.equal(pressure(w, 2, 0), 0)
})
test('A rumor prompt uses a fixed topic and never includes the whisper', () => {
  const w = create()
  const h = plant(w, w.people[1], 'Pip hid cheese inside UNIQUE_TEXT')
  w.civic.allies = [[0, 2]]
  const { id, b } = assignment(w, w.people[1])
  w.people[1].thread = id
  tell(w, w.people[1], b, () => 0)
  const data = scene(w, w.events[0])
  assert.equal(data.beat, 'rift')
  assert(!JSON.stringify(data).includes('UNIQUE_TEXT'))
  const { prompt } = script(data, names)
  assert(!prompt.includes(h.text))
  assert(!prompt.includes('UNIQUE_TEXT'))
  assert(prompt.includes('bread'))
})
test('A busy village retains at most eight threads', () => {
  const w = create()
  for (let n = 0; n < 20; n++)
    plant(w, w.people[0], 'Mochi has ' + n + ' eggs.')
  assert.equal(w.rumors.length, 8)
  assert.equal(w.rumors[0].id, 20)
})
