import { test } from 'node:test'
import assert from 'node:assert/strict'
import { create, tick, random } from '../sim.js'
import { organize, scene } from '../banter.js'
import { campaign, govern, exchange, politicalWeight } from '../society.js'

test('The loaf argument launches a real campaign, changes ballots and delivers bread across a reload', () => {
  let w = create(),
    r = random(2)
  while (w.t < 410 && !w.civic.race?.ticket?.[0].debt) tick(w, 0.05, r)
  const race = w.civic.race
  assert.deepEqual(race.ids, [7, 1])
  const event = w.events.find((e) => e.platform)
  assert.match(event.quote.text, /18 imaginary loaves/)
  assert.match(event.retort.text, /18 little evidence bags/)
  assert.equal(scene(w, event), null)
  assert(
    w.events
      .filter((e) => e !== event && e.quote)
      .every((e) => event.t - e.t >= 8),
  )
  w = JSON.parse(JSON.stringify(w))
  while (w.t < 540) tick(w, 0.05, r)
  const result = w.civic.history.find((h) => h.pledge?.goal === 18)
  assert.equal(result.winner, 7)
  assert(result.political.length)
  assert.equal(result.pledge.paid, 18)
  assert.deepEqual(result.pledge.originFacts, {
    target: 2,
    source: 0,
    age: 3,
    actual: 2,
    alleged: 20,
    rivals: [7, 1],
  })
  assert.deepEqual(
    result.pledge.payments.map((x) => x.n),
    [4, 4, 4, 4, 2],
  )
  assert(result.pledge.closed)
  assert.match(result.pledge.verdict, /Paid in full/)
})

test('Feuds intensify with theft, resolve with gifts and followers can change factions', () => {
  const w = create(),
    c = w.civic
  const [a, b] = w.people
  const event = {
    type: 'theft',
    msg: 'One missing loaf',
    crowd: [
      { i: 0, side: 2 },
      { i: 1, side: 3 },
    ],
  }
  organize(w, event, 'theft')
  assert.equal(politicalWeight(c, 0, 1), -3)
  assert.equal(politicalWeight(c, 2, 0), 3)
  exchange(w, a, b, true)
  assert.equal(politicalWeight(c, 0, 1), -4)
  exchange(w, b, a, false)
  exchange(w, b, a, false)
  assert.equal(politicalWeight(c, 0, 1), 0)
  organize(w, { type: 'chat', crowd: [{ i: 2, side: 1 }] }, 'chat')
  assert.equal(politicalWeight(c, 2, 0), 0)
  assert.equal(politicalWeight(c, 2, 1), 3)
  assert(!c.factions[0].members.includes(2))
})

test('A shortfall costs reputation and a nearly empty fund cannot mint loaves', () => {
  const w = create(),
    c = w.civic
  const p = { paid: 0, goal: 18 }
  Object.assign(c, {
    mayor: 0,
    history: [{ winner: 0, pledge: p }],
    treasury: 1,
    nextTax: 0,
    law: 0,
  })
  w.people.forEach((a) => {
    a.food = 1
    a.rep = 0
  })
  govern(w, () => 0.99)
  assert.equal(c.treasury, 0)
  assert.equal(p.paid, 1)
  assert.equal(
    w.people.reduce((sum, a) => sum + a.food, 0),
    w.people.length + 1,
  )
  campaign(w, () => 0.5)
  w.t = c.race.ends
  govern(w, () => 0.5)
  assert.match(p.verdict, /Short by 17/)
  assert.equal(w.people[0].rep, -2)
})

test('Legacy balances stay intact while the payment history stays bounded and silent', () => {
  const w = create(),
    c = w.civic,
    p = { goal: 80, paid: 10 }
  Object.assign(c, {
    mayor: 0,
    history: [{ winner: 0, pledge: p }],
    treasury: 1,
    nextTax: 0,
    law: 0,
    due: 1000,
  })
  const count = w.events.length
  for (let n = 0; n < 15; n++) {
    w.t = n * 22
    w.people.forEach((a) => {
      a.food = 1
    })
    c.treasury = 1
    govern(w, () => 0.99)
  }
  assert.equal(p.paid, 25)
  assert.equal(p.payments.length, 12)
  assert.equal(p.payments[0].t, 66)
  assert.equal(w.events.length, count)
})
