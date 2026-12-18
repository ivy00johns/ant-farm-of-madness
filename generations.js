// Generations, apprenticeships, inherited tools and the town museum.
// People keep their original `i` forever. Retirees stay in `w.people` as
// archived records so every old quote, vote, bond and event remains
// attributable; new settlers allocate ids above every archived resident.
export const generationCap = 16
export const retireAge = 14
export const museumCap = 8
const roles = [
  'Inventor',
  'Prankster',
  'Healer',
  'Builder',
  'Farmer',
  'Romantic',
  'Mediator',
  'Opportunist',
]
const tools = ['Ladle', 'Compass', 'Spade', 'Plumb line', 'Seed tin', 'Locket', 'Bell', 'Ledger']
export const toolsFor = (i) => tools[i % tools.length]

export function generations(w) {
  if (!w.generation) {
    w.generation = {
      nextId: Math.max(-1, ...w.people.map((p) => p.i)) + 1,
      retired: [],
      archived: [],
      museum: [],
      apprentices: [],
      inherited: 0,
      serial: 0,
      next: w.t + 55,
    }
  }
  const g = w.generation
  g.archived ??= []
  g.retired ??= []
  g.museum ??= []
  g.apprentices ??= []
  g.inherited ??= 0
  g.serial ??= 0
  g.next ??= w.t + 55
  for (const p of w.people) {
    p.age ??= 4 + ((p.i * 5 + w.seed * 3) % 5)
    p.retired ??= false
    p.archived ??= false
    p.generation ??= 0
    p.tool ??= tools[p.i % tools.length]
  }
  g.nextId = Math.max(g.nextId ?? 0, ...w.people.map((p) => p.i + 1), 0)
  return g
}

export const active = (p) => !!p && !p.retired && !p.archived
export const present = (p) => active(p) && !p.away
export const alive = (w) => w.people.filter(active)

export function personAt(w, id) {
  if (!Number.isInteger(id)) return undefined
  return w.people.find((p) => p.i === id)
}

// IDs are permanent array slots. Plain arrays can be cloned, saved and restored.
export function restoreRoster(w) {
  const g = generations(w)
  const q = w.frontier?.trip
  if (q?.crew.some((i) => !active(w.people[i]))) delete w.frontier.trip
  for (const p of w.people) {
    if (p.away && !w.frontier?.trip?.crew.includes(p.i)) {
      p.away = false
      p.dest = p.target = p.friend = null
      p.action = active(p) ? 'Resting' : 'Retired'
      p.x = 0
      p.z = 2
      p.wait = 0
    }
    if (p.mentor != null && !active(w.people[p.mentor])) p.mentor = null
  }
  // Old versions could retire the entire pool. Recall the original residents,
  // keeping names, history and museum records, only if a town cannot staff itself.
  if (w.people.length === generationCap && alive(w).length < 6) {
    for (const p of w.people.slice().reverse()) {
      if (alive(w).length >= 6) break
      if (active(p)) continue
      p.retired = p.archived = false
      p.action = 'Resting'
      p.wait = 1
      g.archived = g.archived.filter((i) => i !== p.i)
    }
  }
  g.apprentices = g.apprentices.filter(
    ({ mentor, learner }) =>
      active(w.people[mentor]) && active(w.people[learner]) && w.people[learner].mentor === mentor,
  )
  if (
    w.civic.mayor != null &&
    w.civic.office?.i !== w.civic.mayor &&
    !active(w.people[w.civic.mayor])
  ) {
    w.civic.mayor = null
    w.civic.due = w.t + 8
  }
  if (
    w.civic.race?.ids.some(
      (i) => i !== w.civic.race.guest?.i && i !== w.civic.race.sibling?.i && !active(w.people[i]),
    )
  ) {
    w.civic.race = null
    w.civic.due = w.t + 8
  }
  if (w.civic.factions?.length !== 2) {
    delete w.civic.factions
    delete w.civic.ticket
  }
  if (w.civic.successor != null && !active(w.people[w.civic.successor])) delete w.civic.successor
  for (const shop of w.frontier?.shops || []) {
    if (!active(w.people[shop.owner])) {
      const next = alive(w).find(
        (p) => p.i !== w.harbor?.pier?.worker && !w.frontier.shops.some((s) => s.owner === p.i),
      )
      if (next) shop.owner = next.i
    }
  }
  staffVenues(w)
}

function staffVenues(w) {
  const venues = w.business?.venues || []
  const taken = new Set()
  // Keep surviving crews before offering any vacancies to free residents.
  for (const v of venues) {
    v.crew = [...new Set([v.owner, ...v.crew])]
      .filter((id) => active(w.people[id]) && !taken.has(id))
      .slice(0, 2)
    v.crew.forEach((id) => taken.add(id))
  }
  for (const v of venues) {
    while (v.crew.length < 2) {
      const next = alive(w)
        .filter((p) => p.i !== w.harbor?.pier?.worker && !taken.has(p.i))
        .sort((a, b) => Number(!!a.away) - Number(!!b.away) || b.work - a.work || a.i - b.i)[0]
      if (!next) break
      v.crew.push(next.i)
      taken.add(next.i)
    }
    if (v.crew.length) v.owner = v.crew[0]
    if (v.crew.length < 2) {
      v.state = 'closed'
      v.closed ??= w.t
    }
  }
}

