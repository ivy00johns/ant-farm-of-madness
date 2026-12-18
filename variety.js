// Lab-only long-run variety diagnostics. Deterministic seeded local runs,
// no API use, bounded output and no mutation of the live world.
export const varietySeeds = [0, 1, 2]
export const varietyTicks = 9000

export async function varietyReport(w, options = {}) {
  const seeds = options.seeds || varietySeeds
  const ticks = options.ticks || varietyTicks
  const rows = []
  for (const seed of seeds) {
    const fresh = options.create ? options.create(seed) : null
    if (!fresh) continue
    let sim = fresh
    if (options.grow) options.grow(sim)
    if (options.style != null) sim.style = options.style
    const r = options.random ? options.random(seed + 17) : Math.random
    for (let i = 0; i < ticks; i++) {
      if (options.keepGoing && i % 100 === 0) {
        if (!options.keepGoing()) return []
        await new Promise((resolve) => setTimeout(resolve, 0))
      }
      options.tick(sim, 0.05, r)
    }
    const events = sim.events || []
    const speech = events.flatMap((e) =>
      [e.quote, e.reply, e.retort, ...(e.crowd || [])].filter((q) => q?.text),
    )
    const texts = speech.map((q) => q.text)
    const repeats = texts.length - new Set(texts).size
    const wins = {}
    for (const h of sim.civic?.history || []) wins[h.winner] = (wins[h.winner] || 0) + 1
    const totalWins = Object.values(wins).reduce((n, v) => n + v, 0) || 1
    const topShare = Math.max(0, ...Object.values(wins)) / totalWins
    const recentSpeakers = speech.map((q) => q.i)
    const stale = recentSpeakers.length - new Set(recentSpeakers).size
    rows.push({
      seed,
      events: events.length,
      repeats,
      stale,
      winnerShare: Math.round(topShare * 100),
      crises: events.filter((e) => e.msg.includes('Mice raided')).length,
      tension: Math.round(sim.tension || 0),
      people: sim.people.filter((p) => !p.retired && !p.archived).length,
    })
  }
  return rows
}

export function varietySummary(rows) {
  if (!rows.length) return 'No samples.'
  const repeats = rows.reduce((n, r) => n + r.repeats, 0)
  const speakers = rows.reduce((n, r) => n + r.stale, 0)
  const share = Math.round(rows.reduce((n, r) => n + r.winnerShare, 0) / rows.length)
  return (
    rows.length +
    ' seeds · ' +
    repeats +
    ' repeated lines · ' +
    speakers +
    ' repeated speakers · ' +
    share +
    '% top winner share'
  )
}
