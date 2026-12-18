import { test } from 'node:test'
import assert from 'node:assert/strict'
import { create } from '../sim.js'
import { govern, campaign } from '../society.js'
import { installTurn, parseTurn, snapshot } from '../brain.js'
function setup() {
  const w = create()
  Object.assign(w.civic, {
    mayor: 0,
    term: 3,
    due: 100,
    nextTax: 90,
    law: 0,
    allies: [[0, 2]],
    history: [
      {
        term: 3,
        winner: 0,
        loser: 1,
        ballots: [0, 1, 0, 0, 0, 1, 0, 1],
        pledge: { goal: 18, paid: 4 },
      },
    ],
    factions: [
      { leader: 0, name: 'Crust', members: [0, 2, 3] },
      { leader: 1, name: 'Toast', members: [1, 4] },
    ],
    ticket: { until: 6, pending: false },
  })
  return w
}
const rows = (n) =>
  parseTurn(
    Array.from(
      { length: 8 },
      (_, i) =>
        i +
        '|P' +
        (i > 0 && i <= n ? 1 : 0) +
        ' T' +
        (i ? 0 : 1) +
        ' F|Where is lunch?|Check your pockets.',
    ).join('\n'),
    8,
  )
test('A majority defects over bread, saves mid-coup and forces an open election', () => {
  let w = setup()
  installTurn(w, rows(5), snapshot(w))
  assert.deepEqual(w.civic.plot.insider, [2, 3, 4])
  assert.deepEqual(w.civic.factions[0].members, [0, 6, 7])
  assert.equal(w.civic.lastSpeech, 0)
  w = JSON.parse(JSON.stringify(w))
  w.t = 15
  govern(w)
  const c = w.civic
  assert.equal(c.mayor, null)
  assert.equal(c.history[0].pledge.closed, true)
  assert.equal(c.allies.length, 0)
  assert.equal(c.mutiny.newLeader, 6)
  assert.equal(c.mutiny.passed, true)
  w.t = 24
  govern(w, () => 0.4)
  assert.equal(c.race.ids[0], 1)
  assert(!c.race.ids.includes(0))
})
test('Tie, payment, stale mandate and snap ballot cannot force dismissal', () => {
  for (const why of ['tie', 'paid', 'late', 'snap']) {
    const w = setup(),
      c = w.civic,
      state = snapshot(w)
    if (why === 'late') c.term++
    installTurn(w, rows(why === 'tie' ? 4 : 6), state)
    if (why === 'paid') c.history[0].pledge.paid = 18
    if (why === 'snap') campaign(w, () => 0.3)
    w.t = 14
    if (why === 'snap') w.t = 13
    govern(w)
    assert.equal(c.mayor, 0)
    assert(!c.plot)
    assert(!c.mutiny?.passed)
  }
})
test('Insurgent replaces faction chief without pocketing the mayoralty', () => {
  const w = setup()
  const plans = rows(6).map((p) => ({ ...p, back: p.back ? 2 : 0 }))
  installTurn(w, plans, snapshot(w))
  w.t = 15
  govern(w)
  assert.equal(w.civic.factions[0].leader, 2)
  assert.equal(w.civic.mayor, null)
})
