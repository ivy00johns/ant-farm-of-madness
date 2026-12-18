import test from 'node:test'
import assert from 'node:assert/strict'
import { create, grow, tick, random } from '../sim.js'
import { launch, advanceBarge, order, manifest } from '../swindle.js'
import { snapshot, installTurn, parseTurn, turnPrompt } from '../brain.js'
import { recorder } from '../replay.js'
import { newspaper, evidenceRecords } from '../newspaper.js'
import { openInquiry, evidence } from '../inquiry.js'
function town() {
  const w = create()
  grow(w)
  w.harbor.bridge = true
  w.civic.term = 2
  w.civic.mayor = 3
  w.civic.history = [{ term: 2, winner: 3, ballots: [] }]
  assert(launch(w, w.people[0]))
  return w
}
test('One ship, one transfer, one payment. Reload preserves the invoice and automatic cut', () => {
  let w = town(),
    film = recorder(w)
  const before = w.civic.treasury
  const step = () => {
    w.t += 0.5
    advanceBarge(w)
    film.record()
  }
  const [id, , captain, rescue] = manifest(w)
  assert(!launch(w, w.people[2]))
  assert(order(w, id, 0, captain, 1))
  for (let i = 0; i < 12; i++) step()
  w = JSON.parse(JSON.stringify(w))
  film = recorder(w)
  assert(!order(w, id, 0, captain, 1))
  const coins = w.people[rescue].coins
  assert(order(w, id, 1, rescue, 1))
  for (let i = 0; i < 18; i++) step()
  const b = w.harbor.barge
  assert.equal(b.sold + b.stock + b.delivered, 2)
  assert.equal(w.people[rescue].coins, coins - 1)
  assert.equal(w.civic.treasury, before)
  assert.equal(w.harbor.cuts.length, 1)
  assert.equal(w.harbor.cuts[0].scenes.length, 3)
  assert(evidence(w, openInquiry(w, 2).file).some((x) => x[1].includes('sandwich')))
  const story = newspaper(w).stories.find((x) => x.kind === 'swindle')
  assert(evidenceRecords(w, story).length >= 2)
})
test('Tow on either leg deposits the load once and refuses stale AI instructions', () => {
  for (const leg of [0, 1]) {
    const w = town(),
      n = w.civic.treasury
    for (let i = 0; i <= leg; i++) {
      const s = snapshot(w),
        [id, phase, a, b] = s.freight
      const actor = phase ? b : a
      const plans = parseTurn(
        actor +
          '|Y' +
          (i === leg ? 0 : 1) +
          ' T' +
          (phase ? a : b) +
          ' F|Who ordered a tow?|The sandwich.',
        8,
      )
      installTurn(w, plans, s)
      assert.equal(w.harbor.barge.source, 'FreeLLMAPI')
      w.t += 6
      advanceBarge(w)
      installTurn(w, plans, s)
    }
    w.t += 100
    advanceBarge(w)
    assert.equal(w.civic.treasury, n + 2)
    assert(!w.harbor.cuts?.length)
  }
})
test('A stranded hull needs a dockhand. A full pantry cannot erase or duplicate the returned stock', async () => {
  const { salvage } = await import('../swindle.js')
  const { deposit, withdraw } = await import('../inquiry.js')
  const w = town(),
    h = w.harbor,
    b = h.barge
  deposit(w.civic, 1, 12)
  w.t = b.due
  advanceBarge(w)
  assert(order(w, b.id, 1, b.rescue, 1))
  w.people[b.rescue].coins = 0
  w.t = b.due
  advanceBarge(w)
  assert.equal(b.phase, 4)
  w.t += 50
  advanceBarge(w)
  assert.equal(b.stock, 2)
  salvage(w, w.people[3])
  salvage(w, w.people[4])
  assert.equal(b.towedBy, 3)
  w.t = b.due
  advanceBarge(w)
  assert.equal(b.stock, 2)
  for (const left of [1, 0]) {
    withdraw(w.civic, 1)
    w.t += 5
    advanceBarge(w)
    assert.equal(b.stock, left)
    assert.equal(b.stock + b.delivered, 2)
  }
  assert(!h.barge)
})
test('Stall once, reject impostors, sell only the second loaf and keep the private transcript out', () => {
  const w = town(),
    h = w.harbor,
    b = h.barge
  const film = recorder(w)
  assert(!order(w, 1, 0, b.rescue, 1))
  assert(order(w, 1, 0, b.captain, 2))
  assert(!order(w, 1, 0, b.captain, 2))
  const end = b.due
  w.events.unshift({ msg: 'PRIVATE-WHISPER', type: 'chat', i: 1, t: 0, score: 1 })
  const s = snapshot(w)
  assert.match(turnPrompt(s, ['Pip', 'Mochi'], []), /Y1/)
  assert.throws(() => turnPrompt({ ...s, freight: ['PRIVATE-WHISPER'] }, [], []))
  w.civic.lastSpeech = end + 52
  while (w.t < end + 58) {
    w.t += 0.5
    advanceBarge(w)
    film.record()
  }
  assert.equal(b.phase, 2)
  assert.equal(w.events[0].quote, undefined)
  assert(!JSON.stringify(h.cuts).includes('PRIVATE-WHISPER'))
  assert(!JSON.stringify(snapshot(w)).includes('PRIVATE-WHISPER'))
  assert.equal(snapshot(w).sandwich[1], b.captain)
  const buyer = w.people[2]
  buyer.food = 0
  const coins = buyer.coins
  w.t = b.due
  advanceBarge(w)
  advanceBarge(w)
  assert.equal(b.sold, 2)
  assert.equal(b.stock, 0)
  assert.equal(buyer.coins, coins - 1)
  assert.equal(buyer.food, 1)
})
test('Unattended dock shipments produce bounded private highlights across a save', () => {
  let w = create(),
    r = random(7)
  grow(w)
  let film = recorder(w)
  const ids = new Set()
  for (let i = 0; i < 32000 && ids.size < 3; i++) {
    tick(w, 0.05, r)
    if (w.harbor.barge || w.harbor.pier) film.record()
    if (i === 5000) {
      w = JSON.parse(JSON.stringify(w))
      film = recorder(w)
    }
    const h = w.harbor
    if (h.cuts?.length && !h.cuts[0].branch) ids.add(h.cuts[0].id)
    if (h.barge) assert.equal(h.barge.sold + h.barge.delivered + h.barge.stock, 2)
  }
  assert(ids.size >= 2)
  assert.equal(w.harbor.cuts.length, 2)
  for (const cut of w.harbor.cuts.filter((c) => !c.branch)) {
    assert.deepEqual(
      cut.scenes.map((s) => s.frames[0].harbor.barge.phase),
      [0, 1, 2],
    )
    for (const scene of cut.scenes)
      assert(scene.frames.length <= 7 && scene.frames.every((f) => f.harbor.barge.id === cut.id))
  }
})
