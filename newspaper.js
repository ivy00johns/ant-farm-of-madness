import { invoice } from './swindle.js'
import { evidence, sourceLine } from './inquiry.js'
import { identity, publicName } from './lineage.js'
import { funding } from './nominations.js'
// The town newspaper is a deterministic story sifter. It only prints claims
// that can be traced back to a saved ledger, rumor, trial, building or film.
const cap = 5
const typeScores = {
  betrayal: 18,
  fire: 17,
  plot: 16,
  race: 14,
  vote: 15,
  recall: 15,
  scandal: 13,
  theft: 12,
  pact: 11,
  journey: 10,
  generation: 10,
  business: 9,
  habitat: 9,
  home: 9,
  heart: 8,
  gossip: 8,
  chat: 6,
}
const stamp = (w) => Math.floor(w.t / 45)
const badgeFor = (story) =>
  story.exposed ? 'CLAIM EXPOSED' : story.verified ? 'VERIFIED' : 'ALLEGED'
export const storyBadge = badgeFor

export const storytellers = {
  calm: {
    name: 'Calm',
    label: 'Calm · long seasons, low pressure',
    line: 'The long view. Scarcity, strangers and scandals wait for the second bad week.',
    cadence: 420,
    gap: 95,
    pressure: 0,
  },
  brisk: {
    name: 'Brisk',
    label: 'Brisk · turns move, rumors travel',
    line: 'An election every few minutes, gossip in between and a little pressure before the lull.',
    cadence: 280,
    gap: 68,
    pressure: 1,
  },
  wicked: {
    name: 'Wicked',
    label: 'Wicked · short fuses, fast stories',
    line: 'Quick votes, wandering rumors and a scarcity nudge whenever the village gets comfortable.',
    cadence: 175,
    gap: 42,
    pressure: 2,
  },
}
export function storytellerFor(w) {
  return storytellers[w.storyteller] || storytellers.calm
}
export function storyBeat(w, state = w.newspaper) {
  const n = Number.isFinite(Number(w.t)) ? Math.floor(w.t / 45) : 0
  const today = []
  for (const row of storyRows(w, state)) {
    if (!row?.t || !Number.isFinite(Number(row.t))) continue
    if (Math.floor(Number(row.t) / 45) === n) today.push(row)
  }
  today.sort((a, b) => b.score - a.score || b.t - a.t)
  return today[0] || null
}
export function setStoryteller(w, key) {
  const next = storytellers[key] ? key : 'calm'
  const changed = w.storyteller !== next
  if (changed) {
    w.storyteller = next
    w.storytellerSince = w.t
  }
  const state = newspaperState(w)
  if (changed || !Number.isFinite(state.nextBeat)) state.nextBeat = w.t + storytellers[next].cadence
  return w
}

function filmStory(w, clip) {
  const state = newspaperState(w)
  const event = clip?.event
  if (!event?.msg) return
  const id = String(
    clip.id ?? 'clip-' + Math.round((event.t || 0) * 100) + '-' + String(event.msg).slice(0, 24),
  )
  const record = {
    type: event.type,
    msg: event.msg,
    t: event.t,
    i: event.i,
    other: event.other,
    place: event.place,
    site: event.site,
    thread: event.thread,
    caught: event.caught ? true : undefined,
    quote: event.quote,
    reply: event.reply,
    generated: event.generated ? true : undefined,
  }
  const existing = state.clips.find((c) => c.id === id)
  if (existing) {
    existing.event = record
    return
  }

  state.clips.unshift({
    id,
    event: record,
  })
  state.clips.length = Math.min(6, state.clips.length)
}

function peopleNames(w) {
  const names = new Map()
  for (const p of [...(w.people || []), ...(w.generation?.museum || [])]) {
    if (p && p.i != null && p.name) names.set(p.i, p.name)
  }
  return names
}

function eventFor(w, clip, names) {
  const e = clip?.event || {}
  return {
    ...e,
    i: e.i != null && names.has(e.i) ? e.i : undefined,
    msg: e.msg || 'A moment worth remembering.',
  }
}

// Film captions and speaker names repeat. Match only the recorded event identity.
export function clipForStory(story, clips) {
  const h = story.eventHint
  if (!h) return
  return clips.find(({ event: e }) => {
    if (!e || e.type !== h.type) return false
    if (h.term != null) return e.term === h.term && e.i === h.i
    if (h.thread != null) return h.thread === e.thread && (!story.exposed || !!e.caught)
    return h.t != null && e.t === h.t && e.msg === h.msg && (h.i == null || e.i === h.i)
  })
}

