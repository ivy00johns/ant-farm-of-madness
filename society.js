import { deposit, withdraw, hearings, inquiryTurn } from './inquiry.js'
import { merchant, official } from './lineage.js'
import {
  prospects,
  chooseGuest,
  electGuest,
  guestScore,
  funding,
  settleFavor,
} from './nominations.js'
import { active as resident, present } from './generations.js'
import { pressure, countRumors } from './gossip.js'
import { remember, openMic, organize } from './banter.js'
// All political decisions consume the same seeded random stream as the village.
export const laws = ['Open pantry', 'Loyalty bonus', 'Builder wages']
export const rules = [
  'Feed the hungriest villager first.',
  'Pay the mayor’s allies first. Everyone else gets a vote on recall.',
  'Reward villagers who finish or rescue buildings.',
]
const quips = {
  pact: [
    'You bring the bread. I’ll bring a completely unrelated alibi.',
    'If anyone asks, this was a book club.',
    'Two signatures. One pen. Neither of us can read.',
    'I trust you with my life. The good butter stays here.',
    'We ride at dawn. Unless it’s raining. Or early.',
  ],
  betrayal: [
    'You were my emergency contact. You ARE the emergency.',
    'I’m keeping the matching hats.',
    'I named my sourdough starter after you. It’s dead to me now.',
    'We had a pact! I laminated it!',
    'Of all the backs in town, you picked the one with your name tattooed on it.',
  ],
  vote: [
    'I concede absolutely nothing, except the election.',
    'I’d like a recount. Slower this time. I want to enjoy it.',
    'Excellent. Where do we keep the ceremonial trousers?',
    'My first act as mayor is to find out what the mayor does.',
    'I promised transparency. I have no idea what I’m doing.',
  ],
  race: [
    'My opponent once lost a debate to the well.',
    'I’m running on a platform of bread. Structurally, a mistake.',
    'I’ve met the voters. We may need different voters.',
    'A loaf in every house. A house for every loaf.',
    'My campaign has no donors. Please return the hat.',
  ],
  scandal: [
    'Those are not crumbs. That is confidential paperwork.',
    'I was moving public funds somewhere safe. My mouth.',
    'The receipt was edible. A design flaw.',
    'I regret that you counted.',
  ],
  recall: [
    'Do I still get to use the good chair?',
    'I’ll clear out my desk. Does anyone own a desk?',
    'This is the last time I let people vote on me.',
  ],
  fire: [
    'In my defense, the building was like that when I left.',
    'Good news. We can see the river from here now.',
    'Is anyone else getting notes of toasted mayor?',
  ],
  theft: [
    'I distinctly remember owning breakfast.',
    'That loaf had a name.',
    'I’ve been robbed. Again. By the same tiny pants.',
    'You left the crust. Somehow that’s worse.',
  ],
  home: [
    'I had three screws left over. I’m calling that efficiency.',
    'I give it two storms and a wedding.',
    'That wall is load-bearing emotionally.',
  ],
  rain: ['Next time we build the well closer.', 'Lovely. Now the bread is soup.'],
  chat: [
    'I forgive you. My lawyer is a different story.',
    'I’m sorry for what I said when I had no toast.',
  ],
}
export function initSociety(w) {
  w.civic ??= {
    mayor: null,
    term: 0,
    due: w.t + 32,
    treasury: 4,
    loaves: [-3, -3, -3, -3],
    allies: [],
    history: [],
    recent: [],
    lastSpeech: -20,
    lastPact: -20,
    nextTax: w.t + 20,
    records: [],
    scandal: 0,
  }
  if (!w.civic.feuds) {
    w.civic.feuds = []
    // Adopt the latest recent two-sided argument in pre-faction saves.
    const e = w.events?.find((e) => e.grudge && e.crowd?.length === 2 && w.t - e.t < 180)
    if (e) organize(w, e, w.rumors?.find((h) => h.id === e.grudge.thread)?.evidence?.kind || e.type)
  }
  if (!w.civic.receipts) {
    w.civic.receipts = w.civic.history
      .filter((h) => h.defector != null)
      .map((h) => ({
        actor: h.defector,
        victim: h.loser,
        kind: 'ballot',
        term: h.term,
      }))
  }
  for (let a of w.people) {
    a.rep ??= 0
    a.work ??= 0
  }
  return w.civic
}
export const allied = (w, a, b) => w.civic.allies.some((p) => p.includes(a.i) && p.includes(b.i))
export const allies = (w, a) => w.people.filter((b) => a !== b && allied(w, a, b))
const clamp = (n) => Math.max(-4, Math.min(5, n))
export function remark(w, e, speaker, kind) {
  let c = w.civic
  if (!speaker || !c || !quips[kind] || !openMic(w)) return
  // Draw callbacks only from facts still in the local ledger.
  const actor = official(w, e.i),
    other = official(w, e.other)
  if (kind === 'race' && c.race?.guest) {
    const q = c.bloc?.questions?.find(
      (q) =>
        c.race.ids.includes(q.guest) &&
        present(w.people[q.i]) &&
        q.lines.every((s) => !c.recent.includes(s)),
    )
    if (q) {
      e.quote = { i: q.i, text: q.lines[0] }
      e.reply = { i: q.guest, text: q.lines[1] }
      e.generated = true
      c.lastSpeech = w.t
      c.recent.unshift(...q.lines)
      c.recent.length = Math.min(22, c.recent.length)
      return
    }
  }
  const callbacks = []
  if (kind === 'betrayal') {
    if (c.result?.ballots[other.i] === actor.i)
      callbacks.push('I voted for you, ' + actor.name + '. That was my lunch.')
    if (c.mayor === actor.i) callbacks.push('Your Honor, the tax usually leaves me a crust.')
    if (other.food === 0)
      callbacks.push('That was my last loaf, ' + actor.name + '. Enjoy my entire net worth.')
  }
  if (
    kind === 'pact' &&
    other &&
    c.records.some(
      (f) =>
        f.type === 'betrayal' &&
        [f.i, f.other].includes(actor.i) &&
        [f.i, f.other].includes(other.i),
    )
  )
    callbacks.push('This time, ' + actor.name + ', I’m counting the slices.')
  const guest = kind === 'race' ? c.race?.guest : kind === 'vote' ? c.result?.guest : null
  if (kind === 'race' && c.race?.sibling) callbacks.push('Mum said we had to share the village.')
  if (kind === 'vote' && c.result?.sibling)
    callbacks.push('I won the village. You can have the good plates.')
  if (guest && kind === 'race' && !c.race.sibling)
    callbacks.push(
      guest.returning
        ? 'Your family cut you out. Did the whole port sign the adoption papers?'
        : 'Does the mayor come with the shop or is that extra?',
    )
  if (guest && kind === 'vote' && guest.i === actor.i)
    callbacks.push(
      guest.returning
        ? 'I came home for a little closure. And the keys to Town Hall.'
        : 'The family business is public service now. Keep your receipts.',
    )
  if (kind === 'vote' && c.result.tie)
    callbacks.push('I owe this victory to my closest adviser. A coin.')
  if (kind === 'vote' && c.history[1]?.winner === actor.i)
    callbacks.push('You saw me do the job and voted for me AGAIN?')
  if (
    kind === 'race' &&
    other &&
    c.records.some((f) => f.beat === 'bread' && f.i === other.i && f.other === actor.i)
  )
    callbacks.push(other.name + ' stole my breakfast. Now they want your vote.')
  if (kind === 'theft' && speaker.food === 0)
    callbacks.push('I’d throw a dinner party for the suspects, but here we are.')
  if (kind === 'scandal' && c.law === 0) callbacks.push('The sign said open pantry. I opened it.')
  let lines = [...callbacks, ...quips[kind]]
  let line = lines.find((s) => !c.recent.includes(s))
  if (!line) return
  if (kind === 'vote' && line.startsWith('I concede')) speaker = official(w, c.result.loser)
  c.lastSpeech = w.t
  c.recent.unshift(line)
  c.recent.length = Math.min(22, c.recent.length)
  e.quote = { text: line, i: speaker.i }
  const replies = {
    'Mum said we had to share the village.': 'She also said you were adopted. Shall we recount?',
    'I won the village. You can have the good plates.':
      'I already sold them to pay for the campaign.',
    'Your family cut you out. Did the whole port sign the adoption papers?':
      'Just the treasurer. Lovely handwriting.',
    'Does the mayor come with the shop or is that extra?':
      'Extra. The chain of office is sold by the foot.',
    'We had a pact! I laminated it!': 'That explains the chewy bit.',
    'I’m keeping the matching hats.': 'Fine. I never liked the tassels.',
    'If anyone asks, this was a book club.': 'Quick. Name a book.',
    'You bring the bread. I’ll bring a completely unrelated alibi.':
      'Tuesday. We were both fishing.',
    'My opponent once lost a debate to the well.': 'It kept repeating my best points.',
    'I concede absolutely nothing, except the election.':
      'I accept absolutely everything, especially the chair.',
    'That loaf had a name.': 'Had. Past tense.',
  }
  let partner = speaker === actor ? other : actor
  if (partner && replies[line]) e.reply = { i: partner.i, text: replies[line] }
}
function headline(w, kind, msg, a, impact, b, speaker = a, beat = kind) {
  let c = w.civic
  let e = {
    type: kind,
    msg,
    t: w.t,
    i: a.i,
    other: b?.i,
    score: kind === 'pact' ? 9 : kind === 'race' ? 10 : 14,
  }
  w.tension = Math.min(100, Math.max(0, w.tension + impact))
  remember(c, e, beat)
  remark(w, e, speaker, kind)
  w.events.unshift(e)
  w.events.length = Math.min(100, w.events.length)
  c.records.unshift(e)
  c.records.length = Math.min(c.records.length, 24)
  return e
}
export function exchange(w, a, b, theft) {
  let c = w.civic
  const feud = c.feuds?.find((f) => f.pair.includes(a.i) && f.pair.includes(b.i))
  if (feud) {
    feud.heat = Math.min(3, feud.heat + (theft ? 1 : -1))
    if (!feud.heat) c.feuds = c.feuds.filter((f) => f !== feud)
  }
  a.rep = clamp(a.rep + (theft ? -2 : 1))
  if (theft && allied(w, a, b)) {
    c.allies = c.allies.filter((p) => !(p.includes(a.i) && p.includes(b.i)))
    b.bonds[a.i] = -3
    a.bonds[b.i] = -1
    for (let friend of allies(w, b)) friend.bonds[a.i] = Math.max(-3, (friend.bonds[a.i] || 0) - 1)
    headline(
      w,
      'betrayal',
      a.name + ' stole from ally ' + b.name + '. Their pact is over.',
      a,
      14,
      b,
      b,
      'bread',
    )
    if (c.mayor === a.i) {
      c.scandal += 2
      if (c.scandal >= 3) audit(w)
    }
    return true
  }
  if (
    !theft &&
    !allied(w, a, b) &&
    w.t - c.lastPact >= 9 &&
    allies(w, a).length < 2 &&
    allies(w, b).length < 2 &&
    (a.bonds[b.i] || 0) >= 0 &&
    b.bonds[a.i] > 0
  ) {
    let enemy = w.people.find((p) => a.bonds[p.i] < 0 && b.bonds[p.i] < 0)
    if (enemy || b.bonds[a.i] >= 2 || a.bonds[b.i] > 0 || c.allies.length === 0) {
      c.allies.push([a.i, b.i])
      c.lastPact = w.t
      a.bonds[b.i] = Math.max(1, a.bonds[b.i] || 0)
      headline(
        w,
        'pact',
        a.name +
          ' and ' +
          b.name +
          (enemy ? ' joined forces against ' + enemy.name + '.' : ' sealed a bread pact.'),
        a,
        -4,
        b,
        b,
        'reunion',
      )
      return true
    }
  }
  return false
}
export function campaign(w, r = Math.random) {
  let c = w.civic
  if (c.race) return
  if (c.plot) finishPlot(w, true)
  const successor = w.people[c.successor]
  delete c.successor
  let ranking = w.people
    .filter(resident)
    .map((a) => ({
      a,
      score: a.rep + allies(w, a).length + r() * 5 + (a.i === c.mayor ? 2 : 0),
    }))
    .sort((x, y) => y.score - x.score)
  // Two believers can force the subject to defend their name at the polls.
  if (ranking.length < 2) return
  const ticket = !successor && c.ticket?.pending && c.factions?.length === 2 ? c.factions : null
  const challenge =
    !successor &&
    !ticket &&
    w.rumors?.find(
      (h) =>
        resident(w.people[h.target]) &&
        !h.settled &&
        !h.done &&
        h.expires > w.t &&
        h.believers.length >= 2,
    )
  const guest = !successor && !ticket && !challenge ? chooseGuest(w) : null
  const sibling = guest ? chooseGuest(w, guest) : null
  const a =
      sibling ||
      successor ||
      (ticket ? w.people[ticket[0].leader] : challenge ? w.people[challenge.target] : ranking[0].a),
    b =
      guest ||
      (ticket
        ? w.people[ticket[1].leader]
        : (
            ranking.find(
              (x) => x.a !== a && (!successor || x.a.i !== c.mutiny.mayor) && !allied(w, x.a, a),
            ) ||
            ranking.find((x) => x.a !== a && (!successor || x.a.i !== c.mutiny.mayor)) ||
            ranking.find((x) => x.a !== a)
          ).a)
  if (challenge) challenge.effects.push(a.name + ' stood for mayor to answer the gossip.')
  const charterLaw = (p) => (p.trade ? 2 : 0)
  const law = sibling ? charterLaw(sibling) : (a.i + c.term) % 3
  // Bring candidates to the front even if they were busy elsewhere.
  for (const p of [a, b]) {
    if (merchant(p.i)) continue
    p.wait = 0
    p.dest = null
    p.target = null
    p.plan = 'Rally'
  }
  c.race = {
    ids: [a.i, b.i],
    ...(guest ? { guest } : {}),
    ...(sibling ? { sibling } : {}),
    laws: [law, guest ? charterLaw(guest) : (law + 1 + (b.i % 2)) % 3],
    ends: w.t + 14,
    endorse: null,
  }
  const event = headline(
    w,
    'race',
    (sibling ? 'Sibling showdown! ' + funding(sibling) : a.name) +
      ' vs. ' +
      (guest ? funding(guest) : b.name) +
      ' for mayor. Polls are open!',
    a,
    5,
    b,
  )
  if (ticket) {
    c.race.ticket = structuredClone(ticket)
    if (c.ticket.originFacts) c.race.originFacts = structuredClone(c.ticket.originFacts)
    c.ticket.pending = false
    stump(w, event, ticket)
  }
}
function vote(w, r) {
  const c = w.civic,
    { ids, laws: options, endorse } = c.race
  const raw = [],
    changed = []
  let ballots = w.people.map((v) => {
    if (!resident(v)) {
      raw.push(null)
      return null
    }
    let scores = ids.map((i, j) => {
      const a = official(w, i),
        policy = options[j]
      return (
        (merchant(i) ? guestScore(w, v, a) : 0) +
        (v === a ? 7 : 0) +
        (v.bonds[i] || 0) * 2 +
        (allied(w, v, a) ? 4 : 0) +
        a.rep * 0.55 +
        (policy === 0 && v.food <= 2 ? 3 : 0) +
        (policy === 1 && allied(w, v, a) ? 2 : 0) +
        (policy === 2 && v.work ? 3 : 0) +
        (i === endorse ? 2 : 0) -
        (i === c.mayor ? c.scandal : 0) +
        r() * 4
      )
    })
    const choice = () =>
      ids[Number(scores[1] - pressure(w, v.i, ids[1]) > scores[0] - pressure(w, v.i, ids[0]))]
    const base = choice()
    scores = scores.map((n, j) => n + politicalWeight(c, v.i, ids[j]))
    const actual = choice()
    if (base !== actual) changed.push(v.i)
    raw.push(scores)
    return actual
  })
  let n = ballots.filter((i) => i === ids[0]).length
  const total = ballots.filter(Number.isInteger).length
  let tie = n * 2 === total
  // One tie break for both the actual and alternative counts.
  const coin =
    tie || w.rumors?.some((h) => !h.settled && ids.includes(h.target)) ? Number(r() > 0.5) : 0
  let j = tie ? coin : Number(n * 2 < total)
  let winner = official(w, ids[j]),
    loser = official(w, ids[1 - j])
  const outgoing = c.history[0]
  settlePledge(w)
  const { ticket, originFacts, guest, sibling } = c.race
  c.mayor = winner.i
  c.law = options[j]
  if (c.bloc) {
    c.lastBloc = c.bloc
    delete c.bloc
  }
  c.term++
  if (c.feuds) c.feuds = c.feuds.filter((f) => f.until > c.term)
  if (c.ticket?.until <= c.term) {
    delete c.ticket
    delete c.factions
  }
  c.due = w.t + [155, 105, 65][w.style]
  c.scandal = 0
  c.lastPayment = null
  c.race = null
  c.nextTax = w.t + 12
  c.result = {
    t: w.t,
    winner: winner.i,
    loser: loser.i,
    ballots,
    tie,
    law: c.law,
    term: c.term,
  }

  electGuest(w, guest, winner, sibling)
  if (changed.length) c.result.political = changed
  if (ticket) {
    const f = ticket[j]
    c.result.pledge = { name: f.name, text: f.pledge, goal: f.debt, paid: 0 }
    if (originFacts) c.result.pledge.originFacts = originFacts
    c.result.ticket = ticket
  }
  c.history.unshift(c.result)
  c.history.length = Math.min(6, c.history.length)
  let count = ballots.filter((i) => i === winner.i).length
  const election = headline(
    w,
    'vote',
    winner.name +
      ' won ' +
      count +
      '–' +
      (total - count) +
      (tie ? ' by coin toss' : '') +
      '. ' +
      laws[c.law] +
      ' is now law.',
    winner,
    -8,
    loser,
    winner,
    'won',
  )
  // A public defection can turn a close race into a private feud.
  const defector = allies(w, loser).find((v) => ballots[v.i] === winner.i)
  if (defector) {
    c.allies = c.allies.filter((p) => !(p.includes(defector.i) && p.includes(loser.i)))
    loser.bonds[defector.i] = -2
    c.result.defector = defector.i
    headline(
      w,
      'betrayal',
      defector.name + ' voted against ally ' + loser.name + '. Their pact collapsed.',
      defector,
      10,
      loser,
      null,
      'ballot',
    )
  }
  countRumors(w, ids, raw, ballots, winner, coin)
  reckoning(w, election, outgoing)
  if (!guest) loser.bonds[winner.i] = Math.max(-3, (loser.bonds[winner.i] || 0) - 1)
}
export function audit(w) {
  let c = w.civic,
    m = official(w, c.mayor)
  if (!m || !c.scandal) return
  let against = w.people.filter(
    (a) =>
      resident(a) &&
      a !== m &&
      ((merchant(m.i) ? m.bonds[a.i] : a.bonds[m.i]) || 0) +
        (allied(w, a, m) ? 2 : 0) +
        (a.food > 3 ? 1 : 0) <
        c.scandal,
  )
  let passed = against.length > w.people.filter(resident).length / 2
  const recall = headline(
    w,
    'recall',
    against.length +
      ' of ' +
      w.people.filter(resident).length +
      ' voted to oust ' +
      m.name +
      (passed ? '. The mayor is out!' : '. The mayor survives.'),
    m,
    passed ? 14 : 5,
    null,
    passed ? m : null,
    passed ? 'ousted' : 'survived',
  )
  if (passed) {
    finishPlot(w, true)
    settlePledge(w)
    reckoning(w, recall, c.history[0])
    m.rep = -4
    c.mayor = null
    delete c.office
    c.race = null
    c.due = w.t + 8
  }
  c.scandal = 0
}
export function govern(w, r) {
  let c = w.civic
  if (c.history[0]?.favor && !c.history[0].favor.result) settleFavor(w)
  if (c.plot && w.t >= c.plot.ends) finishPlot(w)
  if (c.race && w.t >= c.race.ends) vote(w, r)
  if (!c.race && w.t >= c.due) campaign(w, r)
  if (w.commerce || c.hearing) {
    hearings(w)
    if (c.scandal >= 3 && c.mayor != null && !c.race) audit(w)
  }
  if (w.t < c.nextTax || c.mayor === null) return
  c.nextTax = w.t + 22
  const m = official(w, c.mayor)
  for (let a of w.people)
    if (present(a) && a.food >= 4 && c.treasury < 12) {
      a.food--
      deposit(c, a.i)
    }
  const market = w.sites[7]
  if (market?.p === 1 && !market.fire && market.stock < 6) {
    const donor = w.people
      .filter((p) => present(p) && p.food >= 4)
      .sort((a, b) => b.food - a.food)[0]
    if (donor) {
      donor.food--
      market.stock++
    }
  }
  payPledge(w)
  const friends = allies(w, m)
  let eligible = c.law === 1 && friends.length ? friends : w.people
  let recipients = eligible
    .filter((p) => present(p))
    .sort((a, b) => (c.law === 2 ? b.work - a.work || a.food - b.food : a.food - b.food))
  let skimming = w.style && c.treasury > 0 && r() < (m.food === 0 ? 0.65 : 0.13 * w.style)
  if (skimming) {
    if (c.history[0]?.winner === m.i) c.history[0].skims = (c.history[0].skims || 0) + 1
    m.food++
    withdraw(c, 1)
    m.rep = clamp(m.rep - 2)
    c.scandal += 2
    headline(
      w,
      'scandal',
      m.name + ' pocketed a loaf from the public fund.',
      m,
      12,
      null,
      m,
      'skim',
    )
  }
  let pay = recipients[0]
  if (c.treasury && pay) {
    pay.food++
    withdraw(c, 1)
    if (merchant(m.i)) m.bonds[pay.i] = Math.min(3, (m.bonds[pay.i] || 0) + 1)
    else pay.bonds[m.i] = Math.min(3, (pay.bonds[m.i] || 0) + 1)
    c.lastPayment = pay.i
    if (c.law === 1 && friends.length) {
      c.scandal++
      headline(
        w,
        'pact',
        m.name + ' paid ally ' + pay.name + ' from the public fund.',
        m,
        6,
        pay,
        null,
        'bonus',
      )
    }
  }
  if (c.scandal >= 3) audit(w)
}

