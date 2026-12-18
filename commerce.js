// Merchant families have a separate identity space from the voting roster.
// Each route owns one charter. All deadlines are simulation time.
import { openMic } from './banter.js'
import { active, present } from './generations.js'
import { ports } from './frontier.js'

import { heirName } from './lineage.js'
export { houses, heirName } from './lineage.js'
export const policy = ['Neutral', 'Trade pact', 'Boycott']
export const stage = ['Open', 'Pay dispute', 'On strike', 'Profit share', 'Cooperative']
const clamp = (n, low, high) => Math.max(low, Math.min(high, n))
export function commerce(w) {
  return (w.commerce ??= { next: w.t, serial: 0, log: [], routes: [], orders: 0, strikes: 0 })
}
const stall = (w, h) => w.frontier.shops.find((s) => s.route === h.r)
const openCase = (h) => h.phase === 1 || h.phase === 2
export function receipt(w, h, msg, place = 'shops', ai = false) {
  const c = w.commerce,
    s = stall(w, h)
  const item = {
    id: ++c.serial,
    t: w.t,
    msg,
    place,
    ai,
    route: h.r,
    head: h.head,
    stock: s.stock,
    sales: s.sold,
    wages: h.wages,
    missed: h.empty,
    held: h.held,
    bank: h.bank,
  }
  c.log.unshift(item)
  c.log.length = Math.min(14, c.log.length)
  if ((c.notice ?? -Infinity) + 18 > w.t) return
  c.notice = w.t
  w.events.unshift({ type: 'journey', i: s.owner, t: w.t, msg, place, score: 11 })
  w.events.length = Math.min(100, w.events.length)
  w.frontier.place = place
  w.frontier.focus = w.t + 5
  return w.events[0]
}
function hire(w, s) {
  const candidates = w.people.filter(
    (p) =>
      present(p) &&
      p.i !== s.owner &&
      p.i !== w.harbor?.pier?.worker &&
      !w.frontier.shops.some((x) => x.owner === p.i) &&
      !w.commerce.routes.some((h) => h.worker === p.i),
  )
  return candidates.sort((a, b) => a.coins - b.coins || a.i - b.i)[0]?.i ?? -1
}
function found(w, s) {
  const r = s.route
  const h = {
    r,
    rev: 0,
    owner: s.owner,
    worker: hire(w, s),
    phase: 0,
    empty: 0,
    wages: 0,
    held: 0,
    baseline: s.sold,
    due: w.t + 35,
    head: w.people[s.owner].name,
    gen: 0,
    bank: 0,
    grudge: 0,
    line: [],
    succession: w.t + 156,
    choice: -1,
    policy: 0,
    treaty: w.t + 60,
    relation: 0,
    pop: 3 + r,
    supply: 6,
    wealth: 2,
    round: w.t + 28,
    exports: 0,
  }
  w.commerce.routes.push(h)
  return h
}
export function distribute(w, s, total) {
  const h = w.commerce?.routes.find((h) => h.r === s.route)
  if (!h) return total
  const worker = w.people[h.worker]
  const pay =
    active(worker) && h.worker !== w.harbor?.pier?.worker && h.worker !== s.owner
      ? h.phase === 4
        ? Math.ceil(total / 2)
        : h.phase === 3
          ? 1
          : 0
      : 0
  if (pay) {
    worker.coins += pay
    h.wages += pay
  }
  // The family's dividend is carved out of the proceeds, never minted.
  const dividend = s.level === 3 && total > pay && s.sold % 2 === 0 ? 1 : 0
  h.bank += dividend
  return total - pay - dividend
}
function labor(w, h, option, ai) {
  const s = stall(w, h),
    a = w.people[h.worker],
    b = w.people[s.owner]
  const brand = ports[h.r].brand
  if (option === 0) {
    h.phase = 2
    h.due = w.t + 60
    w.commerce.strikes++
    h.grudge++
    a.bonds[b.i] = Math.max(-3, (a.bonds[b.i] || 0) - 1)
    w.tension = Math.min(100, w.tension + 9)
    const event = receipt(
      w,
      h,
      a.name + ' shut ' + brand + ' over unpaid shifts. Even the whale has to queue.',
      'shops',
      ai,
    )
    if (!ai) picketTalk(w, h, event)
  } else {
    h.phase = option === 2 ? 4 : 3
    h.due = w.t + 180
    s.stock += h.held
    h.held = 0
    if (option === 2) {
      h.oldPrice = s.price
      s.price = 1
      h.grudge = Math.max(0, h.grudge - 1)
    }
    a.bonds[b.i] = Math.min(3, (a.bonds[b.i] || 0) + 1)
    w.tension = Math.max(0, w.tension - 6)
    receipt(
      w,
      h,
      brand +
        (option === 2
          ? ' became a co-op. One coin for everyone.'
          : ' signed a deal. ' + a.name + ' gets the first coin of each sale.'),
      'shops',
      ai,
    )
  }
  h.rev++
}
function treaty(w, h, k, ai) {
  h.policy = k + 1
  h.treaty = w.t + 145
  h.rev++
  h.relation = clamp(h.relation + (k ? -2 : 2), -5, 5)
  const name = ports[h.r].name
  receipt(
    w,
    h,
    w.people[h.owner].name +
      (k
        ? ' boycotted ' + name + '. Its merchants are courting the neighbors.'
        : ' signed a supply pact with ' + name + '.'),
    h.r,
    ai,
  )
}
function succeed(w, h) {
  const old = h.head
  h.line.unshift({ name: old, bank: h.bank, grudge: h.grudge })
  h.line.length = Math.min(5, h.line.length)
  h.trade = h.choice === -1 ? Number(h.grudge > 0 || h.relation < 0) : h.choice
  h.head = heirName(h.r, ++h.gen, h.trade)
  // A disappointed sibling can finance the poorest competing port.
  const refuge = w.commerce.routes
    .filter((x) => x !== h)
    .sort((a, b) => a.wealth - b.wealth || a.r - b.r)[0]
  h.exile = null
  if (refuge && h.bank >= 2 && (h.grudge || h.choice !== -1)) {
    const stake = Math.min(4, Math.floor(h.bank / 2))
    h.bank -= stake
    refuge.wealth += stake
    h.exile = { trade: 1 - h.trade, name: heirName(h.r, h.gen, 1 - h.trade), stake, port: refuge.r }
    h.line[0].exile = h.exile
  }
  h.succession = w.t + 240
  h.choice = -1
  h.rev++
  // The heir invests inherited coins in either the workers or the upstream town.
  const gift = Math.min(3, h.bank)
  if (h.trade === 1) {
    h.wealth += gift
    h.relation = Math.min(5, h.relation + 1)
  } else if (active(w.people[h.worker])) {
    w.people[h.worker].coins += gift
    h.wages += gift
    h.grudge = Math.max(0, h.grudge - 1)
  }
  if (h.trade === 1 || active(w.people[h.worker])) h.bank -= gift
  // Paying workers cannot settle a new inheritance dispute.
  if (h.exile) h.grudge++
  receipt(
    w,
    h,
    h.head +
      ' inherited ' +
      old +
      '’s charter and backed ' +
      (h.trade ? ports[h.r].name : 'the workers') +
      '.' +
      (h.exile
        ? ' ' +
          h.exile.name +
          ' took ' +
          h.exile.stake +
          ' coins to ' +
          ports[h.exile.port].name +
          '.'
        : ''),
    h.trade ? h.r : 'shops',
  )
}
// The three economies specialize in production, commerce and population growth.
function council(w, h) {
  h.round = w.t + 28
  h.supply = Math.min(20, h.supply + 3 + (h.r === 0 ? 2 : 0) + Number(h.pop >= 7))
  const need = Math.ceil(h.pop / 4)
  if (h.supply < need) h.pop = Math.max(2, h.pop - 1)
  h.supply = Math.max(0, h.supply - need)
  const others = w.commerce.routes
    .filter((x) => x !== h && x.wealth > 0)
    .sort((a, b) => a.supply - b.supply)
  const buyer = others[0]
  if (
    buyer &&
    buyer.supply <= 18 &&
    h.supply > 2 &&
    (h.policy === 2 || buyer.supply + 3 < h.supply)
  ) {
    buyer.wealth--
    h.wealth++
    h.supply -= 2
    buyer.supply = Math.min(20, buyer.supply + 2)
    h.exports += 2
    h.partner = buyer.r
  }
  if (h.wealth >= (h.r === 2 ? 3 : 5) && h.pop < 12) {
    h.wealth -= h.r === 2 ? 3 : 5
    h.pop++
    if (h.pop === 7 || h.pop === 10)
      receipt(
        w,
        h,
        ports[h.r].name + ' built another waterfront district. Population ' + h.pop + '.',
        h.r,
      )
  }
}
export function cargo(w, q) {
  const h = w.commerce?.routes.find((x) => x.r === q.route)
  if (!h) return
  const bonus = Number(w.commerce.champion === h.r && h.policy !== 2) * 2
  const quota = h.policy === 2 ? 1 : h.policy === 1 ? 9 : 6
  q.load = Math.min(
    h.supply,
    quota + bonus,
    q.load + bonus + Number(h.policy === 1) + Number(h.trade === 1),
  )
  h.supply -= q.load
  if (q.load) {
    h.wealth += 1 + Number(h.r === 1)
    h.exports += q.load
  }
  if (h.policy === 2) q.back += 8
}
export function advanceCommerce(w) {
  const c = commerce(w)
  if (w.t < c.next) return
  c.next = w.t + 4
  for (const s of w.frontier.shops) {
    const h = c.routes.find((h) => h.r === s.route) || found(w, s)
    if (
      h.owner !== s.owner ||
      !active(w.people[h.worker]) ||
      w.frontier.shops.some((x) => x.owner === h.worker)
    ) {
      h.owner = s.owner
      h.worker = hire(w, s)
      h.rev++
    }
    if (w.t >= h.round) council(w, h)
    if (w.t >= h.succession) succeed(w, h)
    if (w.t >= h.treaty) {
      if (h.policy) {
        h.policy = 0
        h.rev++
        h.treaty = w.t + 56
      } else
        treaty(
          w,
          h,
          Number(
            (h.grudge > 0 && h.relation <= 0) || h.supply < 2 || (h.pop > 8 && h.exports % 3 === 0),
          ),
          false,
        )
    }
    if (!s.stock && h.phase === 0) h.empty++
    if (w.t < h.due || !active(w.people[h.worker])) continue
    if (h.phase >= 3) {
      if (h.phase === 4) s.price = h.oldPrice ?? 1
      h.phase = 0
      h.empty = 0
      h.baseline = s.sold
      h.due = w.t + 36
      h.rev++
    } else if (h.phase === 0) {
      if (h.empty < 3 && s.sold - h.baseline < 5) continue
      if (c.routes.some(openCase) || !present(w.people[h.worker])) continue
      h.phase = 1
      h.due = w.t + 52
      h.rev++
      receipt(
        w,
        h,
        w.people[h.worker].name +
          ' wants a cut of ' +
          ports[h.r].brand +
          ' after ' +
          (s.sold - h.baseline) +
          ' sales and ' +
          h.empty +
          ' empty checks.',
      )
    } else if (h.phase === 1) labor(w, h, h.empty >= 3 || h.grudge || s.price > 1 ? 0 : 1, false)
    else labor(w, h, h.grudge >= 2 || h.held > 0 ? 2 : 1, false)
  }
  auction(w, c)
}
export const tradeRows = (w) =>
  (w.commerce?.routes || []).map((h) => [
    h.r,
    h.rev,
    h.owner,
    h.worker,
    h.phase,
    h.empty,
    h.wages,
    h.held,
    h.gen,
    h.bank,
    h.grudge,
    h.choice,
    h.policy,
    h.pop,
    h.supply,
    h.relation,
  ])
