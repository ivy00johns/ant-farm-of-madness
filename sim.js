import {advanceRealm} from './civilizations.js'
import { advancePier } from './franchise.js'
import { deposit, withdraw } from './inquiry.js'
import { launch, advanceBarge, salvage } from './swindle.js'
import { commerce, advanceCommerce } from './commerce.js'
import { active as resident, present } from './generations.js'
import { frontier, advance, assemble, customer, checkout, sites, bend } from './frontier.js'
import { nextMove } from './brain.js'
import { interrupt, openMic } from './banter.js'
import { plant, assignment, tell, overhear } from './gossip.js'
import { habitats, advanceHabitats, harvestGarden, habitatJob } from './habitats.js'
import { businesses, advanceBusinesses } from './business.js'
import { advanceRiverLife } from './riverbugs.js'
import {
  advanceNewspaper,
  advanceStoryteller,
  dispatchStoryteller,
  storyBeat,
} from './newspaper.js'
import {
  generations,
  restoreRoster,
  advanceGenerations,
  personAt,
  alive,
  aliveAt,
  apprenticeBonus,
  generationCap,
  toolsFor,
} from './generations.js'
import { initSociety, allies, exchange, govern, remark, localScene } from './society.js'
export const names = [
  'Pip',
  'Mochi',
  'Juniper',
  'Bram',
  'Cleo',
  'Otis',
  'Wren',
  'Finn',
  'Maple',
  'Ivy',
  'Ash',
  'Nell',
  'Kit',
  'Luna',
  'Bea',
  'Teo',
]
export const colors = [
  '#ec5452',
  '#9658d5',
  '#149980',
  '#417edb',
  '#e88528',
  '#d55192',
  '#438842',
  '#a45834',
]
export const roles = [
  'Restless inventor',
  'Mischief maker',
  'Village healer',
  'Master builder',
  'Orchard keeper',
  'Hopeless romantic',
  'Peacemaker',
  'Troublemaker',
]
export const themes = [
  ['Honeybrook', '#a9d961', '#70b445', '#ec5535', '#ffc544', '#29c5d5'],
  ['Plum Hollow', '#bad578', '#f790ae', '#8456ad', '#e86385', '#54bbdd'],
  ['Cider Bend', '#d7c16b', '#ef832f', '#276f84', '#ffcd43', '#57bfb2'],
]
export function random(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
export const river = bend
export const reach = 36
export const fields = [
  { name: 'Cider Hill', x: -26, z: -19 },
  { name: 'Honey Hollow', x: -24, z: 20 },
  { name: 'Goldgrain', x: 26, z: -13 },
]
const distant = (p) => Math.abs(p.x) > 17 || Math.abs(p.z) > 15

export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export function add(w, x, z) {
  const g = w.generation
  let i = g ? g.nextId : w.people.length
  if (i >= names.length || w.people.length >= generationCap) return
  if (g) {
    const archived = [...g.retired, ...g.museum].map((r) => r.i)
    if (archived.includes(i)) i = Math.max(i, ...archived) + 1
    if (i >= names.length || w.people.length >= generationCap) return
    g.nextId = Math.max(g.nextId, i + 1)
  }
  let a = {
    i,
    x,
    z,
    name: names[i],
    food: 3,
    bonds: {},
    rep: 0,
    work: 0,
    action: 'Resting',
    wait: 1 + i * 0.72,
    angle: 0,
    age: 4 + ((i * 5 + w.seed * 3) % 5),
    generation: 0,
    tool: toolsFor(i),
    retiresAt: 380 + i * 190 + w.seed * 13,
  }
  w.people.push(a)
  return a
}
export const person = (w, i) => personAt(w, i)
export const living = (w) => alive(w)
export function story(w, type, msg, a, impact = 0) {
  w.tension = Math.min(100, Math.max(0, w.tension + impact))
  let recent = w.events.some((e) => e.msg === msg && w.t - e.t < 60)
  let score =
    ({ fire: 10, home: 7, rain: 8, chat: 5, theft: 6, heart: 2 }[type] || 1) +
    (msg.includes('peace') || msg.includes('betrayed') || msg.includes('even with') ? 3 : 0) -
    (recent ? 5 : 0)
  let e = { type, msg, i: a?.i, t: w.t, score }
  if (a && ['theft', 'heart', 'chat'].includes(type) && a.friend != null) e.other = a.friend
  if (a && type === 'fire') e.site = a.target ?? a.i
  if (a && type === 'home' && a.target != null) e.site = a.target
  if (
    !recent &&
    w.t > 0 &&
    score >= 5 &&
    !msg.includes('“') &&
    !msg.includes('whispered') &&
    !msg.includes('arrived') &&
    !msg.includes('ashes') &&
    !msg.includes('You set') &&
    !msg.includes('Lightning')
  )
    remark(w, e, type === 'theft' ? w.people[e.other] : a, type)
  localScene(w, e, a)
  w.events.unshift(e)
  w.events.length = Math.min(w.events.length, 100)
  if (e.quote && e.reply && a) overhear(w, a, w.people[e.other], e)
  else if (type === 'heart' && a && a.action === 'Sharing' && !msg.includes('sky') && w.t > 0)
    overhear(w, a, w.people[e.other], e)
}
export function create(seed = 0) {
  let w = {
    seed,
    t: 0,
    tension: 21,
    people: [],
    events: [],
    wear: {},
    sites: [],
    rain: 0,
    crisis: 85,
    style: 1,
  }
  let shift = [0, 1, -1][seed]
  ;[
    [-8, -3, 'Cottage'],
    [-1, -11, 'Mill'],
    [4, -6, 'Bakery'],
    [-13, 5, 'Lodge'],
    [-14, -3, 'Cottage'],
    [13, -6, 'Lodge'],
    [-12, -12, 'Bakery'],
  ].forEach(([x, z, kind], i) =>
    w.sites.push({
      x: i === 5 ? 14 : x + shift,
      z: i === 5 ? -5 : z + shift * (i % 2 ? 1 : -1),
      kind,
      p: i < 4 ? 1 : 0,
      fire: 0,
      owner: i,
    }),
  )
  ;[
    [-3, 2],
    [1, 3],
    [4, 0],
    [-5, -2],
    [2, -4],
    [-2, -5],
    [6, 2],
    [-7, 4],
  ].forEach(([x, z]) => add(w, x, z))
  initSociety(w)
  generations(w)
  story(w, 'home', themes[seed][0] + ' was founded by eight settlers.', w.people[0])
  give(w, w.people[2], w.people[0])
  give(w, w.people[1], w.people[3], true)
  const opening = w.events[0]
  opening.other = 3
  w.civic.lastSpeech = 0
  const lines = [
    [
      'Mochi. I marked that loaf with my initials.',
      'I know. I ate around them.',
      'You left me two holes and a B.',
    ],
    [
      'I built you a shelf. You stole my breakfast.',
      'It’s a beautiful shelf. I put your plate on it.',
      'I’m taking the shelf back.',
    ],
    [
      'That loaf was my entire fee for the bakery.',
      'You should’ve asked for a percentage.',
      'I’m about to own a percentage of your house.',
    ],
  ][seed]
  opening.quote = { i: 3, text: lines[0] }
  opening.reply = { i: 1, text: lines[1] }
  opening.retort = { i: 3, text: lines[2] }
  // Reconstruct the founding walks from the landing to the first doorsteps.
  for (let site of w.sites.filter((s) => s.p)) {
    let x = river(1, seed),
      z = 1
    for (let n = 0; n <= 120; n++) {
      let t = n / 120,
        px = x + (site.x - x) * t,
        pz = z + (site.z + 2.2 - z) * t + Math.sin(t * 6.28) * 0.52
      if (px < river(pz, seed) - 2) w.wear[Math.round(px * 2) + ',' + Math.round(pz * 2)] = 3.1
    }
  }
  return w
}
function give(w, a, b, theft = false) {
  if ((theft ? b : a).food <= 0) return
  let n = theft ? -1 : 1
  a.food -= n
  b.food += n
  let old = b.bonds[a.i] || 0
  b.bonds[a.i] = Math.max(-3, Math.min(3, old + n))
  if (w.t > 0 && exchange(w, a, b, theft)) return
  if (theft && a.bonds[b.i] < 0) {
    a.bonds[b.i]++
    story(w, 'theft', a.name + ' got even with ' + b.name + ' by stealing a loaf.', a, 8)
    return
  }
  story(
    w,
    theft ? 'theft' : 'heart',
    theft
      ? a.name +
          (old > 0 ? ' betrayed ' : ' stole bread from ') +
          b.name +
          (old > 0 ? ' with a theft.' : '.')
      : a.name + (old < 0 ? ' offered a peace gift to ' : ' shared bread with ') + b.name + '.',
    a,
    theft ? 12 : old < 0 ? -5 : -1,
  )
}
export const marketPlot = { owner: 7, kind: 'Market', x: -2, z: 6 }
export function commissionMarket(w) {
  if (w.sites[7] || w.civic.treasury < 3) return false
  withdraw(w.civic, 3)
  w.sites.push({
    ...marketPlot,
    p: 0,
    fire: 0,
    stock: 3,
    served: 0,
    rebuild: {
      since: w.t,
      fresh: true,
      clear: 12,
      loads: 0,
      need: 6,
      crew: [],
    },
  })
  story(w, 'home', 'The village set aside three loaves for a covered market.', null, 0)
  w.events[0].site = 7
  return true
}
const readyAt = (job) => job.since + (job.fresh ? 0 : 24)
export const yards = [
  { x: -6, z: 5 },
  { x: 4, z: 0 },
]
function ruins(w, s) {
  s.p = 0
  s.fire = 0
  s.ruin = true
  s.rebuild = {
    since: w.t,
    clear: 0,
    loads: 0,
    need: s.kind === 'Market' ? 6 : s.kind === 'Mill' ? 5 : s.kind === 'Cottage' ? 3 : 4,
    crew: [],
  }
  for (const a of w.people)
    if (a.target === s.owner) {
      a.target = null
      a.dest = null
      a.action = 'Resting'
    }
}
export function collapse(w, s, lightning = false) {
  ruins(w, s)
  story(
    w,
    'fire',
    (lightning ? 'Lightning destroyed the ' : 'The ') +
      s.kind.toLowerCase() +
      (lightning ? '!' : ' fell to ashes.'),
    w.people[s.owner],
    lightning ? 30 : 10,
  )
  w.events[0].site = s.owner
}
export function workStage(w, s) {
  const job = s.rebuild
  if (!job) return ''
  if (s.fire) return 'Burning'
  const hot = Math.ceil(readyAt(job) - w.t)
  if (hot > 0) return 'Ruins · ' + hot + 's to cool'
  if (job.clear < 12) return 'Clearing · ' + Math.floor((job.clear / 12) * 100) + '%'
  if (job.loads < job.need) return 'Supplies · ' + job.loads + '/' + job.need
  return (
    (s.p < 0.44 ? 'Framing' : s.p < 0.76 ? 'Walls' : 'Roof') + ' · ' + Math.floor(s.p * 100) + '%'
  )
}
function workplace(s, a) {
  return {
    x: s.x + (s.rebuild ? (a.workSide || 1) * 0.85 : a.i % 2 ? 0.85 : -0.85),
    z: s.z + (s.kind === 'Clocktower' ? -2.55 : 2.55),
  }
}
function jobStep(w, s, a, dt) {
  const job = s.rebuild
  if (openSite(w, 'Clocktower')) dt *= 1.5
  if (w.t < readyAt(job)) {
    a.dest = null
    a.target = null
    return
  }
  const go = (action, dest) => {
    a.action = action
    a.dest = dest
    finishPlan(a, w)
  }
  if (a.action === 'Fetching') {
    go('Hauling', workplace(s, a))
    return
  }
  if (!job.crew.includes(a.i)) job.crew.push(a.i)
  if (a.action === 'Hauling') {
    job.loads = Math.min(job.need, job.loads + 1)
    a.action = 'Building'
  }
  if (job.clear < 12) {
    a.action = 'Clearing'
    job.clear = Math.min(12, job.clear + dt)
    return
  }
  const reserved = w.people.filter(
    (p) => p.target === s.owner && p.dest && ['Fetching', 'Hauling'].includes(p.action),
  ).length
  if (job.loads + reserved < job.need) {
    go(
      'Fetching',
      s.kind === 'Clocktower'
        ? { x: 15, z: 0 }
        : { ...yards[(job.loads + reserved) % yards.length] },
    )
    return
  }
  a.action = 'Building'
  // Each delivery unlocks another section. No materials means no progress.
  const limit = job.loads / job.need
  s.p = Math.min(limit, s.p + dt / (16 + job.need * 5))
  if (s.p < 1) return
  s.ruin = false
  if (!job.fresh) s.restored = (s.restored || 0) + 1
  delete s.rebuild
  const record = w.boom?.founders.find((f) => f.owner === s.owner)
  if (record && job.fresh) record.opened = w.t
  for (const i of job.crew) {
    const p = w.people[i]
    p.work++
    p.rep = Math.min(5, p.rep + 1)
  }
  story(
    w,
    'home',
    job.crew.map((i) => w.people[i].name).join(' & ') +
      (job.fresh ? ' opened the ' : ' rebuilt the ') +
      s.kind.toLowerCase() +
      ' in ' +
      Math.round(w.t - job.since) +
      's.',
    a,
    -8,
  )
  w.events[0].site = s.owner
  a.action = 'Resting'
  a.dest = null
  a.target = null
}

function plan(w, a, r) {
  if (assemble(w, a)) return finishPlan(a, w)
  const line = w.commerce?.routes.find((h) => h.phase === 2 && h.worker === a.i)
  if (line && a.food && !(a.picketUntil > w.t) && !w.sites.some((s) => s.fire)) {
    const [x, z] = sites[line.r]
    a.action = 'Picketing'
    a.friend = a.target = null
    delete a.aiMove
    a.dest = { x, z: z + 1.7 }
    a.picketUntil = w.t + 26
    return finishPlan(a, w)
  }
  let others = w.people.filter((b) => b !== a && present(b)),
    pick = (list) => (list.length ? list[Math.floor(r() * list.length)] : a)
  let b = others.find((b) => a.bonds[b.i] < 0 && b.food > 0) || pick(others)
  let site =
    w.sites.find((s) => s.fire > 0) ||
    w.sites.find(
      (s) =>
        s.rebuild &&
        w.t >= readyAt(s.rebuild) &&
        w.people.filter((p) => p.dest && p.target === s.owner).length < 2,
    ) ||
    w.sites.find((s) => !s.rebuild && s.p < 1 && !w.people.some((p) => p.target === s.owner))
  const market = w.sites[7]
  let friends = allies(w, a).filter((p) => present(p))
  let needy = friends.find((f) => f.food === 0)
  if (a.rumor) {
    plant(w, a, a.rumor)
    delete a.rumor
  }
  const gossip = assignment(w, a)
  delete a.thread
  let act = a.plan
  if (gossip && !site?.fire) {
    a.thread = gossip.id
    act = 'Talking'
    b = gossip.b
  }
  delete a.plan
  const show = w.boom?.show
  if (
    show &&
    !site?.fire &&
    !a.thread &&
    a.attended !== show.since &&
    (show.pair.includes(a.i) || a.i % 3 !== w.civic.term % 3)
  )
    act = 'Judging'
  delete a.aiMove
  if (
    !act &&
    !site?.fire &&
    w.harbor?.partyUntil > w.t + 6 &&
    a.danced !== w.harbor.festivalDay &&
    !w.civic.race &&
    !w.harbor.raid
  )
    act = 'Dancing'
  if (!act && !site?.fire) {
    const choice = nextMove(w, a, site)
    if (choice) {
      act = choice.action
      if (choice.target != null) b = w.people[choice.target]
      if (choice.action === 'Shopping') a.store = choice.store
      a.aiMove = choice
    }
  }
  if (
    !act &&
    w.harbor?.arrived &&
    !site?.fire &&
    !w.people.some((p) => p.dest && p.action === 'Docking' && p.voyage === w.harbor.voyages)
  )
    act = 'Docking'
  if (
    !act &&
    !site?.fire &&
    !w.civic.race &&
    w.frontier?.shops.length &&
    w.t >= (a.shopAfter || 0)
  ) {
    const shop = customer(w, a)
    if (shop && (!a.buys || a.food < 2 || Math.floor(w.t / 8 + a.i) % 3 === 0)) {
      act = 'Shopping'
      a.store = shop.route
    }
  }
  if (!act) {
    const garden = w.habitat && w.harbor?.stock?.[0] ? habitatJob(w, a, r) : null
    if (garden) {
      a.garden = garden.id
      act = 'Tending'
    } else if (site && (site.fire || (site.rebuild && !w.civic.race && r() < 0.55) || r() < 0.25))
      act = 'Building'
    else if (!a.food && market?.p === 1 && !market.fire && market.stock) act = 'Collecting'
    else if (w.civic.race && a.rallied !== w.civic.race.ends) {
      act = 'Rally'
      a.rallied = w.civic.race.ends
    } else if (needy && a.food > 1) {
      act = 'Sharing'
      b = needy
    } else if (
      w.style &&
      friends.length &&
      r() < 0.05 * w.style + (a.food === 0 ? 0.22 : 0) &&
      friends.some((f) => f.food > 0)
    ) {
      act = 'Stealing'
      b = pick(friends.filter((f) => f.food > 0))
    } else if (
      w.style &&
      a.bonds[b.i] < 0 &&
      w.tension > 29 &&
      w.t > (w.lastFire || 0) + 70 &&
      !w.rain &&
      w.sites[b.i]?.p === 1 &&
      r() < 0.22 * w.style
    ) {
      site = w.sites[b.i]
      act = 'Sabotage'
    } else if (!a.food || (a.food < 5 && r() < 0.2)) act = 'Foraging'
    else if (w.tension < 60 && a.bonds[b.i] < 0 && r() < 0.29) act = 'Stealing'
    else
      act = pick([
        'Walking',
        'Walking',
        'Sharing',
        'Talking',
        'Talking',
        a.i % 3 === 1 && w.tension < 62 ? 'Stealing' : 'Sharing',
      ])
  }
  if (!a.aiMove && act === 'Sharing' && friends.length && r() < 0.38) b = pick(friends)
  if (act === 'Building' && !site) act = 'Walking'
  if (act === 'Stealing' && !b.food) act = 'Foraging'
  if (act === 'Sharing' && !a.food) act = 'Foraging'
  a.action = act
  a.target = null
  a.friend = null
  if (act === 'Building' || act === 'Sabotage') {
    a.target = site.owner
    if (site.rebuild) {
      const other = w.people.find((p) => p !== a && p.dest && p.target === site.owner)
      a.workSide = other ? -(other.workSide || 1) : 1
    }
    a.dest = site.rebuild ? workplace(site, a) : { x: site.x, z: site.z + 2.55 }
  }
  if (act === 'Shopping') {
    const [x, z] = sites[a.store]
    a.dest = { x, z: z + 1.6 }
    return finishPlan(a, w)
  }
  if (act === 'Tending') {
    const g = w.habitat?.gardens.find((g) => g.id === a.garden)
    a.dest = g ? { x: g.x, z: g.z + 0.9 } : null
    if (!a.dest) {
      a.action = 'Walking'
      act = 'Walking'
    } else return finishPlan(a, w)
  }
  if (act === 'Dancing') {
    const z = 8.5 + (a.i % 3) * 0.5
    a.dest = { x: river(z, w.seed) + 2.95 + (a.i % 2) * 0.95, z }
    return finishPlan(a, w)
  }
  if (act === 'Docking') {
    a.voyage = w.harbor.voyages
    a.dest = dock(w)
    return finishPlan(a, w)
  }
  if (act === 'Rally' && !w.civic.race) {
    a.action = 'Walking'
    act = 'Walking'
  }
  if (act === 'Building' || act === 'Sabotage') return finishPlan(a, w)
  if (act === 'Rally') {
    a.rallied = w.civic.race.ends
    let j = w.civic.race.ids.indexOf(a.i)
    a.dest =
      j >= 0
        ? { x: j ? 1.75 : -0.75, z: 1 }
        : { x: ((a.i % 6) - 2.5) * 1.48, z: 4.4 + Math.floor(a.i / 6) * 1.45 }
  } else if (act === 'Judging') {
    const tent = openSite(w, 'Big Top')
    a.attended = show.since
    const k = show.pair.indexOf(a.i)
    a.dest =
      k >= 0
        ? { x: tent.x + (k ? 1 : -1), z: tent.z + 2.6 }
        : {
            x: tent.x + ((a.i % 6) - 2.5) * 1.2,
            z: tent.z + 3.7 + Math.floor(a.i / 6) * 1.05,
          }
  } else if (act === 'Collecting') a.dest = workplace(market, a)
  else if (act === 'Foraging') {
    const field = fields[w.trail]
    // One long haul at a time. Hungry residents still forage locally.
    if (field && a.food && !w.people.some((p) => p.dest?.field != null)) {
      a.dest = { x: field.x, z: field.z, field: w.trail }
    } else
      a.dest = pick([
        { x: -6, z: 5 },
        { x: 4, z: -3 },
        { x: -5, z: -6 },
      ])
  } else if (act === 'Walking') a.dest = { x: r() * 11 - 6, z: r() * 9 - 4 }
  else {
    a.friend = b.i
    a.dest = { x: b.x + (a.x > b.x ? 1 : -1), z: b.z }
  }
  finishPlan(a, w)
}
function finishPlan(a, w) {
  a.until = w.t + (distant(a) || distant(a.dest || a) ? 105 : 43)
  a.path = null
}
export function tick(w, dt, r = Math.random) {
  if (!w.civic) initSociety(w)
  const before = w.events[0]
  let prev = w.t
  w.t += dt
  w.rain = Math.max(0, w.rain - dt)
  w.tension = Math.max(0, w.tension - dt * 0.23)
  if (Math.floor(prev / 6) !== Math.floor(w.t / 6)) {
    for (let k in w.wear) if ((w.wear[k] -= 0.13) < 0) delete w.wear[k]
  }
  if (w.t > w.crisis) {
    w.crisis = w.t + [180, 100, 55][w.style]
    if (!w.style && w.storyteller && dispatchStoryteller(w, 'Quiet spell')) {
      story(
        w,
        'chat',
        'The village was getting too comfortable. A little pressure never hurt.',
        null,
        0,
      )
    }
    if (w.tension < 55 && w.style) {
      for (let a of w.people.filter(present)) a.food = Math.floor(a.food / 2)
      story(w, 'theft', 'Mice raided the pantry. Half the bread is gone!', null, 20)
    }
  }
  if (
    w.storyteller &&
    w.newspaper?.featured &&
    w.t - (w.newspaper.lastBeatT || 0) >= 95 &&
    Math.floor(prev) !== Math.floor(w.t)
  ) {
    const featured = storyBeat(w)
    if (
      featured &&
      w.events[0]?.msg !== featured.title &&
      w.t - (w.newspaper.lastBeatT || 0) >= 95
    ) {
      w.newspaper.lastBeatT = w.t
      story(w, 'chat', 'The village is still talking about “' + featured.title + '”.', null, 0)
    }
  }
  govern(w, r)
  if (w.frontier) advance(w)
  if (w.commerce) advanceCommerce(w)
  if (w.habitat) advanceHabitats(w)
  if (w.business) advanceBusinesses(w)
  if (w.generation) advanceGenerations(w)
  if (w.harbor) advanceRiverLife(w)
  if (w.storyteller) advanceStoryteller(w)
  advanceNewspaper(w)
  if (w.harbor) advancePier(w)
  if (w.boom) sail(w)
  expand(w)
  advanceRealm(w)
  if (
    !w.sites[7] &&
    w.civic.treasury >= 3 &&
    w.sites.some((s) => s.restored) &&
    w.people.filter((a) => !a.food).length >= 2
  )
    commissionMarket(w)
  for (let s of w.sites) {
    if (s.ruin && !s.rebuild && !s.fire) {
      if (!s.p) ruins(w, s)
      else s.ruin = false
    }
    if (s.fire) {
      s.fire = Math.max(0, s.fire - dt)
      s.p = Math.min(s.p, s.fire / 6)
      if (!s.fire) collapse(w, s)
    }
  }
  for (let a of w.people) {
    if (w.harbor?.pier?.worker === a.i && w.harbor.pier.phase !== 1) continue
    if (a.away || a.retired || a.archived) continue
    if (a.action === 'Boarding' && w.frontier?.trip?.crew.includes(a.i) && !a.dest) continue
    if (Math.floor(prev / 24) !== Math.floor(w.t / 24)) a.food = Math.max(0, a.food - 1)
    if (a.wait > 0) {
      a.wait -= dt
      continue
    }
    if (!a.dest) {
      plan(w, a, r)
      continue
    }
    let b = w.people[a.friend],
      s = w.sites[a.target],
      d = b || a.dest
    let dist = distance(a, d)
    if (w.t > a.until) {
      a.dest = null
      a.target = null
      continue
    }
    if (dist > (b ? 1.28 : 0.45)) {
      if (!a.path || (b && w.t > a.repath)) {
        a.path = route(w, a, d)
        a.repath = w.t + 1.5
      }
      if (!a.path.length) {
        if (w.boom) {
          a.wait = 0.45
          if (a.action === 'Dancing') a.danced = w.harbor.festivalDay
        }
        if (!b) {
          a.dest = null
          a.target = null
          continue
        }
        a.path = null
        continue
      }
      let q = a.path.at(-1)
      a.angle = Math.atan2(q.x - a.x, q.z - a.z)
      let stride = Math.min(
        distance(a, q),
        dt *
          (a.swift > w.t ? 1.45 : 1) *
          (w.harbor?.bridge && w.wear[Math.round(q.x * 2) + ',' + Math.round(q.z * 2)] >= 3
            ? 1.92
            : 1.42),
      )
      if (distance(a, q) <= stride + 0.001) a.path.pop()
      a.x += Math.sin(a.angle) * stride
      a.z += Math.cos(a.angle) * stride
      let key = Math.round(a.x * 2) + ',' + Math.round(a.z * 2)
      w.wear[key] = Math.min(6, (w.wear[key] || 0) + dt)
      continue
    }
    if (a.aiMove) {
      const move = a.aiMove
      // Don't spend a speech slot until the named pair actually meets.
      if (move.lines && b && !openMic(w)) {
        move.waitUntil ??= w.t + 6
        if (w.t < move.waitUntil) continue
      }
      if (
        move.action === a.action &&
        (a.action !== 'Docking' || (w.harbor?.arrived && a.voyage === w.harbor.voyages)) &&
        (!b || b.i === move.target) &&
        (move.action !== 'Sharing' || a.food > 0) &&
        (move.action !== 'Stealing' || b.food > 0) &&
        (move.action !== 'Building' || s?.fire || s?.p < 1)
      ) {
        w.modelStats ??= { arrivals: 0, spoken: 0 }
        w.modelStats.arrivals++
        a.lastChoice = { action: move.action, target: move.target, t: w.t }
        if (
          move.lines &&
          b &&
          openMic(w) &&
          move.lines.every((text) => !w.civic.recent.includes(text))
        ) {
          const [jab, reply] = move.lines
          w.events.unshift({
            type: 'chat',
            score: 7,
            t: w.t,
            i: a.i,
            other: b.i,
            msg: a.name + ' stopped ' + b.name + ' for a word.',
            quote: { i: a.i, text: jab },
            reply: { i: b.i, text: reply },
            generated: true,
          })
          w.events.length = Math.min(w.events.length, 100)
          w.civic.lastSpeech = w.t
          w.civic.recent.unshift(jab, reply)
          w.civic.recent.length = Math.min(22, w.civic.recent.length)
          w.modelStats.spoken++
          a.spokeAt = w.t
        }
      }
      delete a.aiMove
    }
    if (s && a.action === 'Sabotage') {
      if (!s.fire && !w.rain && s.p === 1 && w.t > (w.lastFire || 0) + 60) {
        s.fire = 10
        w.lastFire = w.t
        a.bonds[s.owner] = 0
        story(
          w,
          'fire',
          a.name +
            ' torched ' +
            w.people[s.owner].name +
            '’s ' +
            s.kind.toLowerCase() +
            ' in revenge!',
          a,
          24,
        )
      }
    } else if (s && s.p === 1 && !s.fire) {
      a.dest = null
      a.target = null
      continue
    } else if (s) {
      if (s.rebuild && a.action === 'Fetching') {
        jobStep(w, s, a, dt)
        continue
      }
      if (s.fire) {
        s.fire = 0
        a.work++
        a.rep = Math.min(5, a.rep + 2)
        story(
          w,
          'rain',
          a.name + ' saved the ' + s.kind.toLowerCase() + ' from the flames!',
          a,
          s.p === 1 ? -15 : -12,
        )
      }
      a.angle = Math.atan2(s.x - a.x, s.z - a.z)
      if (s.rebuild) {
        jobStep(w, s, a, dt)
        continue
      }
      const repaired = s.p < 1
      s.p = Math.min(1, s.p + dt * 0.16 * apprenticeBonus(w, a))
      if (s.p < 1) continue
      a.work++
      a.rep = Math.min(5, a.rep + 1)
      if (repaired) story(w, 'home', a.name + ' finished the ' + s.kind.toLowerCase() + '.', a, -3)
    }
    if (a.action === 'Collecting') {
      const market = w.sites[7]
      if (market?.p === 1 && !market.fire && market.stock) {
        market.stock--
        market.served++
        a.food++
      }
    }
    if (a.action === 'Shopping') checkout(w, a)
    if (a.action === 'Tending' && w.habitat) {
      harvestGarden(w, a)
      delete a.garden
    }
    if (a.action === 'Foraging' && w.frontier) a.coins = Math.min(99, a.coins + 1)
    if (a.action === 'Dancing') dance(w, a)
    if (a.action === 'Docking') unload(w, a)
    if (a.action === 'Foraging') {
      const field = fields[a.dest.field]
      a.food = Math.min(12, a.food + (field ? 6 : 2))
      if (field) story(w, 'home', a.name + ' gathered a full basket at ' + field.name + '.', a)
    }
    if (b) {
      a.angle = Math.atan2(b.x - a.x, b.z - a.z)
      if (a.action === 'Talking') {
        if (a.spokeAt === w.t) {
          if (a.bonds[b.i] < 0) a.bonds[b.i]++
        } else if (a.thread != null) {
          tell(w, a, b, r)
        } else if (a.bonds[b.i] < 0) {
          a.bonds[b.i]++
          story(
            w,
            'chat',
            a.name + (a.bonds[b.i] ? ' confronted ' : ' made peace with ') + b.name + '.',
            a,
            -5,
          )
        } else overhear(w, a, b)
      } else give(w, a, b, a.action === 'Stealing')
    }
    if (a.action === 'Rally') a.angle = a.dest.z < 2 ? 0 : Math.PI
    if (a.action === 'Judging') a.angle = Math.PI
    a.wait =
      a.action === 'Dancing'
        ? 9
        : a.action === 'Judging' && w.boom?.show
          ? Math.max(0, w.boom.show.ends - w.t + 1)
          : a.action === 'Rally' && w.civic.race
            ? Math.max(1, w.civic.race.ends - w.t + 1)
            : 2 + r() * 3
    a.dest = null
    a.target = null
  }
  if (w.events[0] !== before) {
    for (const e of w.events) {
      if (e === before || e.t !== w.t) break
      if (e.quote) {
        interrupt(w, e)
        break
      }
    }
  }
}

// Weighted A* on half-unit cells. Roads lower cost without locking in a grid.
function route(w, a, d) {
  const start = {
    x: Math.round(a.x * 2) / 2,
    z: Math.round(a.z * 2) / 2,
    g: 0,
    f: 0,
  }
  const far = distant(start) || distant(d)
  // Guide long crossings toward a legal bridge before searching the opposite bank.
  const crosses = far && (start.x - river(start.z, w.seed)) * (d.x - river(d.z, w.seed)) < 0
  const bridge = { x: river(1, w.seed), z: 1 }
  function estimate(q) {
    if (!far) return distance(q, d)
    const across = crosses && (q.x - river(q.z, w.seed)) * (d.x - river(d.z, w.seed)) < 0
    return 1.45 * (across ? distance(q, bridge) + distance(bridge, d) : distance(q, d))
  }
  const open = [start],
    cost = new Map()
  let best = start
  while (open.length && cost.size < (far ? 3200 : 900)) {
    let idx = 0
    for (let j = 1; j < open.length; j++) if (open[j].f < open[idx].f) idx = j
    let p = open[idx]
    open[idx] = open.at(-1)
    open.pop()
    if (distance(p, d) < distance(best, d)) best = p
    if (distance(best, d) < 0.42 || (a.friend != null && distance(best, d) < 1.15)) break
    for (let dx = -0.5; dx <= 0.5; dx += 0.5)
      for (let dz = -0.5; dz <= 0.5; dz += 0.5) {
        if (!dx && !dz) continue
        let x = p.x + dx,
          z = p.z + dz,
          k = x * 2 + ',' + z * 2
        let g = p.g + Math.hypot(dx, dz) * (1 - Math.min(0.24, (w.wear[k] || 0) * 0.07))
        if (cost.get(k) <= g || Math.abs(x) > reach || Math.abs(z) > reach) continue
        if (
          Math.abs(x - river(z, w.seed)) < 2.2 &&
          Math.abs(z - 1) > 0.6 &&
          (!w.harbor?.bridge || Math.abs(z - 4.5) > 0.6)
        )
          continue
        let q = { x, z }
        if (
          distance(q, { x: -1.55, z: -1.45 }) < 1.48 ||
          w.sites.some((s) => distance(q, s) < 2.39)
        )
          continue
        cost.set(k, g)
        open.push({ x, z, g, f: g + estimate(q), parent: p })
      }
  }
  let path = []
  while (best.parent) {
    path.push({ x: best.x, z: best.z })
    best = best.parent
  }
  return path
}

// The district is opt-in for headless simulations, on by default in the game.
// The order is a public vote, not a fixed build queue. Site IDs remain stable.
export const landmarks = [
  {
    kind: 'Big Top',
    x: -7,
    z: 8,
    icon: 'tent',
    effect: 'Feuding neighbors put their reputations on the line in the Pie Trials.',
  },
  {
    kind: 'Glasshouse',
    x: 2,
    z: 11,
    icon: 'sprout',
    effect: 'Grows two loaves’ worth of grain for the market every 25 seconds.',
  },
  {
    kind: 'Skyport',
    x: -7,
    z: -10,
    icon: 'cloud',
    effect: 'Invites more settlers by balloon once all four projects are chartered.',
  },
  {
    kind: 'Clocktower',
    x: 15,
    z: 6,
    icon: 'clock',
    effect: 'Coordinates crews. Clearance and building labor run 50% faster.',
  },
]
export function grow(w) {
  generations(w)
  frontier(w)
  harbor(w)
  habitats(w)
  businesses(w)
  restoreRoster(w)
  commerce(w)
  return (w.boom ??= {
    next: Math.max(w.t + 2, 18),
    trials: [],
    founders: [],
    harvest: 0,
    visitors: 0,
  })
}
const openSite = (w, kind) => w.sites.find((s) => s.kind === kind && s.p === 1 && !s.fire)
export function ballot(w) {
  const options = landmarks
    .filter((l) => !w.sites.some((s) => s.kind === l.kind))
    .map((l) => ({
      ...l,
      voters: [],
      bonus: Number(w.boom?.back === l.kind) * 3,
    }))
  if (!options.length) return options
  for (const p of w.people.filter(resident)) {
    const value = (l) => {
      const personality =
        ((p.i * 13 + landmarks.indexOf(l) * 7 + w.seed * 3 + w.civic.term * 5) % 17) / 5
      if (l.kind === 'Big Top')
        return personality + (w.civic.feuds?.some((f) => f.pair.includes(p.i)) ? 4 : 0)
      if (l.kind === 'Glasshouse') return personality + (p.food <= 1 ? 3 : 0)
      if (l.kind === 'Clocktower') return personality + Math.min(2, p.work * 0.45)
      return personality + (p.i % 4 === 1 || p.i % 4 === 3 ? 1.9 : 0)
    }
    options.reduce((a, b) => (value(b) > value(a) ? b : a)).voters.push(p.i)
  }
  return options.sort((a, b) => b.voters.length + b.bonus - a.voters.length - a.bonus)
}

function bulletin(w, msg, i, site, score = 10) {
  const e = { type: 'town', msg, i, site, t: w.t, score }
  w.events.unshift(e)
  w.events.length = Math.min(100, w.events.length)
  return e
}

function flight(w, project) {
  const b = w.boom
  const dest = project || openSite(w, 'Skyport')
  b.flight = {
    x: dest.x,
    z: dest.z + (dest.kind === 'Clocktower' ? -2.75 : 2.75),
    at: w.t,
    land: w.t + 10,
    project,
  }
}
function land(w) {
  const b = w.boom,
    f = b.flight,
    project = f.project
  f.landed = true
  const at = w.sites.length
  const guest = project && w.people[at] ? w.people[at] : add(w, f.x, f.z)
  if (!guest) return
  if (!project) {
    b.visitors++
    bulletin(
      w,
      guest.name + ' arrived by balloon. The electorate just got bigger.',
      guest.i,
      openSite(w, 'Skyport')?.owner,
    )
    return
  }
  const { kind, x, z } = project
  const s = {
    owner: at,
    kind,
    x,
    z,
    p: 0,
    fire: 0,
    rebuild: {
      since: w.t,
      fresh: true,
      clear: 12,
      loads: 0,
      need: 4,
      crew: [],
    },
  }
  w.sites.push(s)
  const entry = {
    kind,
    at: w.t,
    owner: at,
    voters: project.voters,
    bonus: project.bonus,
  }
  b.founders.unshift(entry)
  guest.plan = 'Building'
  bulletin(
    w,
    guest.name +
      ' will lead construction of the ' +
      kind +
      '. ' +
      project.voters.length +
      ' villagers backed it.',
    at,
    at,
    13,
  )
}

const trialLines = [
  [
    'My opponent has requested a recount.',
    'I said a second helping.',
    'That explains the fork in the ballot box.',
  ],
  [
    'I accept this honor on behalf of my family.',
    'Your family voted for me.',
    'Which is why I’m keeping the pie.',
  ],
  [
    'I’d like to thank the judges.',
    'You already did. I saw the envelopes.',
    'Those were napkins. You should try one.',
  ],
  [
    'Good game. Shall we bury the hatchet?',
    'You brought it to a baking contest?',
    'I was expecting a tougher crust.',
  ],
  [
    'I can’t believe I’ve finally beaten you.',
    'It took six eggs and a jury of your cousins.',
    'Five eggs. One cousin brought his own.',
  ],
]
function trials(w, tent) {
  const b = w.boom
  if (!tent || w.civic.race || w.sites.some((s) => s.fire)) {
    if (b.show) {
      delete b.show
      b.nextShow = w.t + 15
    }
    return
  }
  if (!b.show) {
    if (w.t < (b.nextShow || 0)) return
    const feud = w.civic.feuds?.find(
      (f) => !b.trials[0] || !f.pair.every((i) => b.trials[0].pair.includes(i)),
    )
    const rivals = feud?.pair ||
      w.civic.factions?.map((f) => f.leader) || [
        w.civic.mayor ?? 0,
        ((w.civic.mayor ?? 0) + 1) % w.people.length,
      ]
    const pair = [...new Set([...rivals, ...w.people.map((p) => p.i)])]
      .filter((i) => present(w.people[i]))
      .slice(0, 2)
    if (pair.length < 2) return
    const since = w.t
    b.show = { pair, since, ends: since + 28 }
    for (const i of pair) {
      const p = w.people[i]
      if (!p.thread && p.target == null) {
        p.dest = null
        p.wait = 0
      }
    }
    bulletin(
      w,
      pair.map((i) => w.people[i].name).join(' vs. ') + '. The Pie Trials are on.',
      pair[0],
      tent.owner,
      12,
    )
    return
  }
  const { pair, ends } = b.show
  if (w.t < ends) return
  delete b.show
  b.nextShow = w.t + 96
  const here = w.people.filter((a) => a.action === 'Judging' && distance(a, tent) < 6.5 && !a.dest)
  if (!pair.every((i) => here.includes(w.people[i])) || here.length < 3) {
    b.nextShow = w.t + 32
    return
  }
  const jury = here.filter((p) => !pair.includes(p.i))
  const points = (p, id) =>
    (p.bonds[id] || 0) +
    2 * Number(w.civic.factions?.some((f) => f.members.includes(p.i) && f.members.includes(id))) +
    (w.people[id].food > 0 ? 1 : 0)
  const votes = jury.map((p) => {
    const d = points(p, pair[0]) - points(p, pair[1])
    return d ? pair[Number(d < 0)] : pair[(p.i + w.civic.term) % 2]
  })
  const n = votes.filter((i) => i === pair[0]).length
  const first = n * 2 === jury.length ? (pair[0] + w.civic.term) % 2 : Number(n * 2 < jury.length)
  const win = w.people[pair[first]],
    lose = w.people[pair[1 - first]]
  win.rep = Math.min(5, win.rep + 1)
  lose.bonds[win.i] = Math.max(-3, (lose.bonds[win.i] || 0) - 1)
  const margin = Math.max(n, jury.length - n) + '–' + Math.min(n, jury.length - n)
  const msg =
    win.name +
    ' beat ' +
    lose.name +
    ' in the Pie Trials ' +
    margin +
    (n * 2 === jury.length ? ' on the tiebreak.' : '.')
  const e = bulletin(w, msg, win.i, tent.owner, 16)
  e.other = lose.i
  const lines = trialLines.find((v, j) => j !== b.lastLine && !w.civic.recent.includes(v[0]))
  if (lines && openMic(w)) {
    b.lastLine = trialLines.indexOf(lines)
    e.quote = { i: win.i, text: lines[0] }
    e.reply = { i: lose.i, text: lines[1] }
    e.retort = { i: win.i, text: lines[2] }
    w.civic.lastSpeech = w.t
    w.civic.recent.unshift(lines[0])
    w.civic.recent.length = Math.min(22, w.civic.recent.length)
  }
  b.celebrate = w.t
  b.trials.unshift({
    pair,
    winner: win.i,
    jury: jury.map((p) => p.i),
    votes,
    t: w.t,
    msg,
  })
  b.trials.length = Math.min(5, b.trials.length)
}

function expand(w) {
  const b = w.boom
  if (!b) return
  if (b.flight) {
    if (!b.flight.landed && w.t >= b.flight.land) land(w)
    if (w.t > b.flight.land + 7) delete b.flight
  }
  if (w.t >= b.next && !b.flight) {
    b.next = w.t + 4
    if (!w.sites[7]) {
      if (commissionMarket(w)) b.next = w.t + 12
    } else if (
      !w.civic.race &&
      !w.sites.some((s) => s.fire) &&
      w.sites.filter((s) => s.rebuild).length < 2
    ) {
      const [project] = ballot(w)
      if (project) {
        flight(w, project)
        delete b.back
        b.next = w.t + 68
      } else if (openSite(w, 'Skyport') && w.people.length < names.length) {
        flight(w)
        b.next = w.t + 100
      }
    }
  }
  if (openSite(w, 'Glasshouse') && w.t >= (b.nextCrop || 0)) {
    const store = w.sites[7]
    if (store.p === 1 && !store.fire) {
      const n = Math.min(6 - store.stock, 2)
      store.stock += n
      b.harvest += n
    }
    b.nextCrop = w.t + 25
  }
  trials(w, openSite(w, 'Big Top'))
}

// River trade is independent of treasury, elections and the building slots.
export const routes = ['Moonfruit Atoll', 'Brass Bay', 'Quackatoa']
export function dock(w) {
  return { x: river(7, w.seed) - 2.9, z: 7 }
}
export function harbor(w) {
  return (w.harbor ??= {
    start: w.t,
    route: w.seed % 3,
    stock: [0, 0, 0],
    voyages: 0,
    history: [],
    rescues: 0,
    plunder: 0,
    nextCrop: w.t + 48,
  })
}
export function boatZ(t, h) {
  const age = t - h.start
  return age < 0 ? 7 + Math.min(1, (age + 19) / 12) * 12 : Math.max(7, 19 - age * 0.82)
}
function riverNews(w, msg, a, score) {
  const h = w.harbor
  h.history.unshift({ msg, t: w.t })
  h.history.length = Math.min(5, h.history.length)
  h.focus = w.t + 5
  const e = bulletin(w, msg, a?.i ?? 0, undefined, score)
  e.harbor = dock(w)
}
function sail(w) {
  const h = harbor(w)
  advanceBarge(w)
  nightFair(w, h)
  if (w.t >= h.nextCrop) {
    h.nextCrop = w.t + 46
    const hungry = w.people.filter((p) => present(p)).sort((a, b) => a.food - b.food)
    for (const a of hungry.slice(0, Math.min(6, h.stock[0] * 2))) a.food = Math.min(12, a.food + 1)
  }
  if (w.t < h.start) return
  const age = w.t - h.start
  if (age >= 15 && !h.arrived) {
    h.arrived = true
    h.raid = h.voyages % 4 === 2
    if (h.raid) {
      const pantry = w.sites[7]
      const victim = w.people.filter((p) => present(p)).sort((a, b) => b.food - a.food)[0]
      const stash = pantry?.stock ? pantry : victim
      const key = stash === pantry ? 'stock' : 'food'
      h.stolen = Math.min(3, stash[key])
      stash[key] -= h.stolen
      h.plunder += h.stolen
      riverNews(
        w,
        'Admiral Quacks raided ' +
          (stash === pantry ? 'the market' : victim.name) +
          ' for ' +
          h.stolen +
          ' loaves. Someone catch that duck!',
        victim,
        11,
      )
    } else if (h.voyages === 0)
      riverNews(
        w,
        'A boat from ' + routes[h.route] + ' needs a dockhand. The cargo is moving.',
        null,
        8,
      )
  }
  if (h.raid && age > 46) {
    riverNews(
      w,
      'Quacks escaped with ' +
        h.stolen +
        ' loaves. Somewhere downstream a very large sandwich is happening.',
      null,
      8,
    )
    castOff(w)
  }
}
function castOff(w) {
  const h = w.harbor
  h.voyages++
  h.lastRaid = h.raid
  h.last = h.route
  h.route =
    h.next ??
    [0, 1, 2].sort(
      (a, b) =>
        h.stock[a] - h.stock[b] || ((a + w.seed + h.voyages) % 3) - ((b + w.seed + h.voyages) % 3),
    )[0]
  delete h.next
  h.arrived = h.raid = false
  h.stolen = 0
  h.start = w.t + 19
}
function unload(w, a) {
  const h = w.harbor
  if (!h?.arrived || a.voyage !== h.voyages) return
  const j = h.route
  if (h.raid) {
    h.rescues++
    h.plunder -= h.stolen
    for (let n = 0; n < h.stolen; n++)
      w.people.filter((p) => present(p)).sort((a, b) => a.food - b.food)[0].food++
    riverNews(w, a.name + ' got ' + h.stolen + ' loaves back. The duck kept the hat.', a, 10)
  }
  h.stock[j]++
  if (!h.bridge && h.stock.every(Boolean)) {
    h.bridge = true
    riverNews(
      w,
      'All three ports connected! Lantern Bridge opens a shortcut to the night fair.',
      a,
      12,
    )
  }
  h.captain = a.i
  a.work++
  a.rep = Math.min(5, a.rep + 1)
  if (j === 1) w.tension = Math.max(0, w.tension - 12)
  salvage(w, a)
  if (j === 2 && !launch(w, a)) deposit(w.civic, -2, 2)
  const cargo = [
    [
      'planted the first moonfruit trees. They feed hungry neighbors.',
      'extended the glowing grove.',
    ],
    [
      'built a riverside Ferris wheel. Nobody read the instructions.',
      'opened another night at the fair. Tension fell.',
    ],
    [
      'hatched a procession of ducklings. Visitors paid two loaves to watch.',
      'brought back more ducks. The parade earned its keep.',
    ],
  ][j][Number(h.stock[j] > 1)]
  if (h.stock[j] === 1 || (!h.raid && h.voyages % 3 === 0))
    riverNews(w, a.name + ' ' + cargo, a, h.stock[j] === 1 ? 11 : 5)
  else h.history.unshift({ t: w.t, msg: a.name + ' ' + cargo })
  h.history.length = Math.min(5, h.history.length)
  castOff(w)
}

// After three distinct imports, invite residents across the new crossing at dusk.
function nightFair(w, h) {
  if (!h.bridge) return
  const day = Math.floor(w.t / 240),
    hour = w.t % 240
  if (hour >= 104 && hour < 142 && day !== h.festivalDay && !w.sites.some((s) => s.fire)) {
    h.festivalDay = day
    h.partyUntil = w.t + 52
    h.guests = []
    riverNews(
      w,
      'Lantern Night! The wheel is open. Old enemies get paired on the dance floor.',
      null,
      9,
    )
  }
}
function dance(w, a) {
  const h = w.harbor
  if (!h?.partyUntil || w.t >= h.partyUntil || h.guests.includes(a.i)) return
  h.guests.push(a.i)
  a.danced = h.festivalDay
  const b = h.guests
    .map((i) => w.people[i])
    .find(
      (p) =>
        p !== a &&
        p.action === 'Dancing' &&
        p.wait > 0 &&
        distance(a, p) < 3.1 &&
        p.partnerDay !== h.festivalDay,
    )
  if (!b) return
  a.partnerDay = b.partnerDay = h.festivalDay
  const rivals = w.civic.feuds.find((f) => f.pair.includes(a.i) && f.pair.includes(b.i))
  for (const [x, y] of [
    [a, b],
    [b, a],
  ])
    x.bonds[y.i] = Math.min(3, (x.bonds[y.i] || 0) + 1)
  if (rivals) w.civic.feuds = w.civic.feuds.filter((f) => f !== rivals)
  h.dances = (h.dances || 0) + 1
  if (rivals || h.lastDance !== h.festivalDay) {
    h.lastDance = h.festivalDay
    riverNews(
      w,
      a.name +
        ' and ' +
        b.name +
        (rivals
          ? ' ended their feud with a very aggressive waltz.'
          : ' got tangled in the lanterns. The crowd called it choreography.'),
      a,
      rivals ? 11 : 6,
    )
  }
}
