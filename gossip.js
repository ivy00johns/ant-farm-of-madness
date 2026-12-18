import { publicName } from './lineage.js'
import { present } from './generations.js'
import { remember, openMic } from './banter.js'

// The raw whisper and each mutation stay in the village save.
export const motifs = {
  ghost: [
    /ghost|haunt|spirit|dead|phantom/i,
    'a ghost',
    'two ghosts on the payroll',
    'a dead voter who still collects a salary',
    'an entire graveyard registered to vote',
  ],
  animal: [
    /duck|goose|chicken|hen\b|cat\b|dog\b|cow|pig\b|goat|sheep|rat\b|frog/i,
    'a pet',
    'a deputy with four legs',
    'a secret livestock cabinet',
    'a barn full of paid voters',
  ],
  romance: [
    /kiss|love|marri|date\b|affair|crush|romance/i,
    'a date',
    'a second secret wedding',
    'three spouses sharing a surname',
    'a honeymoon charged to the village',
  ],
  bread: [
    /bread|loaf|loaves|butter|toast|cheese|soup|pickle|cake/i,
    'a snack',
    'a midnight delivery',
    'a private stash under the floorboards',
    'the entire winter food supply',
  ],
  money: [
    /tax|paid|bribe|coin|fund|money|rich/i,
    'a fee',
    'a second set of books',
    'a tax on breathing',
    'a vault of missing taxes',
  ],
  fire: [
    /flame|burn|fire|smoke/i,
    'some smoke',
    'a suspicious insurance claim',
    'a signed confession in the ashes',
    'a plan to collect on the whole village',
  ],
  music: [
    /sing|song|dance|music/i,
    'a song',
    'a private concert',
    'a compulsory village anthem',
    'a law requiring everyone to sing before breakfast',
  ],
  mystery: [
    /$^/,
    'a secret',
    'a witness behind the well',
    'a cover-up at town hall',
    'a signed confession hidden inside the mayor’s hat',
  ],
}
const fragments = [
  'I drew a diagram. It got worse.',
  'I promised not to tell anyone important. You’re fine.',
  'Sit down. I’m about to ruin your appetite.',
  'Keep your voice down. These walls are mine and they’re thin.',
  'The orchard heard it before I did.',
  'I thought it was romantic until I heard the rest.',
  'Before you get angry, let me finish making it worse.',
  'You didn’t hear it from me. Practice saying that.',
]
// Each reply picks up a concrete detail introduced by the previous telling.
const exchanges = {
  animal: [
    ['A wedding? Who caught the bouquet?', 'The groom ate it. That part is off the record.'],
    [
      'A desk? I’ve been filing my taxes on my knees.',
      'They tried a chair. It kept getting eaten.',
    ],
    ['Who’s running the cabinet?', 'Depends who’s holding the feed bucket.'],
    ['And how exactly does a barn vote?', 'One hoof, one vote. Which is why we lost.'],
  ],
  ghost: [
    ['Has anyone actually seen this ghost?', 'No. That’s how you know it’s good at the job.'],
    ['Two? We only buried one.', 'The other one works nights.'],
    ['A dead voter gets a salary?', 'And a pension. They’re trying to negotiate an end date.'],
    ['They registered a graveyard?', 'Easiest door-to-door campaign we’ve ever run.'],
  ],
  money: [
    ['Did anyone get a receipt?', 'Yes. There’s a fee to look at it.'],
    ['How many books do we need?', 'One for the numbers and one for the alibis.'],
    ['A tax on breathing?', 'Don’t gasp. That’s a double.'],
    ['I want that vault opened.', 'So do I. I’m fairly sure I paid for the door.'],
  ],
  romance: [
    ['Do they know I’m single?', 'The whole village knows. You made a banner.'],
    [
      'A second wedding? I’m still washing up from the first.',
      'Keep the plates out. I’ve heard things.',
    ],
    [
      'Three spouses? How do they keep track?',
      'They all got the same anniversary. That was the mistake.',
    ],
    ['We paid for the honeymoon?', 'Just the room. The arguing was complimentary.'],
  ],
  bread: [
    ['You checked the pantry, right?', 'Twice. I had to make sure the evidence was fresh.'],
    ['Why deliver at midnight?', 'Because the baker has a very loud conscience before lunch.'],
    ['Under the floorboards?', 'Lift the one that smells like breakfast.'],
    ['The whole winter supply?', 'We’re having a very short winter.'],
  ],
  music: [
    ['What key was it in?', 'The one that makes the dogs file complaints.'],
    ['Who got invited?', 'Everyone within earshot. Nobody had a choice.'],
    ['Do we have to stand for the anthem?', 'Only if you want to leave.'],
    ['Before breakfast? I can barely speak.', 'That’s why you’re the soloist.'],
  ],
  fire: [
    ['Did you see any flames?', 'No, but I saw someone pricing curtains.'],
    ['Who insures a wooden village?', 'Someone who hasn’t been here.'],
    ['How do you sign a confession in ashes?', 'Very quickly.'],
    ['Should we move?', 'I already packed. I’m wearing everything I own.'],
  ],
}
const responses = [
  'Wait. How does that work? No, give me a minute. I can make it work.',
  'Tell me exactly who knows. I hate doing the same work twice.',
  'That explains the twitch. I was treating the wrong end.',
  'That’s where my missing floorboards went.',
  'I left the farm for ten minutes.',
  'I was going to invite them to dinner. I still am. We need answers.',
  'I can keep a secret. Is it still a secret if I ask around?',
  'Start over. Slower. I’m writing the good bits down.',
]
export function suggestTarget(w, source, text = '') {
  const others = w.people.filter((p) => present(p) && p !== source)
  return (
    others.find((p) => new RegExp('\\b' + p.name + '\\b', 'i').test(text)) ||
    others.find((p) => w.civic.race?.ids.includes(p.i)) ||
    others.find((p) => p.i === w.civic.mayor) ||
    others.find((p) => w.civic.allies.some((pair) => pair.includes(p.i))) ||
    others[0]
  )
}
export function plant(w, a, text, target = suggestTarget(w, a, text), autonomous = false) {
  text = text.trim().slice(0, 80)
  if (!text || !target || target.i === a.i) return
  w.rumors ??= []
  const theme = Object.keys(motifs).find((k) => motifs[k][0].test(text)) || 'mystery'
  const id = (w.nextRumor = (w.nextRumor || 0) + 1)
  const rumor = {
    id,
    source: a.i,
    target: target.i,
    theme,
    text,
    t: w.t,
    expires: w.t + 180,
    chain: [],
    believers: [],
    effects: [],
    carrier: a.i,
    due: w.t,
    term: w.civic.term,
  }
  w.rumors.unshift(rumor)
  w.rumors.length = Math.min(8, w.rumors.length)
  if (!autonomous) {
    a.wait = 0
    a.dest = null
    a.target = null
    a.plan = null
  }
  return rumor
}
function addEvent(w, h, a, b, msg, words, reply, retort, beat, score) {
  const c = w.civic
  const e = {
    type: 'gossip',
    thread: h.id,
    msg,
    t: w.t,
    i: a.i,
    other: b.i,
    score,
    theme: h.theme,
  }
  if (beat) remember(c, e, beat)
  // A flipped result replaces the ordinary victory quip in its one speech slot.
  const victory =
    beat === 'swing' && w.events.find((f) => f.t === w.t && f.type === 'vote' && f.quote)
  if ((victory || openMic(w)) && !c.recent.includes(words)) {
    if (victory) {
      delete victory.quote
      delete victory.reply
    }
    e.quote = { i: a.i, text: words }
    e.reply = { i: b.i, text: reply }
    e.retort = { i: a.i, text: retort }
    c.lastSpeech = w.t
    c.recent.unshift(words)
    c.recent.length = Math.min(22, c.recent.length)
  }
  w.events.unshift(e)
  w.events.length = Math.min(100, w.events.length)
  return e
}
function mutate(h, person, target) {
  const step = h.chain.length
  if (!step) return h.text
  if (h.evidence) return h.evidence.versions[step - 1]

  const ladder = motifs[h.theme]
  let thing = ladder[Math.min(4, step + 1)]
  const animal = h.text.match(
    /duck|goose|chicken|hen\b|cat\b|dog\b|cow|pig\b|goat|sheep|rat\b|frog/i,
  )?.[0]
  if (animal)
    thing = thing
      .replace('a deputy with four legs', 'a ' + animal + ' with a desk at town hall')
      .replace('livestock', animal)
      .replace('a barn', 'a ' + animal + ' farm')
  const topic = h.text.replace(/[.!?]+$/, '').slice(0, 50)
  if (h.theme === 'mystery' && step >= 2) {
    const hook = topic.split(/\s+/).slice(-4).join(' ')
    return [
      '',
      '',
      target.name + ' made us swear we’d never say “' + hook + '” in public.',
      'Town hall has a whole drawer marked “' + hook + '”. ' + target.name + ' keeps the key.',
      'I saw the “' +
        hook +
        '” files. Someone crossed out every name except ' +
        target.name +
        '’s.',
      'The council wants an inquiry into “' + hook + '”. ' + target.name + ' wants to chair it.',
    ][step]
  }
  if (step === 1) return '“' + topic + '” was the polite version. Now there’s ' + thing + '.'
  if (step === 2)
    return target.name + ' tried to keep ' + thing + ' quiet. I know who signed for it.'
  if (step === 3)
    return 'Forget ' + (animal || ladder[1]) + '. ' + target.name + ' is hiding ' + thing + '.'
  if (step === 4)
    return (
      target.name +
      ' signed for ' +
      thing +
      '. In triplicate. ' +
      person.name +
      ' knows where the copies went.'
    )
  return 'They’re calling for an inquiry into ' + thing + '. ' + target.name + ' wants to chair it.'
}
const pact = (w, i, j) => w.civic.allies.some((p) => p.includes(i) && p.includes(j))
export function assignment(w, a) {
  for (const h of w.rumors || []) {
    if (h.done || h.carrier !== a.i || w.t < h.due) continue
    const returning = h.returning
    if (w.t > h.expires && !returning) {
      h.done = 'Faded'
      continue
    }
    let b
    if (returning) b = w.people[h.source]
    else if (h.chain.length >= (h.evidence ? 2 : Math.min(5, w.people.length - 2)))
      b = w.people[h.target]
    else {
      const available = w.people.filter(
        (p) =>
          present(p) &&
          p.i !== h.target &&
          p.i !== h.source &&
          !h.chain.some((link) => link.to === p.i),
      )
      const rank = (p) =>
        (h.evidence?.witness === p.i && !h.chain.length ? -20 : 0) +
        Number(pact(w, h.target, p.i)) * 10 +
        Number(pact(w, a.i, p.i)) * 3 -
        Math.hypot(a.x - p.x, a.z - p.z) * 0.35
      b = available.sort((x, y) => rank(y) - rank(x))[0] || w.people[h.target]
    }
    if (present(b)) return { id: h.id, b }
  }
}
export function tell(w, a, b, r) {
  const h = w.rumors?.find((h) => h.id === a.thread)
  delete a.thread
  if (!h || h.done || h.carrier !== a.i) return
  const target = w.people[h.target],
    source = w.people[h.source]
  if (h.returning) {
    if (b !== source) return
    if (h.evidence) return catchLie(w, h, source, a)
    const penalty = Math.min(source.rep + 4, h.flip ? 3 : 2)
    source.rep = Math.max(-4, source.rep - penalty)
    target.bonds[source.i] = -3
    for (const i of h.believers)
      w.people[i].bonds[source.i] = Math.max(-3, (w.people[i].bonds[source.i] || 0) - 1)
    h.done = 'Exposed'
    h.exposed = w.t
    h.carrier = null
    let msg =
      target.name +
      ' traced the story to ' +
      source.name +
      '. ' +
      (penalty ? 'Reputation −' + penalty + '.' : 'Trust collapsed.')
    h.effects.push(msg)
    const last = h.chain.at(-1).version
    const e = addEvent(
      w,
      h,
      source,
      target,
      msg,
      'I said “' + h.text + '” once. In confidence.',
      'Funny. By the time it got to me, it was “' + last + '”',
      'I’ll admit to the first sentence. The rest had a very busy afternoon.',
      'exposed',
      15,
    )
    h.confrontation = [
      { i: target.i, text: 'This is what came back to me. “' + last + '”' },
      { i: source.i, text: 'I said “' + h.text + '” once. In confidence.' },
      {
        i: target.i,
        text: h.flip
          ? 'I lost an election. You lost the privilege of saying “in confidence.”'
          : 'Then go tell them the truth. Use the same legs.',
      },
    ]
    if (e.quote) [e.quote, e.reply, e.retort] = h.confrontation
    w.tension = Math.min(100, w.tension + 12)
    return
  }
  const step = h.chain.length,
    version = mutate(h, a, target)
  const witness = h.evidence?.witness === b.i
  const close = pact(w, b.i, h.target)
  const belief =
    b === target || witness
      ? false
      : r() <
        Math.max(
          0.2,
          Math.min(
            0.97,
            0.77 + 0.09 * (b.bonds[a.i] || 0) - 0.07 * (b.bonds[h.target] || 0) + 0.05 * step,
          ),
        )
  const split = close && belief
  const pair = h.evidence
    ? step === 0
      ? h.evidence.exchange
      : ['How much of that did you actually hear?', 'Enough to know I needed to hear more.']
    : step === 0 && !/marri|wedding/i.test(h.text) && h.theme === 'animal'
      ? null
      : exchanges[h.theme]?.[step]
  const reply = witness
    ? 'Hold on. I was the other person in that conversation.'
    : b === target
      ? 'Who. Told. You. That?'
      : split
        ? 'We had a pact. I gave ' + target.name + ' the good half of every loaf.'
        : belief
          ? pair?.[0] || responses[b.i % 8]
          : 'You’ve confused “I heard” with “I saw” again.'
  const retort = witness
    ? a === source
      ? 'Then this is a very awkward coincidence.'
      : source.name + ' said it. Take it up with them.'
    : b === target
      ? source.name + ' started it. I only improved the ending.'
      : split
        ? 'Save the other half. You’re going to want something to throw.'
        : belief
          ? pair?.[1] || 'If anyone asks, we were talking about the weather.'
          : 'Fine. Tell it your way. See how far it gets.'
  h.chain.push({
    from: a.i,
    to: b.i,
    t: w.t,
    version,
    belief,
    reply,
    retort,
    split,
  })
  if (belief) h.believers.push(b.i)
  if (split) {
    w.civic.allies = w.civic.allies.filter((p) => !(p.includes(b.i) && p.includes(h.target)))
    b.bonds[h.target] = -2
    h.effects.push(b.name + ' broke a pact with ' + target.name + '.')
  }
  let msg = split
    ? h.effects.at(-1)
    : b === target
      ? target.name + ' heard the story and demanded a name.'
      : step === 0
        ? a.name + ' told ' + b.name + ' “' + version + '”'
        : a.name + ' passed a new version to ' + b.name + '.'
  const important = h.evidence ? split || !step : split || !step || b === target || step === 2
  if (important) {
    const words = step ? version : fragments[a.i % 8] + ' ' + version
    const e = addEvent(w, h, a, b, msg, words, reply, retort, null, split ? 13 : step === 2 ? 8 : 6)
    if (split) {
      e.beat = 'rift'
      e.term = w.civic.term
      e.subject = h.target
    }
  }
  w.tension = Math.min(100, w.tension + (split ? 10 : 2))
  h.carrier = b.i
  h.due = w.t + 3
  if (b === target || witness) {
    h.returning = true
    if (h.evidence) {
      h.due = Math.max(w.t + 2, w.civic.lastSpeech + 8)
      return
    }
    // Let the election land before the accused comes looking for the source.
    h.due = h.settled
      ? w.t + 4
      : Math.max(w.t + 4, Math.min(h.expires, (w.civic.race?.ends ?? w.civic.due + 14) + 1))
  }
}
export function pressure(w, voter, candidate, skip) {
  let penalty = 0
  for (const h of w.rumors || []) {
    if (
      h.done ||
      h.id === skip ||
      h.target !== candidate ||
      h.settled ||
      h.expires < w.t ||
      !h.believers.includes(voter)
    )
      continue
    penalty += 3 + Math.min(3, h.believers.length)
  }
  return Math.min(8, penalty)
}
export function countRumors(w, ids, scores, actual, winner, coin) {
  const c = w.civic
  for (const h of w.rumors || []) {
    if (h.done || h.settled || !ids.includes(h.target) || !h.believers.length || h.expires < w.t)
      continue
    const without = scores.map((s, i) =>
      s == null
        ? null
        : ids[Number(s[1] - pressure(w, i, ids[1], h.id) > s[0] - pressure(w, i, ids[0], h.id))],
    )
    const changed = actual.flatMap((vote, i) => (vote !== without[i] ? [i] : []))
    const n = without.filter((i) => i === ids[0]).length
    const total = actual.filter(Number.isInteger).length
    const wouldWin = ids[n * 2 === total ? coin : Number(n * 2 < total)]
    h.settled = c.term
    if (h.returning) h.due = Math.min(h.due, w.t + 5)
    h.changed = changed
    h.flip = wouldWin !== winner.i
    if (!changed.length) {
      h.effects.push('Nobody changed their vote.')
      continue
    }
    const msg =
      changed.length +
      ' vote' +
      (changed.length === 1 ? '' : 's') +
      ' shifted. ' +
      (h.flip
        ? 'Without this rumor, ' + publicName(w, wouldWin) + ' would have won.'
        : 'The winner stayed the same.')
    h.effects.push(msg)
    c.result.rumors ??= []
    c.result.rumors.push({ id: h.id, changed, wouldWin, msg })
    if (h.flip) {
      const source = w.people[h.source],
        target = w.people[h.target]
      addEvent(
        w,
        h,
        source,
        target,
        source.name + '’s rumor cost ' + target.name + ' the election.',
        'It was one little whisper.',
        'It had a better turnout than my campaign.',
        'Have you tried running as a rumor?',
        'swing',
        16,
      )
    }
  }
}

