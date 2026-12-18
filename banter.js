import { present } from './generations.js'
// Send only cast indices and simulation-defined facts, never free text or whispers.
const validIndex = (i) => Number.isInteger(i) && i >= 0 && i < 16
const offenses = ['bread', 'ballot', 'skim', 'exposed', 'swing']
const voices = [
  'an inventor who insists disasters are successful trials',
  'a deadpan prankster who gets very precise when caught',
  'a healer with terrible bedside manners and a soft spot for fools',
  'a builder who takes everything literally and remembers every unpaid job',
  'a farmer who knows everyone’s business and pretends to hate gossip',
  'a hopeless romantic who mistakes hostility for flirting',
  'a mediator who accidentally makes every apology more insulting',
  'a loud opportunist who can sell both sides of a scandal',
]
const themes = ['ghost', 'animal', 'romance', 'bread', 'money', 'fire', 'music', 'mystery']
export function remember(c, e, kind) {
  e.term = c.term
  e.beat = kind
  if (!offenses.includes(kind)) return
  c.receipts ??= []
  // One memory per offense, pair and term. Keep quiet terms even through busy ones.
  const item = {
    actor: e.i,
    victim: e.other ?? null,
    kind,
    term: e.term,
    t: e.t,
  }
  c.receipts = c.receipts.filter(
    (m) =>
      m.term >= c.term - 6 &&
      !(
        m.term === item.term &&
        m.kind === kind &&
        m.actor === item.actor &&
        m.victim === item.victim
      ),
  )
  c.receipts.unshift(item)
}
export function scene(w, e) {
  const c = w.civic
  if (
    (e.other != null && !validIndex(e.other)) ||
    e.reckoning ||
    e.platform ||
    e.generated ||
    !e.beat ||
    !validIndex(e.i)
  )
    return null
  const old = (c.receipts || []).filter(
    (m) =>
      validIndex(m.actor) &&
      (m.victim == null || validIndex(m.victim)) &&
      m.term < e.term &&
      e.term - m.term <= 6 &&
      (m.actor === e.i ||
        m.victim === e.i ||
        (e.other != null && (m.actor === e.other || m.victim === e.other))),
  )
  function score(m) {
    const pair = [e.i, e.other].includes(m.actor) && [e.i, e.other].includes(m.victim)
    return (
      (pair ? 20 : 0) +
      (m.actor === e.i ? 4 : 0) +
      (m.victim != null ? 2 : 0) -
      Math.abs(e.term - m.term - 3)
    )
  }
  const memory = old.sort((a, b) => score(b) - score(a))[0]
  if (['race', 'reunion', 'bonus'].includes(e.beat) && !memory) return null
  let opponent = e.other
  // When the whole village is watching, give an old victim the microphone.
  if (
    !e.crowd &&
    ['won', 'race', 'skim', 'ousted', 'survived'].includes(e.beat) &&
    memory?.actor === e.i &&
    memory.victim != null
  )
    opponent = memory.victim
  if (opponent == null)
    opponent = [...w.people]
      .filter((p) => p.i !== e.i)
      .sort((a, b) => (a.bonds[e.i] || 0) - (b.bonds[e.i] || 0))[0]?.i
  if (!validIndex(opponent) || opponent === e.i) return null
  return {
    beat: e.beat,
    ...(e.thread ? { topic: themes.indexOf(e.theme), subject: e.subject ?? e.other } : {}),
    actor: e.i,
    other: e.other ?? null,
    opponent,
    ...(memory
      ? {
          past: {
            kind: memory.kind,
            actor: memory.actor,
            victim: memory.victim,
            age: e.term - memory.term,
          },
        }
      : {}),
  }
}