// Give an eyewitness the other side of a scene. The existing speech gate
// chooses one exchange, while the transcript keeps both sides together.
export function localScene(w, e, a) {
  if (!e.quote || !a) return
  const c = w.civic
  const nearby = w.people
    .filter((p) => present(p) && p !== a)
    .sort((p, q) => Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(q.x - a.x, q.z - a.z))
  const b = w.people[e.other] || nearby[0]
  if (!b) return
  const tag = w.sites[a.target]?.kind.toLowerCase()
  const theft = w.events.find((f) => f.type === 'theft' && f.i === a.i && f.other === b.i)
  const cast = c.result?.ballots[b.i] === a.i
  let lines
  if (e.type === 'theft' && e.other != null) {
    if (cast)
      lines = [
        'I put your name on a ballot, ' + a.name + '. Not on my lunch.',
        'And I’m delivering on my promise to end hunger.',
        'Yours. You ended yours.',
      ]
    else if (theft)
      lines = [
        'You again? At least bring the plate back this time.',
        'I did. You put more bread on it.',
        'That’s a windowsill, ' + a.name + '.',
      ]
    else if (!b.food)
      lines = [
        'That was dinner. I was going to split it with you.',
        'I know. I’ve already had my half.',
        'Which half did you think the other half was?',
      ]
    else if (b.bonds[a.i] > 0)
      lines = [
        'You had a key because I trusted you.',
        'You said, “Make yourself at home.”',
        'I lock my own pantry when you’re at home.',
      ]
  } else if (e.type === 'rain' && tag) {
    lines =
      a.i === w.sites[a.target].owner
        ? [
            'My ' + tag + ' is still standing. Someone please tell me that’s steam.',
            'Depends. Did you own a black ceiling?',
            'I do now.',
          ]
        : [
            'I just saved the ' + tag + '. Next time I want help.',
            'I was organizing the bucket line.',
            'You gave a bucket a name and stood behind it.',
          ]
  } else if (e.type === 'home' && tag === 'market') {
    lines = [
      'The market is open. First loaf goes to whoever needs it most.',
      'I’ve been waiting here since the foundations.',
      'You were supposed to be helping.',
    ]
  } else if (e.type === 'home' && tag) {
    lines = [
      'There. A perfectly respectable ' + tag + '.',
      'Why is there a window in the floor?',
      'You asked for a view of the ground floor.',
    ]
  } else if (e.type === 'fire' && tag) {
    lines = [
      'I wanted an apology. I got a really good view of the inside of a ' + tag + '.',
      'You could have knocked.',
      'I did. Nobody answered. That seems less mysterious now.',
    ]
  } else if (e.type === 'chat' && e.other != null) {
    const feud = c.feuds?.find((f) => f.pair.includes(a.i) && f.pair.includes(b.i))
    if (feud)
      lines = feud.reason.endsWith(' imaginary loaves')
        ? [
            'Are we really still fighting over ' + feud.reason + '?',
            'I’m ready to put it behind us.',
            'You brought a bread scale.',
          ]
        : [
            'I’ve put our differences in writing, ' + b.name + '.',
            'I’m not signing that.',
            'It’s a table of contents.',
          ]
    else if (w.events.some((f) => f.type === 'betrayal' && f.i === b.i && f.other === a.i))
      lines = [
        'You know what I miss about our pact, ' + b.name + '?',
        'The trust? The long walks?',
        'Being able to leave the room without taking my bag.',
      ]
    else if (w.events.some((f) => f.type === 'theft' && f.i === b.i && f.other === a.i))
      lines = [
        'I’ve decided to forgive you for the bread.',
        'Really? Can I come over?',
        'Let me finish. I’m still furious about the butter.',
      ]
  }
  if (!lines) return
  let [first, second] = e.type === 'theft' ? [b, a] : [a, b]
  if (c.recent.includes(lines[0])) return
  c.recent[0] = lines[0]
  e.other = b.i
  e.quote = { i: first.i, text: lines[0] }
  e.reply = { i: second.i, text: lines[1] }
  e.retort = { i: first.i, text: lines[2] }
}

