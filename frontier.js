import { cargo, distribute, struck, coop } from './commerce.js'
import { present } from './generations.js'
// Numeric route IDs are stable across saves, model turns and replay clips.
export const ports = [
  {
    name: 'Chanterelle Falls',
    z: -15,
    goods: 'singing truffles',
    brand: 'The Humble Spore',
    effect: 'Feeds customers',
    color: '#e95147',
  },
  {
    name: 'Opal Narrows',
    z: -23,
    goods: 'echo crystals',
    brand: 'Echo & Co.',
    effect: 'Speeds up travel',
    color: '#7551c9',
  },
  {
    name: 'Sunbird Key',
    z: -31,
    goods: 'phoenix honey',
    brand: 'The Buzz Stop',
    effect: 'Calms tempers',
    color: '#ed972b',
  },
]
export const sites = [
  [-9, 12.5],
  [-5.6, 12.5],
  [-2.2, 12.5],
]
export const bend = (z, seed) => 9 + 2.25 * Math.sin(z * 0.24 + seed * 1.4)
export const landing = (w) => ({ x: bend(-2, w.seed) - 2.8, z: -2 })
export function frontier(w) {
  for (const a of w.people) a.coins ??= 4
  return (w.frontier ??= {
    due: w.t + 19,
    serial: 0,
    visits: [0, 0, 0],
    shops: [],
    log: [],
    returns: 0,
    focus: 0,
  })
}
function news(w, msg, id, score, place) {
  const f = w.frontier
  f.log.unshift({ msg, t: w.t, place, id })
  f.log.length = Math.min(f.log.length, 9)
  if (!score) return
  const e = { type: 'journey', i: id, t: w.t, msg, score, place }
  w.events.unshift(e)
  w.events.length = Math.min(100, w.events.length)
  f.focus = w.t + 5
  f.place = place
}
function free(w, a) {
  return (
    present(a) &&
    a.i !== w.harbor?.pier?.worker &&
    !w.commerce?.routes.some((h) => h.phase === 2 && h.worker === a.i) &&
    a.i !== w.civic.mayor &&
    !w.civic.race?.ids.includes(a.i) &&
    !w.boom?.show?.pair.includes(a.i) &&
    a.food >= 1
  )
}
export function propose(w, plans, state) {
  const f = w.frontier
  if (!f || state?.expedition?.[0] !== f.serial) return
  for (const p of plans) {
    if ([1, 2, 3].includes(p.price)) {
      const shop = f.shops.find((s) => s.owner === p.i)
      if (shop && !coop(w, shop.route)) {
        shop.price = p.price
        shop.quoted = w.t
      }
    }
  }
  for (const p of plans) {
    const a = w.people[p.i]
    const order = p.trip
    if (
      !order ||
      !ports[order.route] ||
      ![1, 2, 3].includes(order.price) ||
      order.mate === p.i ||
      !free(w, a) ||
      !free(w, w.people[order.mate])
    )
      continue
    if (f.trip?.crew.some((id) => id === p.i || id === order.mate)) continue
    f.orders = (f.orders || 0) + 1
    f.order = { ...order, leader: p.i, expires: w.t + 70 }
    return
  }
}
function launch(w, f) {
  const available = w.people.filter((a) => free(w, a))
  if (available.length < 2 || w.sites.some((s) => s.fire)) return
  const o = f.order
  const ai = !!(o && o.expires >= w.t && free(w, w.people[o.leader]) && free(w, w.people[o.mate]))
  const route = ai ? o.route : f.visits.indexOf(Math.min(...f.visits))
  const pool = available.sort(
    (a, b) =>
      Number(f.shops.some((s) => s.owner === a.i)) - Number(f.shops.some((s) => s.owner === b.i)) ||
      (a.sails || 0) - (b.sails || 0) ||
      b.food - a.food,
  )
  const a = ai ? w.people[o.leader] : pool[0]
  const b = ai
    ? w.people[o.mate]
    : pool.slice(1).sort((p, q) => (a.bonds[q.i] || 0) - (a.bonds[p.i] || 0))[0]
  const crew = [a.i, b.i]
  f.trip = {
    crew,
    route,
    ai,
    price: ai ? o.price : 1 + (f.serial % 3),
    called: w.t,
  }
  delete f.order
  f.serial++
  for (const p of [a, b]) {
    p.dest = null
    p.wait = 0
    p.target = null
    p.friend = null
    delete p.aiMove
  }
  news(
    w,
    a.name + ' recruited ' + b.name + ' to explore ' + ports[route].name + '.',
    a.i,
    f.returns < 3 ? 8 : 0,
    'dock',
  )
}
export function assemble(w, a) {
  const q = w.frontier?.trip
  if (!q || q.left != null || !q.crew.includes(a.i)) return false
  a.action = 'Boarding'
  a.dest = landing(w)
  a.target = a.friend = null
  delete a.aiMove
  return true
}
function board(w, f, q) {
  const dock = landing(w),
    pair = q.crew.map((i) => w.people[i])
  if (!pair.every((p) => Math.hypot(p.x - dock.x, p.z - dock.z) < 0.8)) {
    if (w.t - q.called > 36 || w.sites.some((s) => s.fire) || pair.some((p) => !p.food)) {
      news(w, 'The crew missed the tide. The supplies stayed ashore.', q.crew[0], 0, 'dock')
      delete f.trip
      f.due = w.t + 8
      for (const p of pair)
        if (p.action === 'Boarding') {
          p.dest = null
          p.wait = 0
        }
    }
    return
  }
  if (w.t - q.called > 36 || w.sites.some((s) => s.fire) || pair.some((p) => !p.food)) {
    news(w, 'The crew missed the tide. The supplies stayed ashore.', q.crew[0], 0, 'dock')
    delete f.trip
    f.due = w.t + 8
    for (const p of pair)
      if (p.action === 'Boarding') {
        p.dest = null
        p.wait = 0
      }
    return
  }
  q.left = w.t
  q.leg = 8 + q.route * 3
  q.back = w.t + q.leg * 2 + 10
  for (const p of pair) {
    p.away = true
    p.action = 'Exploring'
    p.food--
    p.wait = 0
    p.target = p.friend = p.dest = null
    p.sails = (p.sails || 0) + 1
    delete p.aiMove
    delete p.thread
    delete p.plan
  }
  for (const a of w.people)
    if (q.crew.includes(a.friend)) {
      a.friend = a.dest = null
      delete a.thread
      delete a.aiMove
    }
  f.focus = w.t + 6
  f.place = 'boat'
}
export function vessel(t, q, seed) {
  const age = t - q.left
  const u = Math.max(0, Math.min(1, age / q.leg, (q.back - t) / q.leg))
  const z = -2 + (ports[q.route].z + 2) * u
  return {
    x: bend(z, seed),
    z,
    angle: Math.atan2(bend(z + 0.1, seed) - bend(z, seed), 0.1) + (age < q.leg + 5 ? Math.PI : 0),
  }
}
function explore(w, f, q) {
  const pair = q.crew.map((i) => w.people[i]),
    [a, b] = pair
  const at = vessel(w.t, q, w.seed)
  pair.forEach((p, j) => {
    p.x = at.x + (j ? -0.48 : 0.48) * Math.sin(at.angle)
    p.z = at.z + (j ? -0.48 : 0.48) * Math.cos(at.angle)
    p.angle = at.angle
  })
  const port = ports[q.route]
  if (!q.found && w.t >= q.left + q.leg) {
    const bond = (a.bonds[b.i] || 0) + (b.bonds[a.i] || 0)
    q.found = true
    q.lost = w.rain > 0 || bond < -1
    if (q.lost) q.back += 7
    q.load = Math.max(2, 6 + Number(a.work + b.work > 5) + Number(bond > 1) * 2 - (q.lost ? 3 : 0))
    cargo(w, q)
    f.visits[q.route]++
    news(
      w,
      a.name +
        ' and ' +
        b.name +
        (f.visits[q.route] === 1 ? ' discovered ' : ' reached ') +
        port.name +
        '. ' +
        q.load +
        ' ' +
        port.goods +
        (q.lost ? ' salvaged after a rough crossing.' : ' aboard.'),
      a.i,
      f.visits[q.route] === 1 ? 14 : q.lost ? 8 : 0,
      q.route,
    )
  }
  if (w.t < q.back) return
  const dock = landing(w)
  pair.forEach((p, j) => {
    delete p.away
    delete p.plan
    p.x = dock.x
    p.z = dock.z + j * 0.45
    p.wait = 1
    p.action = 'Resting'
    p.dest = null
    p.coins++
    const id = pair[1 - j].i
    p.bonds[id] = Math.max(-3, Math.min(3, (p.bonds[id] || 0) + (q.lost ? -1 : 1)))
  })
  let shop = f.shops.find((s) => s.route === q.route)
  if (!shop) {
    const owner =
      pair.find((p) => !f.shops.some((s) => s.owner === p.i)) ||
      w.people
        .filter(
          (p) =>
            present(p) && p.i !== w.harbor?.pier?.worker && !f.shops.some((s) => s.owner === p.i),
        )
        .sort((a, b) => b.work - a.work)[0]
    shop = {
      route: q.route,
      owner: owner.i,
      price: q.price,
      stock: 0,
      sold: 0,
      till: 0,
      level: 1,
      opened: w.t,
      ai: q.ai,
    }
    f.shops.push(shop)
    news(
      w,
      w.people[owner.i].name +
        ' opened ' +
        port.brand +
        ' on Market Row. ' +
        q.price +
        ' coins for ' +
        port.goods +
        '.',
      owner.i,
      13,
      'shops',
    )
  } else if (q.ai && !coop(w, q.route)) shop.price = q.price
  const line = w.commerce?.routes.find((h) => h.r === q.route && h.phase === 2)
  if (line) line.held += Math.min(q.load, 24 - shop.stock - line.held)
  else shop.stock = Math.min(24, shop.stock + q.load)
  f.returns++
  if (q.ai) f.aiReturns = (f.aiReturns || 0) + 1
  f.last = { ...q, returned: w.t }
  f.due = w.t + 20
  news(
    w,
    a.name +
      ' and ' +
      b.name +
      (line ? ' left cargo behind the picket at ' : ' supplied ') +
      port.brand +
      ' with ' +
      q.load +
      ' ' +
      port.goods +
      '.',
    a.i,
    0,
    'shops',
  )
  delete f.trip
}
export function advance(w) {
  const f = frontier(w),
    q = f.trip
  skyMarket(w, f)
  if (q) {
    if (q.left == null) board(w, f, q)
    else explore(w, f, q)
  } else if (w.t >= f.due || (f.order && w.t >= f.due - 12)) launch(w, f)
}
export function customer(w, a, preferred) {
  const f = w.frontier
  if (!f || !present(a) || a.shopAfter > w.t) return
  const choices = f.shops.filter(
    (s) =>
      !struck(w, s.route) &&
      s.owner !== a.i &&
      s.stock &&
      s.price <= a.coins &&
      (preferred == null || s.route === preferred),
  )
  const value = (s) =>
    (a.bonds[s.owner] || 0) * 0.45 -
    s.price +
    Number(s.route === (a.i + (a.buys || 0)) % 3) * 2 +
    Number(!s.route && !a.food) * 3 +
    Number(a.regular === s.route) * 0.5
  return choices.sort((x, y) => value(y) - value(x))[0]
}
export function checkout(w, a) {
  const f = w.frontier,
    s = customer(w, a, a.store)
  if (!s) return
  const [x, z] = sites[s.route]
  if (Math.hypot(a.x - x, a.z - z - 1.6) > 0.55) return
  const owner = w.people[s.owner],
    rival = f.shops.find((t) => t.route === a.regular && s.route !== a.regular)
  s.stock--
  s.sold++
  s.till += distribute(w, s, s.price)
  a.coins -= s.price
  a.buys = (a.buys || 0) + 1
  a.shopAfter = w.t + 34
  a.regular = s.route
  a.bonds[owner.i] = Math.min(3, (a.bonds[owner.i] || 0) + 1)
  if (s.route === 0) a.food = Math.min(12, a.food + 3)
  if (s.route === 1) a.swift = w.t + 40
  if (s.route === 2) w.tension = Math.max(0, w.tension - 8)
  if (s.till >= 6 && s.level < 3) {
    s.till -= 6
    s.level++
    news(
      w,
      owner.name +
        ' reinvested six coins in ' +
        ports[s.route].brand +
        '. ' +
        (s.level === 2 ? 'The awning is up!' : 'Now open upstairs!'),
      owner.i,
      9,
      'shops',
    )
  } else if (s.level === 3) {
    owner.coins += s.till
    s.till = 0
  }
  if (rival) {
    const loser = w.people[rival.owner]
    loser.bonds[owner.i] = Math.max(-3, (loser.bonds[owner.i] || 0) - 1)
    if (!coop(w, rival.route)) rival.price = Math.max(1, s.price - 1)
    f.poached = (f.poached || 0) + 1
    if (w.t >= (f.lastWar || 0) + 35) {
      news(
        w,
        owner.name +
          ' poached ' +
          a.name +
          ' from ' +
          loser.name +
          '. ' +
          ports[rival.route].brand +
          ' now charges ' +
          rival.price +
          '.',
        owner.i,
        8,
        'shops',
      )
      f.lastWar = w.t
    }
  }
}