const ages = [
  '',
  'one election ago',
  'two elections ago',
  'three elections ago',
  'four elections ago',
  'five elections ago',
  'six elections ago',
]
export function script(data, names) {
  const { beat, actor, other, opponent, past } = data
  if (![actor, opponent].every(validIndex) || actor === opponent || typeof beat !== 'string')
    throw Error()
  const a = names[actor],
    b = names[other],
    first = names[opponent]
  const topic = Number.isInteger(data.topic) ? themes[data.topic] : null
  const subject = validIndex(data.subject) ? names[data.subject] : b
  const facts = {
    rift:
      a +
      ' passed along gossip about ' +
      subject +
      ' and ' +
      b +
      ' broke their alliance with ' +
      subject +
      ' over it.',
    swing: a + ' started a rumor about ' + b + ' that flipped the election. ' + b + ' lost.',
    exposed:
      b +
      ' traced a distorted rumor back to ' +
      a +
      ' and confronted them. ' +
      a +
      ' is trying to blame the retellings.',
    bread: a + ' stole a loaf from ally ' + b + ' and broke their pact.',
    ballot: a + ' voted against ally ' + b + ' and broke their pact.',
    skim: 'Mayor ' + a + ' pocketed a loaf of public bread.',
    ousted: a + ' just lost a recall vote and the mayor’s chair.',
    survived: a + ' just survived a recall vote.',
    won: a + ' just beat ' + b + ' for mayor.',
    race: a + ' and ' + b + ' are rival candidates.',
    reunion: a + ' and ' + b + ' just sealed a bread pact.',
    bonus: 'Mayor ' + a + ' paid ally ' + b + ' from public funds.',
  }
  if (
    !Object.hasOwn(facts, beat) ||
    (!['skim', 'ousted', 'survived'].includes(beat) && (!validIndex(other) || other === actor))
  )
    throw Error()
  let callback = '',
    opening = ''
  if (past) {
    const { kind, actor: i, victim: j, age } = past
    if (
      !validIndex(i) ||
      !offenses.includes(kind) ||
      !Number.isInteger(age) ||
      age < 1 ||
      age > 6 ||
      (kind !== 'skim' && (!validIndex(j) || i === j))
    )
      throw Error()
    const subject = i === actor ? 'You' : i === opponent ? 'I' : names[i]
    const object = j === actor ? 'you' : j === opponent ? 'me' : names[j]
    const crime =
      kind === 'exposed'
        ? 'spread a rumor about ' + object
        : kind === 'swing'
          ? 'cost ' + object + ' the election with gossip'
          : kind === 'skim'
            ? 'pocketed public bread'
            : (kind === 'ballot' ? 'voted against ' : 'stole bread from ') + object
    opening = subject + ' ' + crime + ' ' + ages[age] + '.'
    callback =
      'The first speaker already said "' +
      opening +
      '". Write the rest of their roast about today in 9 words or less. Do not repeat that opening or add other past events.'
  }
  return {
    opening,
    prompt: `Write two punchy lines for a petty village sitcom. Current event: ${facts[beat]} ${topic ? 'The rumor concerns ' + topic + '. Treat it as hearsay.' : ''} ${callback}
${first} is ${voices[opponent % 8]}. ${a} is ${voices[actor % 8]}. Sound like two people who share a small town and have to see each other at breakfast tomorrow. Give the first person a specific demand or grievance. The second must pick up an actual word or detail from the first, then dodge, flirt, bargain or accidentally confess.
Line 1, ${first} to ${a}: mock them with a specific accusation. Line 2, ${a} to ${first}: twist the accusation into an absurd excuse for today's event. Use concrete details, no metaphors. Only the facts above. Keep it PG.
Give the comeback this comic move: ${['turn a petty insult into a campaign promise', 'defend the indefensible with very specific bad math', 'repeat one word from the jab with a different meaning', 'pretend this was a favor and demand thanks', 'admit to something even more embarrassingly petty'][actor % 5]}. Avoid generic insults and slogans.
Return exactly two plain lines, one or two sentences each, at most 20 words per line. No quotes, labels, stage directions or explanations.`,
  }
}
export function parseLines(text, opening = '') {
  const lines = text
    .trim()
    .split(/\n+/)
    .map((s) =>
      s
        .trim()
        .replace(/^(?:[12][.)]|[A-Za-z]{2,12}:)\s*/, '')
        .replace(/^["“]|["”]$/g, '')
        .trim(),
    )
  if (
    lines.length !== 2 ||
    lines[0].toLowerCase() === lines[1].toLowerCase() ||
    lines.some((s) => s.length < 3 || s.length > 112 || /[<>\x00-\x1f{}*]|https?:|www\./i.test(s))
  )
    throw Error()
  if (opening) {
    let punch = lines[0]
    if (punch.toLowerCase().startsWith(opening.toLowerCase()))
      punch = punch.slice(opening.length).trim()
    if (punch.length < 3 || /elections? ago|I voted for|I voted against/i.test(punch)) throw Error()
    lines[0] = opening + ' ' + punch
    if (lines[0].length > 120) throw Error()
  }
  return lines
}
export function attach(c, e, request, lines) {
  const key = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
  if (
    !Array.isArray(lines) ||
    lines.length !== 2 ||
    lines.some((s) => c.recent.some((prev) => key(prev) === key(s)))
  )
    return false
  e.quote = { i: request.opponent, text: lines[0] }
  e.reply = { i: request.actor, text: lines[1] }
  delete e.retort
  e.generated = true
  c.recent.unshift(...lines)
  c.recent.length = Math.min(22, c.recent.length)
  return true
}

