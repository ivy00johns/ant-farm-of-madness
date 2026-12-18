import test from 'node:test'
import assert from 'node:assert/strict'
import { create, grow, random, names, roles } from '../sim.js'
import { advanceCommerce } from '../commerce.js'
import { merchantId, heirName, publicName } from '../lineage.js'
import { prospects } from '../nominations.js'
import { campaign, govern, audit } from '../society.js'
import { snapshot, parseTurn, turnPrompt, installTurn } from '../brain.js'
import { newspaper, evidenceRecords } from '../newspaper.js'
import { episode } from '../replay.js'
function city() {
  const w = create()
  grow(w)
  for (let route = 0; route < 3; route++)
    w.frontier.shops.push({
      route,
      owner: route,
      price: 2,
      sold: 0,
      till: 0,
      stock: 2,
      level: 2,
      opened: 0,
    })
  advanceCommerce(w)
  const [h, s] = w.commerce.routes
  // A pre-election save with an exile from before numeric sibling tags.
  const exile = { name: heirName(0, 18, 1), port: 1, stake: 3 }
  Object.assign(h, {
    gen: 18,
    trade: 0,
    head: heirName(0, 18),
    bank: 4,
    line: [{ name: 'Former holder', exile }],
    exile,
  })
  s.wealth = 5
  w.t = 12
  w.civic.lastSpeech = 0
  return w
}
function endorse(w, id, j = '') {
  const text = w.people
    .map((a, k) =>
      k === 0 && !j
        ? '0|P' + id + ' Q F B|Who paid for that hat?|The port. They own the brim.'
        : k +
          '|P' +
          id +
          ' ' +
          j +
          ' T' +
          ((k + 1) % w.people.length) +
          ' F|Do we sell hats?|Only the brims.',
    )
    .join('\n')
  installTurn(w, parseTurn(text, w.people.length), snapshot(w))
}
function winner(w, guest) {
  endorse(w, guest.i)
  campaign(w, random(9))
  assert.equal(w.civic.race.guest.i, guest.i)
  w.t = w.civic.race.ends
  govern(w, random(3))
  assert.equal(w.civic.mayor, guest.i)
  return w.civic.history[0]
}
test('Three-digit AI nomination, gated debate and real port spending survive succession and reload', () => {
  let w = city()
  const [home, guest] = prospects(w)
  assert(guest.i >= 100)
  const state = snapshot(w)
  assert(turnPrompt(state, names, roles).includes(guest.name))
  endorse(w, guest.i)
  campaign(w, random(9))
  assert.equal(w.commerce.routes[1].wealth, 2)
  assert.equal(w.events[0].reply.i, guest.i)
  assert(w.events[0].generated)
  assert.equal(w.civic.lastSpeech, w.t)
  const h = w.commerce.routes[0]
  h.succession = w.t
  advanceCommerce(w)
  assert.notEqual(h.head, home.name)
  w = JSON.parse(JSON.stringify(w))
  grow(w)
  assert.equal(w.civic.race.guest.i, guest.i)
  w.t = w.civic.race.ends
  govern(w, random(3))
  assert.equal(w.civic.mayor, guest.i)
  assert.equal(w.civic.history[0].ballots.length, w.people.length)
  assert(w.civic.history[0].ballots.every((i) => Number.isInteger(i)))
  assert(!prospects(w).some((p) => p.i === guest.i))
  assert(episode(w).story[0].includes(guest.name))
  const story = newspaper(w).stories.find((s) => s.kind === 'vote')
  assert(story.title.includes(guest.name))
  assert(evidenceRecords(w, story).some((x) => x.face.includes('Opal Narrows')))
  const restored = structuredClone(w)
  grow(restored)
  assert.equal(restored.civic.office.i, guest.i)
  assert.equal(publicName(restored, guest.i), guest.name)
  assert.equal(restored.commerce.routes[1].wealth, 2)
})
test('A merchant heir can govern, pay the pantry and face recall without occupying a voter slot', () => {
  const w = city(),
    guest = prospects(w)[0]
  w.civic.lastSpeech = w.t
  const row = winner(w, guest)
  assert(!w.events.find((e) => e.type === 'race').quote)
  assert.equal(w.commerce.routes[0].bank, 2)
  assert(!row.favor)
  w.style = 0
  w.t = w.civic.nextTax
  govern(w, random(4))
  assert(w.civic.lastPayment != null)
  assert(w.people.every((p) => !(guest.i in p.bonds)))
  w.civic.scandal = 3
  audit(w)
  assert.equal(w.civic.mayor, null)
  assert(!w.civic.office)
  assert.equal(publicName(w, row.winner), guest.name)
})
test('A returned mayor can grant a pact once or defy their sponsor and trigger a boycott', () => {
  for (const j of [0, 1]) {
    const w = city(),
      p = prospects(w)[1]
    const row = winner(w, p)
    assert.deepEqual(snapshot(w).favor, [1])
    endorse(w, p.i, 'J' + j)
    assert.equal(row.favor.result, j ? 'Refused' : 'Granted')
    assert(row.favor.ai)
    assert.equal(w.commerce.routes[1].policy, j ? 2 : 1)
    assert.equal(w.civic.scandal, j ? 0 : 1)
    endorse(w, p.i, 'J' + (1 - j))
    assert.equal(row.favor.result, j ? 'Refused' : 'Granted')
    assert.deepEqual(snapshot(w).favor, [])
  }
})
test('Expired nominations, unfunded ports and forged IDs cannot enter the election', () => {
  const w = city(),
    s = snapshot(w)
  const guest = prospects(w)[1]
  w.commerce.routes[1].wealth = 0
  installTurn(
    w,
    parseTurn('0|P' + guest.i + ' T1|How much?|A whole port.\n1|P99999 T0|Boo.|Hiss.', 8),
    s,
  )
  assert(!w.civic.bloc)
  assert.equal(prospects(w).length, 1)
  campaign(w, random(3))
  assert.equal(w.civic.race.guest.i, merchantId(0, 18, 0))
  assert.throws(() => turnPrompt({ ...s, candidates: [[1, 'whisper', 2]] }, names, roles))
})
test('Local decisions settle a donor request and AI challengers can oust a merchant', () => {
  const w = city()
  const h = winner(w, prospects(w)[1])
  w.t = h.favor.due
  govern(w, () => 0.99)
  assert.equal(h.favor.result, 'Granted')
  assert.equal(h.favor.ai, false)
  endorse(w, 2)
  assert.equal(w.civic.plot.mayor, h.winner)
  w.t = w.civic.plot.ends
  govern(w, () => 0.99)
  assert.equal(w.civic.mayor, null)
  assert(!w.civic.office)
  assert(w.civic.mutiny.passed)
})
test('An old election clip still points to its winner after the house and office change hands', () => {
  const w = city(),
    p = prospects(w)[1]
  const result = winner(w, p)
  const vote = w.events.find((e) => e.type === 'vote')
  const clip = structuredClone({ event: vote })
  const before = structuredClone(result.ballots)
  const house = w.commerce.routes[0]
  for (let i = 0; i < 7; i++) {
    w.t += 245
    advanceCommerce(w)
  }
  assert(!house.line.some((x) => x.exile?.name === p.name))
  assert.equal(episode(w, [clip]).clip, clip)
  assert(episode(w, [clip]).story[0].includes(p.name))
  campaign(w, random(1))
  w.t = w.civic.race.ends
  govern(w, random(5))
  assert(!w.civic.office)
  const copy = JSON.parse(JSON.stringify(w))
  grow(copy)
  assert.deepEqual(copy.civic.history[1].ballots, before)
  assert.equal(publicName(copy, clip.event.i), p.name)
  assert.equal(copy.people.length, 8)
})

