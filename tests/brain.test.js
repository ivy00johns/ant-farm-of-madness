import { test } from 'node:test'
import assert from 'node:assert/strict'
import { create, tick, random, names, roles } from '../sim.js'
import {
  limiter,
  installTurn,
  clearTurn,
  turnPrompt,
  parseTurn,
  snapshot,
} from '../brain.js'
const pair = '0|T1 S1 X1 F|You sold my chair?|I sold your seat in office.'
test('AI chooses a real recipient over autonomous preferences and food changes only on contact', () => {
  const w = create(),
    r = random(2)
  w.t = 10
  w.people.forEach((a) => (a.wait = 100))
  const [a, b] = w.people
  a.wait = 0
  b.x = a.x + 1
  b.z = a.z
  a.bonds[2] = -3
  const before = b.food
  installTurn(w, parseTurn(pair, 8))
  tick(w, 0.05, r)
  assert.equal(a.friend, b.i)
  assert.equal(b.food, before)
  tick(w, 0.05, r)
  assert(w.events[0].generated)
  assert.equal(w.events[0].reply.i, b.i)
  assert.equal(w.events[0].quote.text, 'You sold my chair?')
  a.wait = 0
  tick(w, 0.05, r)
  assert.equal(a.action, 'Sharing')
  assert.equal(a.friend, b.i)
  tick(w, 0.05, r)
  assert.equal(b.food, before + 1)
  assert.equal(w.modelStats.arrivals, 2)
  assert.equal(w.modelStats.spoken, 1)
  clearTurn(w)
  assert.equal(a.agenda, undefined)
})
test('Offline fallback, invalid instructions, bounded context and whispers', () => {
  const w = create()
  w.people[0].rumor = 'secret duck'
  w.events[0].msg = 'secret duck'
  w.civic.history = [
    {
      term: 2,
      winner: 2,
      loser: 3,
      pledge: { goal: 18, paid: 5, text: 'secret duck' },
    },
  ]
  const d = snapshot(w),
    prompt = turnPrompt(d, names, roles)
  assert(!prompt.includes('secret duck'))
  assert(prompt.includes('18,5'))
  assert.throws(() =>
    turnPrompt({ ...d, allies: [['secret duck', 1]] }, names, roles),
  )
  assert.throws(() => parseTurn('0|T0 T42|hi|no', 8))
  assert.throws(() => parseTurn('0|T1|<bad>|ignored', 8))
  const p = parseTurn(
    pair + '\n0|T1|copy|copy\n1|F B X1 JUMP|invalid|action',
    8,
  )
  assert.equal(p.length, 2)
  assert.deepEqual(
    p[1].steps.map((s) => s.action),
    ['Foraging', 'Building'],
  )
  installTurn(w, p)
  w.t = 200
  tick(w, 2, random(1))
  tick(w, 0.1, random(2))
  assert(!w.people[0].aiMove)
})
test('Provider exhaustion recovers automatically, respects Retry-After and rolling cap', () => {
  const gate = limiter(2)
  assert(gate.start(0))
  gate.fail(1000, 90000)
  assert(!gate.start(90000))
  assert(gate.start(91000))
  gate.fail(92000)
  assert(!gate.start(599999))
  assert(gate.start(600000))
  gate.recover()
  assert.equal(gate.state(600001).failures, 0)
  assert(!gate.start(645000))
  assert(gate.start(691000))
  assert(!limiter(0).start(999999))
})
test('A planned restart retains the cooldown and rolling expiry times', () => {
  const g = limiter(2, [110000, 100000])
  assert.equal(g.state(120000).retryMs, 580000)
  assert(g.start(700000))
  assert(!g.start(710001))
  assert(g.start(745000))
})
