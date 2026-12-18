import { struck } from './commerce.js'
import { present } from './generations.js'
// Rival businesses are funded from crew savings, earn or lose real stock and
// can fail without erasing their venue or the crew's savings.
export const businessSites = [
  { kind: 'Bakery barge', x: 0, z: -1, role: 'baker', cost: 3 },
  { kind: 'Repair shop', x: 8, z: -14, role: 'mender', cost: 3 },
  { kind: 'Moonfruit café', x: 13, z: 1, role: 'barista', cost: 3 },
]
export const businessCap = 3
const round = (n) => Math.round(n * 100) / 100

export function businesses(w) {
  const b = (w.business ??= {
    venues: [],
    serial: 0,
    earned: 0,
    failed: 0,
    jobs: 0,
    next: w.t + 24,
  })
  b.venues ??= []
  for (const v of b.venues) {
    v.crew ??= []
    v.sold ??= 0
    v.losses ??= 0
    v.days ??= 0
  }
  return b
}

function news(w, msg, id, score) {
  const b = businesses(w)
  const e = { type: 'business', msg, t: w.t, i: id, score, business: true }
  w.events.unshift(e)
  w.events.length = Math.min(100, w.events.length)
  if (score) {
    b.focus = w.t + 5
    b.place = 'business'
  }
}

function bestCrew(w, role, site) {
  const taken = new Set(businesses(w).venues.flatMap((v) => v.crew))
  const pool = w.people.filter(
    (p) => present(p) && p.i !== w.harbor?.pier?.worker && !taken.has(p.i) && p.i !== site.owner,
  )
  const owner = w.people[site.owner]
  const score = (p) =>
    (p.i === w.civic.mayor ? -6 : 0) +
    (owner?.bonds?.[p.i] || 0) * 1.1 +
    (role === 'baker' ? p.work * 0.2 : 0) +
    (p.coins || 0) * 0.12 -
    Math.hypot(p.x - site.x, p.z - site.z) * 0.04
  return pool.sort((a, b) => score(b) - score(a))[0]
}

function openVenue(w, site, kind) {
  const b = businesses(w)
  if (b.venues.some((v) => v.kind === kind) || b.venues.length >= businessCap) return
  const owner = w.people[site.owner]
  if (!owner || owner.away || (owner.coins || 0) < site.cost) return
  const mate = bestCrew(w, site.role, site)
  if (!mate || mate.i === owner.i) return
  owner.coins -= site.cost
  const v = {
    kind,
    x: site.x,
    z: site.z,
    owner: owner.i,
    crew: [owner.i, mate.i],
    price: 2,
    stock: 0,
    sold: 0,
    losses: 0,
    till: 0,
    level: 1,
    opened: w.t,
    state: 'open',
    days: 0,
  }
  b.venues.push(v)
  if (v.kind === 'Bakery barge') v.stock = 2
  if (v.kind === 'Moonfruit café') v.stock = Math.min(2, w.harbor?.stock?.[0] || 0)
  news(
    w,
    owner.name + ' and ' + mate.name + ' opened a ' + kind.toLowerCase() + ' on borrowed savings.',
    owner.i,
    10,
  )
}

function priceFor(w, v) {
  const route = v.kind === 'Moonfruit café' ? 0 : v.kind === 'Repair shop' ? 1 : 2
  const shop = w.frontier?.shops?.find((s) => s.route === route)
  const base = shop?.price || 2
  const supply = w.frontier?.shops?.reduce((n, s) => n + s.stock, 0) || 0
  return Math.max(1, Math.min(4, base + (v.stock <= 0 ? 1 : supply > 8 ? -1 : 0)))
}

function restock(w, v, owner, mate) {
  if (v.kind === 'Bakery barge') {
    const n = Math.min(3, Math.max(0, owner.food - 1), 3 - v.stock)
    if (n > 0) {
      owner.food -= n
      v.stock += n
      v.days++
      return
    }
    const cost = 2
    const market = w.sites[7]
    if (market?.p === 1 && !market.fire && market.stock >= 2 && owner.coins > cost) {
      market.stock -= 2
      owner.coins -= cost
      v.stock += Math.min(2, 3 - v.stock)
      v.days++
      return
    }
    v.losses++
    return
  }
  if (v.kind === 'Moonfruit café') {
    const garden = w.habitat?.gardens?.find((g) => g.stage === 3) || null
    if (garden && owner.food >= 1) {
      owner.food--
      v.stock = Math.min(2, v.stock + 1)
      v.days++
      return
    }
    if (w.sites.some((s) => s.fire)) return
    const f = w.frontier?.shops?.find((s) => s.route === 0)
    if (!struck(w, 0) && f?.stock > 0 && owner.coins >= 1 && v.stock < 2) {
      f.stock--
      owner.coins--
      v.stock++
      v.days++
      return
    }
    v.losses++
    return
  }
  // Repair shop sells spare parts made from crew work and savings.
  const help = Math.max(1, 1 + Math.floor((owner.work + (mate.work || 0)) / 4))
  v.stock = Math.min(3, v.stock + help)
  v.days++
}

