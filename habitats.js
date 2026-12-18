import { present } from './generations.js'
import { bend, sites as stalls } from './frontier.js'
// Living habitats are deterministic and bounded: surplus fruit seeds gardens,
// ducks nest, hatch and migrate, and footprints become vegetation.
export const habitatCap = 10
export const duckCap = 8
export const nestCap = 3
export const MAX_FOOTPRINTS = 8

const inside = (x, z) => Math.abs(x) <= 15 && Math.abs(z) <= 14
const round = (n) => Math.round(n * 10) / 10

export function habitats(w) {
  const h = (w.habitat ??= {
    serial: 0,
    gardens: [],
    nests: [],
    ducks: [],
    footprints: [],
    next: w.t + 18,
    migrated: 0,
    harvested: 0,
  })
  h.gardens ??= []
  h.nests ??= []
  h.ducks ??= []
  h.footprints ??= []
  for (const n of h.nests) n.food ??= 0
  h.surplus ??= 0
  return h
}

function blocked(w, x, z, gap = 2.1) {
  if (!inside(x, z)) return true
  if (Math.abs(x - bend(z, w.seed)) < 2.45) return true
  if (w.sites.some((s) => Math.hypot(s.x - x, s.z - z) < gap)) return true
  if (stalls.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < gap)) return true
  if (w.harbor?.bridge && Math.abs(z - 4.5) < 1.5 && Math.abs(x - bend(4.5, w.seed)) < 3.5)
    return true
  // Keep the pier and fairground clear of plantings.
  if (Math.abs(x - (bend(7, w.seed) - 2.15)) < 1.9 && Math.abs(z - 7) < 2) return true
  if (Math.hypot(x - (bend(10, w.seed) + 3.65), z - 10) < 3.4) return true
  if (Math.abs(x - (bend(7, w.seed) - 2)) < 3.8 && z > 4 && z < 10) return true
  return false
}

function news(w, msg, id, score, place) {
  const h = habitats(w)
  w.events.unshift({ type: 'habitat', msg, t: w.t, i: id, score, place, habitat: true })
  w.events.length = Math.min(100, w.events.length)
  if (score) {
    h.focus = w.t + 5
    h.place = place
  }
}

function fruitCount(w) {
  return w.harbor?.stock?.[0] || 0
}

function spawnGarden(w) {
  const h = habitats(w)
  if (h.gardens.length >= habitatCap) return
  const spots = [
    [-11.5, -8.5],
    [-14.5, -8.5],
    [0.5, -6.5],
    [4.5, 5.5],
    [-12.5, 9.5],
    [-8.5, 10.5],
    [7.5, 5.5],
    [8.5, -13.5],
    [13.5, 10.5],
    [-4, 8],
    [-9.5, -4.5],
    [-16.5, 3.5],
    [6.5, 1.5],
  ].map(([x, z], i) => ({ x: x + (((w.seed + i * 3) % 3) - 1) * 0.5, z }))
  const list = [...spots.slice(h.serial % spots.length), ...spots]
  for (const p of list) {
    if (blocked(w, p.x, p.z, 1.8)) continue
    if (h.gardens.some((g) => Math.hypot(g.x - p.x, g.z - p.z) < 1.35)) continue
    const garden = { id: h.serial++, x: p.x, z: p.z, planted: w.t, stage: 0, since: w.t }
    h.gardens.push(garden)
    if (garden.id === 0)
      news(w, 'A moonfruit sapling sprouted behind the village.', garden.id, 7, 'garden')
    return garden
  }
}

function growGardens(w) {
  const h = habitats(w)
  for (const g of h.gardens) {
    if (g.fired) {
      if (g.stage === 2) {
        if (g.regrow == null) g.regrow = w.t + 40
        else if (w.t >= g.regrow + 1) {
          g.stage = 3
          g.since = w.t
          delete g.regrow
        }
      }
      continue
    }
    if (g.regrow != null) {
      if (w.t > g.regrow) {
        g.stage = 3
        g.since = w.t
        delete g.regrow
      }
      continue
    }
    if (g.stage >= 3 || w.t - g.since < 22) continue
    g.stage++
    g.since = w.t
    if (g.stage === 3 && g.id === 0)
      news(w, 'The first garden behind town is full of glowing moonfruit.', g.id, 5, 'garden')
  }
  if (fruitCount(w) > 0 && w.t - (h.lastFruit || 0) > 38) {
    h.lastFruit = w.t
    if (h.gardens.length < habitatCap && w.t >= h.next) {
      h.next = w.t + (h.gardens.length < 4 ? 30 : 115)
      spawnGarden(w)
    }
  }
  if (h.gardens.length < habitatCap && w.t >= h.next && fruitCount(w) > 0) {
    spawnGarden(w)
    h.next = w.t + 30
  }
}