function linkStories(rows) {
  for (const row of rows) {
    delete row.lineage
    if (row.kind === 'pledge' && row.eventHint?.term != null) {
      const vote = rows.find((v) => v.kind === 'vote' && v.eventHint?.term === row.eventHint.term)
      if (vote) row.lineage = 'Election result · ' + vote.title
    }
    if (row.kind === 'vote' && row.threads?.length) {
      const lie = rows.find((v) => v.kind === 'rumor' && row.threads.includes(v.eventHint?.thread))
      if (lie) row.lineage = 'Ballots affected · ' + lie.title
    }
  }
  return rows
}

function storyRows(w, state = w.newspaper) {
  const rows = []
  const seen = new Set()
  const take = (row) => {
    if (!row.title || seen.has(row.title)) return
    seen.add(row.title)
    rows.push(row)
  }
  const names = peopleNames(w)
  const person = (id) => names.get(id) || identity(id)?.name || 'Someone'

  // A caught rumor is the strongest possible evidence: both the recorded
  // ledger facts and the lie that traveled across town are still in the save.
  for (const h of (w.rumors || []).slice(0, 8)) {
    if (h?.evidence && h.done === 'Caught lying') {
      const e = h.evidence
      take({
        id: 'rumor-' + h.id,
        kind: 'rumor',
        tone: 'exposed',
        t: h.t,
        score: 98,
        title: 'A lie caught in the ledger',
        sub: person(h.source) + ' → ' + person(h.target),
        body:
          (e.fact && e.claim
            ? e.fact + ' ' + person(h.source) + ' claimed: “' + e.claim + '” '
            : person(h.target) +
              ' had ' +
              e.actual +
              (e.actual === 1 ? ' loaf.' : ' loaves.') +
              ' ' +
              person(h.source) +
              ' claimed ' +
              e.alleged +
              '. ') +
          'The claim became ' +
          h.chain.length +
          ' ' +
          (h.chain.length === 1 ? 'retelling' : 'retellings') +
          ' and ' +
          h.believers.length +
          ' ' +
          (h.believers.length === 1 ? 'believer' : 'believers') +
          '.',
        verified: true,
        exposed: true,
        source: 'rumor ledger',
        camera: { target: 'rumor', id: h.id },
        eventHint: { type: 'gossip', thread: h.id },
      })
    } else if (!h?.done && (h.chain?.length || h.believers?.some((i) => names.has(i)))) {
      take({
        id: 'rumor-open-' + h.id,
        kind: 'rumor',
        tone: 'alleged',
        t: h.t,
        score: 52 + Math.min(18, h.chain.length * 4),
        title: 'A story is making the rounds',
        sub: person(h.source) + ' → ' + person(h.target),
        body:
          '“' +
          String(h.text || 'A secret is spreading.').slice(0, 120) +
          '” · ' +
          h.chain.length +
          ' ' +
          (h.chain.length === 1 ? 'retelling' : 'retellings') +
          ', ' +
          h.believers.length +
          ' ' +
          (h.believers.length === 1 ? 'believer' : 'believers') +
          '. No ledger entry backs it yet.',
        verified: false,
        source: 'rumor trail',
        camera: { target: 'rumor', id: h.id },
        eventHint: { type: 'gossip', thread: h.id },
      })
    }
  }

  // Trials and court-like records are exact arithmetic from the simulation.
  const trial = w.boom?.trials?.[0]
  if (trial) {
    const score = 90
    const title = person(trial.winner) + ' wins the Pie Trials'
    take({
      id: 'trial-' + trial.t,
      kind: 'trial',
      tone: 'verified',
      t: trial.t,
      score,
      title,
      sub:
        person(trial.winner) +
        ' vs. ' +
        person(trial.pair?.find((i) => i !== trial.winner) ?? trial.pair?.[0]),
      body: trial.msg || person(trial.winner) + ' took the decision in front of the whole square.',
      verified: true,
      source: 'Pie Trials record',
      camera: { target: 'site', kind: 'Big Top' },
      eventHint: { type: 'town', msg: trial.msg, t: trial.t },
    })
  }
  const term = (w.civic?.history || []).find((h) => h?.pledge?.goal > 0 && h.pledge.closed)
  if (term?.pledge) {
    const p = term.pledge
    const short = Math.max(0, p.goal - p.paid)
    take({
      id: 'pledge-' + (term.term ?? term.t),
      kind: 'pledge',
      tone: 'verified',
      t: term.t ?? w.t,
      score: 86 + (short ? 8 : 0),
      title: short
        ? person(term.winner) + ' owes the pantry ' + short + ' loaves'
        : person(term.winner) + ' delivers every promised loaf',
      sub: 'Term ' + (term.term ?? '?') + ' · ' + (p.name || 'bread pledge'),
      body:
        p.paid +
        ' of ' +
        p.goal +
        ' loaves delivered' +
        (term.tie ? ' after a coin toss.' : '.') +
        (p.verdict ? ' ' + p.verdict : ''),
      verified: true,
      source: 'public pantry ledger',
      camera: { target: 'well' },
      eventHint: { type: 'vote', term: term.term, i: term.winner },
    })
  }
  const check = w.harbor?.pier?.audit
  if (check && w.t - check.t < 160)
    take({
      id: 'pier-' + check.serial,
      kind: 'franchise',
      tone: 'verified',
      verified: true,
      t: check.t,
      score: 121,
      title: check.revoked
        ? 'Town Hall strips the bakery of its stars'
        : check.self
          ? 'Bakery owner inspects own bakery. Five stars.'
          : 'Pier bakery faces independent inspection',
      sub: 'Loaf & Co. · Shift ' + check.serial,
      body:
        person(check.appointed) +
        ' appointed ' +
        person(check.nominee ?? check.inspector) +
        ' to inspect ' +
        person(check.owner) +
        '’s business. ' +
        (check.nominee !== undefined && check.nominee !== check.inspector
          ? 'The owner recused. '
          : '') +
        (check.overdue
          ? person(check.worker) + ' recovered a withheld wage.'
          : 'Payroll checked out.'),
      source: 'pier ledger',
      camera: { target: 'pier' },
    })
  const bill = w.harbor?.invoice
  if (bill && w.t - bill.t < 150)
    take({
      id: 'swindle-' + bill.id,
      kind: 'swindle',
      t: bill.t,
      tone: 'verified',
      score: 118,
      verified: true,
      title: 'Rescue crew buys the evidence',
      sub: 'The Floating Loaf · Manifest #' + bill.id,
      body: invoice(w, bill),
      source: 'dock receipt',
      camera: { target: 'waterfront' },
      eventHint: { type: 'swindle', i: bill.captain, t: bill.t, msg: invoice(w, bill) },
    })
  const inquiry = w.civic?.inquiries?.[0]
  if (inquiry) {
    const h = inquiry.file
    take({
      id: 'inquiry-' + h.term,
      kind: 'inquiry',
      t: inquiry.closed,
      tone: 'verified',
      score: 109,
      verified: true,
      title: 'Inquiry · ' + inquiry.verdict,
      sub: 'Term ' + h.term + ' · ' + person(h.winner),
      body: evidence(w, h)
        .map(([k, v]) => k + ' · ' + v)
        .join(' / '),
      source: 'public inquiry',
      camera: { target: 'well' },
      eventHint: {
        type: 'inquiry',
        i: inquiry.caller,
        t: inquiry.closed,
        msg: 'Inquiry · Term ' + h.term + ' · ' + inquiry.verdict,
      },
    })
  }
  const election = w.civic?.history?.[0]
  if (election) {
    const votes = (election.ballots || []).filter(Number.isInteger)
    const forWinner = votes.filter((i) => i === election.winner).length
    take({
      id: 'vote-' + (election.term ?? election.t),
      kind: 'vote',
      tone: 'verified',
      t: election.t ?? w.t,
      score: election.guest ? 103 : 76,
      title:
        person(election.winner) +
        ' wins town hall ' +
        forWinner +
        '–' +
        Math.max(0, votes.length - forWinner),
      sub: 'Term ' + (election.term ?? w.civic.term) + (election.tie ? ' · coin toss' : ''),
      body: [
        'The village cast ' + votes.length + ' ballots.',
        election.guest ? funding(election.guest) : '',
        election.sibling ? 'Sibling rival · ' + funding(election.sibling) : '',
        election.favor?.result
          ? 'Sponsor request ' + election.favor.result.toLowerCase() + '.'
          : '',
        election.pledge?.text ? 'Winning pledge: “' + election.pledge.text + '”' : '',
        election.defector != null
          ? person(election.defector) + ' crossed their own alliance in the booth.'
          : '',
      ]
        .filter(Boolean)
        .join(' '),
      verified: true,
      threads: (election.rumors || []).map((r) => r.id),
      source: 'ballot table',
      camera:
        election.guest?.i === election.winner
          ? { target: 'podium', id: election.winner }
          : { target: 'well' },
      eventHint: { type: 'vote', term: election.term, i: election.winner },
    })
  }
  for (const record of (w.civic?.records || []).slice(0, 16)) {
    if (
      !record?.msg ||
      !['betrayal', 'scandal', 'recall', 'plot', 'pact', 'race'].includes(record.type)
    )
      continue
    take({
      id: record.type + '-' + record.t + '-' + record.i,
      kind: record.type,
      tone: 'verified',
      t: record.t,
      score: (typeScores[record.type] || 8) + (record.beat === 'bread' ? 5 : 0),
      title: record.msg,
      sub:
        record.other != null ? person(record.i) + ' & ' + person(record.other) : person(record.i),
      body:
        (record.beat ? 'Filed as ' + record.beat + '. ' : '') +
        'The town hall kept this in its official record.',
      verified: true,
      source: 'town hall record',
      camera: { target: 'people', ids: [record.i, record.other].filter((i) => i != null) },
      eventHint: { type: record.type, msg: record.msg, t: record.t },
    })
  }
  for (const s of (w.sites || []).slice(0, 7)) {
    if (!s) continue
    if (s.fire > 0) {
      take({
        id: 'fire-' + s.owner,
        kind: 'fire',
        tone: 'verified',
        t: w.t,
        score: 84,
        title: s.kind + ' is on fire',
        sub: person(s.owner),
        body:
          'The ' +
          s.kind.toLowerCase() +
          ' was burning when this edition went to press. Survivors will have to explain what fell.',
        verified: true,
        source: 'building state',
        camera: { target: 'site', owner: s.owner },
      })
    } else if (s.rebuild) {
      take({
        id: 'ruin-' + s.owner,
        kind: 'ruin',
        tone: 'verified',
        t: w.t,
        score: 72,
        title: s.kind + ' waits for builders',
        sub:
          'Clearing ' +
          Math.min(100, Math.floor((s.rebuild.clear / 12) * 100)) +
          '% · ' +
          s.rebuild.loads +
          '/' +
          s.rebuild.need +
          ' supplies',
        body:
          'The ' +
          s.kind.toLowerCase() +
          ' is a ruin until someone clears the site and carries the timber home.',
        verified: true,
        source: 'site state',
        camera: { target: 'site', owner: s.owner },
      })
    } else if (s.p > 0 && s.p < 1) {
      take({
        id: 'build-' + s.owner,
        kind: 'build',
        tone: 'verified',
        t: w.t,
        score: 58,
        title: s.kind + ' is taking shape',
        sub: Math.floor(s.p * 100) + '% built',
        body: person(s.owner) + ' is building the ' + s.kind.toLowerCase() + '.',
        verified: true,
        source: 'site state',
        camera: { target: 'site', owner: s.owner },
      })
    } else if (s.restored) {
      take({
        id: 'restored-' + s.owner,
        kind: 'rebuild',
        tone: 'verified',
        t: w.t,
        score: 54,
        title: s.kind + ' stands again',
        sub: person(s.owner),
        body:
          'The ' +
          s.kind.toLowerCase() +
          ' has been rebuilt ' +
          s.restored +
          (s.restored === 1 ? ' time.' : ' times.'),
        verified: true,
        source: 'site state',
        camera: { target: 'site', owner: s.owner },
      })
    }
  }
  for (const e of (w.commerce?.log || []).slice(0, 2)) {
    take({
      id: 'charter-' + e.id,
      kind: 'charter',
      tone: 'verified',
      verified: true,
      t: e.t,
      score: 99,
      title: e.msg,
      sub: e.head + ' · ' + e.sales + ' sales',
      body:
        e.wages +
        ' coins paid to workers · ' +
        e.held +
        ' goods held · ' +
        e.bank +
        ' family coins',
      source: 'Market Row ledger',
      camera: { target: 'place', place: e.place },
    })
  }
  for (const v of (w.business?.venues || []).slice(0, 3)) {
    take({
      id: 'business-' + v.kind,
      kind: 'business',
      tone: 'verified',
      t: v.opened ?? w.t,
      score: 60 + (v.state === 'open' ? 8 : 0),
      title:
        person(v.owner) +
        '’s ' +
        String(v.kind).toLowerCase() +
        ' is ' +
        (v.state === 'open' ? 'open' : 'closed for now'),
      sub: (v.sold || 0) + ' sold · ' + (v.stock || 0) + ' in stock · level ' + (v.level || 1),
      body:
        (v.state === 'open'
          ? 'Crew ' + (v.crew || []).map(person).join(' and ') + ' are keeping the counter.'
          : 'The venue and savings remain; the crew can reopen with a fresh coin.') +
        ' ' +
        (w.business?.earned || 0) +
        ' coins have crossed rival counters.',
      verified: true,
      source: 'business ledger',
      camera: { target: 'site', x: v.x, z: v.z },
    })
  }
  for (const item of (w.generation?.museum || []).slice(0, 8)) {
    take({
      id: 'museum-' + item.id,
      kind: 'generation',
      tone: 'verified',
      t: item.t,
      score: 56,
      title: item.name + '’s ' + item.kind + ' joins the museum',
      sub: 'Generations',
      body: item.text || 'A piece of the village’s working life is on display.',
      verified: true,
      source: 'town museum',
      camera: { target: 'museum' },
    })
  }
  for (const garden of (w.habitat?.gardens || []).slice(0, 10)) {
    if (garden.stage === 3) {
      take({
        id: 'garden-' + garden.id,
        kind: 'habitat',
        tone: 'verified',
        t: w.t,
        score: 50,
        title: 'Garden ' + (garden.id + 1) + ' is ready to harvest',
        sub: (w.habitat?.harvested || 0) + ' harvests so far',
        body: 'The garden has reached its third stage. A hungry neighbor will get there first.',
        verified: true,
        source: 'living habitats',
        camera: { target: 'garden', id: garden.id },
      })
      break
    }
  }
  if ((w.people || []).some((p) => p.retired || p.archived)) {
    const retired = (w.people || []).filter((p) => p.retired || p.archived).map((p) => person(p.i))
    take({
      id: 'retired-' + w.generation?.retired?.length,
      kind: 'generation',
      tone: 'verified',
      t: w.t,
      score: 54,
      title:
        retired.length + ' elder' + (retired.length === 1 ? ' has' : 's have') + ' stepped back',
      sub: retired.slice(0, 4).join(', '),
      body: 'Their tools, apprentices and mistakes remain part of the village record.',
      verified: true,
      source: 'generation record',
      camera: { target: 'museum' },
    })
  }
  for (const p of (w.frontier?.shops || []).slice(0, 3)) {
    take({
      id: 'shop-' + p.route,
      kind: 'market',
      tone: 'verified',
      t: p.opened ?? w.t,
      score: 53,
      title: person(p.owner) + '’s Market Row stall has ' + (p.stock || 0) + ' in stock',
      sub:
        'Price ' + (p.price || 1) + ' coins · ' + (p.sold || 0) + ' sold · level ' + (p.level || 1),
      body:
        'Returning expeditions keep the shelves moving. ' +
        (p.stock ? 'There is still stock at the written price.' : 'The stall is empty for now.'),
      verified: true,
      source: 'Market Row ledger',
      camera: { target: 'market' },
    })
  }

  // A story line can also be read straight from events. These are "alleged"
  // when they are only a retelling, and never upgraded without a record above.
  const clips = (state?.clips || []).slice(0, 4)
  for (const clip of clips) {
    const e = eventFor(w, clip, names)
    if (!e.msg) continue
    const kind = String(e.type || 'town')
    const strong = ['gossip', 'chat', 'theft', 'heart'].includes(kind)
    take({
      id: 'event-' + clip.id,
      kind,
      tone: strong ? 'alleged' : 'verified',
      t: e.t ?? w.t,
      score:
        (typeScores[kind] || 7) + Math.max(0, 6 - Math.floor(Math.abs(w.t - (e.t ?? w.t)) / 40)),
      title: e.msg,
      sub:
        e.i != null
          ? person(e.i) + (e.other != null ? ' & ' + person(e.other) : '')
          : 'Village wire',
      body: e.quote?.text
        ? '“' + e.quote.text + '”' + (e.reply?.text ? ' · “' + e.reply.text + '”' : '')
        : 'A captured moment from the village. Open the clip to see what the camera saw.',
      passage: e.quote?.text ? e.quote.text + (e.reply?.text ? ' / ' + e.reply.text : '') : '',
      verified: !strong,
      source: kind === 'gossip' ? 'gossip film' : 'film log',
      clipId: clip.id,
      camera: { target: 'people', ids: [e.i, e.other].filter((i) => i != null) },
      eventHint: { type: kind, msg: e.msg, t: e.t, i: e.i },
    })
  }
  for (const e of (w.events || []).slice(0, 24)) {
    if (!e?.msg || e.t < 1) continue
    const kind = String(e.type || 'town')
    if (!typeScores[kind]) continue
    const beatBoost =
      String(e.beat || '') === 'bread'
        ? 6
        : ['swing', 'exposed', 'verdict'].includes(e.beat)
          ? 5
          : 0
    take({
      id: 'live-' + kind + '-' + e.t + '-' + e.msg.slice(0, 24),
      kind,
      tone: 'verified',
      t: e.t,
      score: (typeScores[kind] || 7) + (e.score || 0) * 0.08 + beatBoost,
      title: e.msg,
      sub:
        e.i != null
          ? person(e.i) + (e.other != null ? ' & ' + person(e.other) : '')
          : 'Village wire',
      body:
        (e.beat ? 'Filed as ' + e.beat + '. ' : '') +
        (e.quote?.text ? '“' + e.quote.text + '”' : 'Recorded as it happened in the simulation.'),
      passage: e.quote?.text || '',
      verified: !['gossip', 'chat', 'theft', 'heart'].includes(kind),
      source: kind === 'gossip' ? 'gossip wire' : 'event log',
      camera: { target: 'people', ids: [e.i, e.other].filter((i) => i != null) },
      eventHint: { type: kind, msg: e.msg, t: e.t, i: e.i },
    })
  }
  linkStories(rows)
  const rank = (row) => row.score - Math.min(50, Math.max(0, w.t - (row.t || 0)) * 0.09)
  return rows.sort((a, b) => rank(b) - rank(a) || b.score - a.score || b.t - a.t).slice(0, 12)
}