function sell(w, v, site, owner, mate) {
  const b = businesses(w)
  v.price = priceFor(w, v)
  if (v.stock <= 0) return
  const customers = w.people.filter((p) => {
    if (!present(p) || (p.coins || 0) < v.price || v.crew.includes(p.i)) return false
    if (p.bonds[owner.i] < 0) return false
    if (Math.hypot(p.x - site.x, p.z - site.z) > 7) return false
    if (v.kind === 'Bakery barge' && p.food >= 3) return false
    if (v.kind === 'Moonfruit café' && p.food > 2) return false
    if (v.kind === 'Repair shop' && p.work > 8) return false
    return true
  })
  const buyer = customers
    .sort(
      (a, c) =>
        (a.coins || 0) - (c.coins || 0) ||
        (a.bonds[owner.i] || 0) - (c.bonds[owner.i] || 0) ||
        Math.hypot(a.x - site.x, a.z - site.z) - Math.hypot(c.x - site.x, c.z - site.z),
    )
    .at(-1)
  if (!buyer) return
  const price = v.price
  if (price <= 0) return
  buyer.coins -= price
  v.stock--
  v.sold++
  // Each sale funds either expansion or wages. Never spend the same coin twice.
  const reserve = v.level < 3 ? Math.floor(price / 2) : 0
  v.till += reserve
  b.earned += price
  if (v.kind === 'Bakery barge') buyer.food = Math.min(12, buyer.food + 1)
  if (v.kind === 'Moonfruit café') buyer.swift = w.t + 35
  if (v.kind === 'Repair shop') {
    buyer.work += 1
    buyer.swift = w.t + 24
  }
  if (v.till >= 4 * v.level && v.level < 3) {
    v.till -= 4 * v.level
    v.level++
    news(
      w,
      owner.name +
        '’s ' +
        v.kind.toLowerCase() +
        ' reinvested and expanded to level ' +
        v.level +
        '.',
      owner.i,
      7,
    )
  }
  const wages = price - reserve
  if (wages > 0) {
    const split = v.sold % 2 ? Math.ceil(wages / 2) : Math.floor(wages / 2)
    owner.coins = Math.min(99, (owner.coins || 0) + split)
    mate.coins = Math.min(99, (mate.coins || 0) + wages - split)
  }
}

function fail(w, v, owner, mate) {
  const b = businesses(w)
  v.state = 'closed'
  v.closed = w.t
  b.failed++
  news(
    w,
    owner.name + '’s ' + v.kind.toLowerCase() + ' closed for now. The venue and savings stay put.',
    owner.i,
    8,
  )
}

function reopen(w, v) {
  if (w.t - (v.closed || 0) < 80) return
  const owner = w.people[v.owner]
  if (!owner || owner.away || (owner.coins || 0) < 1) return
  owner.coins--
  v.reopened = (v.reopened || 0) + 1
  v.state = 'open'
  delete v.closed
  v.losses = 0
  v.stock = 1
  news(w, owner.name + ' reopened the ' + v.kind.toLowerCase() + ' with fresh savings.', owner.i, 6)
}

export function advanceBusinesses(w) {
  const b = businesses(w)
  if (w.sites.some((s) => s.fire)) return
  const f = w.frontier
  // Try to open a new business from the first qualified owner.
  if (b.venues.length < businessCap && w.t >= b.next && f && !w.sites.some((s) => s.fire)) {
    for (const site of businessSites) {
      if (b.venues.some((v) => v.kind === site.kind)) continue
      const owner = w.people
        .filter(
          (p) =>
            present(p) &&
            p.i !== w.harbor?.pier?.worker &&
            !b.venues.some((v) => v.crew.includes(p.i)) &&
            (p.coins || 0) >= site.cost + 1,
        )
        .sort((a, c) => (c.coins || 0) - (a.coins || 0) || c.rep - a.rep)[0]
      if (owner) {
        b.next = w.t + 26
        openVenue(w, { ...site, owner: owner.i }, site.kind)
        break
      }
    }
  }
  for (const v of b.venues.slice()) {
    const site = businessSites.find((s) => s.kind === v.kind)
    const owner = w.people[v.owner]
    const mate = w.people[v.crew[1]]
    if (!site || !present(owner) || !present(mate) || v.crew.includes(w.harbor?.pier?.worker))
      continue
    if (v.state === 'closed') {
      reopen(w, v)
      continue
    }
    if (w.t - (v.lastRun || v.opened) < 14) continue
    v.lastRun = w.t
    if (v.stock <= 0) restock(w, v, owner, mate)
    const soldBefore = v.sold
    sell(w, v, site, owner, mate)
    if (v.sold === soldBefore && v.stock <= 0) v.idle = (v.idle || 0) + 1
    else v.idle = 0
    if (v.idle >= 2 && v.till === 0 && v.losses >= 3) fail(w, v, owner, mate)
  }
}

export function businessAt(w, kind) {
  return businesses(w).venues.find((v) => v.kind === kind)
}

export function businessPrice(v) {
  return round(v.price)
}
