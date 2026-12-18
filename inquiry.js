// One source per loaf, oldest first. Unknown balances in old saves stay unknown.
import { invoice } from './swindle.js'
import { active, present } from './generations.js'
const residentId = (w, id) => Number.isInteger(id) && id >= 0 && id < 16 && active(w.people[id])
import { publicName, official, merchant } from './lineage.js'
import { funding } from './nominations.js'
import { openMic } from './banter.js'
function pantry(c) {
  if (c.loaves?.length !== c.treasury) c.loaves = Array(c.treasury).fill(-1)
  return c.loaves
}
export function deposit(c, id, n = 1) {
  const q = pantry(c)
  for (let i = 0; i < n && q.length < 12; i++) q.push(id)
  c.treasury = q.length
}
export function withdraw(c, n) {
  const sources = pantry(c).splice(0, n)
  c.treasury -= sources.length
  return sources
}
export function contributors(p) {
  const counts = { ...p?.sources }
  const unknown = (p?.paid || 0) - Object.values(counts).reduce((a, b) => a + b, 0)
  if (unknown > 0) counts[-1] = (counts[-1] || 0) + unknown
  return Object.entries(counts)
    .map(([i, n]) => [+i, n])
    .sort((a, b) => b[1] - a[1])
}
export function sourceLine(w, p) {
  return (
    contributors(p)
      .map(
        ([i, n]) =>
          (['', 'Unattributed', 'River cargo', 'Opening reserve'][-i] || publicName(w, i)) +
          ' × ' +
          n,
      )
      .join(' · ') || 'No payments'
  )
}
function reviewable(h) {
  if (!Number.isInteger(h.term) || h.reviewedByTown) return false
  const p = h.pledge
  if (p?.goal && !p.closed && p.paid < p.goal) return false
  // The returning heir can lose the vote. Their sponsor still spent real money.
  return Boolean(
    h.invoice ||
    h.skims ||
    h.favor?.result ||
    p?.goal ||
    (!h.favor && (h.guest?.funds > 0 || h.sibling?.funds > 0)),
  )
}
export function files(c) {
  return c.history
    .filter(reviewable)
    .sort(
      (a, b) =>
        (b.pledge?.goal || 0) - (a.pledge?.goal || 0) ||
        Number(!!b.skims) - Number(!!a.skims) ||
        b.term - a.term,
    )
}
function facts(h) {
  const candidates = [h.guest, h.sibling].filter(Boolean)
  const g = candidates.find((p) => p.i === h.winner)
  const opponent = candidates.find((p) => p.i !== h.winner)
  return [
    h.term,
    h.winner,
    h.pledge?.goal || 0,
    h.pledge?.paid || 0,
    h.skims || 0,
    g?.port ?? -1,
    g?.funds || 0,
    h.favor?.result === 'Granted' ? 1 : h.favor?.result === 'Refused' ? 2 : 0,
    ...(contributors(h.pledge)[0] || [-1, 0]),
    opponent?.i ?? -1,
    opponent?.port ?? -1,
    opponent?.funds || 0,
  ]
}
export function docket(c) {
  return c.hearing ? [facts(c.hearing.file)] : files(c).slice(0, 3).map(facts)
}
export function evidence(w, h) {
  const rows = []
  if (h.invoice)
    rows.push(['Signed cargo manifest', publicName(w, h.winner) + ' · ' + invoice(w, h.invoice)])
  if (h.pledge?.goal) {
    const f = h.pledge.originFacts
    if (f)
      rows.push([
        'Original allegation',
        publicName(w, f.source) +
          ' claimed ' +
          f.alleged +
          ' loaves. The inventory recorded ' +
          f.actual +
          '.',
      ])
    const p = h.pledge
    rows.push(
      [
        'Bread pledge',
        p.paid + ' of ' + p.goal + ' delivered · ' + (p.goal - p.paid) + ' outstanding',
      ],
      ['Paid from the pantry', sourceLine(w, p)],
    )
  }
  if (h.pledge?.payments?.length)
    rows.push([
      'Recorded recipients',
      h.pledge.payments.map((x) => publicName(w, x.to) + ' +' + x.n).join(' · '),
    ])
  for (const g of [h.guest, h.sibling]) if (g) rows.push(['Campaign books', funding(g)])
  if (h.favor?.result)
    rows.push(['Sponsor request', h.favor.result + (h.favor.ai ? ' by vote' : ' locally')])
  if (h.skims) rows.push(['Recorded diversions', h.skims + ' taken by ' + publicName(w, h.winner)])
  return rows
}
function publish(w, q, closed) {
  const c = w.civic,
    h = q.file
  const msg =
    'Inquiry · Term ' +
    h.term +
    ' · ' +
    (closed
      ? q.verdict
      : publicName(w, q.caller) + ' called ' + publicName(w, h.winner) + ' to account.')
  const e = {
    type: 'inquiry',
    msg,
    i: q.caller,
    other: h.winner,
    term: h.term,
    t: w.t,
    score: closed ? 14 : 8,
  }
  const caller = residentId(w, q.caller) && w.people[q.caller]
  if (
    closed &&
    c.due - w.t > 8 &&
    openMic(w) &&
    present(caller) &&
    active(official(w, h.winner)) &&
    !(w.lastBatch?.time > w.t - 100)
  ) {
    const lines = h.skims
      ? ['You took ' + h.skims + ' from the pantry.', 'I was checking the crust for evidence.']
      : h.pledge?.goal
        ? [
            'You promised ' + h.pledge.goal + '. The pantry paid for ' + h.pledge.paid + '.',
            'I donated the speech. Those are expensive.',
          ]
        : h.favor?.result === 'Granted'
          ? ['Your donor got a pact. What did we get?', 'An exceptionally well attended inquiry.']
          : h.invoice
            ? [
                'Why did the rescue crew buy the evidence?',
                'The receipt says it came with pickles.',
              ]
            : ['Did that campaign cheque buy your vote?', 'It barely covered the hat.']
    if (lines.every((s) => !c.recent.includes(s))) {
      e.quote = { i: q.caller, text: lines[0] }
      e.reply = { i: h.winner, text: lines[1] }
      c.recent.unshift(...lines)
      c.recent.length = Math.min(c.recent.length, 22)
      c.lastSpeech = w.t
    }
  }
  c.records.unshift(e)
  c.records.length = Math.min(c.records.length, 24)
  w.events.unshift(e)
  w.events.length = Math.min(100, w.events.length)
}
export function openInquiry(w, term, caller, source = 'Town Hall') {
  const c = w.civic,
    h = files(c).find((x) => x.term === term)
  if (!h || c.hearing || w.t < (c.recess || 0)) return
  const petitioner =
    caller == null
      ? w.people.find((a) => present(a) && a.i !== h.winner)
      : residentId(w, caller)
        ? w.people[caller]
        : null
  if (!present(petitioner) || petitioner.i === h.winner) return
  const { winner, pledge, guest, sibling, favor, skims, invoice: receipt } = h
  c.hearing = {
    file: structuredClone({ term, winner, pledge, guest, sibling, favor, skims, invoice: receipt }),
    caller: petitioner.i,
    source,
    opened: w.t,
    ends: w.t + 52,
    stances: {},
  }
  h.reviewedByTown = true
  publish(w, c.hearing, false)
  return c.hearing
}
export function inquiryTurn(w, plans, state) {
  const c = w.civic
  if ((state.hearing ?? -1) !== (c.hearing?.file.term ?? -1)) return
  for (const p of plans) {
    const cmd = p.inquiry
    if (!cmd || !active(w.people[p.i]) || !state.docket?.some((row) => row[0] === cmd.term))
      continue
    if (cmd.kind === 'I' && !c.hearing) openInquiry(w, cmd.term, p.i, 'FreeLLMAPI')
    const q = c.hearing
    if (
      state.hearing === cmd.term &&
      q?.file.term === cmd.term &&
      ['C', 'W'].includes(cmd.kind) &&
      p.i !== q.file.winner &&
      present(w.people[p.i])
    )
      q.stances[p.i] = cmd.kind
  }
}
export function hearings(w) {
  const c = w.civic
  if (c.race || c.plot || w.t < (c.recess || 0)) return
  if (!c.hearing) {
    if (w.t < (c.nextReview ?? 0)) return
    c.nextReview = w.t + 10
    const h = files(c).find(
      (h) => h.invoice || h.pledge?.closed || h.skims || h.favor?.result || h.sibling,
    )
    if (h && w.t >= (h.t ?? 0) + 40) openInquiry(w, h.term, null, 'Local')
    return
  }
  const q = c.hearing,
    h = q?.file
  // Merchant names can be reconstructed for ANY high ID. Require ballot evidence.
  // Archived residents retain their identity and can still be investigated.
  const clerk =
    h &&
    (merchant(h.winner)
      ? [h.guest, h.sibling].some((g) => g?.i === h.winner)
      : Number.isInteger(h.winner) && w.people[h.winner]?.i === h.winner)
  if (!clerk) {
    delete c.hearing
    c.nextReview = w.t + 10
    return
  }
  if (w.t < q.ends) return
  const name = publicName(w, h.winner)
  const pressure = Object.values(q.stances).reduce((n, v) => n + (v === 'W' ? 1 : -1), 0)
  const conflict = h.favor?.result === 'Granted'
  q.verdict = h.skims
    ? name + ' diverted ' + h.skims + ' public ' + (h.skims === 1 ? 'loaf.' : 'loaves.')
    : conflict
      ? 'Donor pact confirmed. Bribery unproven.'
      : h.pledge?.goal
        ? h.pledge.paid +
          ' of ' +
          h.pledge.goal +
          ' funded by the pantry. A shortfall alone proves no theft.'
        : h.invoice
          ? 'Rescue crew paid for public bread. No proof of mayoral theft.'
          : 'Campaign funding confirmed. No proof of bribery.'
  if (h.skims || conflict) {
    const current = c.term === h.term && c.mayor === h.winner
    if (current) c.scandal += 1 + Number(pressure > 0)
    const m = official(w, h.winner)
    const accountable = active(m) && m.rep != null
    if (accountable) m.rep = Math.max(-4, m.rep - 1)
    q.sanction = current
      ? 'Scandal +' + (1 + Number(pressure > 0))
      : accountable
        ? 'Reputation reduced'
        : 'Finding on record'
  }
  q.closed = w.t
  c.inquiries ??= []
  c.inquiries.unshift(q)
  c.inquiries.length = Math.min(4, c.inquiries.length)
  delete c.hearing
  c.recess = w.t + 65
  publish(w, q, true)
}