// A story starts with a verifiable exchange. Keep the fact, original speakers,
// and first false claim together even after the short event log rolls over.
const within = (p, q, r) => Math.hypot(p.x - q.x, p.z - q.z) <= r
const countBread = (n) => n + (n === 1 ? ' loaf' : ' loaves')
function evidenceFor(w, a, b, e) {
  const actor = a.name,
    other = b.name
  const ballot = w.civic.history[0]
  const site = w.sites[a.target]
  if (e?.type === 'rain' && site) {
    const place = site.kind.toLowerCase()
    return {
      kind: 'rescue',
      theme: 'fire',
      fact: actor + ' put out the fire at the ' + place + '.',
      claim: actor + ' charged admission before putting out the fire.',
      versions: [
        actor + ' sold front-row seats to the ' + place + ' fire.',
        'The cheap seats came with a bucket. You had to bring your own water.',
      ],
      exchange: ['Who pays to watch a building burn?', 'People who already paid for the building.'],
      correction: 'I put it out. I didn’t sell tickets.',
      excuse: 'Then I’ve got three very angry customers.',
      finish: 'Good. Put them on the bucket line.',
    }
  }
  if (e?.type === 'home' && site) {
    const place = site.kind.toLowerCase()
    return {
      kind: 'build',
      theme: 'money',
      fact: actor + ' finished the ' + place + '.',
      claim: actor + ' built the ' + place + ' without a door.',
      versions: [
        'You have to rent a ladder to get into the ' + place + '.',
        actor + ' owns the only ladder. Now there’s a fee to come back down.',
      ],
      exchange: ['How did the builder get out?', 'That’s the bit nobody’s checked.'],
      correction: 'I put the door in myself. You walked through it.',
      excuse: 'I assumed that was a very low window.',
      finish: 'It had a doorknob. You turned it.',
    }
  }
  if (e?.type === 'theft' || e?.beat === 'bread') {
    return {
      kind: 'theft',
      theme: 'bread',
      fact: actor + ' stole one loaf from ' + other + '.',
      claim: actor + ' took every loaf in the bakery. Even the display one.',
      versions: [
        'They found the whole bakery in ' + actor + '’s coat.',
        'The baker is still in there, asking what time it is.',
      ],
      exchange: ['The display loaf is made of plaster.', 'That’s why the dentist got involved.'],
      correction: 'I stole ONE loaf. Please get my crimes right.',
      excuse: 'You’re really going to argue about portion size?',
      finish: 'Yes. I’ve been sentenced to catering.',
    }
  }
  if (e?.type === 'heart' || e?.beat === 'reunion') {
    return {
      kind: 'gift',
      theme: 'bread',
      fact: actor + ' gave ' + other + ' one loaf.',
      talk: [
        'Here. One loaf. Don’t make a thing of it.',
        'I wasn’t going to. Why did you tie a ribbon around it?',
        'That’s the crust. I’m learning.',
      ],
      claim: actor + ' proposed to ' + other + ' with a loaf of bread.',
      versions: [
        other + ' said yes before the butter melted.',
        'They’re getting married at the mill. The cake is just a very tall sandwich.',
      ],
      exchange: ['Was there a ring?', 'Bagel. Family heirloom.'],
      correction: 'It was lunch. I did not propose.',
      excuse: 'You said “till the end.”',
      finish: 'Of the loaf. I was explaining how to slice it.',
    }
  }
  if (e) return null
  if (
    w.civic.mayor != null &&
    w.civic.mayor !== a.i &&
    !w.rumors?.slice(0, 2).some((h) => h.evidence?.kind === 'mayor') &&
    ballot?.winner === w.civic.mayor
  ) {
    const mayor = publicName(w, w.civic.mayor)
    const votes = ballot.ballots.filter((v) => v === ballot.winner).length
    return {
      kind: 'mayor',
      theme: 'money',
      fact: mayor + ' won with ' + votes + ' votes. ' + actor + ' quoted the count.',
      talk: [
        mayor + ' got ' + votes + ' votes. I could get that many with a good pie.',
        'Have you tried baking?',
        'I said a good pie. Obviously I’d buy it.',
      ],
      claim: actor + ' admitted to buying votes with pie.',
      versions: [
        actor + ' pays by the slice. Double crust if you bring a friend.',
        'Someone just tried to register a fork to vote.',
      ],
      exchange: ['What kind of pie?', 'I love that this is your first ethical objection.'],
      correction: 'I said I’d buy a PIE. Not the election.',
      excuse: 'Then why did you ask how many slices?',
      finish: 'Because I was inviting you over. Past tense.',
    }
  }
  if (
    ballot &&
    !w.rumors?.slice(0, 2).some((h) => h.evidence?.kind === 'ballot') &&
    ballot.ballots[a.i] != null &&
    ballot.ballots[a.i] !== a.i
  ) {
    const candidate = publicName(w, ballot.ballots[a.i])
    return {
      kind: 'ballot',
      theme: 'money',
      fact: actor + ' cast one vote for ' + candidate + ' in election ' + ballot.term + '.',
      talk: [
        'I voted for ' + candidate + '. Once. With a pencil.',
        'Why are you telling me about the pencil?',
        'Because it’s mine and I want it back.',
      ],
      claim: actor + ' voted for ' + candidate + ' twice. Different hats.',
      versions: [
        actor + ' has a whole wardrobe of registered voters.',
        'The election clerk is demanding a recount of the hats.',
      ],
      exchange: ['And nobody recognized the face?', 'They were counting heads. Honest mistake.'],
      correction: 'One ballot. You can read it in the town hall.',
      excuse: 'I distinctly remember two hats.',
      finish: 'One was the ballot box. You put your hand in it.',
    }
  }
  if (a.food === 0) {
    return {
      kind: 'empty',
      theme: 'bread',
      fact: actor + ' had no bread at the time.',
      talk: [
        'I haven’t got a crumb.',
        'Have you tried turning your pockets inside out?',
        'I did. A moth moved out.',
      ],
      claim: actor + ' is hiding a winter’s worth of bread in a hollow tree.',
      versions: [
        'The tree is hollow because ' + actor + ' ate the middle.',
        'The orchard is now a bank. Interest is paid in toast.',
      ],
      exchange: ['Which tree?', 'The one doing very well for itself.'],
      correction: 'My pockets were empty. You heard me say so.',
      excuse: 'Exactly what someone with a secret bread tree would say.',
      finish: 'I’m hungry enough to eat the tree. Show me.',
    }
  }
  const real = countBread(a.food),
    fake = countBread(a.food * 10)
  return {
    kind: 'inventory',
    actual: a.food,
    alleged: a.food * 10,
    theme: 'bread',
    fact: actor + ' had ' + real + ' when they spoke.',
    talk: [
      'I’ve got ' + real + ' left. That’s between us.',
      'Between us as in we’re sharing?',
      'Between us as in lower your voice.',
    ],
    claim: actor + ' has ' + fake + ' stashed away. I heard the number myself.',
    versions: [
      actor + ' sleeps on a mattress stuffed with ' + fake + '.',
      'Every time ' + actor + ' rolls over, the whole street smells like toast.',
    ],
    exchange: [
      'How do you hide that much bread?',
      'Tell people you’re gluten intolerant. Nobody checks.',
    ],
    correction: 'I said ' + real + '. You told them ' + fake + '.',
    excuse: 'I was standing a little way off. You sounded bigger.',
    finish: 'That’s distance. You’re thinking of multiplication.',
  }
}
export function overhear(w, a, b, event) {
  const c = w.civic
  if (!b || w.t < 8 || w.t < (c.nextGossip || 0) || !within(a, b, 2.5)) return
  for (const existing of w.rumors || []) {
    if (existing.done) continue
    if (existing.returning || existing.expires >= w.t) return
    existing.done = 'Faded'
  }
  if (event?.thread) return
  if (event && event.type !== 'heart' && (!event.quote || !event.reply)) return
  if (!event?.quote && !openMic(w)) return
  const truth = evidenceFor(w, a, b, event)
  if (!truth || w.rumors?.slice(0, 2).some((h) => h.evidence?.kind === truth.kind)) return
  const listeners = w.people.filter(
    (p) =>
      present(p) &&
      p !== a &&
      p !== b &&
      within(p, a, 4.5) &&
      within(p, b, 4.5) &&
      p.i !== c.lastGossip,
  )
  // Favor troublemakers, especially if they already resent the subject.
  const interest = (p) =>
    ([1, 7].includes(p.i % 8) ? 2 : 0) -
    (p.bonds[a.i] || 0) -
    Math.hypot(p.x - a.x, p.z - a.z) * 0.32
  const source = listeners.sort((x, y) => interest(y) - interest(x))[0]
  if (!source) return
  if (!event?.quote) {
    const [line, answer, end] = truth.talk
    if (c.recent.includes(line)) return
    const original = event
    event ??= {
      type: 'chat',
      t: w.t,
      i: a.i,
      other: b.i,
      score: 5,
      msg: a.name + ' thought only ' + b.name + ' was listening.',
    }
    event.quote = { i: a.i, text: line }
    event.reply = { i: b.i, text: answer }
    event.retort = { i: a.i, text: end }
    c.lastSpeech = w.t
    c.recent.unshift(line)
    c.recent.length = Math.min(22, c.recent.length)
    if (!original) {
      w.events.unshift(event)
      w.events.length = Math.min(w.events.length, 100)
    }
  }
  const h = plant(w, source, truth.claim, a, true)
  h.theme = truth.theme
  h.evidence = {
    ...truth,
    witness: b.i,
    heard: [event.quote, event.reply, event.retort].filter(Boolean),
  }
  // Give the original exchange its full speech slot before the lie can surface.
  h.due = w.t + 8
  c.nextGossip = w.t + [135, 90, 65][w.style]
  c.lastGossip = source.i
  event.thread = h.id
  event.overheard = source.i
  return h
}

