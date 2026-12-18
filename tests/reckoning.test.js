import { test } from 'node:test'
import assert from 'node:assert/strict'
import { create, random, tick, collapse, commissionMarket } from '../sim.js'
import { govern, audit } from '../society.js'
import { scene } from '../banter.js'
import { recorder } from '../replay.js'

function fixture(paid) {
  const w = create()
  w.t = 100
  Object.assign(w.civic, {
    mayor: 7,
    term: 1,
    nextTax: 200,
    due: 200,
    allies: [],
    history: [{ winner: 7, loser: 1, pledge: { paid, goal: 18 } }],
    race: { ends: 100, ids: [2, 3], laws: [0, 0] },
  })
  w.people.forEach((p) => {
    p.bonds = {}
    p.rep = 0
    p.food = 3
  })
  return w
}
test('Rival challenges the outgoing mayor once, from actual deliveries, even when neither ran again', () => {
  for (const paid of [4, 18]) {
    const w = fixture(paid)
    govern(w, () => 0.5)
    const e = w.events[0]
    assert.equal(e.reckoning, true)
    assert.equal(e.quote.i, 1)
    assert.equal(e.reply.i, 7)
    assert.match(e.quote.text, paid === 4 ? /other 14/ : /All 18 delivered/)
    assert.equal(scene(w, e), null)
    assert.equal(w.events.filter((e) => e.t === 100 && e.quote).length, 1)
    assert.equal(w.civic.history[1].pledge.hearing[2].text, e.retort.text)
  }
})
test('A deciding rumor keeps the live slot while the pledge hearing stays in the ledger', () => {
  const w = fixture(4)
  w.rumors = [
    {
      id: 1,
      source: 5,
      target: 2,
      believers: [0, 1, 4, 5, 6, 7],
      expires: 150,
      effects: [],
      theme: 'bread',
    },
  ]
  govern(w, () => 0.5)
  assert(w.rumors[0].flip)
  assert.deepEqual(
    w.events.filter((e) => e.t === 100 && e.quote).map((e) => e.beat),
    ['swing'],
  )
  assert(w.civic.history[1].pledge.hearing)
})
test('A recall closes the promise once and honors a busy speech slot', () => {
  const w = fixture(3)
  Object.assign(w.civic, { scandal: 5, lastSpeech: 98 })
  audit(w)
  assert.equal(w.civic.mayor, null)
  assert.equal(w.events[0].quote, undefined)
  assert.match(w.civic.history[0].pledge.hearing[0].text, /other 15/)
  w.t = 109
  govern(w, () => 0.5)
  w.t = w.civic.race.ends
  govern(w, () => 0.5)
  assert(!w.events.some((e) => e.reckoning))
})
test('Ruins require cooling, clearance, physical delivery and labor across all worlds and reloads', () => {
  for (let seed = 0; seed < 3; seed++) {
    let w = create(seed),
      r = random(1)
    for (const s of w.sites.slice(0, 4)) collapse(w, s, true)
    const film = recorder(w)
    while (w.t < 23) tick(w, 0.05, r)
    assert(w.sites.slice(0, 4).every((s) => s.p === 0 && s.rebuild.clear === 0))
    let restored = false
    while (w.t < 420 && w.sites.slice(0, 4).some((s) => !s.restored)) {
      tick(w, 0.05, r)
      for (const s of w.sites.filter((s) => s.rebuild)) {
        const job = s.rebuild
        assert(s.p <= job.loads / job.need)
        if (s.p > 0) assert.equal(job.clear, 12)
      }
      if (!restored && w.people.some((p) => p.action === 'Hauling')) {
        w = JSON.parse(JSON.stringify(w))
        restored = true
      }
    }
    assert(restored)
    assert(w.sites.slice(0, 4).every((s) => s.restored && !s.ruin))
    assert.equal(film.instant().frames[0].sites[0].rebuild.clear, 0)
  }
})
test('Commission is atomic, market serves real stock and stops during a collapse', () => {
  const w = create(),
    r = random(1)
  assert(commissionMarket(w))
  assert(!commissionMarket(w))
  assert.equal(w.civic.treasury, 1)
  const m = w.sites[7]
  assert.equal(m.stock, 3)
  while (w.t < 300 && !m.served) tick(w, 0.05, r)
  assert(m.served > 0)
  const served = m.served
  collapse(w, m, true)
  for (let n = 0; n < 400; n++) tick(w, 0.05, r)
  assert.equal(m.served, served)
  assert.equal(m.p, 0)
})