export function aliveAt(w, id) {
  const p = personAt(w, id)
  return p && !p.retired && !p.archived ? p : undefined
}

export function retire(w, p, reason = 'retired') {
  const g = generations(w)
  if (
    !active(p) ||
    p.away ||
    p.i === w.harbor?.pier?.worker ||
    p.i === w.harbor?.pier?.owner ||
    p.i === w.harbor?.pier?.inspector ||
    w.frontier?.trip?.crew.includes(p.i) ||
    w.civic.race?.ids.includes(p.i)
  )
    return
  p.retired = true
  p.archived = true
  p.action = 'Retired'
  p.dest = p.friend = p.target = null
  p.wait = 0
  if (w.civic?.mayor === p.i) w.civic.mayor = null
  w.civic.allies = (w.civic.allies || []).filter((pair) => !pair.includes(p.i))
  if (w.civic.factions) {
    for (const f of w.civic.factions) {
      f.members = f.members.filter((i) => i !== p.i)
      if (f.leader === p.i) f.leader = f.members[0] ?? null
    }
    if (w.civic.factions.some((f) => !f.members.length)) {
      delete w.civic.ticket
      delete w.civic.factions
    }
  }
  w.civic.feuds = (w.civic.feuds || []).filter((f) => !f.pair.includes(p.i))
  for (const shop of w.frontier?.shops || []) {
    if (shop.owner !== p.i) continue
    const heir = alive(w).find(
      (a) => a.i !== w.harbor?.pier?.worker && !w.frontier.shops.some((s) => s.owner === a.i),
    )
    if (heir) shop.owner = heir.i
  }
  for (const a of w.people) {
    if (a.mentor === p.i) a.mentor = null
    if (a.friend === p.i) {
      a.dest = a.friend = null
      delete a.aiMove
      delete a.thread
    }
  }
  g.apprentices = g.apprentices.filter((link) => link.mentor !== p.i && link.learner !== p.i)
  staffVenues(w)
  g.retired = g.retired.filter((id) => id !== p.i)
  g.archived = g.archived || []
  if (!g.archived.includes(p.i)) g.archived.push(p.i)
  g.archived = g.archived.slice(-32)
}

export function museumExhibit(w, p, kind, text) {
  const g = generations(w)
  if (g.museum.some((m) => m.i === p.i && m.kind === kind && m.text === text)) return null
  const item = {
    id: 'museum-' + ++g.serial,
    i: p.i,
    name: p.name,
    kind,
    text,
    t: w.t,
  }
  g.museum.unshift(item)
  g.museum.length = Math.min(museumCap, g.museum.length)
  return item
}

function hint(w, p, text) {
  // Mirror the event without invoking story's full local scene when
  // generation.js is imported directly.
  w.events.unshift({ type: 'generation', msg: text, i: p?.i, t: w.t, score: 6 })
  w.events.length = Math.min(100, w.events.length)
}

function spawnSettler(w, parents = {}) {
  const g = generations(w)
  if (w.people.length >= generationCap || g.nextId >= 16) return null
  const id = g.nextId++
  const archived = g.archived || []
  if (archived.includes(id) || w.people.some((p) => p.i === id)) return null
  const parent = parents.parent != null ? personAt(w, parents.parent) : null
  const mentor = parents.mentor != null ? personAt(w, parents.mentor) : null
  const names = [
    'Nori',
    'Tansy',
    'Lark',
    'Wren',
    'Milo',
    'Sorrel',
    'Pipkin',
    'Hazel',
    'Fig',
    'Dandy',
    'Clover',
    'Juniper',
    'Bracken',
    'Posy',
    'Rue',
    'Quill',
  ]
  const name = names[id % names.length]
  const a = {
    i: id,
    x: parent?.x ?? 0,
    z: parent?.z ?? 0,
    name,
    food: 3,
    bonds: {},
    rep: 0,
    work: 0,
    action: 'Resting',
    wait: 2,
    angle: 0,
    age: 1,
    generation: (parent?.generation || 0) + 1,
    tool: mentor?.tool || tools[id % tools.length],
    retiresAt: 380 + id * 190 + w.seed * 13,
    mentorAfter: 0,
  }
  for (let j = 0; j < 4; j++) {
    const other = w.people[(id + j + 1) % 8]
    if (other && other.i !== id) a.bonds[other.i] = 1
  }
  if (parent) a.bonds[parent.i] = 2
  w.people.push(a)
  return a
}

