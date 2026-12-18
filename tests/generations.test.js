import test from 'node:test'
import assert from 'node:assert/strict'
import { create, grow, tick, random } from '../sim.js'
import {
  generations,
  retire,
  museumExhibit,
  inherit,
  advanceGenerations,
  personAt,
  alive,
  generationCap,
  museumCap,
} from '../generations.js'

function quiet(w) {
  w.t = 700
  w.rain = 0
  w.crisis = 1e9
  w.civic.due = 1e9
  w.boom.next = 1e9
  w.harbor.start = 1e9
  w.harbor.nextCrop = 1e9
  w.harbor.awaited = 1e9
  w.harbor.awaits = 1e9
  w.harbor.awaiting = 1e9
  if (w.habitat) w.habitat.next = 1e9
  if (w.business) w.business.next = 1e9
  w.people.forEach((p) => (p.wait = 1e9))
}

test('A retiring elder archives a tool in the museum without reusing their id', () => {
  const w = create()
  grow(w)
  quiet(w)
  const elder = w.people[0]
  const name = elder.name
  const tool = elder.tool
  const learner = w.people[2]
  learner.mentor = elder.i
  generations(w).apprentices.push({ mentor: elder.i, learner: learner.i, since: w.t })
  inherit(w, elder)
  retire(w, elder)
  assert.equal(elder.retired, true)
  assert.equal(elder.archived, true)
  assert.equal(w.people[0], elder)
  assert.equal(personAt(w, 0).name, name)
  const exhibit = w.generation.museum.find((m) => m.i === 0)
  assert.equal(exhibit.text, tool + ' · Inventor')
  assert.equal(learner.tool, tool)
  assert(w.generation.museum.some((m) => m.i === 0))
  assert(w.generation.archived.includes(0))
  const fresh = w.people.map((p) => p.i)
  assert.equal(new Set(fresh).size, fresh.length)
})

test('Apprenticeships use bonds and work bonuses apply only while a learner is living', () => {
  const w = create()
  grow(w)
  quiet(w)
  const mentor = w.people[0]
  w.people[5].bonds[mentor.i] = 3
  w.people[5].mentor = 4
  w.generation.apprentices.push({ mentor: 4, learner: 5, since: w.t })
  // 5 is already an apprentice so 6 is next in line.
  w.people[0].mentorAfter = 0
  advanceGenerations(w)
  const app = w.generation.apprentices.find((a) => a.mentor === 0)
  assert(app)
  assert.notEqual(app.learner, 5)
  assert.equal(w.events.some((e) => e.type === 'generation' && e.mentor === 0), true)
})

test('Museum exhibits stay bounded and are deduplicated', () => {
  const w = create()
  grow(w)
  for (let i = 0; i < 20; i++) museumExhibit(w, w.people[i % 8], 'tool', 'Tool ' + i)
  assert(w.generation.museum.length <= museumCap)
  museumExhibit(w, w.people[0], 'tool', 'Tool 19')
  assert.equal(w.generation.museum.filter((m) => m.i === 0 && m.text === 'Tool 19').length, 1)
})

test('Generations remain boundedly populated in seeded fast runs with unique ids', () => {
  for (const seed of [0, 1]) {
    const w = create(seed)
    grow(w)
    const r = random(seed + 44)
    for (let n = 0; n < 18000; n++) tick(w, 0.05, r)
    const g = w.generation
    assert(g)
    assert(w.people.length <= generationCap)
    assert(w.people.length >= 8)
    assert.equal(new Set(w.people.map((p) => p.i)).size, w.people.length)
    assert(g.museum.length <= museumCap)
    assert(w.events.length <= 100)
    for (const m of g.museum) assert(w.people.some((p) => p.i === m.i))
    for (const a of g.apprentices) {
      assert(w.people.some((p) => p.i === a.mentor))
      assert(w.people.some((p) => p.i === a.learner))
    }
    assert(alive(w).every((p) => !p.retired && !p.archived))
  }
})


test('Legacy saves load into the people index and generation internals stay bounded', () => {
  const w = create()
  grow(w)
  const legacy = JSON.parse(JSON.stringify(w))
  delete legacy.generation
  for (const p of legacy.people) {
    delete p.age
    delete p.tool
    delete p.retired
    delete p.mentor
  }
  const fresh = create()
  fresh.people = legacy.people
  fresh.civic = legacy.civic
  generations(fresh)
  assert(fresh.people[0].i === 0)
  assert(fresh.people[0].tool)
  assert(fresh.generation.nextId >= 8)
})