export function newspaperState(w) {
  const state = (w.newspaper ??= {})
  state.number ??= 0
  state.stamp ??= null
  state.stories ??= []
  state.clips ??= []
  state.dispatched ??= 0
  return state
}

export function advanceStoryteller(w) {
  if (!w.storyteller) return
  const state = newspaperState(w)
  const beat = storytellerFor(w)
  if (state.nextBeat == null) state.nextBeat = w.t + beat.cadence
  if (w.t < state.nextBeat) {
    return
  }
  state.nextBeat = w.t + beat.cadence
  state.beats = (state.beats || 0) + 1
  if (beat.pressure && w.tension < 52 && !w.civic?.race && !w.sites?.some((s) => s.fire)) {
    w.tension = Math.min(52, w.tension + beat.pressure * 2)
    state.dispatched = (state.dispatched || 0) + 1
    state.lastDispatch = w.t
  }
  const featured = storyBeat(w, state)
  if (featured) state.featured = featured.id
}

export function newspaper(w) {
  const state = newspaperState(w)
  const now = stamp(w)
  if (state.stamp == null) {
    state.number = now + 1
    state.stamp = now
  } else if (state.stamp !== now) {
    state.number += Math.max(1, now - state.stamp)
    state.stamp = now
  }
  const edition = {
    number: state.number,
    stamp: now,
    day: 1 + Math.floor((w.t + 96) / 240),
    stories: storyRows(w, state).slice(0, cap),
    digest: digestFor(w),
    clips: state.clips.slice(0, 6),
  }
  state.stories = edition.stories
  return edition
}