function spawnNest(w) {
  const h = habitats(w)
  if (h.nests.length >= nestCap) return
  const g = h.gardens[(h.nests.length * 2) % Math.max(1, h.gardens.length)]
  if (!g) return
  const spots = [
    [1.5, 0.9],
    [-1.5, 0.9],
    [0.4, -1.5],
    [0, 1.6],
  ].map(([dx, dz]) => ({ x: g.x + dx, z: g.z + dz }))
  const spot = spots.find(
    (p) =>
      !blocked(w, p.x, p.z, 1) &&
      !h.gardens.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 0.9) &&
      !h.nests.some((n) => Math.hypot(n.x - p.x, n.z - p.z) < 1.5),
  )
  if (!spot) return
  const nest = {
    id: h.nests.length + 1,
    x: spot.x,
    z: spot.z,
    since: w.t,
    food: 0,
    ducks: [],
    nextHatch: 0,
  }
  h.nests.push(nest)
  news(w, 'A duck built a nest near the garden.', nest.id, 6, 'nest')
}

function hatchDuck(w, nest) {
  const h = habitats(w)
  if (h.ducks.length >= duckCap) return false
  const duck = {
    id: h.ducks.length + 1,
    x: nest.x,
    z: nest.z,
    nest: nest.id,
    since: w.t,
    nextFeed: w.t + 12,
  }
  h.ducks.push(duck)
  nest.ducks.push(duck.id)
  return true
}

function duckStep(w, duck) {
  const h = habitats(w)
  const t = w.t
  if (duck.away) {
    const home = h.nests.find((n) => n.id === duck.nest) || h.nests[0]
    if (t >= (duck.return || 0)) {
      duck.away = false
      duck.since = t
      if (home) {
        duck.nest = home.id
        duck.x = home.x
        duck.z = home.z
        if (!home.ducks.includes(duck.id)) home.ducks.push(duck.id)
      }
    }
    return
  }
  const own = h.nests.find((n) => n.id === duck.nest) || h.nests[0]
  if (!own) return
  if (t < (duck.nextFeed || 0)) return
  duck.nextFeed = t + 16
  const stock = fruitCount(w)
  if (stock > 0 && t - (h.lastSurplus || 0) > 12) {
    h.lastSurplus = t
    h.surplus = Math.min(6, (h.surplus || 0) + 1)
  }
  // Nests compete for surplus orchard fruit; the emptiest nest gets it first.
  const target = h.nests
    .slice()
    .sort(
      (a, b) =>
        a.food - b.food ||
        Math.hypot(duck.x - a.x, duck.z - a.z) - Math.hypot(duck.x - b.x, duck.z - b.z),
    )[0]
  if (!stock && h.surplus) {
    h.surplus = 0
    h.lastSurplus = t
  }
  if (!stock && h.surplus === 0 && h.nests.every((n) => n.food === 0)) {
    // An orchard shortage empties the nests, so one duck goes looking downstream.
    h.lastSurplus = t + 100
  }
  if (stock > 0 && h.surplus > 0 && target.food < 2) {
    h.surplus--
    target.food++
    if (target !== own) {
      own.ducks = own.ducks.filter((id) => id !== duck.id)
      target.ducks.push(duck.id)
      duck.nest = target.id
    }
    duck.x = target.x + (duck.id % 2 ? 0.5 : -0.5)
    duck.z = target.z + (duck.id % 3 ? 0.3 : -0.25)
    if (target.food >= 2 && !target.nextHatch) target.nextHatch = t + 22
  } else if (!stock && duck.id % 2 === 0) {
    duck.away = true
    duck.return = t + 40
    own.ducks = own.ducks.filter((id) => id !== duck.id)
    h.migrated = (h.migrated || 0) + 1
    if (t - (h.lastMigration || 0) > 75) {
      h.lastMigration = t
      news(w, 'A duck migrated downstream for a better pond.', duck.id, 4, 'nest')
    }
  }
  for (const nest of h.nests) {
    if (!nest.nextHatch || t < nest.nextHatch) continue
    if (nest.food < 1 || nest.ducks.length >= 2) {
      nest.nextHatch = 0
      continue
    }
    nest.food--
    if (hatchDuck(w, nest)) {
      nest.nextHatch = nest.food >= 2 ? t + 29 : 0
      news(w, 'A duckling hatched near the garden.', nest.id, 7, 'nest')
    } else nest.nextHatch = 0
  }
}

