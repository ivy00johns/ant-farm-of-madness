import { provinces } from './civilizations.js'
import { berth } from './franchise.js'
import { position } from './swindle.js'
import { publicName } from './lineage.js'
import { vista } from './frontier.js'
import { recordNewspaperClip } from './newspaper.js'
// Record visual state only. The playback path never runs a simulation tick.
const quant = (n) => Math.round(n * 100) / 100
const figure = (p) => p && { r: p.r, port: p.port, gen: p.gen }
function capture(w) {
  return {
    valleyFrame: w.realm && {
      levels: w.realm.towns.map((t) =>
        t.founded === null ? -1 : quant(t.houses + (t.build?.progress || 0)),
      ),
      folk: w.realm.folk
        .filter(
          (a) =>
            a.trip ||
            a.id % 4 === 0 ||
            (a.id === w.realm.ending?.journey.actor && w.t - w.realm.ending.t < 4),
        )
        .map((a) => [
          a.id,
          quant(a.x),
          quant(a.z),
          a.trip?.kind === 'found' ? a.trip.dest : a.home,
          a.trip?.cargo?.good ?? (a.load ? a.job : -1),
          +!!a.trip,
        ]),
    },
    t: w.t,
    rain: w.rain,
    seed: w.seed,
    commerce: w.commerce && {
      champion: w.commerce.champion,
      routes: w.commerce.routes.map(({ r, pop, policy, phase, gen }) => ({
        r,
        pop,
        policy,
        phase,
        gen,
      })),
    },
    frontier: w.frontier && {
      sky: w.frontier.sky,
      visits: [...w.frontier.visits],
      shops: w.frontier.shops.map(({ route, stock, level }) => ({
        route,
        stock,
        level,
      })),
      trip: w.frontier.trip && {
        left: w.frontier.trip.left,
        back: w.frontier.trip.back,
        leg: w.frontier.trip.leg,
        route: w.frontier.trip.route,
        crew: [...(w.frontier.trip.crew || [])],
      },
    },
    harbor: w.harbor && {
      pier: w.harbor.pier && {
        phase: w.harbor.pier.phase,
        worker: w.harbor.pier.worker,
        strike: w.harbor.pier.strike,
        premium: w.harbor.pier.premium,
        audit: w.harbor.pier.audit && { t: w.harbor.pier.audit.t },
      },
      barge: w.harbor.barge && {
        launch: w.harbor.barge.launch,
        id: w.harbor.barge.id,
        phase: w.harbor.barge.phase,
        stock: w.harbor.barge.stock,
        from: w.harbor.barge.from,
        since: w.harbor.barge.since,
      },
      bridge: w.harbor.bridge,
      partyUntil: w.harbor.partyUntil,
      start: w.harbor.start,
      stock: [...w.harbor.stock],
      route: w.harbor.route,
      raid: w.harbor.raid,
      last: w.harbor.last,
      lastRaid: w.harbor.lastRaid,
    },
    boom: w.boom && {
      show: !!w.boom.show,
      celebrate: w.boom.celebrate,
      flight: w.boom.flight && {
        x: w.boom.flight.x,
        z: w.boom.flight.z,
        land: w.boom.flight.land,
      },
    },
    mayor: w.civic.mayor,
    contender: figure(w.civic.race?.guest),
    sibling: figure(w.civic.race?.sibling),
    office: figure(w.civic.office),
    people: w.people.map((a) => ({
      i: a.i,
      retired: a.retired,
      away: a.away,
      x: quant(a.x),
      z: quant(a.z),
      angle: quant(a.angle),
      action: a.action,
      wait: quant(a.wait),
      dest: a.dest && { x: quant(a.dest.x), z: quant(a.dest.z) },
    })),
    sites: w.sites.map((s) => ({
      kind: s.kind,
      x: s.x,
      z: s.z,
      p: quant(s.p),
      fire: quant(s.fire),
      ruin: s.ruin,
      restored: s.restored,
      rebuild: s.rebuild && { clear: quant(s.rebuild.clear) },
    })),
  }
}
// Reserve at most two slots for recent turning points. Keep the rest newest first.
function reel(clips, now) {
  if (clips.length <= 6) return clips
  const recent = clips.filter((c) => now - c.event.t <= 150)
  const keep = new Set(
    [
      recent.find((c) => c.event.type === 'vote'),
      recent.find((c) => c.event.caught),
      recent.find((c) => c.event.journey?.arrived),
    ].filter(Boolean),
  )
  for (const clip of clips) {
    if (keep.size === 6) break
    keep.add(clip)
  }
  return clips.filter((c) => keep.has(c))
}
// Keep the three short scene openings even if the rescue takes minutes.
// These keyframes contain only renderer state, never event text or AI lines.
function directFreight(w, frame) {
  const h = w.harbor,
    b = h?.barge
  if (!b || b.phase >= 3) {
    if (h?.rushes) delete h.rushes
    return
  }
  if (h.cuts?.[0]?.id === b.id) return
  if (h.rushes?.id !== b.id) h.rushes = { id: b.id, scenes: [] }
  const run = h.rushes
  const scene = (run.scenes[b.phase] ??= { frames: [], wear: {} })
  const last = scene.frames.at(-1)
  if (!last || (frame.t - last.t >= 0.45 && scene.frames.length < 7)) scene.frames.push(frame)
  if (b.phase === 2 && scene.frames.length >= 6) {
    if ([0, 1, 2].every((i) => run.scenes[i]?.frames.length >= 2)) {
      run.captain = b.captain
      run.rescue = b.rescue
      h.cuts = [run, ...(h.cuts || []).slice(0, 1)]
    }
    delete h.rushes
  }
}
// Match a boarding, a walkout and a self-signed inspection by shift ID.
// Independent inspections and settlements cannot produce this punchline.
function directPier(w, frame) {
  const h = w.harbor,
    f = h?.pier
  if (!f || f.phase < 2) return
  const id = 'shift-' + f.serial
  if (h.cuts?.some((c) => c.id === id)) return
  if (h.branchRush?.id !== id)
    h.branchRush = {
      id,
      branch: true,
      poached: f.route < 3,
      captain: f.owner,
      rescue: f.worker,
      scenes: [],
    }
  const run = h.branchRush
  const k = f.phase === 6 ? 2 : f.strike ? 1 : 0
  if (k === 2 && (!f.audit?.self || !f.audit.strike || f.audit.serial !== f.serial)) return
  const scene = (run.scenes[k] ??= { frames: [], wear: {} })
  if (!scene.frames.length || (scene.frames.length < 7 && frame.t - scene.frames.at(-1).t >= 0.44))
    scene.frames.push(frame)
  if (
    k === 2 &&
    scene.frames.length === 6 &&
    [0, 1, 2].every((j) => run.scenes[j]?.frames.length >= 2)
  ) {
    h.cuts = [run, ...(h.cuts || []).slice(0, 1)]
    delete h.branchRush
  }
}
export function recorder(w, save = () => {}, archive = []) {
  let frames = [],
    pending = [],
    ending = w.realm?.ending,
    seen = w.events[0]
  function record() {
    const finale = w.realm?.ending !== ending ? w.realm?.ending : null
    let changed = seen !== w.events[0] || !!finale
    if (!changed && frames.length && w.t - frames.at(-1).t < 0.16) return
    let frame = capture(w)
    directPier(w, frame)
    directFreight(w, frame)
    frames.push(frame)
    while (frames.length > 1 && frames[0].t < w.t - 6) frames.shift()
    if (frames.length > 70) frames.shift()
    for (let clip of pending) clip.frames.push(frame)
    if (changed) {
      ending = w.realm?.ending
      let event =
        finale ||
        w.events.slice(0, Math.max(1, w.events.indexOf(seen))).sort((a, b) => b.score - a.score)[0]
      seen = w.events[0]
      if (event.score >= 7 || event.quote) {
        let clip = {
          event,
          frames: [...frames],
          wear: Object.fromEntries(Object.entries(w.wear).filter(([, n]) => n >= 0.65)),
        }
        recordNewspaperClip(w, clip)
        pending.unshift(clip)
        pending.length = Math.min(8, pending.length)
      }
    }
    let ready = pending.filter((c) => w.t - c.event.t >= 2.5)
    if (ready.length) {
      pending = pending.filter((c) => !ready.includes(c))
      archive.unshift(...ready)
      archive = reel(archive, w.t)
      save(archive)
    }
  }
  record()
  return {
    record,
    persist: () => save(archive),
    list: () =>
      reel(
        [...pending, ...archive].filter((c) => duration(c) > 0.3),
        w.t,
      ),
    instant: () => ({
      frames: [...frames],
      wear: { ...w.wear },
      event: w.events.find((e) => e.t >= frames[0].t && e.t > 0) || {
        t: w.t,
        msg: 'A moment in the village',
      },
    }),
  }
}
export const duration = (c) => c.frames.at(-1).t - c.frames[0].t
export function sample(clip, time) {
  const frames = clip.frames,
    t = frames[0].t + Math.max(0, Math.min(time, duration(clip)))
  let index = frames.findLastIndex((f) => f.t <= t + 1e-7)
  let frame = frames[index],
    next = frames[index + 1] || frame
  let k = (t - frame.t) / (next.t - frame.t || 1)
  let people = frame.people.map((a, i) => {
    let b = next.people[i] || a
    let d = b.angle - a.angle
    return {
      ...a,
      x: a.x + (b.x - a.x) * k,
      z: a.z + (b.z - a.z) * k,
      angle: a.angle + Math.atan2(Math.sin(d), Math.cos(d)) * k,
    }
  })
  let valleyFrame = frame.valleyFrame
  if (valleyFrame && next.valleyFrame) {
    const future = new Map(next.valleyFrame.folk.map((a) => [a[0], a]))
    valleyFrame = {
      ...valleyFrame,
      folk: valleyFrame.folk.map((a) => {
        const b = future.get(a[0]) || a
        return [a[0], a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, ...a.slice(3)]
      }),
    }
  }
  return { ...frame, valleyFrame, t, people, wear: clip.wear }
}
export function shot(state, event, u) {
  if (event.province != null && state.valleyFrame) {
    const actor = state.valleyFrame.folk?.find((a) => a[0] === event.journey?.actor)
    if (actor)
      return {
        x: actor[1],
        z: actor[2],
        y: 1,
        zoom: 2.05 - u * 0.45,
        tilt: 0.71,
        yaw: u * 0.42 - 0.21,
      }
    const { x, z } = provinces[event.province]
    return { x, z, y: 1, zoom: 1.68, tilt: 0.78, yaw: u * 0.42 - 0.21 }
  }
  if (event.pier)
    return { ...berth(state.seed), y: 1.6, zoom: 2.38, tilt: 0.51, yaw: 0.12 + u * 0.28 }
  if (event.place != null && state.frontier)
    return vista(event.place, state.seed, state.frontier, state.t)
  if (event.manifest && state.harbor?.barge?.id === event.manifest)
    return {
      ...position(state.harbor.barge, state.t, state.seed),
      zoom: 2.1,
      tilt: 0.58,
      y: 1.15,
      yaw: -0.52 + u * 0.55,
    }
  if (event.harbor)
    return {
      ...event.harbor,
      zoom: 1.44,
      tilt: 0.62,
      y: 1.45,
      yaw: -0.32 + u * 0.6,
    }
  if (event.i >= 16 || event.other >= 16)
    return {
      x: state.sibling ? 0.5 : state.contender ? 1.75 : 3.55,
      z: 1,
      y: 1.25,
      zoom: 1.9 + 0.22 * u,
      tilt: 0.45,
      yaw: 0.3 * u - 0.15,
    }
  let a = state.sites[event.site] || state.people[event.i] || { x: 0, z: 0 }
  let b = state.people[event.other] || a
  let gap = Math.hypot(a.x - b.x, a.z - b.z)
  let wide = u < 0.32,
    duo = gap < 5 && event.site == null && u < 0.78
  const angle = event.other != null && gap > 0.5 ? Math.atan2(a.z - b.z, b.x - a.x) : 0
  const side = Math.asin(Math.sin(angle))
  let target = duo ? { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 } : a
  let push = u > 0.32 ? (u - 0.32) / 0.68 : 0
  // During heated arguments, cut toward whoever is speaking.
  const speaker = event.quote?.i
  if (
    event.quote &&
    (event.type === 'race' ||
      event.type === 'vote' ||
      event.type === 'recall' ||
      event.type === 'plot' ||
      event.crowd) &&
    speaker != null
  ) {
    const sp = state.people.find((p) => p.i === speaker) || state.people[speaker]
    if (sp) {
      const closeup = u > 0.3 && u < 0.72
      const sideYaw = Math.atan2(
        sp.x - (state.people[event.other]?.x ?? sp.x),
        sp.z - (state.people[event.other]?.z ?? sp.z),
      )
      return {
        x: sp.x,
        z: sp.z,
        tilt: closeup ? 0.6 : 0.9,
        yaw: closeup ? Math.max(-0.6, Math.min(0.6, -sideYaw * 0.35)) + 0.16 : -0.3 + u * 0.55,
        zoom: closeup ? 2.12 : 1.22 + u * 0.7,
        y: 1.5,
      }
    }
  }
  return {
    x: target.x,
    z: target.z,
    tilt: wide ? 0.91 : 0.62 + 0.08 * push,
    yaw: wide ? -0.32 + u * 0.6 : side * 0.62 + 0.27 - 0.48 * push,
    zoom: wide
      ? 1.17 + u * 0.8
      : event.site != null
        ? 1.55 + push * 0.28
        : duo
          ? Math.min(2.38, 10 / (gap + 2)) + 0.28 * push
          : 2.8,
    y: event.site != null ? 1.8 : 1.45,
  }
}

