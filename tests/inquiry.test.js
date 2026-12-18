import test from 'node:test'
import assert from 'node:assert/strict'
import { create, tick, random, roles, names } from '../sim.js'
import { installTurn, snapshot, parseTurn, turnPrompt } from '../brain.js'
import { contributors, sourceLine, openInquiry, hearings, deposit, withdraw } from '../inquiry.js'
import { newspaper, evidenceRecords } from '../newspaper.js'
function send(w, cmd, state = snapshot(w)) {
  installTurn(
    w,
    parseTurn('1|' + cmd + ' T2 F|Who paid for my bread?|Check your pockets.', 8),
    state,
  )
}
test('The original two-to-twenty rumor costs seven named contributors 18 actual loaves', () => {
  let w = create()
  const r = random(2)
  while (w.t < 420) tick(w, 0.05, r)
  w = JSON.parse(JSON.stringify(w))
  while (w.t < 540) tick(w, 0.05, r)
  const h = w.civic.history.find((h) => h.pledge?.goal === 18)
  assert.equal(h.pledge.paid, 18)
  assert.deepEqual(
    contributors(h.pledge).map((x) => x[1]),
    [5, 4, 4, 2, 1, 1, 1],
  )
  assert.match(sourceLine(w, h.pledge), /Wren × 5 · Pip × 4/)
  send(w, 'I' + h.term)
  assert.equal(w.civic.hearing.source, 'FreeLLMAPI')
  const state = snapshot(w)
  assert(turnPrompt(state, names, roles).includes('proven skim'))
  assert(!JSON.stringify(state).includes('pockets'))
  assert.throws(() => turnPrompt({ ...state, docket: [['private']] }, names, roles))
  w = JSON.parse(JSON.stringify(w))
  w.civic.history = []
  w.t = w.civic.hearing.ends
  hearings(w)
  const story = newspaper(w).stories.find((s) => s.kind === 'inquiry')
  assert(story)
  assert(evidenceRecords(w, story).some((x) => x.face.includes('Pip × 4')))
  assert(w.civic.inquiries[0].verdict.includes('18 of 18'))
})
test('Tax, opening stock, river cargo and missing legacy deposits use one bounded queue', () => {
  const w = create(),
    c = w.civic
  deposit(c, 0)
  deposit(c, -2, 2)
  assert.deepEqual(withdraw(c, 6), [-3, -3, -3, -3, 0, -2])
  assert.equal(c.treasury, 1)
  delete c.loaves
  deposit(c, 4, 15)
  assert.equal(c.loaves.length, 12)
  assert.deepEqual(withdraw(c, 2), [-1, 4])
  assert.equal(sourceLine(w, { paid: 6, sources: { 0: 1 } }), 'Unattributed × 5 · Pip × 1')
})
test('A donor alone proves no bribery even if the model demands censure', () => {
  const w = create(),
    c = w.civic
  c.term = 2
  c.mayor = 0
  c.history = [
    {
      term: 2,
      winner: 0,
      guest: { i: 16, name: 'Moss Morel', port: 1, funds: 3, returning: true },
    },
  ]
  const before = snapshot(w)
  send(w, 'I2')
  send(w, 'W2', before)
  assert.deepEqual(c.hearing.stances, {})
  send(w, 'W2')
  assert.equal(c.hearing.stances[1], 'W')
  w.t = 55
  c.lastSpeech = 54
  hearings(w)
  assert.equal(c.scandal, 0)
  assert(!w.events[0].quote)
  assert.match(c.inquiries[0].verdict, /No proof of bribery/)
  w.t = 200
  assert(!openInquiry(w, 2))
})
test('An evidenced diversion draws sanctions once. A defense changes the motion but cannot erase facts', () => {
  for (const kind of ['C', 'W']) {
    const w = create(),
      c = w.civic
    c.term = 2
    c.mayor = 0
    c.history = [{ term: 2, winner: 0, skims: 1 }]
    send(w, 'I2')
    send(w, kind + '2')
    w.t = 60
    hearings(w)
    hearings(w)
    assert.equal(c.inquiries.length, 1)
    assert.equal(c.scandal, kind === 'W' ? 2 : 1)
    assert.match(c.inquiries[0].verdict, /diverted 1 public loaf/)
  }
})
test('Merchant ID callers and stale hearing records cannot crash or block later inquiries', () => {
  const w = create(),
    c = w.civic
  c.term = 2
  c.mayor = 0
  c.history = [{ term: 2, winner: 0, skims: 1 }]
  assert.equal(openInquiry(w, 2, 18), undefined)
  const q = openInquiry(w, 2, 1)
  assert.equal(q.caller, 1)
  c.hearing.file.winner = 999
  hearings(w)
  assert.equal(c.hearing, undefined)
  assert.equal(c.inquiries, undefined)
  c.nextReview = 0
  c.recess = 0
  c.history[0].reviewedByTown = false
  assert(openInquiry(w, 2, 1))
})
test('An unfunded winning heir must disclose the losing sibling’s sponsor', () => {
  const w = create(),
    c = w.civic
  c.term = 4
  c.mayor = 16
  c.history = [
    {
      term: 4,
      winner: 16,
      guest: { i: 16, name: 'Moss', funds: 0, port: -1 },
      sibling: { i: 17, name: 'Fig', funds: 3, returning: true, port: 1 },
    },
  ]
  const state = snapshot(w)
  installTurn(w, parseTurn('1|I4 T3 F|Who paid?|Ask the port.\n2|W4 F', 8), state)
  assert.deepEqual(state.docket[0].slice(10), [17, 1, 3])
  assert.match(turnPrompt(state, names, roles), /loser sponsor/)
  assert.equal(c.hearing.file.sibling.funds, 3)
  assert.deepEqual(c.hearing.stances, {})
  send(w, 'W4')
  assert.equal(c.hearing.stances[1], 'W')
  w.t = 55
  hearings(w)
  assert.match(c.inquiries[0].verdict, /No proof of bribery/)
})
test('Retirement during a hearing preserves evidence without docking a retiree again', () => {
  const w = create(),
    c = w.civic
  c.history = [{ term: 1, winner: 2, skims: 1 }]
  openInquiry(w, 1, 0)
  w.people[2].retired = true
  const before = w.people[2].rep
  w.t = 55
  hearings(w)
  assert.equal(c.inquiries[0].sanction, 'Finding on record')
  assert.equal(w.people[2].rep, before)
})