export function politicalWeight(c, v, i) {
  const faction = c.factions?.find((f) => f.members.includes(v))
  const feud = c.feuds?.find((f) => f.pair.includes(v) && f.pair.includes(i) && v !== i)
  return (
    (c.bloc?.picks[v] === i ? 5 : 0) +
    (faction?.members.includes(i) ? 3 : 0) -
    (feud ? 2 + feud.heat : 0)
  )
}

function stump(w, e, ticket) {
  const c = w.civic
  const [left, right] = ticket
  e.platform = true
  e.msg =
    w.people[left.leader].name +
    ' vs. ' +
    w.people[right.leader].name +
    ' · ' +
    left.name +
    ' takes on ' +
    right.name +
    '.'
  // Spend the ordinary race slot, even if the standard quips are exhausted.
  if (!e.quote && w.t - c.lastSpeech < 8) return
  if (c.recent.includes(left.pledge)) return
  if (e.quote) c.recent.shift()
  c.recent.unshift(left.pledge)
  c.recent.length = Math.min(22, c.recent.length)
  c.lastSpeech = w.t
  e.quote = { i: left.leader, text: left.pledge }
  e.reply = { i: right.leader, text: right.pledge }
  e.retort = { i: left.leader, text: c.ticket.retort }
}

function settlePledge(w) {
  const favor = w.civic.history[0]?.favor
  if (favor && !favor.result) favor.closed = true
  const c = w.civic,
    p = c.history[0]?.pledge
  if (!p?.goal || p.closed) return
  p.closed = true
  const mayor = w.people[c.history[0].winner]
  const kept = p.paid >= p.goal
  mayor.rep = clamp(mayor.rep + (kept ? 2 : -2))
  p.verdict = kept
    ? 'Paid in full. The auditors ate the evidence.'
    : 'Short by ' + (p.goal - p.paid) + ' loaves. The rest are apparently in the mail.'
}

