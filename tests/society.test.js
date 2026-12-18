import { test } from 'node:test'
import assert from 'node:assert/strict'
import { create, random, tick, add } from '../sim.js'
import {
  campaign,
  govern,
  exchange,
  allied,
  audit,
  initSociety,
} from '../society.js'
import { recorder, sample, duration, shot } from '../replay.js'

test('Older saves retain their clock and relationships when politics starts', () => {
  const w = create()
  delete w.civic
  w.t = 420
  delete w.people[0].rep
  initSociety(w)
  assert.equal(w.civic.due, 452)
  assert.equal(w.people[0].rep, 0)
  assert.equal(w.people[0].bonds[2], 1)
})
test('A pact changes who gets public funds, theft dissolves it and voters oust the mayor', () => {
  const w = create(),
    [mayor, friend] = w.people
  friend.bonds[0] = 1
  exchange(w, mayor, friend, false)
  assert(allied(w, mayor, friend))
  Object.assign(w.civic, { mayor: 0, law: 1, nextTax: 0 })
  w.people.forEach((p) => (p.food = 2))
  govern(w, () => 0.99)
  assert.equal(friend.food, 3)
  assert.equal(w.civic.scandal, 1)
  exchange(w, mayor, friend, true)
  assert(!allied(w, mayor, friend))
  assert.equal(friend.bonds[0], -3)
  assert.equal(w.civic.mayor, null)
  assert.equal(w.events[0].type, 'recall')
})
test('Every villager gets one ballot and endorsement swings a close election', () => {
  function election(endorse) {
    const w = create(),
      c = w.civic
    campaign(w, () => 0)
    const [first, second] = c.race.ids
    c.race.endorse = endorse ? second : null
    w.t = c.race.ends
    w.people.forEach((p) => {
      p.bonds = {}
      p.food = 3
    })
    govern(w, () => 0.2)
    assert.equal(c.result.ballots.length, w.people.length)
    assert(c.result.ballots.every((v) => v === first || v === second))
    return c.mayor
  }
  assert.notEqual(election(true), election(false))
})
test('Recorded scenes interpolate and scrub without mutating a live village', () => {
  const w = create(),
    r = random(18)
  let saved = []
  const rec = recorder(w, (clips) => (saved = structuredClone(clips)))
  for (let i = 0; i < 1800; i++) {
    tick(w, 0.05, r)
    rec.record()
  }
  let clip = saved.find((c) => c.event.type === 'vote')
  assert(clip)
  assert(duration(clip) > 7 && duration(clip) < 9)
  const snapshot = structuredClone(clip)
  add(w, 1, 1)
  const before = JSON.stringify(w)
  for (let f of [0.5, 1, 0, 0.22, 0.16]) {
    const frame = sample(clip, duration(clip) * f)
    assert.equal(frame.people.length, 8)
    assert(Number.isFinite(shot(frame, clip.event, f).zoom))
  }
  assert.deepEqual(snapshot, clip)
  assert.equal(before, JSON.stringify(w))
  assert.equal(sample(clip, 0).mayor, null)
  assert.equal(sample(clip, duration(clip)).mayor, w.civic.mayor)
})
test('Chaos remains bounded and dialogue observes cooldowns and repetition limits', () => {
  const w = create(),
    r = random(5)
  w.style = 2
  const rec = recorder(w)
  let last = w.events[0],
    lines = [],
    ts = -20,
    types = new Set()
  for (let i = 0; i < 12000; i++) {
    tick(w, 0.05, r)
    rec.record()
    if (last === w.events[0]) continue
    for (let e of w.events.slice(0, w.events.indexOf(last)).reverse()) {
      types.add(e.type)
      if (!e.quote) continue
      assert(e.t - ts >= 8)
      assert(!lines.slice(-22).includes(e.quote.text))
      lines.push(e.quote.text)
      ts = e.t
    }
    last = w.events[0]
  }
  assert(lines.length > 10)
  for (let kind of ['pact', 'betrayal', 'vote', 'scandal', 'recall'])
    assert(types.has(kind), kind)
  assert(w.civic.history.length <= 6 && w.civic.records.length <= 24)
  assert(rec.list().length <= 6)
  assert(JSON.stringify(rec.list()).length < 900000)
})
