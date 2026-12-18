// Regional residents have their own namespace. Charter sponsors are real village IDs.
import { active } from './generations.js'
import { bend } from './frontier.js'
export const provinces = [
  ['Applecross', -26, -29, '#ce4536', 0],
  ['Waxwick', -24, 30, '#cf7825', 1],
  ['Flourbank', 26, -23, '#147c82', 2],
  ['Slateford', 26, 17, '#6752ae', 2],
  ['Thimble', -7, -29, '#b64978', 1],
  ['Fern End', -5, 28, '#308352', 0],
].map(([name, x, z, color, rich], id) => ({ name, x, z, color, rich, id }))
export const goods = ['grain', 'timber', 'stone']
export const policies = ['Harvest', 'Build', 'Trade', 'Recruit', 'Embargo']
export const capital = { x: 0, z: 1 }
export const beds = (t) => 4 + t.houses * 3
export const ranks = ['Camp', 'Hamlet', 'Village', 'Borough', 'City', 'City']
export const crew = (c, id) => c.folk.filter((a) => a.home === id && !a.trip)
const named = [
  'Ada',
  'Basil',
  'Cas',
  'Dot',
  'Elm',
  'Fenn',
  'Gus',
  'Hope',
  'Ivy',
  'Jet',
  'Kai',
  'Lil',
  'Moe',
  'Nia',
  'Oat',
  'Pearl',
  'Quill',
  'Ren',
  'Sol',
  'Tansy',
]
const clans = ['Mallow', 'Flint', 'Peel', 'Vale', 'Crow', 'Wick']
const sponsor = (w, id) =>
  w.people.filter(active)[(id + w.seed) % w.people.filter(active).length]?.i