function payPledge(w) {
  const c = w.civic,
    p = c.history[0]?.pledge
  if (!p?.goal || p.closed || p.paid >= p.goal || !c.treasury) return
  const recipient = w.people
    .filter((a) => present(a) && a.i !== c.mayor)
    .sort((a, b) => a.food - b.food)[0]
  if (!recipient) return
  const n = Math.min(4, c.treasury, p.goal - p.paid)
  const from = withdraw(c, n)
  p.sources ??= {}
  for (const id of from) p.sources[id] = (p.sources[id] || 0) + 1
  recipient.food += n
  // Earlier saves may have a balance with no individual receipts.
  p.payments ??= []
  p.payments.push({ t: w.t, to: recipient.i, n })
  if (p.payments.length > 12) p.payments.shift()
  p.paid += n
  p.last = recipient.i
}

// Use the outgoing ledger, even if the incumbent didn't run again.
function reckoning(w, e, term) {
  const c = w.civic,
    p = term?.pledge
  if (!p?.goal || !p.closed || p.reviewed) return
  p.reviewed = true
  const rival = w.people[term.loser],
    mayor = w.people[term.winner]
  if (!rival || !mayor || rival === mayor) return
  const short = p.goal - p.paid
  const opening = mayor.name + ', you promised ' + p.goal + ' loaves. '
  const lines =
    short > 0
      ? [
          [
            opening + 'You delivered ' + p.paid + '. Where are the other ' + short + '?',
            'I left them to rise.',
            'The dough or your approval numbers?',
          ],
          [
            opening + short + ' still missing. Did you eat the evidence?',
            'I delivered the rest in spirit.',
            'Lovely. I’ll tell the children to smell their sandwiches.',
          ],
        ]
      : [
          [
            opening + 'All ' + p.paid + ' delivered. Who paid for them?',
            'The public pantry.',
            'So we bought our own bread. And you want a thank-you card.',
          ],
          [
            opening + 'You actually delivered all ' + p.paid + '.',
            'You sound disappointed.',
            'I had a whole speech. Now I have to stand here and eat it.',
          ],
        ]
  const pair = lines.find((row) => row.every((text) => !c.recent.includes(text)))
  if (!pair) return
  p.hearing = pair.map((text, k) => ({ i: k === 1 ? mayor.i : rival.i, text }))
  // A deciding rumor owns the result. A busy mic leaves the hearing in Town Hall.
  if (
    (e.type === 'vote' && c.result.rumors?.some((h) => h.wouldWin !== c.result.winner)) ||
    (!e.quote && !openMic(w))
  )
    return
  if (e.quote && c.recent[0] === e.quote.text) c.recent.shift()
  c.recent.unshift(...pair)
  c.recent.length = Math.min(22, c.recent.length)
  c.lastSpeech = w.t
  e.reckoning = true
  ;[e.quote, e.reply, e.retort] = p.hearing
}

