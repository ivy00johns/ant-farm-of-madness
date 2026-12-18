import test from 'node:test'
import assert from 'node:assert/strict'
import { create, grow, random, tick, names, roles } from '../sim.js'
import { advanceCommerce, distribute } from '../commerce.js'
import { lease, shift, decide, advancePier, berth } from '../franchise.js'
import { snapshot, installTurn, parseTurn, turnPrompt } from '../brain.js'
function fixture() {
  const w = create()
  grow(w)
  const s = { route: 0, owner: 1, level: 1, sold: 0, stock: 3, price: 2, till: 0 }
  w.frontier.shops.push(s)
  w.people[0].coins = 10
  w.people[2].coins = 1
  advanceCommerce(w)
  w.harbor.sales = 2
  assert(lease(w, 0))
  return w
}
test('Poaching vacates the charter, boards a real worker and pays the shift exactly once across reload', () => {
  let w = fixture()
  const run = () => w.harbor.pier
  const p = w.people[2],
    money = p.coins
  assert.equal(w.commerce.routes[0].worker, 2)
  const s = shift(w)
  assert(decide(w, s, 0, 0))
  assert(!decide(w, s, 0, 0))
  assert.equal(distribute(w, w.frontier.shops[0], 3), 3)
  assert.equal(p.coins, money)
  const r = random(7)
  for (let n = 0; n < 1100 && run().phase === 1; n++) tick(w, 0.05, r)
  assert.equal(run().phase, 2)
  assert.equal(run().worker, 2)
  assert.notEqual(w.commerce.routes[0].worker, 2)
  assert(!w.frontier.trip?.crew.includes(2))
  for (let i = 0; i < 32; i++) tick(w, 0.05, r)
  assert(Math.abs(p.x - berth(w.seed).x) < 0.6)
  w = JSON.parse(JSON.stringify(w))
  grow(w)
  const t = shift(w)
  const balance = w.people[2].coins
  assert(decide(w, t, 0, 0))
  assert(!decide(w, t, 0, 0))
  assert.equal(w.people[2].coins, balance + 1)
  assert.equal(run().wages, 1)
})
import { challengeRating } from '../franchise.js'
import { newspaper, evidenceRecords } from '../newspaper.js'
import { advanceBusinesses } from '../business.js'
import { retire } from '../generations.js'
function ai(w, k, s = snapshot(w)) {
  const id = s.pier[2]
  installTurn(
    w,
    parseTurn(
      id + '|Z' + k + ' T' + (id === 0 ? 1 : 0) + ' B|Is that my pension?|No, that is a crouton.',
      8,
    ),
    s,
  )
}
function joined() {
  const w = fixture()
  ai(w, 0)
  const r = random(7)
  for (let n = 0; n < 1100 && w.harbor.pier.phase === 1; n++) tick(w, 0.05, r)
  assert.equal(w.harbor.pier.phase, 2)
  return w
}
test('AI poaches, withholds, strikes, appoints and self-certifies. The customer can win an appeal once', () => {
  const w = joined(),
    f = w.harbor.pier,
    p = w.people[2],
    balance = p.coins
  assert.equal(f.source, 'FreeLLMAPI')
  const old = snapshot(w)
  assert.match(turnPrompt(old, names, roles), /withhold/)
  assert.throws(() => turnPrompt({ ...old, pier: ['my private whisper'] }, names, roles))
  ai(w, 1)
  ai(w, 0, old)
  assert.equal(f.phase, 3)
  ai(w, 0)
  assert(f.strike)
  assert(!w.events[0].quote)
  w.t += 18
  advancePier(w)
  assert.equal(f.sales, 0)
  w.civic.mayor = 4
  const before = w.civic.scandal
  ai(w, 1)
  assert.equal(f.inspector, f.owner)
  ai(w, 1)
  assert.equal(f.audit.inspector, 0)
  assert.equal(f.audit.appointed, 4)
  assert.equal(p.coins, balance + 1)
  assert.equal(f.wages, 1)
  assert.equal(w.civic.scandal, before + 1)
  assert(f.premium)
  const story = newspaper(w).stories.find((s) => s.kind === 'franchise')
  assert(evidenceRecords(w, story).some((x) => x.face.includes('also the owner')))
  w.t = f.due
  advancePier(w)
  const free = shift(w)[13]
  assert(free >= 0)
  assert(decide(w, shift(w), 0, 3))
  const r = random(11)
  for (let i = 0; i < 1100 && f.phase === 1; i++) tick(w, 0.05, r)
  assert.equal(f.phase, 2)
  const buyer = w.people.find((p) => p.i !== f.owner && p.i !== f.worker && !p.away)
  for (const a of w.people) {
    a.food = 5
    a.coins = 8
  }
  buyer.food = 0
  w.t += 5
  advancePier(w)
  assert.equal(buyer.coins, 4)
  assert(challengeRating(w))
  assert(!challengeRating(w))
  assert(!f.premium)
  assert.equal(buyer.coins, 5)
})
test('Independent inspection refuses self-certification, duplicate plans and cross-employer pay', () => {
  const w = joined(),
    f = w.harbor.pier,
    p = w.people[f.worker]
  const money = p.coins
  w.business.next = 1e7
  const venue = {
    owner: 1,
    crew: [1, p.i],
    kind: 'Repair shop',
    opened: -99,
    state: 'open',
    stock: 2,
    price: 1,
  }
  w.business.venues = [venue]
  advanceBusinesses(w)
  assert.equal(venue.lastRun, undefined)
  assert.equal(p.coins, money)
  retire(w, p)
  assert(!p.retired)
  ai(w, 0)
  ai(w, 0)
  assert(!decide(w, shift(w), f.inspector, 1))
  ai(w, 0)
  assert(!f.audit.self)
  assert.equal(f.wages, 1)
  assert.equal(p.coins, money + 1)
  assert(!challengeRating(w))
})
test('Changed hiring pool invalidates the offer. No money or job changes on stale signatures', () => {
  const w = fixture(),
    f = w.harbor.pier
  const s = snapshot(w)
  w.frontier.trip = { crew: [2, 3], route: 0 }
  ai(w, 0, s)
  assert.equal(f.phase, 0)
  assert.equal(f.till, 1)
  assert.equal(w.commerce.routes[0].worker, 2)
  assert(!decide(w, s.pier, 1, 0))
  assert(!lease(w, 1))
})
test('The model can write one public exchange about a walkout without a duplicate agenda or another speech slot', () => {
  const w = joined()
  ai(w, 1)
  w.civic.lastSpeech = w.t - 12
  const lines = '2|Z0 T0 F|Pay up, crumb baron.|Your check is in the toaster.'
  installTurn(w, parseTurn(lines, 8), snapshot(w))
  assert.equal(w.events[0].generated, true)
  assert.equal(w.events[0].quote.text, 'Pay up, crumb baron.')
  assert(!w.people[2].agenda.some((move) => move.lines))
  assert.equal(w.civic.lastSpeech, w.t)
  const pressure = w.harbor.pier.strikes
  ai(w, 1)
  ai(w, 1)
  assert.equal(w.harbor.pier.strikes, pressure)
  assert.equal(w.events[0].quote, undefined)
  assert.equal(w.civic.recent.filter((s) => s === 'Pay up, crumb baron.').length, 1)
})
import { recorder } from '../replay.js'
test('Director matches hiring, strike and approval from a single shift after a reload. No dialogue travels with the cut', () => {
  let w = joined(),
    film = recorder(w)
  const step = () => {
    for (let i = 0; i < 9; i++) {
      w.t += 0.5
      advancePier(w)
      film.record()
    }
  }
  w.events[0].msg = 'PRIVATE-TRANSCRIPT'
  step()
  ai(w, 1)
  ai(w, 0)
  step()
  w = JSON.parse(JSON.stringify(w))
  grow(w)
  film = recorder(w)
  ai(w, 1)
  ai(w, 1)
  step()
  const cut = w.harbor.cuts[0]
  assert.equal(cut.id, 'shift-1')
  assert(cut.poached)
  assert.equal(cut.rescue, 2)
  assert(cut.scenes[1].frames.every((x) => x.harbor.pier.strike))
  assert(cut.scenes[2].frames.every((x) => x.harbor.pier.premium))
  assert(!JSON.stringify(cut).includes('PRIVATE-TRANSCRIPT'))
  assert.equal(w.harbor.cuts.length, 1)
})