// Counterarguments belong to the exchange that started them. Never post a
// second event or schedule another model call for a bystander.
const ago = [
  '',
  'Last election',
  'Two elections ago',
  'Three elections ago',
  'Four elections ago',
  'Five elections ago',
  'Six elections ago',
]

function grudge(kind, a, b, evidence) {
  switch (kind) {
    case 'inventory': {
      // Counts come from the frozen evidence, even after the pantry changes.
      const real = evidence.actual ?? Number(evidence.fact.match(/\d+/)?.[0])
      const fake = evidence.alleged ?? Number(evidence.claim.match(/\d+/)?.[0])
      if (!real || !fake) return
      return [
        a +
          ' turned ' +
          b +
          '’s ' +
          real +
          ' ' +
          (real === 1 ? 'loaf' : 'loaves') +
          ' into ' +
          fake +
          '. I want the other ' +
          (fake - real) +
          '.',
        'Fine. We’ll pay you in imaginary bread. Do you need a bag?',
        'I’ve been mayor for nine seconds. How am I already ' + (fake - real) + ' loaves in debt?',
      ]
    }
    case 'gift':
      return [
        a + ' tried to marry ' + b + ' off over lunch. It was ONE loaf.',
        'That’s still the longest engagement we’ve had. Nearly twelve minutes.',
      ]
    case 'mayor':
      return [
        a + ' accused ' + b + ' of buying votes with pie. Where’s my slice?',
        'You want an investigation or a fork? Pick one.',
      ]
    case 'ballotLie':
      return [
        a + ' counted ' + b + '’s hats as votes. We nearly elected a scarf.',
        'The scarf had a very clear position on winter.',
      ]
    case 'build':
      return [
        a + ' said ' + b + ' left out the door. What did we just walk through?',
        'A door can be a window if you’re brave enough.',
      ]
    case 'rescue':
      return [
        a + ' said ' + b + ' sold tickets to a fire. It was a rescue.',
        'Front row, free water, dramatic ending. I’d go again.',
      ]
    case 'empty':
      return [
        a + ' sent us looking for ' + b + '’s secret bread tree. Still hungry.',
        'Give it time. Sourdough’s a very slow grower.',
      ]
    case 'theft':
      return [
        a + ' said ' + b + ' stole a bakery. It was a single loaf.',
        'We’re defending the thief now? Wonderful. I’ll get my coat. And yours.',
      ]
    case 'ballot':
      return [
        a + ' voted against ' + b + '. They were allies. I still have the matching hats.',
        'It was a secret ballot. Some of you are very bad at secrets.',
      ]
    case 'bread':
      return [
        a + ' stole bread from ally ' + b + '. I’ve been eating with my elbows out since.',
        'They agreed to share everything. Nobody specified a start date.',
      ]
    case 'swing':
      return [
        a + ' cost ' + b + ' an election with gossip. Count the votes again.',
        'Count them yourself. I’ve got a dinner getting cold from the first recount.',
      ]
    case 'exposed':
      return [
        a + ' got caught lying about ' + b + '. Why are we taking notes?',
        'Because the minutes were getting dull. Read back the bit where you gasped.',
      ]
  }
}