// A preference is a signature, never a command to change the mayor.
export function caucus(w, plans, state) {
  const c = w.civic
  if (
    !state ||
    state.term !== c.term ||
    state.mayor !== (c.mayor ?? -1) ||
    JSON.stringify(state.race) !== JSON.stringify(c.race?.ids || []) ||
    c.plot
  )
    return
  const eligible = prospects(w).filter((p) =>
    state.candidates?.some((row) => row[0] === p.i && row[1] === p.port),
  )
  const picks = Object.fromEntries(
    plans
      .filter(
        ({ i, back }) =>
          Number.isInteger(back) &&
          (resident(w.people[back]) || eligible.some((p) => p.i === back)) &&
          resident(w.people[i]) &&
          (!c.race || c.race.ids.includes(back)),
      )
      .map(({ i, back }) => [i, back]),
  )
  inquiryTurn(w, plans, state)
  settleFavor(w, plans, state)
  if (!Object.keys(picks).length) return
  const sides = c.factions || []
  const switches = []
  for (const a of w.people) {
    const dest = sides.find((f) => f.leader === picks[a.i])
    const from = sides.find((f) => f.members.includes(a.i))
    if (!dest || dest === from || a.i === c.mayor || sides.some((f) => f.leader === a.i)) continue
    if (from) from.members = from.members.filter((i) => i !== a.i)
    dest.members.push(a.i)
    switches.push({ i: a.i, from: from?.name, to: dest.name })
  }
  c.bloc = { term: c.term, picks, switches, t: w.t }
  const questions = plans.filter(
    (p) => p.question && picks[p.i] === p.back && merchant(p.back) && !c.race,
  )
  if (questions.length)
    c.bloc.questions = questions
      .slice(0, 6)
      .map((p) => ({ i: p.i, guest: p.back, lines: p.question }))
  if (c.race || c.mayor == null || c.mutiny?.term === c.term || c.due - w.t <= 14) return
  const m = official(w, c.mayor),
    h = c.history[0],
    p = h?.pledge
  const bread = h?.winner === m.i && p?.goal && !p.closed && p.paid < p.goal
  if (!bread && !c.scandal) return
  const groups = w.people
    .filter((a) => a !== m)
    .map((a) => ({
      id: a.i,
      yes: w.people.filter((v) => v !== m && picks[v.i] === a.i).map((v) => v.i),
    }))
    .sort((a, b) => b.yes.length - a.yes.length)
  const top = groups[0]
  if (!top || top.yes.length < 2 || top.yes.length === groups[1]?.yes.length) return
  const insider = top.yes.filter(
    (i) =>
      h?.ballots?.[i] === m.i ||
      allied(w, w.people[i], m) ||
      switches.some(
        (s) => s.i === i && s.from === sides.find((f) => f.leader === m.i)?.name && s.from,
      ) ||
      sides.some((f) => f.leader === m.i && f.members.includes(i)),
  )
  const reason = bread ? p.paid + ' of ' + p.goal + ' loaves delivered' : 'a public scandal'
  c.plot = {
    term: c.term,
    mayor: m.i,
    rival: top.id,
    yes: top.yes,
    insider,
    ends: w.t + 14,
    goal: bread ? p.goal : 0,
    reason,
    switches,
  }
  const instigator = w.people[insider[0] ?? top.yes[0]]
  headline(
    w,
    'plot',
    instigator.name +
      ' is collecting signatures for ' +
      w.people[top.id].name +
      ' against ' +
      m.name +
      '. The charge? ' +
      reason +
      '.',
    instigator,
    4,
    m,
    null,
  )
}