function nearestGarden(h, x, z) {
  return h.gardens
    .slice()
    .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0]
}

function pressure(w, p) {
  const h = habitats(w)
  const garden = nearestGarden(h, p.x, p.z)
  if (!garden || Math.hypot(garden.x - p.x, garden.z - p.z) > 2.4) return
  if (w.t - (h.lastPressure || 0) < 8) return
  const flock = h.ducks.find((d) => !d.away && Math.hypot(d.x - p.x, d.z - p.z) < 2.3)
  if (!flock) return
  h.lastPressure = w.t
  flock.nextFeed = w.t + 48
  h.pressured = (h.pressured || 0) + 1
  if (w.t - (h.lastScare || 0) > 110) {
    h.lastScare = w.t
    news(w, p.name + ' shooed a duck away from the garden.', p.i, 4, 'nest')
  }
}

export function advanceHabitats(w) {
  const h = habitats(w)
  growGardens(w)
  if (fruitCount(w) > 0 && h.nests.length < nestCap && w.t - (h.lastNest || 0) > 60) {
    h.lastNest = w.t
    spawnNest(w)
  }
  if (!h.ducks.length && h.gardens.length) {
    // A garden invites its first duck once the orchard has fruit.
    if (fruitCount(w) > 0)
      hatchDuck(w, { id: 0, x: h.gardens[0].x + 1.1, z: h.gardens[0].z + 0.5, ducks: [] })
  }
  for (const d of h.ducks.slice()) duckStep(w, d)
  for (const p of w.people.filter((p) => present(p)).slice(0, 16)) pressure(w, p)
  for (const p of w.people.filter((p) => present(p)).slice(0, 16)) {
    if (p.dest && Math.hypot(p.x - p.dest.x, p.z - p.dest.z) > 0.35) {
      const last = h.footprints[0]
      if (!last || Math.hypot(last.x - p.x, last.z - p.z) > 1.15) {
        const seed = (h.serial * 19 + p.i * 11 + Math.floor(w.t)) % 100
        h.footprints.unshift({
          x: round(p.x),
          z: round(p.z),
          t: w.t,
          kind: seed % 5 === 0 ? 'flower' : seed % 3 === 0 ? 'grass' : 'footprint',
        })
        h.footprints.length = Math.min(h.footprints.length, MAX_FOOTPRINTS)
      }
    }
  }
  if (h.ducks.length > duckCap) h.ducks.length = duckCap
  if (h.gardens.length > habitatCap) h.gardens.length = habitatCap
  if (h.nests.length > nestCap) h.nests.length = nestCap
}

export function habitatJob(w, a, r) {
  const h = habitats(w)
  const g = h.gardens.find(
    (g) => g.stage === 3 && !g.fired && Math.hypot(g.x - a.x, g.z - a.z) < 14,
  )
  if (!g || (a.food > 2 ? r() > 0.13 : r() > 0.4)) return null
  return g
}

export function harvestGarden(w, a) {
  const h = habitats(w)
  const g = h.gardens.find(
    (g) => g.stage === 3 && !g.fired && Math.hypot(g.x - a.x, g.z - a.z) < 3.2,
  )
  if (!g || a.food >= 12) return false
  a.food = Math.min(12, a.food + 2)
  h.harvested = (h.harvested || 0) + 1
  g.stage = 2
  g.since = w.t
  g.regrow = w.t + 40
  h.focus = w.t + 4
  h.place = 'garden'
  w.tension = Math.max(0, w.tension - 1)
  return true
}

export function footprintCrops(w) {
  const h = w.habitat
  if (!h) return []
  return h.footprints
    .filter((p) => p.kind !== 'footprint')
    .slice(0, 8)
    .map((p) => ({ ...p, stage: Math.min(3, 1 + Math.floor((w.t - p.t) / 30)) }))
}
