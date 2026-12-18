// The Floating Loaf. One exclusive shift per lease, one coin held in escrow
// before recruitment. All public orders are scoped to the current revision.
import { active, present } from './generations.js'
import { bend, ports } from './frontier.js'
import { openMic } from './banter.js'
export const stages = [
  'Hiring',
  'Boarding',
  'Payday',
  'Pay dispute',
  'Appoint inspector',
  'Inspection',
  'Between shifts',
]
export const berth = (seed) => ({ x: bend(-11, seed) - 1.1, z: -11 })
const landing = (seed) => ({ x: Math.round((bend(-11, seed) - 2.9) * 2) / 2, z: -11 })
function report(w, f, msg, pair) {
  const item = { t: w.t, msg, source: f.source, shift: f.serial }
  f.log.unshift(item)
  f.log.length = Math.min(f.log.length, 10)
  if (w.t < (f.notice ?? 0) && !pair) return
  f.notice = w.t + 14
  f.focus = w.t + 6
  const e = {
    type: 'franchise',
    t: w.t,
    i: f.owner,
    other: f.worker ?? undefined,
    score: pair ? 14 : 8,
    msg,
    pier: true,
  }
  if (
    pair &&
    f.source !== 'FreeLLMAPI' &&
    f.worker != null &&
    present(w.people[f.owner]) &&
    present(w.people[f.worker]) &&
    openMic(w) &&
    !(w.lastBatch?.time > w.t - 100) &&
    pair.every((x) => !w.civic.recent.includes(x))
  ) {
    e.quote = { i: f.worker, text: pair[0] }
    e.reply = { i: f.owner, text: pair[1] }
    w.civic.recent.unshift(...pair)
    w.civic.recent.length = Math.min(22, w.civic.recent.length)
    w.civic.lastSpeech = w.t
  }
  w.events.unshift(e)
  w.events.length = Math.min(100, w.events.length)
}
export function lease(w, id) {
  const h = w.harbor,
    a = w.people[id]
  if (!h || h.pier || !(h.sales >= 2) || !present(a) || !(a.coins >= 2)) return false
  a.coins -= 2
  const f = (h.pier = {
    owner: id,
    serial: 1,
    rev: 1,
    phase: 0,
    due: w.t + 53,
    till: 1,
    wages: 0,
    stock: 0,
    sales: 0,
    strikes: 0,
    stamps: 0,
    log: [],
    source: 'Local',
  })
  report(w, f, a.name + ' turned two sandwich sales into a lease. The Floating Loaf is hiring.')
  return true
}
function available(w, p, f) {
  return (
    present(p) &&
    p.i !== f.owner &&
    p.i !== w.civic.mayor &&
    !w.civic.race?.ids.includes(p.i) &&
    !w.frontier.trip?.crew.includes(p.i) &&
    !w.boom?.show?.pair.includes(p.i) &&
    !w.frontier.shops.some((s) => s.owner === p.i) &&
    ![w.harbor.barge?.captain, w.harbor.barge?.rescue].includes(p.i)
  )
}
function pool(w, f) {
  const routes = w.commerce.routes
  const offer = [0, 1, 2].map((i) => {
    const h = routes.find((r) => r.r === i)
    return h && ![1, 2].includes(h.phase) && available(w, w.people[h.worker], f) ? h.worker : -1
  })
  offer.push(
    w.people.find((p) => available(w, p, f) && !routes.some((h) => h.worker === p.i))?.i ?? -1,
  )
  return offer
}
function clerk(w, f) {
  const ok = (p) => present(p) && p.i !== f.owner && p.i !== f.worker
  const mayor = w.people[w.civic.mayor]
  return (ok(mayor) ? mayor : w.people.find(ok))?.i ?? -1
}
export function shift(w) {
  const f = w.harbor?.pier
  if (!f || [1, 6].includes(f.phase)) return []
  const actor =
    f.phase === 3 ? f.worker : f.phase === 4 ? clerk(w, f) : f.phase === 5 ? f.inspector : f.owner
  return [
    f.rev,
    f.phase,
    actor,
    f.owner,
    f.worker ?? -1,
    +!!f.owed,
    +!!f.strike,
    f.till,
    f.sales,
    f.stamps,
    ...(f.phase === 0 ? pool(w, f) : [-1, -1, -1, -1]),
  ]
}
function stage(w, f, phase, seconds = 53) {
  f.phase = phase
  f.rev++
  f.due = w.t + seconds
}
function release(w, f) {
  const p = w.people[f.worker]
  if (active(p)) {
    Object.assign(p, landing(w.seed), {
      action: 'Resting',
      dest: null,
      path: null,
      wait: 0,
      friend: null,
      target: null,
    })
  }
  f.worker = null
  f.strike = false
  f.inspector = null
  stage(w, f, 6, 38)
}
function pay(w, f) {
  if (!f.owed) return
  w.people[f.worker].coins++
  f.owed = false
  f.wages++
}
function inspect(w, f, self) {
  const boss = w.people[f.owner],
    worker = w.people[f.worker]
  const overdue = f.owed
  pay(w, f)
  const audit = {
    serial: f.serial,
    owner: f.owner,
    worker: f.worker,
    inspector: self ? f.owner : f.clerk,
    nominee: f.inspector,
    appointed: f.clerk,
    term: f.term,
    self,
    overdue,
    strike: !!f.strike,
    t: w.t,
    source: f.source,
  }
  f.audit = audit
  if (self) {
    f.stamps++
    f.premium = true
    boss.rep = Math.max(-4, boss.rep - 1)
    if (f.clerk === w.civic.mayor && w.civic.term === f.term) w.civic.scandal++
    report(w, f, boss.name + ' inspected their own bakery. Five stars. One was for the pen.', [
      'Did you interview any witnesses?',
      'Both of my hands signed.',
    ])
  } else {
    f.premium = false
    if (overdue) w.tension = Math.max(0, w.t - 5)
    report(
      w,
      f,
      w.people[f.clerk].name +
        ' checked the payroll. ' +
        (overdue ? worker.name + ' recovered the missing coin.' : 'Every shift was paid.'),
    )
  }
  release(w, f)
}
export function decide(w, state, actor, choice, source = 'Spectator') {
  const f = w.harbor?.pier,
    now = shift(w)
  if (f && source !== 'Local' && w.t >= f.due) return false
  if (
    !state?.length ||
    !now.length ||
    state[0] !== now[0] ||
    state[1] !== now[1] ||
    actor !== now[2] ||
    state[2] !== actor ||
    !present(w.people[actor]) ||
    !Number.isInteger(choice) ||
    choice < 0 ||
    choice > (f.phase === 0 ? 3 : 1)
  )
    return false
  const boss = w.people[f.owner],
    worker = w.people[f.worker]
  if (f.phase === 0) {
    const id = now[10 + choice]
    if (id < 0 || id !== state[10 + choice] || f.till < 1) return false
    const p = w.people[id],
      route = w.commerce.routes.find((x) => x.r === choice)
    if (route) {
      route.worker = -1
      route.rev++
      route.grudge++
    }
    f.till--
    f.escrow = true
    f.worker = id
    f.source = source
    f.route = choice
    stage(w, f, 1, 58)
    Object.assign(p, {
      action: 'Boarding',
      dest: landing(w.seed),
      wait: 0,
      path: null,
      until: f.due,
      friend: null,
      target: null,
    })
    delete p.aiMove
    report(
      w,
      f,
      boss.name +
        (route ? ' poached ' + p.name + ' from ' + ports[choice].brand : ' hired ' + p.name) +
        ' for a coin a shift.',
    )
    return true
  }
  if (f.phase === 5 && choice && f.inspector !== f.owner) return false
  f.source = source
  if (f.phase === 2) {
    if (!choice) pay(w, f)
    stage(w, f, choice ? 3 : 4)
    report(
      w,
      f,
      choice
        ? boss.name + ' listed wages under “optional garnish”.'
        : worker.name + ' collected a shift wage.',
    )
  } else if (f.phase === 3) {
    if (!choice) {
      f.strike = true
      f.strikes++
      w.tension = Math.min(100, w.tension + 9)
      worker.bonds[boss.i] = Math.max(-3, (worker.bonds[boss.i] || 0) - 1)
      report(w, f, worker.name + ' shut the bakery. No pay, no pastry.', [
        'My payslip is a napkin.',
        'Turn it over. Your pension is on the back.',
      ])
    } else pay(w, f)
    stage(w, f, 4)
  } else if (f.phase === 4) {
    f.term = w.civic.term
    f.clerk = actor
    f.inspector = choice ? f.owner : actor
    stage(w, f, 5)
    report(
      w,
      f,
      w.people[actor].name + ' handed the inspection stamp to ' + w.people[f.inspector].name + '.',
    )
  } else if (f.phase === 5) {
    inspect(w, f, !!choice)
  } else return false
  return true
}
export function pierTurn(w, plans, state) {
  const s = state?.pier
  if (!s?.length) return
  const p = plans.find((p) => p.i === s[2] && p.pier != null)
  if (!p) return
  const before = w.events[0]
  if (!decide(w, s, p.i, p.pier, 'FreeLLMAPI')) return
  // An accepted order can use the same validated T pair at the public hearing.
  // Consume it once so it never plays again when the worker clocks out.
  const e = w.events[0],
    talk = p.steps.find((step) => step.action === 'Talking' && step.lines)
  if (!talk || ![s[3], s[4], w.harbor.pier.worker].includes(talk.target)) return
  const lines = talk.lines
  delete talk.lines
  if (
    e === before ||
    e.type !== 'franchise' ||
    !present(w.people[talk.target]) ||
    !openMic(w) ||
    lines.some((text) => w.civic.recent.includes(text))
  )
    return
  e.quote = { i: p.i, text: lines[0] }
  e.reply = { i: talk.target, text: lines[1] }
  e.generated = true
  w.civic.lastSpeech = w.t
  w.civic.recent.unshift(...lines)
  w.civic.recent.length = Math.min(22, w.civic.recent.length)
  w.modelStats ??= { arrivals: 0, spoken: 0 }
  w.modelStats.spoken++
}
function trade(w, f) {
  if (f.strike || w.t < f.nextSale) return
  f.nextSale = w.t + 16
  const other = (p) => present(p) && p.i !== f.owner && p.i !== f.worker
  const boss = w.people[f.owner]
  if (!f.stock) {
    const seller = w.people.find((p) => other(p) && p.food >= 3)
    if (!seller || !boss.coins) return
    boss.coins--
    seller.coins++
    seller.food--
    f.stock++
  }
  const price = f.premium ? 4 : 3
  const buyer = w.people
    .filter((p) => other(p) && p.food <= 2 && p.coins >= price)
    .sort((a, b) => a.food - b.food)[0]
  if (!buyer) return
  buyer.coins -= price
  buyer.food++
  f.stock--
  f.sales++
  const keep = Number(f.till < 2)
  f.till += keep
  boss.coins += price - keep
  f.lastBuyer = buyer.i
  if (f.premium) f.audit.overcharge = buyer.i
}
export function advancePier(w) {
  const h = w.harbor,
    f = h?.pier
  if (!f) {
    if (h?.sales >= 2 && h.invoice && !h.barge) lease(w, h.invoice.captain)
    return
  }
  const p = w.people[f.worker],
    boss = w.people[f.owner]
  if (f.phase === 1) {
    const d = landing(w.seed)
    if (Math.hypot(p.x - d.x, p.z - d.z) < 0.55) {
      f.escrow = false
      f.owed = true
      f.boarded = w.t
      f.nextSale = w.t + 4
      Object.assign(p, { action: 'Baking', dest: null, path: null, wait: 0, angle: 0 })
      stage(w, f, 2)
    } else if (w.t >= f.due) {
      f.till++
      f.escrow = false
      f.worker = null
      stage(w, f, 6, 8)
    } else if (!p.dest || p.dest.x !== d.x || p.dest.z !== d.z || p.friend != null) {
      Object.assign(p, {
        action: 'Boarding',
        dest: d,
        path: null,
        wait: 0,
        target: null,
        friend: null,
        until: f.due,
      })
    }
    return
  }
  if (f.phase >= 2 && f.phase <= 5) {
    const d = berth(w.seed)
    const u = Math.min(1, (w.t - f.boarded) / 1.5)
    p.x = d.x + (landing(w.seed).x - d.x) * (1 - u)
    p.z = d.z
    p.angle = 0
    p.action = f.strike ? 'Picketing' : 'Baking'
    trade(w, f)
  }
  if (w.t < f.due) return
  if (f.phase === 6) {
    if (!f.till && boss.coins) {
      boss.coins--
      f.till++
    }
    if (!f.till) {
      f.due = w.t + 8
      return
    }
    f.serial++
    stage(w, f, 0)
    return
  }
  const s = shift(w)
  if (!s.length) return
  const choice =
    f.phase === 0
      ? s.slice(10).findIndex((i) => i >= 0)
      : f.phase === 2
        ? Number(f.serial % 3 !== 0)
        : f.phase === 3
          ? 0
          : f.phase === 4
            ? f.serial % 2
            : Number(f.inspector === f.owner)
  if (!decide(w, s, s[2], choice, 'Local')) f.due = w.t + 5
}
export function challengeRating(w) {
  const f = w.harbor?.pier,
    a = f?.audit
  if (!f?.premium || !a?.self || a.revoked) return false
  f.premium = false
  a.revoked = true
  f.source = 'Town Hall'
  const owner = w.people[f.owner]
  owner.rep = Math.max(-4, owner.rep - 1)
  if (a.overcharge != null && owner.coins > 0 && active(w.people[a.overcharge])) {
    owner.coins--
    w.people[a.overcharge].coins++
    a.refund = a.overcharge
  }
  report(
    w,
    f,
    'Town Hall revoked the owner’s five stars.' +
      (a.refund != null
        ? ' The last buyer got a coin back.'
        : ' Sandwiches are back to three coins.'),
  )
  return true
}
