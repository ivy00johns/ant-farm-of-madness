import { test } from 'node:test'
import assert from 'node:assert/strict'
import { create, names } from '../sim.js'
import { initSociety } from '../society.js'
import { remember, scene, script, parseLines, attach } from '../banter.js'

test('The same pair three elections ago beats more recent gossip', () => {
  const w = create(),
    c = w.civic
  for (let term of [1, 2, 3, 4]) {
    c.term = term
    remember(c, { i: 1, other: 3, t: term }, 'ballot')
    remember(c, { i: 1, other: 4, t: term }, 'bread')
  }
  let event = { i: 1, other: 3, term: 5, beat: 'won', msg: 'private rumor' }
  const request = scene(w, event)
  assert.equal(request.past.age, 3)
  assert.equal(request.opponent, 3)
  const { prompt, opening } = script(request, names)
  assert.equal(opening, 'You voted against me three elections ago.')
  assert(!prompt.includes('private rumor'))
  assert.equal(scene(w, { ...event, term: 11 }).past, undefined)
})
test('Old saves can rebuild a defection from the surviving ballots', () => {
  const w = create()
  delete w.civic.receipts
  w.civic.history = [{ defector: 0, loser: 2, term: 1 }]
  initSociety(w)
  const request = scene(w, { beat: 'bread', term: 4, i: 0, other: 2 })
  assert.equal(request.past.kind, 'ballot')
  assert.equal(request.past.age, 3)
})
test('Dialogue preserves direction and excludes free text and impossible ages', () => {
  const data = {
    actor: 3,
    opponent: 1,
    other: 1,
    beat: 'bread',
    past: { kind: 'bread', actor: 1, victim: 3, age: 3 },
  }
  assert.equal(
    script(data, names).opening,
    'I stole bread from you three elections ago.',
  )
  assert.throws(() => script({ ...data, beat: 'private rumor' }, names))
  assert.throws(() =>
    script({ ...data, past: { ...data.past, age: 7 } }, names),
  )
  assert.throws(() => script({ ...data, actor: '1' }, names))
})
test('Malformed and duplicate lines leave the original joke intact', () => {
  const w = create(),
    event = {
      i: 1,
      other: 3,
      term: 1,
      beat: 'bread',
      quote: { i: 3, text: 'Original' },
    }
  const req = scene(w, event)
  for (const text of [
    'Just one',
    'same\nsame',
    'one\ntwo\nthree',
    '<bad>\nokay',
  ])
    assert.throws(() => parseLines(text))
  assert.throws(() =>
    parseLines(
      'I voted for you\nNice try',
      'You voted against me three elections ago.',
    ),
  )
  assert(!attach(w.civic, event, req, undefined))
  assert.equal(event.quote.text, 'Original')
  const lines = parseLines(
    'Now you want my sandwich?\nOnly the crust.',
    'You voted against me three elections ago.',
  )
  assert(attach(w.civic, event, req, lines))
  assert.equal(event.reply.i, 1)
  assert.equal(scene(w, event), null)
  assert(!attach(w.civic, event, req, lines))
})