const subs = new WeakMap()
export function watchNewspaper(w, notify) {
  const list = subs.get(w) || []
  list.push(notify)
  subs.set(w, list)
  return list
}

export function advanceNewspaper(w) {
  const state = newspaperState(w)
  // Refresh the wire once per simulated second. Opening the paper always reads live data.
  if (state.refreshed === Math.floor(w.t)) return
  state.refreshed = Math.floor(w.t)
  const edition = newspaper(w)
  const top = edition.stories[0]?.id || ''
  if (state.signaled === undefined) state.signaled = top
  else if (top && top !== state.signaled) {
    state.signaled = top
    for (const notify of subs.get(w) || []) {
      try {
        notify(edition)
      } catch {}
    }
  }
  return edition
}

export function recordNewspaperClip(w, clip) {
  if (!clip?.event) return
  filmStory(w, clip)
}

export function dispatchStoryteller(w, label) {
  const state = newspaperState(w)
  const beat = storytellerFor(w)
  if (!beat.pressure || w.tension >= 52) return false
  state.dispatched = (state.dispatched || 0) + 1
  state.lastDispatch = w.t
  state.lastPressure = label || beat.name
  w.tension = Math.min(52, w.tension + beat.pressure * 2)
  return true
}

export function clearNewspaperSubs(w) {
  subs.delete(w)
}

