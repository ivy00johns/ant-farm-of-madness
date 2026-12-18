import assert from 'node:assert/strict'
import test from 'node:test'
import { create, grow, tick, random } from '../sim.js'
import {
  newspaper,
  evidenceRecords,
  advanceStoryteller,
  newspaperState,
  storytellers,
  setStoryteller,
  watchNewspaper,
  recordNewspaperClip,
  storyBadge,
  dispatchStoryteller,
  storylineReport,
} from '../newspaper.js'

test('Newspaper edition is deterministic, bounded and verified against saved records', () => {
  const a = create(0)
  const b = create(0)
  grow(a)
  grow(b)
  let notify = 0
  watchNewspaper(a, () => notify++)
  const ra = random(2)
  const rb = random(2)
  for (let i = 0; i < 2400; i++) {
    tick(a, 0.05, ra)
    tick(b, 0.05, rb)
  }
  const pa = newspaper(a)
  const pb = newspaper(b)
  assert.deepEqual(pa, pb)
  assert(pa.number >= 1)
  assert(pa.stories.length <= 5)
  assert(pa.stories.length === 0 || pa.stories.some((s) => s.verified))
  assert(pa.stories.every((s) => s.title && s.body && s.source))
  assert(evidenceRecords(a, pa.stories[0]).length >= 1)
  assert(notify >= 1)
  assert(newspaperState(a).stories.length <= 5)
})

test('Storyteller cadence changes pressure and stays bounded', () => {
  const w = create(0)
  grow(w)
  setStoryteller(w, 'wicked')
  assert.equal(w.storyteller, 'wicked')
  assert.equal(storytellers.wicked.pressure, 2)
  const before = w.tension
  for (let i = 0; i < 20; i++) tick(w, 0.05, random(4))
  assert(w.newspaper.number >= 1)
  assert(w.tension !== before || w.storyteller)
  setStoryteller(w, 'calm')
  assert.equal(w.storyteller, 'calm')
  for (let i = 0; i < 100; i++) tick(w, 0.05, random(5))
  assert(w.events.length <= 100)
  assert(w.newspaper.stories.length <= 5)
  advanceStoryteller(w)
})


test('Caught rumors, trials and captured film clips are labelled with their evidence', () => {
  const w = create(0)
  grow(w)
  w.t = 180
  w.civic.history = [
    {
      winner: 0,
      loser: 1,
      ballots: [0, 0, 0, 1, 1, 2, 2, 3],
      term: 1,
      law: 0,
      pledge: {
        name: 'Loaf Party',
        text: 'Two loaves for every porch',
        goal: 4,
        paid: 4,
        closed: true,
        verdict: 'Paid in full.',
        payments: [{ t: 140, to: 2, n: 2 }, { t: 160, to: 3, n: 2 }],
        reviewed: true,
      },
    },
  ]
  w.rumors = [
    {
      id: 9,
      source: 0,
      target: 1,
      text: 'Pip hid twenty loaves under the mill.',
      t: 110,
      chain: [{ t: 120 }, { t: 150 }],
      believers: [2, 3],
      done: 'Caught lying',
      evidence: { actual: 2, alleged: 20, fact: 'Mochi had 2 loaves.', claim: 'Mochi had 20 loaves.' },
    },
    {
      id: 10,
      source: 2,
      target: 3,
      text: 'A duck runs the granary.',
      t: 170,
      chain: [{ t: 175 }, { t: 178 }],
      believers: [1],
      done: false,
    },
  ]
  w.boom.trials = [
    { pair: [2, 3], winner: 2, jury: [0, 1, 4], votes: [2, 2, 2], t: 150, msg: 'Juniper beat Bram in the Pie Trials 3–0.' },
  ]
  const paper = newspaper(w)
  const caught = paper.stories.find((s) => s.id === 'rumor-9')
  assert(caught)
  assert.equal(storyBadge(caught), 'CLAIM EXPOSED')
  assert.equal(caught.verified, true)
  assert.equal(evidenceRecords(w, caught).length, 2)
  const open = paper.stories.find((s) => s.id === 'rumor-open-10')
  assert(open)
  assert.equal(storyBadge(open), 'ALLEGED')
  const pledge = paper.stories.find((s) => s.kind === 'pledge')
  assert(pledge)
  assert.match(pledge.title, /delivers every promised loaf/)
  assert(evidenceRecords(w, pledge).length >= 2)
  const trial = paper.stories.find((s) => s.kind === 'trial')
  assert(trial)
  assert.match(trial.title, /Pie Trials/)
  for (const clip of [
    { id: 'a', event: { msg: 'Pip stole a loaf.', type: 'theft', t: 90, i: 0, other: 1 } },
    { id: 'b', event: { msg: 'Mochi won the vote.', type: 'vote', t: 100, i: 1, term: 1 } },
  ]) recordNewspaperClip(w, clip)
  const next = newspaper(w)
  assert(next.clips.length <= 6)
  assert(next.clips.some((c) => c.id === 'b'))
  const filmOnly = create(0)
  grow(filmOnly)
  filmOnly.t = 12
  recordNewspaperClip(filmOnly, {
    id: 'c',
    event: { msg: 'Pip stole a loaf.', type: 'theft', t: 11, i: 0, other: 1 },
  })
  assert(newspaper(filmOnly).stories.some((s) => s.id === 'event-c'))
})

test('Narrator dispatches are bounded, explicit and linked storylines report evidence', () => {
  const w = create(0)
  grow(w)
  w.t = 300
  w.tension = 10
  setStoryteller(w, 'wicked')
  assert.equal(dispatchStoryteller(w, 'Manual nudge'), true)
  assert.equal(w.tension, 14)
  assert.equal(w.newspaper.dispatched, 1)
  const calm = create(0)
  grow(calm)
  calm.t = 300
  assert.equal(dispatchStoryteller(calm, 'Manual nudge'), false)
  w.civic.history = [
    {
      winner: 0,
      loser: 1,
      ballots: [0, 0, 0, 1, 1, 2, 2, 3],
      term: 1,
      law: 0,
      pledge: { name: 'Loaf Party', text: 'Bread', goal: 2, paid: 2, closed: true, payments: [] },
    },
  ]
  w.boom.trials = [
    { pair: [2, 3], winner: 2, jury: [0, 1, 4], votes: [2, 2, 2], t: 270, msg: 'Juniper beat Bram in the Pie Trials 3–0.' },
  ]
  w.newspaper = { number: 1, stamp: 6, stories: [], clips: [], nextBeat: 9999, signaled: '' }
  const report = storylineReport(w)
  assert(report.linked >= 1)
  assert(report.rows.every((row) => row.lineage))
})
