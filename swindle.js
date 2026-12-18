// Phase 0 inbound, 1 diverted, 2 trading, 3 tow home, 4 stranded. Only the dock can load a manifest.
import { present } from './generations.js'
import { deposit } from './inquiry.js'
import { bend } from './frontier.js'
import { openMic } from './banter.js'
export function position(b, t, seed) {
  const f = Math.max(0, Math.min(1, (t - b.since) / 5))
  const z =
    b.phase === 0
      ? 7 + 3 * f
      : b.phase === 1
        ? 10 + 3 * f
        : b.phase === 3
          ? b.from + (7 - b.from) * f
          : 13
  return { z, x: bend(z, seed) + (b.phase === 1 ? f : b.phase === 2 ? 1 : 0) * 0.45 }
}
export function manifest(w) {
  const b = w.harbor?.barge
  return !b || b.choice != null || b.phase > 1
    ? []
    : [
        b.id,
        b.phase,
        b.captain,
        b.rescue,
        b.stock,
        b.signer ?? -1,
        Number(b.strike),
        w.people[b.rescue]?.coins || 0,
      ]
}
function announce(w, b, msg) {
  const h = w.harbor
  h.focus = w.t + 5
  b.focus = h.focus
  const e = {
    type: 'swindle',
    t: w.t,
    msg,
    score: b.phase === 2 ? 15 : 8,
    i: b.captain,
    other: b.rescue,
    manifest: b.id,
    harbor: position(b, w.t, w.seed),
  }
  w.events.unshift(e)
  w.events.length = Math.min(100, w.events.length)
  h.history.unshift({ t: w.t, msg })
  h.history.length = Math.min(5, h.history.length)
  return e
}
export function launch(w, docker) {
  const h = w.harbor
  if (!h.bridge || h.barge || w.t < (h.nextBarge || 0)) return false
  const strike = w.commerce?.routes.find((r) => r.phase === 2 && present(w.people[r.worker]))
  const captain = strike ? w.people[strike.worker] : docker
  const rescue = w.people
    .filter((p) => present(p) && p.i !== h.pier?.worker && p !== captain && p.coins > 0)
    .sort((a, b) => b.coins - a.coins)[0]
  if (!rescue || !present(captain)) return false
  h.serial = (h.serial || 0) + 1
  const b = (h.barge = {
    id: h.serial,
    phase: 0,
    launch: w.t,
    since: w.t,
    due: w.t + 53,
    captain: captain.i,
    rescue: rescue.i,
    strike: !!strike,
    signer: w.civic.mayor,
    term: w.civic.term,
    stock: 2,
    sold: 0,
    delivered: 0,
    source: 'Local',
  })
  announce(
    w,
    b,
    'Manifest #' +
      b.id +
      ' · ' +
      captain.name +
      ' has two public loaves. ' +
      rescue.name +
      ' is on rescue duty.',
  )
  return true
}
export function order(w, id, phase, actor, choice, source = 'Spectator') {
  const b = w.harbor?.barge
  if (
    !b ||
    b.id !== id ||
    phase !== b.phase ||
    phase > 1 ||
    actor !== (phase ? b.rescue : b.captain) ||
    !present(w.people[actor]) ||
    ![0, 1, 2].includes(choice) ||
    w.t >= b.due ||
    b.choice != null
  )
    return false
  if (choice === 2) {
    if (b.waited) return false
    b.waited = true
    b.due += 20
  } else {
    b.choice = choice
    b.due = Math.max(w.t, b.since + 5)
  }
  b.source = source
  return true
}
export function freightTurn(w, plans, state) {
  const [id, phase, c, r] = state?.freight || []
  if (id == null) return
  const actor = phase ? r : c
  const p = plans.find((p) => p.i === actor && p.freight != null)
  if (p) order(w, id, phase, actor, p.freight, 'FreeLLMAPI')
}
export function invoice(w, b) {
  return (
    '#' +
    b.id +
    ' · ' +
    w.people[b.rescue].name +
    ' paid ' +
    w.people[b.captain].name +
    ' one coin for a sandwich made from the rescue cargo.'
  )
}
function deliver(w, b) {
  const n = Math.min(b.stock, 12 - w.civic.treasury)
  deposit(w.civic, -2, n)
  // Overflow remains on the hull until the pantry has room.
  b.stock -= n
  b.delivered += n
}
export function salvage(w, worker) {
  const b = w.harbor.barge
  if (b?.phase !== 4 || !present(worker)) return
  b.phase = 3
  b.since = w.t
  b.due = w.t + 5
  b.source = 'Dockhand'
  b.towedBy = worker.i
  announce(w, b, worker.name + ' hooked the stranded bakery. Both loaves are coming home.')
}
export function advanceBarge(w) {
  const h = w.harbor,
    b = h.barge
  if (!b || b.phase === 4 || w.t < b.due) return
  if (b.phase === 2 && !b.offered) {
    b.offered = true
    const buyer = w.people
      .filter(
        (p) => present(p) && p.i !== b.captain && p.i !== b.rescue && p.coins > 0 && p.food < 5,
      )
      .sort((a, b) => a.food - b.food)[0]
    const seller = w.people[b.captain]
    if (buyer && present(seller) && b.stock > 0) {
      buyer.coins--
      buyer.food++
      seller.coins++
      b.stock--
      b.sold++
      b.customer = buyer.i
      h.sales = (h.sales || 0) + 1
      h.history.unshift({
        t: w.t,
        msg: buyer.name + ' bought the last sandwich at The Floating Loaf.',
      })
      h.history.length = Math.min(5, h.history.length)
    }
    b.due = b.since + 80
    return
  }
  if (b.phase >= 2) {
    deliver(w, b)
    if (!b.stock) {
      delete h.barge
      h.nextBarge = w.t + 60
    } else b.due = w.t + 5
    return
  }
  const a = w.people[b.captain],
    r = w.people[b.rescue]
  const local =
    b.phase === 0
      ? b.strike || b.id % 3 !== 0 || a.rep < 0
      : b.id % 2 === 1 || r.food <= 2 || r.bonds?.[a.i] > 1
  const yes = b.choice ?? local
  const staffed = present(a) && present(r)
  const diversion = yes && staffed && (!b.phase || r.coins >= 1)
  if (b.choice == null) b.source = 'Local'
  b.decisions ??= []
  b.decisions.push([b.phase, b.source, Number(diversion)])
  b.from = b.phase ? 13 : 10
  b.since = w.t
  delete b.choice
  delete b.waited
  if (b.phase === 1 && (!staffed || (yes && r.coins < 1))) {
    b.phase = 4
    announce(w, b, 'Stranded at the bend! The next dockhand must haul manifest #' + b.id + ' home.')
    return
  }
  if (!diversion) {
    b.phase = 3
    b.due = w.t + 5
    announce(w, b, 'Tow secured · Manifest #' + b.id + ' is headed back to the pantry.')
    return
  }
  if (!b.phase) {
    b.phase = 1
    b.due = w.t + 53
    b.source = 'Local'
    announce(w, b, a.name + ' diverted both loaves. ' + r.name + ' is chasing the barge!')
    return
  }
  b.phase = 2
  b.due = w.t + 35
  h.sales = (h.sales || 0) + 1
  r.coins--
  a.coins = (a.coins || 0) + 1
  r.food++
  b.stock--
  b.sold++
  const receipt = {
    id: b.id,
    captain: b.captain,
    rescue: b.rescue,
    signer: b.signer,
    term: b.term,
    t: w.t,
    decisions: b.decisions,
  }
  h.invoice = receipt
  const row = w.civic.history.find((x) => x.term === b.term && x.winner === b.signer)
  if (row) row.invoice = receipt
  const e = announce(w, b, invoice(w, b))
  if (
    openMic(w) &&
    !(w.lastBatch?.time > w.t - 100) &&
    !w.civic.recent.includes('I came to recover that bread.')
  ) {
    e.quote = { i: r.i, text: 'I came to recover that bread.' }
    e.reply = { i: a.i, text: 'You did. Would you like it toasted?' }
    w.civic.recent.unshift(e.quote.text, e.reply.text)
    w.civic.recent.length = Math.min(22, w.civic.recent.length)
    w.civic.lastSpeech = w.t
  }
}
