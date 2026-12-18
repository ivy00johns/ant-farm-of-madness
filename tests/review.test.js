import test from 'node:test'
import assert from 'node:assert/strict'
import { create, grow, random, tick, add, names, roles } from '../sim.js'
import { retire, alive, startApprenticeship } from '../generations.js'
import { campaign, govern } from '../society.js'
import { advanceBusinesses } from '../business.js'
import { snapshot, turnPrompt, installTurn, nextMove } from '../brain.js'
import {
  newspaper,
  clipForStory,
  evidenceRecords,
  dispatchStoryteller,
  setStoryteller,
  storyBadge,
} from '../newspaper.js'

test('Archived voters keep their slot without a vote, candidacy or AI plan', () => {
  const w = create()
  grow(w)
  retire(w, w.people[0])
  const r = random(1)
  campaign(w, r)
  assert(!w.civic.race.ids.includes(0))
  w.t = w.civic.race.ends
  govern(w, r)
  const result = w.civic.history[0]
  assert.equal(result.ballots[0], null)
  assert.equal(result.ballots.filter(Number.isInteger).length, 7)
  assert.equal(result.t, w.t)
  assert.match(newspaper(w).stories.find((s) => s.id === 'vote-1').body, /7 ballots/)
  const state = snapshot(w)
  assert.doesNotThrow(() => turnPrompt(state, names, roles))
  installTurn(
    w,
    [
      { i: 0, steps: [] },
      { i: 1, steps: [{ action: 'Talking', target: 0 }] },
    ],
    state,
  )
  assert.equal(w.people[0].agenda, undefined)
  assert.equal(nextMove(w, w.people[1]), undefined)
})
test('Older crews and stranded explorers are repaired without changing historical IDs', () => {
  const w = create()
  grow(w)
  w.business.venues = ['Bakery barge', 'Repair shop', 'Moonfruit café'].map((kind) => ({
    kind,
    owner: 0,
    crew: [0, 1],
  }))
  w.people[3].away = true
  w.people[3].action = 'Exploring'
  const restored = structuredClone(w)
  grow(restored)
  assert(!restored.people[3].away)
  const crews = () => restored.business.venues.flatMap((v) => v.crew)
  assert.equal(new Set(crews()).size, 6)
  retire(restored, restored.people[0])
  assert(!crews().includes(0))
  assert.equal(new Set(crews()).size, 6)
  assert.equal(restored.people[0].name, w.people[0].name)
  restored.frontier.trip = { crew: [2, 3], left: 5 }
  restored.people[2].away = restored.people[3].away = true
  retire(restored, restored.people[2])
  assert(!restored.people[2].retired)
  assert.deepEqual(restored.frontier.trip.crew, [2, 3])
})
test('Mentor zero has a real apprentice and the slot releases on retirement', () => {
  const w = create()
  const learner = startApprenticeship(w, w.people[0])
  assert.equal(learner.mentor, 0)
  assert.notEqual(startApprenticeship(w, w.people[3]), learner)
  retire(w, w.people[0])
  assert.equal(learner.mentor, null)
  assert(!w.generation.apprentices.some((a) => a.mentor === 0))
})
test('A fire stops trade, a poor customer cannot underpay and sales are booked once', () => {
  const w = create()
  grow(w)
  w.t = 80
  w.business.next = 1e6
  const v = {
    kind: 'Bakery barge',
    owner: 0,
    crew: [0, 1],
    state: 'open',
    stock: 2,
    till: 0,
    level: 1,
    opened: 0,
    sold: 0,
  }
  w.business.venues = [v]
  for (const p of w.people) {
    p.coins = 1
    p.food = 0
  }
  const customer = w.people[2]
  customer.x = 0
  customer.z = -1
  advanceBusinesses(w)
  assert.equal(v.sold, 0)
  w.sites[1].fire = 3
  w.t += 20
  customer.coins = 5
  advanceBusinesses(w)
  assert.equal(v.sold, 0)
  const sum = () => w.people.reduce((sum, p) => sum + p.coins, 0) + v.till
  const total = sum()
  w.sites[1].fire = 0
  w.t += 20
  advanceBusinesses(w)
  assert.equal(v.sold, 1)
  assert.equal(sum(), total)
})
test('Gazette refuses unrelated or expired evidence, even with identical headlines', () => {
  const w = create()
  const old = { kind: 'vote', id: 'vote-1', eventHint: { type: 'vote', term: 1, i: 2 } }
  w.civic.history = [{ winner: 2, loser: 3, term: 5, ballots: [2, 2, 3] }]
  assert(!evidenceRecords(w, old).some((e) => e.label === 'Ballots'))
  const clip = { event: { type: 'vote', term: 5, i: 2, msg: 'Same words', t: 40 } }
  assert(!clipForStory(old, [clip]))
  assert(!clipForStory({ eventHint: { type: 'vote', msg: 'Same words', t: 41 } }, [clip]))
  assert.equal(clipForStory({ eventHint: { type: 'vote', term: 5, i: 2 } }, [clip]), clip)
  w.newspaper = { clips: [{ id: 'x', event: { type: 'chat', msg: 'An opinion', t: 40 } }] }
  assert.equal(storyBadge(newspaper(w).stories.find((s) => s.id === 'event-x')), 'ALLEGED')
})
test('Reload keeps narrator cadence and nudging cannot lower high tension', () => {
  const w = create()
  setStoryteller(w, 'wicked')
  const due = w.newspaper.nextBeat
  w.t = 50
  w.tension = 86
  setStoryteller(w, 'wicked')
  assert.equal(w.newspaper.nextBeat, due)
  assert.equal(dispatchStoryteller(w, 'Manual'), false)
  assert.equal(w.tension, 86)
})
test('Mature villages retain a working population and distinct crews after reload', () => {
  const w = create()
  grow(w)
  while (w.people.length < 16) add(w, 0, 0)
  const r = random(4)
  for (let i = 0; i < 300; i++) {
    w.t += 50
    w.crisis = w.civic.due = w.harbor.start = w.boom.next = 1e8
    w.sites.forEach((s) => (s.fire = 0))
    w.frontier.due = 1e8
    tick(w, 0.05, r)
  }
  assert(alive(w).length >= 8)
  assert(w.generation.archived.length > 0)
  const copy = structuredClone(w)
  grow(copy)
  const crews = copy.business.venues.flatMap((v) => v.crew)
  assert.equal(new Set(crews).size, crews.length)
})

test('A depleted full legacy roster recalls the same residents once and preserves history', () => {
  const w = create()
  grow(w)
  while (w.people.length < 16) add(w, 0, 0)
  const list = w.people.map((a) => a.name)
  for (const a of w.people) {
    a.archived = true
    a.retired = true
    w.generation.archived.push(a.i)
  }
  w.generation.museum.push({ i: 0, name: list[0], text: 'Original exhibit' })
  const copy = structuredClone(w)
  grow(copy)
  grow(copy)
  assert.equal(alive(copy).length, 6)
  assert.deepEqual(
    copy.people.map((p) => p.name),
    list,
  )
  assert.equal(copy.generation.museum[0].text, 'Original exhibit')
})
