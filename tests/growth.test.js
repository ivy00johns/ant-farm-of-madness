import test from 'node:test'
import assert from 'node:assert/strict'
import { create, random, tick, grow, ballot, names, roles } from '../sim.js'
import { episode } from '../replay.js'
import { snapshot, turnPrompt } from '../brain.js'

test('Town votes, arrivals and trials survive reload and fit AI turns', () => {
  let w = create(),
    r = random(3)
  grow(w).back = 'Skyport'
  const options = ballot(w)
  assert.equal(options.find((l) => l.kind === 'Skyport').bonus, 3)
  assert.equal(new Set(options.flatMap((l) => l.voters)).size, w.people.length)
  for (let i = 0; i < 18000; i++) {
    tick(w, 0.05, r)
    if (i === 6000) w = JSON.parse(JSON.stringify(w))
    if (i % 500 === 0) turnPrompt(snapshot(w), names, roles)
  }
  assert.equal(w.sites.length, 12)
  assert.equal(w.people.length, 16)
  assert.ok(w.boom.trials.length)
  assert.equal(ballot(w).length, 0)
  assert.ok(episode(w))
})
test('Recap requires matching film and preserves the original allegation after eviction', () => {
  const w = create()
  assert.equal(episode(w), null)
  w.civic.history = [
    {
      term: 4,
      winner: 0,
      loser: 1,
      pledge: {
        originFacts: {
          target: 0,
          actual: 2,
          alleged: 20,
          source: 1,
          age: 3,
          rivals: [0, 1],
        },
        goal: 18,
        paid: 4,
        name: 'Bakers',
      },
    },
  ]
  const clips = Array.from({ length: 6 }, (_, i) => ({
    event: { type: 'vote', term: i + 5, i: 0 },
  }))
  const recap = episode(JSON.parse(JSON.stringify(w)), clips)
  assert.match(recap.title, /18 missing/)
  assert.match(recap.story.join(' '), /4 of 18/)
  assert.equal(recap.clip, undefined)
  clips[0].event.term = 4
  assert.equal(episode(w, clips).clip, clips[0])
})
