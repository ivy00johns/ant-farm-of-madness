import { regionRows, mandate, provinces } from './civilizations.js'
import { shift, pierTurn } from './franchise.js'
import { manifest, freightTurn } from './swindle.js'
import { docket } from './inquiry.js'
import { identity } from './lineage.js'
import { prospects } from './nominations.js'
import { tradeRows, orders, heirName, leaders } from './commerce.js'
import { active as resident, present } from './generations.js'
import { propose, customer, ports } from './frontier.js'
import { caucus } from './society.js'
// The browser sends only game enums and numbers. Never include the transcript,
// names, private whispers or generated text in the upstream context.
const moves = {
  T: 'Talking',
  S: 'Sharing',
  X: 'Stealing',
  B: 'Building',
  F: 'Foraging',
  D: 'Docking',
}
const crimes = ['bread', 'ballot', 'skim', 'exposed', 'swing']
export function snapshot(w) {
  const c = w.civic
  return {
    regions: regionRows(w),
    pier: shift(w),
    freight: manifest(w),
    sandwich:
      w.harbor?.invoice && w.t - w.harbor.invoice.t < 115
        ? [
            w.harbor.invoice.id,
            w.harbor.invoice.captain,
            w.harbor.invoice.rescue,
            w.harbor.invoice.signer ?? -1,
          ]
        : [],
    docket: docket(c),
    hearing: c.hearing?.file.term ?? -1,
    candidates: prospects(w).map((p) => [p.i, p.port, p.funds]),
    favor:
      c.mayor === c.history[0]?.winner && c.history[0]?.favor && !c.history[0].favor.result
        ? [c.history[0].favor.port]
        : [],
    trade: tradeRows(w),
    heirs: (w.commerce?.routes || []).map((h) => [
      h.r,
      h.trade ?? 0,
      h.exile?.port ?? -1,
      h.exile?.stake ?? 0,
    ]),
    champion: w.commerce?.champion ?? -1,
    last: w.people.map((a) =>
      a.lastChoice
        ? [Object.values(moves).indexOf(a.lastChoice.action), a.lastChoice.target ?? -1]
        : [-1, -1],
    ),
    expedition: w.frontier
      ? [w.frontier.serial, ...w.frontier.visits, ...(w.frontier.trip?.crew || [])]
      : [],
    firms: (w.frontier?.shops || []).map((s) => [
      s.route,
      s.owner,
      s.price,
      s.stock,
      s.sold,
      s.level,
    ]),
    demand: w.frontier?.sky != null && w.t - w.frontier.sky < 16 ? 1 : 0,
    money: w.people.map((a) => a.coins ?? 4),
    cargo: w.harbor
      ? [
          w.harbor.route,
          Number(!!w.harbor.arrived),
          Number(!!w.harbor.raid),
          w.harbor.stolen || 0,
          ...w.harbor.stock,
        ]
      : [],
    race: c.race?.ids || [],
    cabinet: [c.scandal, ...(c.factions || []).map((f) => f.leader)],
    prior: c.history[0]?.ballots?.map((i) => i ?? -1) || [],
    inactive: w.people.filter((p) => !resident(p)).map((p) => p.i),
    mandate:
      c.mayor != null && c.history[0]?.winner === c.mayor && c.history[0].pledge?.goal
        ? [c.history[0].pledge.goal, c.history[0].pledge.paid]
        : [],
    revolt: c.mutiny
      ? [c.mutiny.term, c.mutiny.mayor, c.mutiny.rival, Number(c.mutiny.passed), ...c.mutiny.yes]
      : [],
    term: c.term,
    mayor: c.mayor ?? -1,
    tension: Math.round(w.tension),
    fires: w.sites.filter((s) => s.fire).length,
    jobs: w.sites.filter((s) => s.p < 1).length,
    people: w.people.map((a) => [a.food, a.rep, a.work, ...w.people.map((b) => a.bonds[b.i] || 0)]),
    allies: c.allies,
    feuds: (c.feuds || []).map((f) => f.pair),
    camps: (c.factions || []).map((f) => f.members),
    past: (c.receipts || [])
      .filter((m) => crimes.includes(m.kind) && c.term - m.term <= 6)
      .slice(0, 6)
      .map((m) => [m.actor, m.victim ?? -1, crimes.indexOf(m.kind), c.term - m.term]),
    debt: c.history
      .filter((h) => h.pledge?.goal)
      .slice(0, 1)
      .map((h) => [h.winner, h.loser, h.pledge.goal, h.pledge.paid]),
  }
}