export function digestFor(w) {
  const recent = (w.events || []).filter((e) => e.t > 0 && e.t >= w.t - 90)
  const count = (kinds) => recent.filter((e) => kinds.includes(e.type)).length
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many)
  const parts = []
  const builds = count(['home'])
  if (builds) parts.push(plural(builds, 'building update', 'building updates'))
  const trades =
    (w.business?.venues || []).reduce((n, v) => n + (v.sold || 0), 0) +
    (w.frontier?.shops || []).reduce((n, s) => n + (s.sold || 0), 0)
  if (trades) parts.push(plural(trades, 'market sale', 'market sales'))
  const talk = count(['chat', 'gossip'])
  if (talk) parts.push(plural(talk, 'conversation', 'conversations'))
  const bread = count(['heart'])
  if (bread) parts.push(plural(bread, 'shared loaf', 'shared loaves'))
  const fires = count(['fire'])
  if (fires) parts.push(plural(fires, 'fire', 'fires'))
  if (!parts.length)
    parts.push((w.people || []).length + ' villagers, one river and no shortage of opinions')
  return parts.join(' · ')
}

export function evidenceRecords(w, story) {
  const records = []
  const add = (label, face) => records.push({ label, face })
  if (story?.kind === 'franchise') {
    const a = w.harbor?.pier?.audit
    if (a && story.id === 'pier-' + a.serial) {
      const name = (id) => w.people[id]?.name ?? 'Unknown'
      add('Owner', name(a.owner))
      add('Inspector', name(a.inspector) + (a.self ? ' · also the owner' : ' · independent'))
      add('Appointed by', name(a.appointed))
      add(
        'Worker',
        name(a.worker) +
          (a.strike ? ' · walked out' : '') +
          (a.overdue ? ' · back pay recovered' : ' · paid'),
      )
      add(
        'Verdict',
        a.revoked ? 'Revoked' : a.self ? 'Five stars · self-certified' : 'Independent review',
      )
      if (a.refund != null) add('Refund', name(a.refund) + ' · 1 coin')
    }
    return records
  }
  if (story?.kind === 'swindle') {
    const b = w.harbor?.invoice
    if (b && story.id === 'swindle-' + b.id) {
      add('Rescue receipt', invoice(w, b))
      add(
        'Manifest signed by',
        b.signer == null ? 'Harbor office' : w.people[b.signer]?.name || identity(b.signer)?.name,
      )
      add(
        'Orders',
        b.decisions
          .map(([phase, source]) => (phase ? 'Purchase' : 'Detour') + ' · ' + source)
          .join(' / '),
      )
    }
    return records
  }
  if (story?.kind === 'charter') {
    const e = w.commerce?.log.find((x) => 'charter-' + x.id === story.id)
    if (e) {
      add('Charter holder', e.head)
      add('At filing', e.stock + ' stocked · ' + e.sales + ' sales · ' + e.missed + ' empty checks')
      add('Books', e.wages + ' wages · ' + e.held + ' held · ' + e.bank + ' family coins')
    }
    return records
  }
  if (story?.kind === 'rumor') {
    const h = (w.rumors || []).find((r) => r.id === story.camera?.id)
    if (h) {
      add(
        'Rumor starts',
        'Day ' + (1 + Math.floor((h.t + 96) / 240)) + ' · chain ' + h.chain.length,
      )
      add(
        'Last telling',
        'Day ' +
          (1 + Math.floor(((h.chain.at(-1)?.t ?? h.t) + 96) / 240)) +
          (h.done ? ' · ' + h.done : ' · still spreading'),
      )
    }
  }
  if (story?.kind === 'inquiry') {
    const q = w.civic?.inquiries?.find((x) => 'inquiry-' + x.file.term === story.id)
    if (q) {
      for (const [label, face] of evidence(w, q.file)) add(label, face)
      add('Finding', q.verdict)
      if (q.sanction) add('Consequence', q.sanction)
    }
    return records
  }
  if (story?.kind === 'pledge') {
    const term = (w.civic?.history || []).find((h) => 'pledge-' + (h.term ?? h.t) === story.id)
    const p = term?.pledge
    if (p) {
      if (p.paid) add('Paid by', sourceLine(w, p))
      add('Promised', p.goal + ' loaves to the public pantry')
      add('Delivered', p.paid + ' loaves · ' + (p.payments || []).length + ' recorded payments')
      const last = p.payments?.at(-1)
      if (last) add('Last pantry check', 'Day ' + (1 + Math.floor((last.t + 96) / 240)))
    }
  }
  if (story?.kind === 'vote') {
    const h = (w.civic?.history || []).find((row) => 'vote-' + (row.term ?? row.t) === story.id)
    if (h) {
      const ballots = (h.ballots || []).filter(Number.isInteger)
      const count = (id) => ballots.filter((v) => v === id).length
      add(
        'Ballots',
        ballots.length +
          ' cast · ' +
          count(h.winner) +
          ' for ' +
          (publicName(w, h.winner) || 'winner') +
          ' · ' +
          count(h.loser) +
          ' for ' +
          (publicName(w, h.loser) || 'rival'),
      )
      add(
        'Officials',
        'Winner ' +
          (h.winner != null ? publicName(w, h.winner) || 'unknown' : 'unknown') +
          (h.tie ? ' · tie broken by coin' : ''),
      )
      if (h.guest) add('Campaign spending', funding(h.guest))
      if (h.sibling) add('Sibling rival', funding(h.sibling))
      if (h.favor)
        add('Sponsor request', h.favor.result || (h.favor.closed ? 'Left office' : 'Pending'))
      if (h.defector != null)
        add('Defection', (w.people[h.defector]?.name || 'someone') + ' crossed the booth')
    }
  }
  if (['betrayal', 'scandal', 'recall', 'plot'].includes(story?.kind)) {
    const row = (w.civic?.records || []).find(
      (r) => r.type === story.kind && r.msg === story.title && r.t === story.t,
    )
    if (row) {
      add('Town record', row.beat || row.type || 'filed')
      add('Term', 'Term ' + (row.term ?? w.civic.term))
    }
  }
  if (['fire', 'ruin', 'build'].includes(story?.kind)) {
    const s = (w.sites || []).find((x) => x.owner === story.camera?.owner)
    if (s) {
      add(
        'Site state',
        s.fire
          ? 'burning'
          : s.rebuild
            ? 'ruin' + (s.rebuild.loads || 0) + '/' + (s.rebuild.need || 0) + ' supplies'
            : Math.floor((s.p || 0) * 100) + '% built',
      )
      add('Owner', w.people[s.owner]?.name || 'unknown')
    }
  }
  if (story?.kind === 'market' || story?.kind === 'business') {
    const shop = (w.frontier?.shops || []).find((s) => story.id === 'shop-' + s.route)
    if (shop) {
      add(
        'Stall books',
        shop.stock + ' in stock · ' + shop.sold + ' sold · ' + shop.price + ' coins',
      )
      add('Ledger', 'Level ' + (shop.level || 1) + ' · till ' + (shop.till || 0))
    }
    const venue = (w.business?.venues || []).find((v) => story.id === 'business-' + v.kind)
    if (venue) {
      add(
        'Venue books',
        (venue.stock || 0) +
          ' in stock · ' +
          (venue.sold || 0) +
          ' sold · price ' +
          (venue.price ?? '?') +
          ' coins',
      )
      add(
        'Crew',
        'Level ' +
          (venue.level || 1) +
          ' · ' +
          (venue.state === 'open' ? 'open' : 'closed') +
          ' · ' +
          (venue.reopened || 0) +
          ' reopens',
      )
    }
  }
  if (story?.kind === 'generation') {
    add(
      'Town museum',
      (w.generation?.museum?.length || 0) +
        ' exhibits · ' +
        (w.generation?.inherited || 0) +
        ' inherited tools',
    )
    add(
      'Living residents',
      (w.people || []).filter((p) => !p.retired && !p.archived).length +
        ' · ' +
        (w.people || []).filter((p) => p.retired || p.archived).length +
        ' archived',
    )
  }
  if (story?.kind === 'habitat') {
    add(
      'Living habitats',
      (w.habitat?.gardens?.length || 0) + ' gardens · ' + (w.habitat?.harvested || 0) + ' harvests',
    )
  }
  if (story?.kind === 'trial') {
    const trial = (w.boom?.trials || []).find((t) => t.t === story.t)
    if (trial) {
      add(
        'Pie Trials jury',
        trial.jury.length +
          ' judges · ' +
          (trial.votes || []).filter((v) => v === trial.winner).length +
          ' for ' +
          (w.people[trial.winner]?.name || 'the winner'),
      )
      add('Judged', 'Day ' + (1 + Math.floor((trial.t + 96) / 240)))
    }
  }
  if (story?.lineage) {
    for (const [i, part] of String(story.lineage).split(' · ').slice(0, 3).entries())
      add(i ? 'Also linked' : 'Related story', part.replace(/^Earlier: /, ''))
  }
  if (story?.passage) add('Passage', '“' + String(story.passage).slice(0, 100) + '”')
  if (!records.length) {
    add(
      'Filed at',
      story?.verified
        ? 'confirmed against the saved simulation'
        : 'reported from the scene; not confirmed',
    )
  }
  return records
}

export function linkedStories(rows) {
  return linkStories(rows).filter((row) => row.lineage)
}

export function storylineReport(w) {
  const linked = linkedStories(storyRows(w)).map((row) => ({
    id: row.id,
    kind: row.kind,
    title: row.title,
    lineage: row.lineage,
  }))
  return {
    linked: linked.length,
    rows: linked.slice(0, 6),
  }
}

export function compareChapters(w) {
  const state = newspaperState(w)
  const current = newspaper(w)
  if (state.lastRead?.stamp !== current.stamp && state.lastRead) state.previous = state.lastRead
  const previous = state.previous
  state.lastRead = {
    stamp: current.stamp,
    number: current.number,
    top: current.stories[0]?.title || '',
    count: current.stories.length,
  }
  return { current, previous }
}

export function newspaperSummary(w) {
  const n = newspaper(w)
  const beat = storytellerFor(w)
  const top = n.stories[0]
  const state = newspaperState(w)
  return (
    n.number +
    ' · ' +
    beat.name +
    ' · ' +
    (top ? top.title : 'No stories yet') +
    (state.dispatched ? ' · ' + state.dispatched + ' nudges' : '')
  )
}