// The first three expanded stalls attract a traveling wholesale buyer.
export function whaleAt(f, t) {
  const u = (t - f.sky) / 32
  if (!(u >= 0 && u < 1)) return null
  return {
    x: -5.6 + 24 * (u - 0.5),
    z: 10 + 1.4 * Math.cos(u * 6.28),
    y: 5 + Math.sin(10 * u) * 0.6,
  }
}
function skyMarket(w, f) {
  if (f.shops.length !== 3 || f.shops.some((s) => s.level < 2)) return
  if (f.sky == null || w.t - f.sky > 210) {
    f.sky = w.t
    f.offer = undefined
    news(
      w,
      'A sky whale spotted the striped awnings. The cheapest stocked stall gets its order!',
      f.shops[0].owner,
      13,
      'sky',
    )
  }
  if (w.t - f.sky >= 16 && f.offer == null) {
    const winner = f.shops
      .filter((s) => s.stock && !struck(w, s.route))
      .sort((a, b) => a.price - b.price || a.sold - b.sold)[0]
    f.offer = winner?.route ?? -1
    if (!winner) return
    const n = Math.min(winner.stock, 3)
    winner.stock -= n
    winner.sold += n
    const owner = w.people[winner.owner]
    owner.coins += distribute(w, winner, n * winner.price)
    owner.rep = Math.min(5, owner.rep + 1)
    news(
      w,
      ports[winner.route].brand +
        ' just fed a flying whale. ' +
        n * winner.price +
        ' coins and absolutely no tip.',
      owner.i,
      9,
      'sky',
    )
  }
}
export function vista(place, seed, f, t) {
  if (place === 'sky') {
    const v = whaleAt(f, t)
    if (v) return { ...v, y: v.y - 1, zoom: 1.47, tilt: 0.46, yaw: -0.16 }
  }
  if (place === 'shops' || place === 'sky')
    return { x: -5.6, z: 12.75, y: 1.25, zoom: 1.52, tilt: 0.47, yaw: 0.02 }
  if (typeof place === 'number' && ports[place])
    return {
      x: bend(ports[place].z, seed) + 3.65,
      z: ports[place].z,
      y: 1.35,
      zoom: 1.56,
      tilt: 0.89,
      yaw: -0.88,
    }
  const q = f.trip
  const v = place === 'boat' && q?.left != null ? vessel(t, q, seed) : landing({ seed })
  return { x: v.x, z: v.z, y: 0.95, zoom: 1.62, tilt: 0.62, yaw: 0.12 }
}