export function apprenticeFor(w, p) {
  const pool = alive(w).filter(
    (a) =>
      a.i !== p.i &&
      a.mentor == null &&
      !a.away &&
      !w.generation.apprentices.some((link) => link.mentor === a.i) &&
      w.t >= (a.apprenticeAfter || 0),
  )
  return (
    pool.sort(
      (a, b) =>
        (p.bonds[b.i] || 0) - (p.bonds[a.i] || 0) || (a.work || 0) - (b.work || 0) || a.i - b.i,
    )[0] || null
  )
}

export function startApprenticeship(w, p) {
  const g = generations(w)
  if (!present(p) || p.mentor != null || g.apprentices.length >= 8) return null
  if (g.apprentices.filter((a) => a.mentor === p.i).length >= 1) return null
  const mate = apprenticeFor(w, p)
  if (!mate) return null
  mate.mentor = p.i
  g.apprentices.unshift({ mentor: p.i, learner: mate.i, since: w.t })
  g.apprentices.length = Math.min(8, g.apprentices.length)
  hint(
    w,
    p,
    p.name + ' took ' + mate.name + ' on as an apprentice ' + roles[p.i % 8].toLowerCase() + '.',
  )
  w.events[0].mentor = p.i
  w.events[0].learner = mate.i
  return mate
}

export function apprenticeBonus(w, p) {
  return w.generation?.apprentices?.some((a) => a.mentor === p.i && aliveAt(w, a.learner)) ? 1.4 : 1
}

export function inherit(w, p) {
  const g = generations(w)
  if (!personAt(w, p.i)) return null
  const mate = g.apprentices.find((a) => a.mentor === p.i)
  const learner = mate ? aliveAt(w, mate.learner) : null
  museumExhibit(w, p, 'tool', p.tool + ' · ' + roles[p.i % 8])
  if (learner) {
    learner.tool = p.tool
    learner.mentor = p.i
    learner.mentorAfter = w.t + 120
    learner.work = (learner.work || 0) + 1
    learner.rep = Math.min(5, (learner.rep || 0) + 1)
    g.inherited++
    w.events.unshift({
      type: 'generation',
      msg:
        learner.name +
        ' inherited ' +
        p.name +
        '’s ' +
        p.tool +
        ' and ' +
        roles[p.i % 8].toLowerCase() +
        ' work.',
      i: learner.i,
      other: p.i,
      t: w.t,
      score: 8,
    })
  } else {
    w.events.unshift({
      type: 'generation',
      msg: p.name + '’s ' + p.tool + ' went to the town museum.',
      i: p.i,
      t: w.t,
      score: 7,
    })
  }
  w.events.length = Math.min(100, w.events.length)
  return learner || personAt(w, p.i)
}

export function advanceGenerations(w) {
  if (w.generation && w.t < w.generation.next) return
  const g = generations(w)
  g.next = w.t + 42
  if (w.sites.some((s) => s.fire)) return
  const candidates = alive(w)
    .filter((p) => !p.away && p.mentor == null)
    .filter((p) => p.i !== w.civic?.mayor)
  // Apprenticeships first, then retirement of the oldest residents.
  const mentor = candidates
    .filter((p) => w.t >= (p.mentorAfter || 0) && !g.apprentices.some((a) => a.mentor === p.i))
    .filter((p) => !p.i || alive(w).some((q) => q.i !== p.i && q.mentor == null))
    .sort((a, b) => (b.work || 0) - (a.work || 0) || a.i - b.i)[0]
  if (mentor) {
    const started = startApprenticeship(w, mentor)
    if (started) return
  }
  // Keep the founding cast in place through the first election cycles and
  // any active campaign; long-running towns retire once the story settles.
  const settled =
    alive(w).length > 8 &&
    !w.civic?.plot &&
    w.t >= 520 &&
    !w.civic?.race &&
    !(w.civic?.history || []).some((h) => h.pledge?.goal >= 18 && !h.pledge?.closed)
  const elder = settled
    ? alive(w)
        .filter(
          (p) =>
            !p.away &&
            p.i !== w.harbor?.pier?.worker &&
            p.i !== w.harbor?.pier?.owner &&
            p.i !== w.harbor?.pier?.inspector &&
            !w.frontier?.trip?.crew.includes(p.i) &&
            p.i !== w.civic?.successor &&
            p.i !== w.civic?.mayor &&
            w.t >= (p.retiresAt || 360 + p.i * 30),
        )
        .sort((a, b) => a.retiresAt - b.retiresAt || a.i - b.i)[0]
    : null
  if (elder) {
    // An apprentice becomes the next mentor: the tradition keeps a lineage.
    const learner = inherit(w, elder)
    if (learner?.mentor === elder.i) learner.mentor = null
    retire(w, elder)
    return
  }
  // Long-running towns still recruit new settlers after the first retirements.
  if (alive(w).length < 8 && w.people.length < generationCap && w.t > 420) {
    const child = spawnSettler(w)
    if (child) hint(w, child, child.name + ' arrived from upstream and moved in next door.')
  }
}