function finishPlot(w, interrupted = false) {
  const c = w.civic,
    q = c.plot
  if (!q) return
  delete c.plot
  const m = official(w, q.mayor),
    challenger = w.people[q.rival]
  const h = c.history[0],
    p = h?.pledge
  const paid = q.goal && p?.paid >= q.goal
  const stopped =
    interrupted || !challenger || !m || c.term !== q.term || c.mayor !== q.mayor || !!c.race
  const passed = !stopped && !paid && q.yes.length > w.people.filter(resident).length / 2
  const result = stopped
    ? 'Motion withdrawn'
    : paid
      ? 'Bread delivered. Revolt called off'
      : passed
        ? m.name + ' ousted'
        : m.name + ' survives'
  c.mutiny = { ...q, result, passed, total: w.people.filter(resident).length }
  if (stopped) return
  const e = headline(
    w,
    'recall',
    result +
      ' · ' +
      q.yes.length +
      ' of ' +
      w.people.filter(resident).length +
      ' backed ' +
      challenger.name +
      '.' +
      (q.insider.length ? ' Even ' + w.people[q.insider[0]].name + ' turned.' : ''),
    m,
    passed ? 14 : 2,
    challenger,
    null,
    passed ? 'ousted' : 'survived',
  )
  if (!passed) {
    if (!paid) for (const i of q.yes) m.bonds[i] = -2
    return
  }
  for (const i of q.yes) {
    m.bonds[i] = -3
    if (allied(w, m, w.people[i])) remember(c, { i, other: m.i, t: w.t }, 'ballot')
  }
  c.allies = c.allies.filter((pair) => !(pair.includes(m.i) && pair.some((i) => q.yes.includes(i))))
  const party = c.factions?.find((f) => f.leader === m.i)
  const replacement =
    party?.members.find((i) => q.yes.includes(i)) ?? party?.members.find((i) => i !== m.i)
  if (replacement != null) {
    party.leader = replacement
    c.mutiny.newLeader = replacement
  } else if (party) {
    delete c.factions
    delete c.ticket
    c.mutiny.dissolved = party.name
  }
  settlePledge(w)
  reckoning(w, e, h)
  m.rep = -4
  c.mayor = null
  delete c.office
  c.scandal = 0
  c.due = w.t + 8
  c.successor = q.rival
}