function dispute(w, e, ids) {
  const c = w.civic
  const options = []
  function consider(actor, victim, term, kind, h) {
    const age = c.term - term
    if (!w.people[actor] || !w.people[victim] || !ago[age] || victim == null || actor === victim)
      return
    if (kind === 'inventory' && age < 3) return
    if (c.recentArguments?.includes(kind)) return
    const involved = ids.includes(actor) || ids.includes(victim)
    if (!involved && e.type !== 'vote' && e.type !== 'race') return
    const key = kind + '-' + actor + '-' + victim + '-' + term
    if (c.debated?.includes(key)) return
    const lines = grudge(kind, w.people[actor].name, w.people[victim].name, h?.evidence)
    if (!lines) return
    const score =
      (kind === 'inventory' ? 20 : 0) +
      (age === 3 ? 30 : 0) +
      (h ? 12 : 0) +
      (involved ? 5 : 0) -
      Math.abs(age - 3)
    options.push({ kind, actor, victim, age, key, score, lines, thread: h?.id })
  }
  for (const h of w.rumors || []) {
    if (!h.evidence || h.done !== 'Caught lying') continue
    const kind = h.evidence.kind
    consider(h.source, h.target, h.term, kind === 'ballot' ? 'ballotLie' : kind, h)
  }
  for (const m of c.receipts || []) {
    if (m.kind === 'exposed' && w.rumors?.some((h) => h.evidence && h.exposed === m.t)) continue
    consider(m.actor, m.victim, m.term, m.kind)
  }
  return options.sort((a, b) => b.score - a.score)[0]
}

// The first jab backs the injured party. The second defends the accused.
function current(e, a, b) {
  if (e.caught || e.beat === 'exposed')
    return [
      a + ' got caught. Stop letting the person who started it take the minutes.',
      'Fine. But the spelling was excellent.',
    ]
  if (e.type === 'theft' || e.beat === 'bread')
    return [
      a + ', give ' + b + ' the loaf back. I can see you chewing.',
      'We’re past the point of a refund. Would you accept crumbs?',
    ]
  if (e.type === 'vote')
    return [
      b + ' deserves a recount. I saw somebody fold a ballot twice.',
      'That makes it smaller, not two votes. Congratulations, ' + a + '.',
    ]
  if (e.type === 'pact')
    return [
      b + ', get that in writing. Last time we shook hands I lost a ring.',
      'I’ll witness for ' + a + '. Everybody take your rings off.',
    ]
  if (e.type === 'gossip')
    return [
      b + ', ask ' + a + ' who else heard it. And whether they exist.',
      'Oh, now we need references to have a little chat?',
    ]
  if (e.type === 'chat')
    return [
      b + ', don’t forgive ' + a + ' yet. I’ve only just sat down.',
      'I’m with ' + a + '. Make up now. It’ll ruin the afternoon for everyone.',
    ]
}

