import { identity, merchantId, merchant } from './lineage.js'
import { ports } from './frontier.js'
import { active } from './generations.js'

// Only funded returns are eligible. A past exile is stored alongside the
// predecessor who left the estate, so a later succession cannot rename it.
export function prospects(w) {
  const c = w.civic
  if (c.race) return [c.race.guest,c.race.sibling].filter(Boolean)
  const houses = w.commerce?.routes || [],
    out = []
  for (const h of houses) {
    if (!h.gen) continue
    const id = merchantId(h.r, h.gen, h.trade)
    if (h.ran !== id && c.mayor !== id)
      out.push({ ...identity(id), port: -1, funds: Math.min(2, h.bank) })
    for (const [j, x] of h.line.entries()) {
      if (!x.exile || x.returned) continue
      const sponsor = houses.find((p) => p.r === x.exile.port)
      if (!sponsor?.wealth) continue
      const gen = h.gen - j
      const sibling =
        x.exile.trade ??
        [0, 1].find((t) => identity(merchantId(h.r, gen, t))?.name === x.exile.name)
      if (sibling !== 0 && sibling !== 1) continue
      out.push({
        ...identity(merchantId(h.r, gen, sibling)),
        port: sponsor.r,
        funds: Math.min(3, sponsor.wealth, x.exile.stake + 1),
      })
      break
    }
  }
  return out
}
export function chooseGuest(w, opponent) {
  const c = w.civic,
    pool = prospects(w)
  const support = (i) =>
    Object.entries(c.bloc?.picks || {}).filter(([v, id]) => active(w.people[v]) && id === i).length
  // Reserve alternating elections for the regular cast unless villagers nominate a guest.
  const fresh = pool.filter((p) => support(p.i) > 0 || !c.history[0]?.guest)
  const preferReturn = !c.history.find((h) => h.guest)?.guest?.returning
  const rank = (p) =>
    support(p.i) * 10 +
    Number(p.port >= 0 === preferReturn) * 4 +
    p.funds +
    Number(p.r === c.term % 3)
  const p = opponent?pool.find(p=>p.i!==opponent.i&&p.r===opponent.r&&p.gen===opponent.gen&&p.trade!==opponent.trade&&
     (p.port>=0)!==opponent.returning&&(!opponent.nominations||support(p.i)>0)):fresh.sort((a,b)=>rank(b)-rank(a))[0]
  if (!p) return
  const h = w.commerce.routes.find((x) => x.r === p.r)
  const returning = p.port >= 0
  if (returning) {
    const sponsor = w.commerce.routes.find((x) => x.r === p.port)
    sponsor.wealth -= p.funds
    h.line[h.gen - p.gen].returned = true
  } else {
    h.bank -= p.funds
    h.ran = p.i
  }
  return {
    ...p,
    returning,
    nominations: support(p.i),
    rep: 1,
    food: 3,
    bonds: {},
    manager: h.owner,
    worker: h.worker,
    pitch: returning
      ? 'Reopen trade with ' + ports[p.port].name
      : 'Put ' + (p.trade ? 'builders' : 'hungry households') + ' first',
  }
}
export function guestScore(w, v, p) {
  const home = w.commerce.routes.find((x) => x.r === p.r)
  const boss = v.i === p.manager,
    worker = v.i === p.worker
  const strike = home?.phase === 2
  return (
    p.funds * 0.68 +
    (p.returning
      ? (boss ? -3 : worker && strike ? 3 : 0) +
        (v.regular === p.port ? 2 : 0) -
        (v.rep >= 4 ? 1 : 0)
      : (boss ? 3 : worker ? (p.trade ? -1 : 3) : 0) - (strike ? 1 : 0))
  )
}
export function funding(p) {
  return (
    p.name +
    ' · ' +
    (p.returning ? 'Backed by ' + ports[p.port].name : 'Family campaign') +
    ' · ' +
    p.funds +
    ' coins'
  )
}
export function electGuest(w, guest, winner,sibling) {
  const c = w.civic
  delete c.office
  if (!guest) return
  if(sibling){
   if(sibling.i===winner.i)[guest,sibling]=[sibling,guest]
   c.result.sibling=structuredClone(sibling)
   const house=w.commerce.routes.find(h=>h.r===guest.r)
   house.grudge++
  }
  c.result.guest = structuredClone(guest)
  if (winner.i !== guest.i) return
  c.office = structuredClone(guest)
  if (guest.returning) c.result.favor = { port: guest.port, due: w.t + 52 }
}
// A council majority can honor a sponsor or refuse it. Without a majority
// the mayor decides locally before the next regular election.
export function settleFavor(w, plans = [], state) {
  const c = w.civic,
    h = c.history[0],
    f = h?.favor
  if (!f || f.result || c.mayor !== h.winner || !merchant(c.mayor)) return
  if (state && (state.term !== c.term || state.mayor !== c.mayor || state.favor?.[0] !== f.port))
    return
  const votes = plans.filter((p) => active(w.people[p.i]) && (p.favor === 0 || p.favor === 1))
  const margin = votes.reduce((n, p) => n + (p.favor ? 1 : -1), 0)
  if (!margin && w.t < f.due) return
  const town = w.commerce.routes.find((x) => x.r === f.port)
  const honor = margin ? margin < 0 : town.relation >= 0 || h.guest.funds >= 2
  f.result = honor ? 'Granted' : 'Refused'
  f.ai = !!margin
  f.signers = votes.map((p) => [p.i, p.favor])
  town.policy = honor ? 1 : 2
  town.treaty = w.t + 145
  town.rev++
  town.relation = Math.min(5, Math.max(-5, town.relation + (honor ? 2 : -2)))
  if (honor) c.scandal++
  else town.grudge++
  const msg =
    c.office.name +
    (honor ? ' signed a supply pact with campaign donor ' : ' snubbed campaign donor ') +
    ports[f.port].name +
    (honor ? '. The auditors want the guest list.' : '. The port declared a boycott.')
  const e = { i: c.mayor, place: f.port, type: 'journey', term: c.term, t: w.t, score: 12, msg }
  c.records.unshift(e)
  c.records.length = Math.min(c.records.length, 24)
  w.events.unshift(e)
  w.events.length = Math.min(w.events.length, 100)
  w.frontier.place = f.port
  w.frontier.focus = w.t + 5
}