export function orders(w, plans, state) {
  for (const h of w.commerce?.routes || []) {
    const row = state?.trade?.find((x) => x[0] === h.r)
    if (
      !row ||
      row[1] !== h.rev ||
      stall(w, h)?.owner !== h.owner ||
      !active(w.people[h.worker]) ||
      h.worker === h.owner
    )
      continue
    for (const p of plans) {
      const cmd = p.charter
      if (!cmd || cmd.route !== h.r || !present(w.people[p.i])) continue
      const k = cmd.option,
        owner = p.i === h.owner
      if (
        cmd.kind === 'L' &&
        openCase(h) &&
        ((k === 0 && h.phase === 1 && p.i === h.worker) ||
          (k === 1 && owner) ||
          (k === 2 && h.phase === 2 && (owner || p.i === h.worker)))
      )
        labor(w, h, k, true)
      else if (cmd.kind === 'K' && owner && !h.policy && (k === 0 || k === 1)) treaty(w, h, k, true)
      else if (cmd.kind === 'H' && owner && h.choice === -1 && (k === 0 || k === 1)) {
        h.choice = k
        h.rev++
        receipt(
          w,
          h,
          h.head + ' chose ' + (k ? 'an upstream trader' : 'a union steward') + ' as heir.',
          'shops',
          true,
        )
      } else continue
      w.commerce.orders++
      break
    }
  }
}
export const struck = (w, r) => w.commerce?.routes.some((h) => h.r === r && h.phase === 2)
export const coop = (w, r) => w.commerce?.routes.some((h) => h.r === r && h.phase === 4)
// Only one port holds the river contract. A competing council can buy it
// outright, but it needs a stockpile and a solvent treasury.
export const leaders = ['Auntie Gilt', 'Chancellor Clink', 'Queen Saffron']
function auction(w, c) {
  if (c.routes.length < 2 || w.t < (c.auction ?? 0)) return
  c.auction = w.t + 168
  const bids = c.routes
    .filter((h) => h.policy !== 2 && h.supply >= 3 && h.wealth > 0)
    .map((h) => ({
      h,
      bid: Math.min(
        5,
        h.wealth,
        1 + Math.floor(h.supply / 5) + Number(h.policy === 1) + Number(h.trade === 1),
      ),
    }))
    .sort((a, b) => b.bid - a.bid || a.h.exports - b.h.exports)
  const old = c.champion
  delete c.champion
  if (!bids.length) return
  const { h, bid } = bids[0]
  c.champion = h.r
  h.wealth -= bid
  h.bank += bid
  if (old != null && old !== h.r) {
    const rival = c.routes.find((x) => x.r === old)
    rival.relation = Math.max(-5, rival.relation - 1)
    rival.grudge++
  }
  receipt(
    w,
    h,
    leaders[h.r] +
      ' paid ' +
      bid +
      ' coins for the river contract.' +
      (old != null && old !== h.r ? ' ' + leaders[old] + ' wants a recount.' : ''),
    h.r,
  )
}
const quips = [
  [
    'I get paid in exposure. My landlord wants coins.',
    'Have you tried exposing him to the problem?',
  ],
  ['I counted the till. Where’s my half?', 'Which half? The handle or the drawer?'],
  ['Even the whale gets a lunch break.', 'The whale eats the merchandise. You tried that.'],
  ['I’m taking the sign home. I made it.', 'Fine. Leave the exclamation mark. That’s leased.'],
]
function picketTalk(w, h, event) {
  if (
    !event ||
    !openMic(w) ||
    !present(w.people[h.owner]) ||
    !present(w.people[h.worker]) ||
    w.lastBatch?.time > w.t - 100
  )
    return
  const pair = quips.find(([line]) => !w.civic.recent.includes(line))
  if (!pair) return
  event.i = h.worker
  event.other = h.owner
  event.quote = { i: h.worker, text: pair[0] }
  event.reply = { i: h.owner, text: pair[1] }
  w.civic.recent.unshift(...pair)
  w.civic.recent.length = Math.min(22, w.civic.recent.length)
  w.civic.lastSpeech = w.t
}