export function interrupt(w, e) {
  const c = w.civic
  if (
    !e?.quote ||
    e.reckoning ||
    e.platform ||
    e.crowd ||
    e.overheard != null ||
    w.t < (c.nextArgument || 0)
  )
    return
  // Save the crowd's next turn for the count when a bread scandal turns three.
  if (
    e.type !== 'vote' &&
    (c.race?.ends ?? c.due + 14) - w.t < 35 &&
    w.rumors?.some(
      (h) => h.done === 'Caught lying' && h.evidence?.kind === 'inventory' && c.term - h.term === 2,
    )
  )
    return
  const ids = [e.i, e.other]
  if (ids.some((i) => !w.people[i]) || ids[0] === ids[1]) return
  const publicFloor = ['vote', 'race'].includes(e.type)
  const rumor = e.thread && w.rumors?.find((h) => h.id === e.thread)
  const listeners = w.people.filter(
    (p) =>
      present(p) &&
      !ids.includes(p.i) &&
      p.i !== rumor?.target &&
      p.i !== rumor?.evidence?.witness &&
      ids.every((i) => {
        const speaker = w.people[i]
        return Math.hypot(speaker.x - p.x, speaker.z - p.z) <= (publicFloor ? 7 : 4.5)
      }),
  )
  if (!listeners.length) return
  const old = dispute(w, e, ids)
  const [actor, victim] = old ? [old.actor, old.victim] : ids
  const kind = old?.kind || (e.caught ? 'caught' : e.type)
  if (c.recentArguments?.includes(kind)) return
  const lines = old?.lines || current(e, ...ids.map((i) => w.people[i].name))
  if (!lines) return
  const affinity = (p, i) =>
    -(c.feuds?.find((f) => f.pair.includes(p.i) && f.pair.includes(i))?.heat || 0) +
    (p.bonds[i] || 0) +
    (c.allies.some((pair) => pair.includes(p.i) && pair.includes(i)) ? 5 : 0)
  const sides = [victim, actor]
  const crowd = []
  for (let k = 0; k < 2; k++) {
    const side = sides[k],
      against = sides[1 - k]
    const text = (old && !k ? ago[old.age] + ', ' : '') + lines[k]
    if (c.recentJabs?.includes(lines[k])) break
    const support = (p) => affinity(p, side) - affinity(p, against)
    const candidates = listeners.filter(
      (p) => !sides.includes(p.i) && !crowd.some((q) => q.i === p.i) && support(p) >= 0,
    )
    const rank = (p) =>
      support(p) * 3 + (p.i % 8 === 7 ? 2 : 0) - (c.lastHecklers?.includes(p.i) ? 4 : 0)
    const speaker = candidates.sort((a, b) => rank(b) - rank(a))[0]
    if (!speaker) break
    crowd.push({ i: speaker.i, text, side })
  }
  if (!crowd.length) return
  e.crowd = crowd
  if (e.type === 'vote' && lines[2] && !e.retort) e.answer = { i: e.i, text: lines[2] }
  if (old) {
    e.grudge = { age: old.age, thread: old.thread }
    c.debated = [old.key, ...(c.debated || [])].slice(0, 32)
  }
  for (const q of crowd) {
    const backed = w.people[q.side]
    backed.bonds[q.i] = Math.min(3, (backed.bonds[q.i] || 0) + 1)
  }
  c.recentArguments = [kind, ...(c.recentArguments || [])].slice(0, 4)
  c.lastHecklers = crowd.map((q) => q.i)
  c.recentJabs = [...lines.slice(0, crowd.length), ...(c.recentJabs || [])].slice(0, 12)
  organize(w, e, kind)
  c.nextArgument = w.t + 35
  return crowd
}

export const dialogue = (e) =>
  [e.quote, e.reply, e.retort, ...(e.crowd || []), e.answer].filter(Boolean)