// Assemble a single causal episode. Film can expire before the ballot record.
export function episode(w, clips = []) {
  const name = (i) => publicName(w, i)
  const term = w.civic.history.find((h) => h.pledge?.originFacts)
  if (term) {
    const p = term.pledge,
      f = p.originFacts
    const story = [
      name(f.target) +
        ' had ' +
        f.actual +
        ' ' +
        (f.actual === 1 ? 'loaf' : 'loaves') +
        '. ' +
        name(f.source) +
        ' said ' +
        f.alleged +
        '.',
      f.age +
        ' elections later, ' +
        f.rivals.map(name).join(' and ') +
        ' turned the difference into rival campaigns.',
      name(term.winner) +
        ' won term ' +
        term.term +
        ' for the ' +
        p.name +
        (term.tie ? ' on a coin toss.' : '.'),
      p.goal
        ? p.paid + ' of ' + p.goal + ' real loaves delivered from the public pantry.'
        : 'The winning party canceled the imaginary debt.',
    ]
    if (p.verdict) story.push(p.verdict)
    if (p.hearing)
      story.push(name(p.hearing[2].i) + ' got the last word. “' + p.hearing[2].text + '”')
    return {
      title: 'The case of the ' + (f.alleged - f.actual) + ' missing loaves',
      story,
      clip: clips.find(
        (c) => c.event.type === 'vote' && c.event.term === term.term && c.event.i === term.winner,
      ),
    }
  }
  const trial = w.boom?.trials[0]
  if (trial)
    return {
      title: 'The Pie Trials',
      story: [
        trial.msg,
        'Judges · ' + trial.jury.map(name).join(', '),
        name(trial.winner) + ' won the crowd.',
      ],
      clip: clips.find((c) => c.event.t === trial.t && c.event.msg === trial.msg),
    }
  const h = w.rumors?.find((h) => h.evidence && h.done === 'Caught lying')
  if (h)
    return {
      title: 'Who started it?',
      story: [
        h.evidence.fact,
        name(h.source) + ' told a different story. “' + h.evidence.claim + '”',
        ...h.effects.slice(-3),
      ],
      clip: clips.find((c) => c.event.caught && c.event.thread === h.id),
    }
  const result = w.civic.history[0]
  if (!result) return null
  return {
    title: 'Election night · Term ' + result.term,
    story: [
      name(result.winner) + ' beat ' + name(result.loser) + (result.tie ? ' by coin toss.' : '.'),
      ...(result.pledge ? [result.pledge.text] : []),
      ...(result.defector != null ? [name(result.defector) + ' voted against their ally.'] : []),
    ],
    clip: clips.find(
      (c) => c.event.type === 'vote' && c.event.term === result.term && c.event.i === result.winner,
    ),
  }
}