const witnessReplies = {
  gift: ['So you’re saying the wedding’s off?', 'I’m saying I ate the groom’s entire dowry.'],
  theft: ['But you looked devastated.', 'It was my favorite loaf.'],
  build: ['You’re sure it has a door?', 'I shut it in your face twice this morning.'],
  rescue: ['Then who sold me this ticket?', 'That’s your own handwriting.'],
  mayor: [
    'I heard “buy” and “votes.”',
    'There were words in the middle. They were doing quite a lot.',
  ],
  ballot: ['Explain the second hat.', 'That was me. I was under it.'],
  empty: ['So nobody’s checked the tree?', 'You’re about to spend a long afternoon checking it.'],
  inventory: ['I was rounding up.', 'To the nearest famine?'],
}
function catchLie(w, h, source, accuser) {
  const evidence = h.evidence
  const target = w.people[h.target]
  h.done = 'Caught lying'
  h.exposed = w.t
  h.carrier = null
  h.caughtBy = accuser.i
  const penalty = Math.min(source.rep + 4, h.flip ? 3 : 2)
  source.rep -= penalty
  target.bonds[source.i] = -3
  accuser.bonds[source.i] = -3
  for (const i of h.believers)
    w.people[i].bonds[source.i] = Math.max(-3, (w.people[i].bonds[source.i] || 0) - 1)
  const msg = accuser.name + ' caught ' + source.name + ' lying. ' + evidence.fact
  h.effects.push(msg)
  if (penalty) h.effects.push(source.name + ' lost ' + penalty + ' reputation.')
  if (pact(w, source.i, accuser.i)) {
    w.civic.allies = w.civic.allies.filter(
      (pair) => !(pair.includes(source.i) && pair.includes(accuser.i)),
    )
    h.effects.push(accuser.name + ' broke their pact with ' + source.name + '.')
  }
  const isTarget = accuser === target
  const lines = isTarget
    ? [evidence.correction, evidence.excuse, evidence.finish]
    : ['I was there. ' + evidence.fact, ...witnessReplies[evidence.kind]]
  h.confrontation = lines.map((text, i) => ({
    text,
    i: i === 1 ? source.i : accuser.i,
  }))
  // Keep the correction in the local evidence record. No generated text can change it.
  const e = addEvent(w, h, source, accuser, msg, ...lines, null, 15)
  e.caught = true
  if (e.quote) [e.quote, e.reply, e.retort] = h.confrontation
  remember(w.civic, { i: source.i, other: target.i, t: w.t }, 'exposed')
  w.tension = Math.min(100, w.tension + 10)
}