// A public defense is a recruitment opportunity. Leaders keep their colors
// until their ticket expires, but a supporter can cross the aisle.
export function organize(w, e, kind) {
  const c = w.civic
  const [left, right] = e.crowd
  const h = w.rumors?.find((h) => h.id === e.grudge?.thread)
  const bread = kind === 'inventory' && h?.evidence
  const debt = bread
    ? Number(bread.alleged ?? bread.claim.match(/\d+/)?.[0]) -
      Number(bread.actual ?? bread.fact.match(/\d+/)?.[0])
    : 0
  if (right) {
    const pair = [left.i, right.i]
    c.feuds ??= []
    const old = c.feuds.find((f) => pair.every((i) => f.pair.includes(i)))
    const heat = Math.min(3, (old?.heat || 0) + 1)
    c.feuds = [
      {
        pair,
        heat,
        until: c.term + 3,
        reason: debt ? debt + ' imaginary loaves' : h?.evidence?.fact || e.msg,
      },
      ...c.feuds.filter((f) => f !== old),
    ].slice(0, 6)
    e.feud = pair
  }
  const camps = c.factions || []
  const launch =
    right &&
    (e.grudge || e.beat === 'bread' || e.type === 'theft') &&
    (!camps.length || (debt > 0 && !camps[0].debt))
  if (launch) {
    const [names, pledges, retort] =
      debt > 0
        ? [
            ['Crumb Recovery Front', 'Real Bread Party'],
            [
              'I’ll recover all ' + debt + ' imaginary loaves. Every last crumb.',
              'I’ll cancel the debt. You can’t repossess a sandwich nobody made.',
            ],
            'Then explain why I’ve already bought ' + debt + ' little evidence bags.',
          ]
        : kind === 'gift'
          ? [
              ['Lunch Is Lunch', 'Holy Macaroni'],
              [
                'A loaf is lunch. I’ll annul every marriage performed by a baker.',
                'Keep the weddings. I’ll make the honeymoon a paid lunch break.',
              ],
              'My constituents shouldn’t need a divorce to order toast.',
            ]
          : ['ballotLie', 'ballot', 'swing'].includes(kind)
            ? [
                ['One Head One Vote', 'Big Hat Coalition'],
                [
                  'I’ll make every voter lift their hat. Just to check.',
                  'I’ll protect the right to a secret haircut.',
                ],
                'Fine. The barber can count the votes.',
              ]
            : kind === 'mayor'
              ? [
                  ['Pie Inspectors', 'The Upper Crust'],
                  [
                    'I’ll personally sample every pie offered to a voter.',
                    'That’s bribery with a longer spoon. I’ll ban campaign cutlery.',
                  ],
                  'Put that in writing. I can eat pie with my hands.',
                ]
              : [
                  ['Pantry Patrol', 'Loose Crumbs'],
                  [
                    'I’ll put a serial number on every loaf in town.',
                    'I’ll pardon anyone who ate a number by mistake.',
                  ],
                  'That’s exactly what happened to exhibits one through six.',
                ]
    c.factions = e.crowd.map((q, j) => ({
      name: names[j],
      leader: q.i,
      members: [q.i, q.side],
      pledge: pledges[j],
      debt: j === 0 ? debt : 0,
    }))
    c.ticket = { until: c.term + 3, retort, pending: true, origin: h?.id }
    // Keep only facts. The original thread can leave the eight-story window.
    if (debt > 0) {
      c.ticket.originFacts = {
        target: h.target,
        source: h.source,
        age: e.grudge.age,
        actual: bread.actual ?? Number(bread.fact.match(/\d+/)?.[0]),
        alleged: bread.alleged ?? Number(bread.claim.match(/\d+/)?.[0]),
        rivals: [left.i, right.i],
      }
    }
    e.formed = names
    if (h) h.effects.push(names.join(' and ') + ' formed over this lie.')
  } else {
    for (const q of e.crowd) {
      const party = camps.find((f) => f.members.includes(q.side))
      if (!party || camps.some((f) => f.leader === q.i) || party.members.includes(q.i)) continue
      for (const f of camps) f.members = f.members.filter((i) => i !== q.i)
      party.members.push(q.i)
      q.joined = party.name
    }
  }
}

// Leave room for the campaign without relaxing the shared speech gate.
export function openMic(w) {
  const c = w.civic
  return (
    w.t - c.lastSpeech >= 8 &&
    !(
      c.race &&
      c.race.ends - w.t < 8 &&
      c.history[0]?.pledge?.goal &&
      !c.history[0].pledge.closed
    ) &&
    !(c.ticket?.pending && !c.race && c.due - w.t < 8)
  )
}