export function turnPrompt(d, names, roles) {
  const int = (v) => Number.isSafeInteger(v) && Math.abs(v) < 1000000
  const rows = (list, max, len) =>
    Array.isArray(list) &&
    list.length <= max &&
    list.every(
      (row) =>
        Array.isArray(row) && row.every(int) && (len ? row.length === len : row.length <= 16),
    )
  const n = d.people?.length
  if (
    !n ||
    ![d.term, d.mayor, d.tension, d.fires, d.jobs].every(int) ||
    ![d.cargo, d.race, d.cabinet, d.prior, d.mandate, d.revolt].every(
      (a) => Array.isArray(a) && a.length <= 19 && a.every(int),
    ) ||
    !int(d.hearing ?? -1) ||
    !rows(d.regions ?? [], 6, 12) ||
    !rows([d.pier ?? []], 1) ||
    ![0, 14].includes((d.pier ?? []).length) ||
    !rows([d.sandwich ?? []], 1) ||
    ![0, 4].includes((d.sandwich ?? []).length) ||
    !rows([d.freight ?? []], 1) ||
    ![0, 8].includes((d.freight ?? []).length) ||
    !rows(d.docket ?? [], 3) ||
    !(d.docket ?? []).every((row) => [10, 13].includes(row.length)) ||
    !rows(d.candidates ?? [], 6, 3) ||
    !rows([d.favor ?? []], 1) ||
    !int(d.champion ?? -1) ||
    !rows(d.heirs ?? [], 3, 4) ||
    !rows(d.trade ?? [], 3, 16) ||
    !rows(d.firms ?? [], 3, 6) ||
    !rows([d.expedition ?? [], d.money ?? []], 2) ||
    !rows([d.inactive ?? []], 1) ||
    !rows(d.people, 16, n + 3) ||
    !rows(d.allies, 32, 2) ||
    !rows(d.feuds, 6, 2) ||
    !rows(d.camps, 2) ||
    !rows(d.past, 6, 4) ||
    !rows(d.debt, 1, 4) ||
    !rows(d.last, 16, 2)
  )
    throw Error('bad state')
  const roster = d.people
    .map(([food, rep, work, ...trust], i) => {
      const ties = trust
        .flatMap((v, j) => (v && i !== j ? [j + '=' + (v > 0 ? '+' : '') + v] : []))
        .join(',')
      const [verb, person] = d.last[i] || [-1, -1]
      return (
        i +
        ' ' +
        names[i] +
        ' ' +
        roles[i % 8] +
        ((d.regions || []).some((q) => q[2] === i)
          ? ' sponsor of ' + provinces[d.regions.find((q) => q[2] === i)[0]]?.name
          : '') +
        ' bread=' +
        food +
        ' rep=' +
        rep +
        ' jobs=' +
        work +
        ' trustByID=' +
        ties +
        (verb >= 0 ? ' prior move=' + Object.values(moves)[verb] + ' ' + (names[person] || '') : '')
      )
    })
    .join('\n')
  const past = d.past
    .map(
      ([i, j, k, age]) =>
        (names[i] || identity(i)?.name || 'former mayor') +
        ' ' +
        [
          'stole from',
          'voted against',
          'skimmed public bread',
          'spread a lie about',
          'swung election against',
        ][k] +
        ' ' +
        (names[j] || '') +
        ' ' +
        age +
        ' elections ago',
    )
    .join('; ')
  return `Direct a real-time village comedy. You choose the actual next actions and write both sides of personal encounters. Use hunger, trust, feuds, public service and history. Keep distinct motives, surprising choices and concrete petty callbacks. No narrator or labels, no invented past events.
Election ${d.term}. Mayor ID ${d.mayor}. Tension ${d.tension}/100. Fires ${d.fires}, unfinished sites ${d.jobs}. Allies ${JSON.stringify(d.allies)}, feuding pairs ${JSON.stringify(d.feuds)}, parties ${JSON.stringify(d.camps)}. History: ${past}. Bread promise [mayor,rival,promised,paid]: ${JSON.stringify(d.debt)}.
${roster}
Upstream routes: ${ports.map((p, i) => i + ' ' + p.name + ' supplies ' + p.brand + ' with ' + p.goods).join('; ')}. [voyage number,visits0,visits1,visits2,current crew if busy] ${JSON.stringify(d.expedition ?? [])}. Shops [route,owner,price,stock,sales,level] ${JSON.stringify(d.firms ?? [])}. Coins by ID ${JSON.stringify(d.money ?? [])}.
${d.demand === 1 ? 'A sky whale is about to buy from the cheapest stocked shop. Owners, consider undercutting with R1.' : ''} Arrange one T encounter between rival shopkeepers when possible. Joke about sales, a price war or stealing customers.
${
  d.trade?.length
    ? `Market charters [route,revision,owner,worker,status,empty checks,wages,held cargo,generation,family coins,grudges,heir choice,policy,population,supply,relations] ${JSON.stringify(d.trade)}. Heirs ${d.trade
        .map(([r, , , , , , , , g]) => {
          const [, job, port, stake] = d.heirs?.find((x) => x[0] === r) || [r, 0, -1, 0]
          return (
            r +
            ' ' +
            (g > 0 ? heirName(r, g, job) : 'founder') +
            (port >= 0
              ? ' sibling ' + heirName(r, g, 1 - job) + ' took ' + stake + ' to route ' + port
              : '') +
            ' next steward ' +
            heirName(r, g + 1, 0) +
            ' or trader ' +
            heirName(r, g + 1, 1)
          )
        })
        .join(', ')}.
Port leaders in route order ${leaders.join(', ')}. River contract winner route ${d.champion ?? -1} (-1 none), earns extra cargo.
PRIORITY: include a charter order after P or E in eligible rows. Replace 0 with route ID. One per route. Status 1 demand: worker L0:0 walks out or owner L0:1 grants profit sharing. Status 2 strike: owner L0:1 settles or worker L0:2 forms co-op. Status 0 open, 3 sharing, 4 co-op. If peaceful, owner K0:0 pact or K0:1 boycott when policy 0 (1 pact,2 boycott), or H0:0 nominate worker-friendly heir or H0:1 trader heir when choice -1. Put worker and owner together with T. Roast exact wages, family grudges or cargo stuck behind the picket, invent no theft.`
    : ''
}
CRITICAL: put one expedition order in exactly ONE captain's moves field right after their P vote. E0:3:2 means take route 0 with ID 3, open or supply that business at price 2. Choose your OWN route (0-2), mate (different ID) and price (1-3). Both need bread, avoid mayor, current crew and candidates. Prefer unexplored routes then low stock. Rivals may sail together. Use M0 M1 M2 to shop by route when stocked. Owners can use R1 R2 R3 to reprice. Make a shopkeeper roast a competitor or have the crew bicker over what to pack. No made-up discoveries.
River [cargo type, docked, giant duck raid, stolen bread, cargo counts]: ${JSON.stringify(d.cargo)}. Types 0 glowing moonfruit orchard, 1 carnival wheel, 2 duck parade. If docked send a nearby worker with D. Favor absurd conversations about trade, weird hobbies, the fair, love, lost pets and rival businesses. Limit political dialogue to one pair per batch, even during elections.
${d.pier?.length ? `Floating Loaf [revision,phase,decider ID,smuggler owner,worker,wage due flag,strike,till,sales,self stamps,eligible worker IDs from routes 0/1/2 and freelance (-1 unavailable)] ${JSON.stringify(d.pier)}. ID ${d.pier[2]} add ${['Z0/Z1/Z2 poach corresponding route worker or Z3 hire freelance', 'wait', 'Z0 pay or Z1 withhold', 'Z0 strike or Z1 settle', 'Z0 independent inspection or Z1 appoint the bakery owner', d.pier[2] === d.pier[3] ? 'Z0 recuse or Z1 certify your own bakery' : 'Z0 audit independently'][d.pier[1]]} alongside ordinary moves. Use T for a dry exchange about the wages or absurd conflict of interest.` : ''}
${d.freight?.length ? `Bread barge [manifest,phase,captain,rescuer,loaves,signing mayor or -1,strike,rescuer coins] ${JSON.stringify(d.freight)}. ID ${d.freight[d.freight[1] ? 3 : 2]} must include Y0 (tow to pantry), Y1 (${d.freight[1] ? 'buy a sandwich from the diverted cargo for one coin' : 'divert cargo to start a floating bakery'}) or Y2 (wait once), plus ordinary moves. Use T to argue with the other crew member.` : ''}
${d.sandwich?.length ? `Rescue receipt [manifest,seller,rescuer,signing mayor or -1] ${JSON.stringify(d.sandwich)}. The rescuer paid the seller one coin for a sandwich made of the missing bread. Roast the purchase in a T pair. The signature alone proves no theft.` : ''}
Political facts: scandal and party leader IDs ${JSON.stringify(d.cabinet)}, last ballot by voter ID ${JSON.stringify(d.prior)}, CURRENT promise [goal,paid] ${JSON.stringify(d.mandate)} exact shortfall ${d.mandate.length === 2 ? d.mandate[0] - d.mandate[1] : 'none'}, open race IDs ${JSON.stringify(d.race)}, last challenge [term,mayor,rival,won,signer IDs...] ${JSON.stringify(d.revolt)}.
${d.candidates?.length ? `Merchant candidates ${d.candidates.map(([id, p, n]) => id + ' ' + identity(id)?.name + (p >= 0 ? ' disinherited sibling returning with ' + ports[p]?.name + ' backing' : ' family heir') + ' ' + n + ' campaign coins').join(', ')}. Back both siblings from the same family and generation on different rows to force a sibling showdown in an eligible election. Use P plus a listed ID to recruit a merchant BEFORE polls or vote for that candidate during polls. Coordinate support or expose the sponsor in a T conversation. Merchant IDs are only for P, never row IDs or move targets. Before polls, one supporter can put Q after P plus merchant ID, omit T on that row and use the two dialogue fields for a voter question and the candidate's funny reply at the rally. Still include six ordinary moves on that row.` : ''}
${identity(d.mayor) ? 'Merchant mayor ' + identity(d.mayor).name + '.' : ''} ${d.favor?.length ? 'Sponsor ' + ports[d.favor[0]]?.name + ' wants a favor. Add J0 to grant a supply pact and risk scandal or J1 to refuse and face a boycott. Each listed resident can weigh in. Discuss the debt.' : ''}
${d.docket?.length ? `Public records [term,mayor ID,bread promised,paid from pantry,proven skim count,winner sponsor route or -1,campaign coins,favor 1 granted 2 refused 0 neither,top bread source ID,loaves from that source,optional losing merchant ID or -1,loser sponsor route or -1,loser coins] ${JSON.stringify(d.docket)}. Source -1 unknown, -2 river cargo, -3 founding stock. ${d.hearing >= 0 ? 'Hearing on term ' + d.hearing + '. Add W' + d.hearing + ' to demand censure or C' + d.hearing + ' to defend.' : 'Add I then the term number to open an inquiry, e.g. I3 for term 3.'} Use a T pair to cross-examine the books. Never claim a shortfall was theft or a donor bought a vote.` : ''}
Begin the moves field with P plus the ID each villager backs for mayor, then six moves. P can be self. During a race choose only a candidate. Backing another party leader can switch membership. With scandal or unpaid bread, two backing the same rival start a coup, a strict majority can oust the mayor. Let disillusioned former supporters coordinate around a credible challenger, while loyalists defend their mayor. Use the exact bread balance in political jokes. Have conspirators talk to each other or confront the mayor. Never announce a result before it happens.
${d.regions?.length ? `Civilizations: ${provinces.map((p) => p.id + ' ' + p.name).join(', ')}. Rows [town,revision,sponsor ID,0 unclaimed 1 migrating 2 founded,workers,grain,wood,stone,houses,policy,rival or -1,embargo] ${JSON.stringify(d.regions)}. Each sponsor MUST include one policy token after P for their OWN town. Choose V0 harvest when hungry, V1 build housing, V2 send trading caravans, V3 lure a rival worker or V4 embargo a neighbor. Vary policy by town. An unclaimed choice sends pioneers. Use T to roast a real rival over shortages or borders.` : ''}
Return ONE plain row per villager in ID order. Four fields separated by | :
ID|Pnumber six moves separated by spaces|this villager's jab|the target's witty reply
Moves: D unload a docked ship or rescue bread, F forage, B build if work exists, S3 give one bread to ID 3, X5 steal one from ID 5, T2 walk to ID 2 and talk. Use real IDs. Never self. Except for a Q rally row, each plan must include at least one T move; stagger T among the first four slots. Dialogue is for that first T target only. Write two connected funny lines, under 12 words each. Make the reply twist a detail in the jab. Vary the subjects beyond bread. Use first and second person, conversational English and a specific demand or object. Never use stage directions, third-person narration or unrelated insults. Avoid stock phrases. No pipes in lines. Write new choices specific to the current state. Favor real people they love or hate. A villager who is hungry should secure food. Never claim a planned action already happened. If jobs are open, put B early for two builders. Use the exact four-column format below, substituting real IDs, moves and original dialogue. Include every ID from 0 through ${n - 1} EXCEPT archived IDs ${JSON.stringify(d.inactive ?? [])}. Never target an archived ID, with no summary or commentary.
ID|P2 E1:3:2 T2 F S1 F B X3|I lent you a shovel, not my entire garden.|Then label the dirt next time.`
}

export function parseTurn(text, n) {
  const plans = []
  for (const row of text.split(/\r?\n/)) {
    const fields = row
      .replace(/^[|\s]+|[|\s]+$/g, '')
      .split('|')
      .map((s) => s.trim())
    const id = fields[0].match(/^(?:ID\s*)?(\d{1,2})(?:[.:) -]+[a-z]+)?$/i)
    if (!id) continue
    const i = Number(id[1])
    if (i >= n || plans.some((p) => p.i === i)) continue
    const steps = []
    for (const token of (fields[1] || '').toUpperCase().split(/[\s,]+/)) {
      if (steps.length >= 6) break
      if (/^M[0-2]$/.test(token)) {
        steps.push({ action: 'Shopping', store: +token[1], target: null })
        continue
      }
      if (!/^(?:[BFD]|[TXS]\d{1,2})$/.test(token)) continue
      const target = token.length > 1 ? Number(token.slice(1)) : null
      if (target === i || target >= n) continue
      steps.push({ action: moves[token[0]], target })
    }
    const talk = steps.find((s) => s.action === 'Talking')
    const question = !talk && /^P\d{1,6}[ ,]+Q(?:[ ,]|$)/i.test(fields[1] || '') ? {} : null
    const lines = fields.slice(2)
    if (
      (talk || question) &&
      lines.length === 2 &&
      lines[0] !== lines[1] &&
      lines.every(
        (s) => s.length >= 3 && s.length <= 132 && !/[<>\x00-\x1f{}*]|https?:|www\./i.test(s),
      )
    )
      (talk || question).lines = lines
    const order = fields[1]?.match(/(?:^|[ ,])E([0-2]):(\d{1,2}):([1-3])(?=$|[ ,])/i)
    const charter = fields[1]?.match(/(?:^|[ ,])([LHK])([0-2]):([0-2])(?=$|[ ,])/i)
    const cost = fields[1]?.match(/(?:^|[ ,])R([1-3])(?=$|[ ,])/i)
    const policy = fields[1]?.match(/(?:^|[ ,])V([0-4])(?=$|[ ,])/i)
    const region = fields[1]?.match(/(?:^|[ ,])V([0-5]):([0-4])(?=$|[ ,])/i)
    const pier = fields[1]?.match(/(?:^|[ ,])Z([0-3])(?=$|[ ,])/i)
    const freight = fields[1]?.match(/(?:^|[ ,])Y([012])(?=$|[ ,])/i)
    const inquiry = fields[1]?.match(/(?:^|[ ,])([IWC])(\d{1,6})(?=$|[ ,])/i)
    const favor = fields[1]?.match(/(?:^|[ ,])J([01])(?=$|[ ,])/i)
    const pick = fields[1]?.trim().match(/^P(\d{1,6})(?:[ ,]|$)/i)
    if (steps.length)
      plans.push({
        i,
        steps,
        ...(order && +order[2] < n && +order[2] !== i
          ? { trip: { route: +order[1], mate: +order[2], price: +order[3] } }
          : {}),
        ...(charter
          ? { charter: { kind: charter[1].toUpperCase(), route: +charter[2], option: +charter[3] } }
          : {}),
        ...(cost ? { price: +cost[1] } : {}),
        ...(question?.lines && +pick?.[1] >= 16 ? { question: question.lines } : {}),
        ...(region ? { region: [+region[1], +region[2]] } : policy ? { policy: +policy[1] } : {}),
        ...(pier ? { pier: +pier[1] } : {}),
        ...(freight ? { freight: +freight[1] } : {}),
        ...(inquiry ? { inquiry: { kind: inquiry[1].toUpperCase(), term: +inquiry[2] } } : {}),
        ...(favor ? { favor: +favor[1] } : {}),
        ...(pick && (+pick[1] < n || +pick[1] >= 16) ? { back: +pick[1] } : {}),
      })
  }
  if (!plans.length || !plans.some((p) => p.question || p.steps.some((s) => s.lines)))
    throw Error('invalid turn')
  return plans
}

export function installTurn(w, plans, state) {
  plans = plans.filter((p) => resident(w.people[p.i]))
  mandate(w, plans, state)
  freightTurn(w, plans, state)
  caucus(w, plans, state)
  orders(w, plans, state)
  pierTurn(w, plans, state)
  propose(w, plans, state)
  w.lastBatch = { count: plans.length, size: w.people.filter(resident).length, time: w.t }

  for (const { i, steps } of plans) {
    const a = w.people[i]
    if (!resident(a)) continue
    a.agenda = steps
    a.agendaUntil = w.t + 100
  }
}

export function clearTurn(w) {
  if (w.civic?.bloc) delete w.civic.bloc.questions
  if (w.frontier) delete w.frontier.order
  for (const p of w.people) {
    delete p.agenda
    delete p.aiMove
  }
}

export function nextMove(w, a, site) {
  if (!a.agenda || w.t > a.agendaUntil) return
  while (a.agenda.length) {
    const step = a.agenda.shift()
    const person = w.people[step.target]
    if (person && !present(person)) continue
    if (step.action === 'Shopping' && !customer(w, a, step.store)) continue
    if (step.action === 'Docking' && !w.harbor?.arrived) continue
    if (step.action === 'Building' && !site) continue
    if (step.action === 'Sharing' && a.food <= 0) continue
    if (step.action === 'Stealing' && !(person?.food > 0)) continue
    if (step.target != null && (!person || person === a)) continue
    return step
  }
}

// Three independent limits: shared rate, rolling attempt count, provider backoff.
export function limiter(limit, used = 0, now = Date.now()) {
  const starts = Array.isArray(used)
    ? used
        .filter(Number.isSafeInteger)
        .sort((a, b) => a - b)
        .slice(-limit)
    : Array(Math.min(limit, Math.max(0, Math.floor(used) || 0))).fill(now)
  let next = starts.length ? starts.at(-1) + 45000 : 0,
    failures = 0
  const state = (t) => {
    while (starts.length && t - starts[0] >= 600000) starts.shift()
    const due = Math.max(next, limit && starts.length >= limit ? starts[0] + 600000 : 0)
    return {
      calls: starts.length,
      limit,
      retryMs: Math.max(0, due - t),
      failures,
    }
  }
  return {
    state,
    start(t) {
      if (!limit || state(t).retryMs) return false
      starts.push(t)
      next = t + 45000
      return true
    },
    fail(t, hint = 0) {
      failures++
      next = Math.max(next, t + Math.max(hint, Math.min(300000, 45000 * 2 ** (failures - 1))))
    },
    recover() {
      failures = 0
    },
  }
}