test('Split AI support puts siblings on one ballot and both campaigns survive the charter changing hands',()=>{
 for(const pick of [0,1]){
 let w=city()
 const pair=prospects(w)
 const text=pair.map((p,k)=>k+'|P'+p.i+' Q F B|Who gets the house?|The one with the keys.').join('\n')
 installTurn(w,parseTurn(text,8),snapshot(w))
 campaign(w,random(3))
 const race=w.civic.race
 assert(race.sibling)
 assert.deepEqual(new Set(race.ids),new Set(pair.map(x=>x.i)))
 assert.equal(w.commerce.routes[0].bank,2)
 assert.equal(w.commerce.routes[1].wealth,2)
 assert.equal(snapshot(w).candidates.length,2)
 const chosen=pair[pick]
 // A charter changes hands mid-race: the archived candidates and their
 // head-to-head stalls stay frozen until the ballot closes.
 w.commerce.routes[0].succession=w.t
 advanceCommerce(w)
 w=JSON.parse(JSON.stringify(w))
 grow(w)
 assert.deepEqual(w.civic.race.ids,race.ids)
 assert.deepEqual(w.civic.race.laws,race.laws)
 endorse(w,chosen.i)
 w.civic.race.endorse=chosen.i
 w.t=race.ends
 govern(w,random(3))
 const h=w.civic.history[0]
 assert.equal(h.winner,chosen.i)
 assert.equal(h.guest.i,chosen.i)
 assert.equal(h.sibling.i,pair[1-pick].i)
 assert.equal(h.ballots.length,8)
 assert.equal(!!h.favor,chosen.port>=0)
 const story=newspaper(w).stories.find(s=>s.kind==='vote')
 for(const p of pair)assert(evidenceRecords(w,story).some(x=>x.face.includes(p.name)))
 w.civic.scandal=3
 audit(w)
 assert.equal(w.civic.mayor,null)
 assert.equal(publicName(w,h.winner),chosen.name)
 }
})
test('Sibling charters stay on the ballot when a sitting resident mayor runs against siblings',()=>{
 let w=city()
 const pair=prospects(w)
 w.civic.term=6
 w.civic.mayor=3
 // A faction ticket preempts a sibling showdown. Without one, both funded
 // siblings occupy the ballot even when the sitting resident mayor runs.
 w.civic.ticket={pending:true,until:99,retort:'Rival retort'}
 w.civic.factions=[{name:'Rival',leader:3,members:[3,4],pledge:'Rival promise',debt:0},{name:'Other',leader:5,members:[5,6],pledge:'Other promise',debt:0}]
 campaign(w,random(4))
 assert(!w.civic.race.sibling)
 assert.equal(w.civic.race.ticket[0].name,'Rival')
 const sibling=structuredClone(w)
 delete sibling.civic.ticket
 delete sibling.civic.factions
 sibling.civic.term=6
 sibling.civic.mayor=3
 sibling.civic.race=null
 sibling.civic.due=sibling.t+8
 sibling.commerce.routes[1].wealth=5
 installTurn(sibling,parseTurn(pair.map((p,k)=>k+'|P'+p.i+' Q F B|Who?|Why?').join('\n'),8),snapshot(sibling))
 campaign(sibling,random(4))
 const race=sibling.civic.race
 assert(race.sibling)
 assert.deepEqual(new Set(race.ids),new Set(pair.map(p=>p.i)))
 const tradeLaw=race.ids.map(i=>race.laws[race.ids.indexOf(i)]===2)
 assert.equal(tradeLaw.filter(Boolean).length,1)
 const vote=structuredClone(sibling)
 vote.civic.race.endorse=race.ids[0]
 vote.t=race.ends
 govern(vote,random(2))
 assert.equal(vote.civic.history[0].guest.i,race.ids[0])
 assert.equal(vote.civic.history[0].sibling.i,race.ids[1])
 const before=JSON.stringify(vote.civic.history[0].ballots)
 const replayed=JSON.parse(JSON.stringify(vote))
 grow(replayed)
 assert.equal(JSON.stringify(replayed.civic.history[0].ballots),before)
 assert.equal(publicName(replayed,race.ids[0]),pair.find(p=>p.i===race.ids[0]).name)
 // Recall and rumor recounts continue to address merchants by official name.
 vote.civic.scandal=3
 audit(vote)
 assert.equal(vote.civic.mayor,null)
 assert.equal(publicName(vote,vote.civic.history[0].winner),pair.find(p=>p.i===race.ids[0]).name)
})
