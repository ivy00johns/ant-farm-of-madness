import { test } from 'node:test'
import assert from 'node:assert/strict'
import { create, random, tick } from '../sim.js'
import { overhear } from '../gossip.js'

test('A listener needs both voices in range and keeps the original evidence', () => {
  const w = create()
  w.t = 10
  w.people.forEach((p, i) => Object.assign(p, { x: 20 + i, z: 0 }))
  const [a, b, c] = w.people
  a.x = 0
  b.x = 1
  c.x = -4
  a.food = 4
  assert.equal(overhear(w, a, b), undefined)
  c.x = -3
  const h = overhear(w, a, b)
  assert.equal(h.source, c.i)
  assert.equal(h.evidence.witness, b.i)
  a.food = 0
  assert.match(h.evidence.heard[0].text, /4 loaves/)
  assert.match(h.text, /40 loaves/)
  w.t = 150
  assert.equal(overhear(w, b, c), undefined)
})
test('Without player input a lie changes hands, survives reload and costs the liar trust', () => {
  let w = create(),
    r = random(2),
    saved = false
  for (let i = 0; i < 3600 && !w.rumors?.[0]?.done; i++) {
    tick(w, 0.05, r)
    if (!saved && w.rumors?.[0]?.chain.length === 1) {
      w = JSON.parse(JSON.stringify(w))
      saved = true
    }
  }
  const h = w.rumors[0]
  assert(saved)
  assert.equal(h.done, 'Caught lying')
  assert.equal(new Set(h.chain.map((link) => link.version)).size, 3)
  const liar = w.people[h.source],
    accuser = w.people[h.caughtBy]
  assert(Math.hypot(liar.x - accuser.x, liar.z - accuser.z) < 1.5)
  assert.equal(accuser.bonds[liar.i], -3)
  assert(
    w.civic.receipts.some((m) => m.kind === 'exposed' && m.actor === liar.i),
  )
  assert.equal(h.confrontation[1].i, liar.i)
})
test('Automatic stories respect pacing and rotate topics and speakers across director settings', () => {
  for (const [style, gap] of [135, 90, 65].entries()) {
    const w = create(),
      r = random(5)
    w.style = style
    let total = 0
    for (let n = 0; n < 12000; n++) {
      tick(w, 0.05, r)
      const [h, prev, older] = w.rumors || []
      if (!h || h.id === total) continue
      total = h.id
      if (prev) {
        assert(prev.done)
        assert(h.t - prev.t >= gap)
        assert.notEqual(h.source, prev.source)
        assert.notEqual(h.evidence.kind, prev.evidence.kind)
        assert.notEqual(h.evidence.kind, older?.evidence.kind)
      }
    }
    assert(total >= 3)
  }
})