export function settle(w) {
  if (w.realm) return w.realm
  return (w.realm = {
    start: w.t,
    next: w.t,
    launch: w.t + 10,
    council: w.t + 45,
    round: 0,
    folk: [],
    towns: provinces.map(({ id }) => ({
      id,
      patron: sponsor(w, id),
      revision: 0,
      founded: null,
      dispatched: false,
      stock: [0, 0, 0],
      houses: 0,
      build: null,
      policy: 0,
      source: 'Local',
      until: 0,
      hunger: 0,
      rival: null,
      ban: 0,
      harvest: [0, 0, 0],
      delivered: 0,
      arrivals: 0,
    })),
    log: [],
    notice: w.t - 30,
    focus: null,
    signals: 0,
    orders: 0,
    births: 0,
    migrations: 0,
    shipments: 0,
    disputes: 0,
  })
}
function record(w, t, msg, weight = 5, journey = null) {
  const c = w.realm
  const e = { type: 'realm', province: t.id, t: w.t, msg, score: weight }
  if (journey) {
    e.journey = journey
    if (journey.arrived) c.ending = e
  }
  c.log.unshift(e)
  c.log.length = Math.min(32, c.log.length)
  if (weight < 5 || w.t - c.notice < 18) return
  c.notice = w.t
  c.focus = { id: t.id, end: w.t + 7 }
  w.events.unshift(e)
  w.events.length = Math.min(100, w.events.length)
}
export function regionRows(w) {
  const c = w.realm
  if (!c) return []
  return c.towns.map((t) => [
    t.id,
    t.revision,
    t.patron ?? -1,
    t.founded !== null ? 2 : +t.dispatched,
    crew(c, t.id).length,
    ...t.stock,
    t.houses,
    t.policy,
    t.rival ?? -1,
    +(t.ban > w.t),
  ])
}
// Ordinary model actions can guide local policy even if no V token was returned.
// Never count inferred priorities as explicit model orders.
const signal = { Foraging: 0, Building: 1, Sharing: 2, Shopping: 2, Docking: 2, Stealing: 4 }
export function mandate(w, plans, state) {
  const c = w.realm
  if (!c || !state?.regions) return
  for (const p of plans) {
    if (!active(w.people[p.i])) continue
    const implied = !p.region && p.policy == null
    const action = implied ? p.steps?.find((s) => signal[s.action] != null)?.action : null
    const [id, policy] = p.region ?? [
        state.regions.find((row) => row[2] === p.i)?.[0],
        p.policy ?? signal[action],
      ],
      t = c.towns[id],
      row = state.regions[id]
    if (
      !t ||
      !row ||
      row[0] !== id ||
      row[1] !== t.revision ||
      row[2] !== p.i ||
      t.patron !== p.i ||
      !Number.isInteger(policy) ||
      !policies[policy]
    )
      continue
    if (implied && (t.founded === null || t.until > w.t || t.hunger || !action)) continue
    if (!t.dispatched) {
      c.priority ??= []
      if (!c.priority.includes(id)) c.priority.push(id)
      if (!c.towns.some((t) => t.dispatched)) c.launch = Math.min(c.launch, w.t + 2)
    }
    t.revision++
    t.policy = policy
    if (implied) {
      c.signals = (c.signals || 0) + 1
      t.source = 'Local via AI ' + action.toLowerCase()
      t.until = w.t + 34
      continue
    }
    c.orders++
    t.source = 'FreeLLMAPI'
    t.until = w.t + 105
    record(
      w,
      t,
      w.people[p.i].name +
        ' backed ' +
        policies[policy].toLowerCase() +
        ' for ' +
        provinces[id].name +
        '.',
      2,
    )
  }
}
function make(c, id, pt) {
  const n = c.folk.length
  const a = {
    id: n,
    name: named[n % 20] + ' ' + clans[Math.floor(n / 20)],
    home: id,
    x: pt.x,
    z: pt.z,
    job: -1,
    load: 0,
  }
  c.folk.push(a)
  return a
}
export function road(a, b, seed) {
  const side = (p) => p.x > bend(p.z, seed)
  const waypoint = (x, z) => ({ x, z })
  const points = []
  const entry = side(a) ? 15 : 3,
    exit = side(b) ? 15 : 3
  if (entry !== exit) {
    points.push(waypoint(entry, 1), waypoint(exit, 1))
  } else if (Math.abs(a.z - b.z) > 24) {
    points.push(waypoint(entry === 15 ? 19 : -18, 1))
  }
  // The three farm towns have a fenced plot between their flag and the capital.
  // Walk beside the crops and turn back toward the flag beyond the fence.
  if (b.id >= 0 && b.id < 3) {
    const lane = b.x - Math.sign(b.x) * 7
    const near = Math.sign(b.z)
    const last = points.at(-1) || a
    if ((b.z - last.z) * near > 5) {
      if ((b.z - last.z) * near > 14) points.push(waypoint(lane, b.z - 15 * near))
      points.push(waypoint(lane, b.z - 4 * near))
    }
  }
  return [...points, waypoint(b.x, b.z)]
}
function send(w, a, dest, kind, cargo) {
  a.job = -1
  a.load = 0
  a.trip = {
    dest,
    kind,
    cargo,
    path: road(a, dest < 0 ? capital : provinces[dest], w.seed),
    start: w.t,
  }
}
export function traveler(c, story) {
  if (!story || story.arrived) return
  const a = c.folk[story.actor]
  if (a?.trip && a.trip.start === story.start && a.trip.dest === story.dest) return a
}
function departure(w, t, a, msg) {
  const story = { actor: a.id, dest: t.id, start: a.trip.start, lead: msg }
  a.trip.story = story
  // Let the current journey finish before cutting to another traveler.
  if (!traveler(w.realm, w.realm.onAir)) w.realm.onAir = story
  record(w, t, msg, 6, story)
}
function finish(w, t, story, msg) {
  const c = w.realm
  const result = { ...story, arrived: true, end: w.t }
  if (c.onAir?.actor === story.actor && c.onAir.start === story.start) c.onAir = result
  record(w, t, msg, 9, result)
}
function launch(w) {
  const c = w.realm,
    options = c.towns.filter((t) => !t.dispatched)
  if (!options.length) return
  const id = c.priority?.shift()
  const value = (t) =>
    w.people.filter((a) => active(a) && a.food <= 1).length * (provinces[t.id].rich === 0 ? 2 : 0) +
    (w.tension > 60 && provinces[t.id].rich === 2 ? 4 : 0) +
    (t.id === w.trail ? 4 : 0) -
    ((t.id + 6 - w.seed) % 6) / 6
  const t = options.find((t) => t.id === id) ?? options.sort((a, b) => value(b) - value(a))[0]
  t.revision++
  if (t.source === 'FreeLLMAPI') t.until = w.t + 105
  const parent = c.towns
    .filter((s) => crew(c, s.id).length >= 7)
    .sort((a, b) => b.stock[0] - a.stock[0])[0]
  const emigrants = parent
    ? crew(c, parent.id)
        .filter((a) => !a.load)
        .slice(0, 3)
    : []
  const pioneers =
    emigrants.length === 3 ? emigrants : Array.from({ length: 3 }, () => make(c, -1, capital))
  // Workers can depart from different resource nodes. Follow whoever will reach the flag first.
  function travelSteps(a) {
    let steps = 0,
      at = a
    for (const waypoint of road(a, provinces[t.id], w.seed)) {
      steps += Math.max(
        1,
        Math.ceil(Math.hypot(waypoint.x - at.x, waypoint.z - at.z) / (0.25 * 1.9)),
      )
      at = waypoint
    }
    return steps
  }
  pioneers.sort((a, b) => travelSteps(a) - travelSteps(b))
  pioneers.forEach((a, i) => {
    send(w, a, t.id, 'found')
    a.trip.wait = w.t + i * 0.8
  })
  t.dispatched = true
  c.launch = w.t + 46
  const origin = pioneers[0].home < 0 ? 'the capital' : provinces[pioneers[0].home].name
  departure(
    w,
    t,
    pioneers[0],
    pioneers[0].name + ' and two others left ' + origin + ' to found ' + provinces[t.id].name + '.',
  )
}
function arrive(w, a) {
  const c = w.realm,
    { dest, kind, cargo, story } = a.trip,
    from = c.towns[a.home],
    t = c.towns[dest]
  delete a.trip
  if (kind === 'return') {
    if (cargo) from.stock[cargo.good] = Math.min(60, from.stock[cargo.good] + cargo.n)
    return
  }
  if (kind === 'haul') {
    const sent = cargo.n
    if (t) {
      const accepted = Math.min(cargo.n, 60 - t.stock[cargo.good])
      t.stock[cargo.good] += accepted
      cargo.n = accepted
      t.delivered += cargo.n
    } else {
      let fed = 0
      for (let i = 0; i < cargo.n; i++) {
        const p = w.people.filter(active).sort((a, b) => a.food - b.food)[0]
        if (p && p.food < 12) {
          p.food++
          fed++
        }
      }
      cargo.n = fed
    }
    if (cargo.n) {
      c.shipments++
      record(
        w,
        from,
        provinces[from.id].name +
          ' sent ' +
          cargo.n +
          ' ' +
          goods[cargo.good] +
          ' to ' +
          (t ? provinces[t.id].name : 'the capital') +
          '.',
        2,
      )
    }
    send(
      w,
      a,
      from.id,
      'return',
      sent > cargo.n ? { good: cargo.good, n: sent - cargo.n } : undefined,
    )
    return
  }
  a.home = dest
  t.arrivals++
  c.migrations++
  if (t.founded === null) {
    t.founded = w.t
    t.stock[0] = 8
    t.meal = w.t + 18
    t.grow = w.t + 24
    t.revision++
    const line = [
      'Three settlers. Four beds. Whoever snores gets two.',
      'The first zoning dispute is over the flag.',
      'The new council has more chairs than taxpayers.',
      'The founding charter fits on a lunch receipt.',
      'The town hall is currently a stick.',
      'The flag went up before the rent did.',
    ][t.id]
    const text = a.name + ' founded ' + provinces[dest].name + '. ' + line
    if (story) finish(w, t, story, text)
    else record(w, t, text, 9)
  }
  if (kind === 'move') {
    const old = provinces[from.id].name,
      home = provinces[dest].name
    const msg = a.fled
      ? a.name + ' left ' + old + ' for ' + home + ' after a missed meal.'
      : a.name +
        ' joined ' +
        home +
        ' for four grain. ' +
        (from.rival === dest && from.ban > w.t
          ? old + ' is still boycotting the new boss.'
          : 'The grain arrived before the resignation letter.')
    if (story) finish(w, t, story, msg)
    else record(w, t, msg, 6)
  }
}
export function nodes(id) {
  const p = provinces[id],
    dir = p.x > 0 ? -1 : 1
  return [
    id < 3 ? { x: p.x, z: p.z + 10 * (id === 1 ? -1 : 1) } : { x: p.x + dir * 6, z: p.z + 3 },
    { x: p.x + dir * 7, z: p.z - 3 },
    { x: p.x - dir * 6, z: p.z + 2 },
  ]
}
function walk(a, p, step) {
  const dx = p.x - a.x,
    dz = p.z - a.z,
    d = Math.hypot(dx, dz)
  if (d <= step) {
    a.x = p.x
    a.z = p.z
    return true
  }
  a.x += (dx * step) / d
  a.z += (dz * step) / d
  return false
}
function work(w, a, dt) {
  if (a.trip) {
    if (w.t < a.trip.wait) return
    const path = a.trip.path
    if (walk(a, path[0], dt * 1.9)) {
      path.shift()
      if (!path.length) arrive(w, a)
    }
    return
  }
  const t = w.realm.towns[a.home],
    p = provinces[a.home]
  if (a.job < 0) {
    const targets = [6 + crew(w.realm, t.id).length, 7, 5]
    if (t.policy === 0) targets[0] += 6
    if (t.policy === 1) {
      targets[1] += 5
      targets[2] += 4
    }
    const priority = targets.map(
      (n, i) =>
        n - t.stock[i] - w.realm.folk.filter((b) => b.home === a.home && b.job === i).length * 3,
    )
    a.job = priority.indexOf(Math.max(...priority))
  }
  const point = a.load ? p : nodes(t.id)[a.job]
  if (!walk(a, { x: point.x + ((a.id % 5) - 2) * 0.49, z: point.z + (a.id % 3) * 0.45 }, dt * 1.52))
    return
  if (!a.load) {
    if (a.job === 0 && t.drought > w.t && t.policy !== 0) {
      a.job = -1
      return
    }
    a.load = (p.rich === a.job ? 3 : 2) + (t.policy === 0 && a.job === 0 ? 1 : 0)
  } else {
    t.harvest[a.job] += a.load
    t.stock[a.job] = Math.min(60, t.stock[a.job] + a.load)
    a.load = 0
    a.job = -1
  }
}
function develop(w, t, dt) {
  const c = w.realm,
    locals = crew(c, t.id),
    n = locals.length,
    p = provinces[t.id]
  if (w.t >= t.meal) {
    t.meal += 18
    const need = n + (c.round % 6 === t.id ? Math.ceil(n / 2) : 0)
    t.hunger = Math.max(0, need - t.stock[0])
    t.stock[0] = Math.max(0, t.stock[0] - need)
  }
  if (!t.build && t.houses < 5 && t.stock[1] >= 6 && t.stock[2] >= 4 && n) {
    t.stock[1] -= 6
    t.stock[2] -= 4
    t.build = { progress: 0 }
  }
  if (t.build && n) {
    t.build.progress += (dt * (t.policy === 1 ? 2 : 1)) / 15
    if (t.build.progress >= 1) {
      t.houses++
      t.build = null
      if (t.houses === 1 || t.houses === 4)
        record(
          w,
          t,
          p.name + ' finished its ' + (t.houses === 1 ? 'first cottage.' : 'city hall.'),
          5,
        )
    }
  }
  if (w.t >= t.grow) {
    t.grow = w.t + 22
    const reserved = c.folk.filter(
      (a) => a.home === t.id || (a.trip?.dest === t.id && a.trip.kind === 'move'),
    ).length
    if (n >= 2 && reserved < beds(t) && t.stock[0] >= n + 5 && c.folk.length < 96) {
      t.stock[0] -= 5
      make(c, t.id, p)
      c.births++
    }
  }
}
function council(w) {
  const c = w.realm
  c.round++
  c.council = w.t + 32
  const dry = c.towns[(Math.floor(c.round / 3) + w.seed) % 6]
  if (c.round % 3 === 0 && dry.founded !== null) {
    dry.stock[0] = Math.floor(dry.stock[0] / 4)
    dry.drought = w.t + 36
    record(
      w,
      dry,
      'Drought at ' + provinces[dry.id].name + '. The granary lost three quarters of its grain.',
      5,
    )
  }
  const live = c.towns.filter((t) => t.founded !== null)
  for (const t of live) {
    const neighbors = live.filter((s) => s !== t)
    const other = neighbors[(c.round + t.id) % neighbors.length]
    const people = crew(c, t.id),
      n = people.length
    if (t.until <= w.t) {
      t.revision++
      t.source = 'Local'
      t.policy = t.hunger ? 0 : t.houses < 1 ? 1 : [2, 3, 4, 0, 2][(c.round + t.id + w.seed) % 5]
    }
    if (t.hunger && n > 4) {
      const refuge = neighbors.find(
        (s) =>
          s.stock[0] >= 10 &&
          c.folk.filter((a) => a.home === s.id || (a.trip?.kind === 'move' && a.trip.dest === s.id))
            .length < beds(s),
      )
      if (refuge) {
        people[0].fled = true
        send(w, people[0], refuge.id, 'move')
      }
      continue
    }
    if (t.policy === 4 && other) {
      if (t.ban <= w.t) {
        t.rival = other.id
        t.ban = w.t + 57
        c.disputes++
        w.tension = Math.min(100, w.tension + 3)
        record(
          w,
          t,
          provinces[t.id].name +
            ' banned imports from ' +
            provinces[other.id].name +
            '. ' +
            [
              'Even the bees need paperwork.',
              'The border guard is a scarecrow.',
              'The mayor exempted his own lunch.',
              'Both sides claim the same wheelbarrow.',
            ][(t.id + c.disputes) % 4],
          7,
        )
      }
      continue
    }
    if (other && t.policy === 3) {
      const donor = neighbors
        .filter((s) => crew(c, s.id).length >= 5)
        .sort((a, b) => b.hunger - a.hunger || crew(c, b.id).length - crew(c, a.id).length)[0]
      const worker = donor && crew(c, donor.id).find((a) => !a.load)
      if (
        worker &&
        t.stock[0] >= 4 &&
        c.folk.filter((a) => a.home === t.id || (a.trip?.kind === 'move' && a.trip.dest === t.id))
          .length < beds(t)
      ) {
        t.stock[0] -= 4
        worker.fled = false
        send(w, worker, t.id, 'move')
        donor.rival = t.id
        donor.ban = w.t + 48
        c.disputes++
        departure(
          w,
          t,
          worker,
          provinces[t.id].name +
            ' spent four grain to poach ' +
            worker.name +
            '. ' +
            provinces[donor.id].name +
            ' closed the border.',
        )
      }
    }
    if (t.policy !== 2 || n < 3) continue
    const carrier = people.find((a) => !a.load)
    if (!carrier) continue
    const dest = neighbors
      .filter(
        (s) =>
          s.stock[provinces[t.id].rich] <= 56 &&
          !((s.rival === t.id && s.ban > w.t) || (t.rival === s.id && t.ban > w.t)),
      )
      .sort((a, b) => a.stock[provinces[t.id].rich] - b.stock[provinces[t.id].rich])[0]
    const aid = !dest || w.people.some((p) => active(p) && !p.food)
    const good = aid ? 0 : provinces[t.id].rich
    if (t.stock[good] >= 4 + (good === 0 ? n : 0)) {
      t.stock[good] -= 4
      send(w, carrier, aid ? -1 : dest.id, 'haul', { good, n: 4 })
    }
  }
}
export function advanceRealm(w) {
  const c = w.realm
  if (!c || w.t < c.next) return
  const dt = 0.25
  c.next += dt
  for (const t of c.towns)
    if (!active(w.people[t.patron])) {
      t.patron = sponsor(w, t.id)
      t.revision++
      t.source = 'Local'
      t.until = 0
      c.priority = c.priority?.filter((i) => i !== t.id)
    }
  if (w.t >= c.launch && c.towns.some((t) => !t.dispatched)) launch(w)
  for (const a of c.folk) work(w, a, dt)
  for (const t of c.towns) if (t.founded !== null) develop(w, t, dt)
  if (w.t >= c.council) council(w)
}
