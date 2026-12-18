import test from 'node:test'
import assert from 'node:assert/strict'
import { create, grow, tick, random } from '../sim.js'
import { varietyReport, varietySummary } from '../variety.js'

test('Long-run variety report is bounded and deterministic for seeded local runs', async () => {
  const rows = await varietyReport(null, { create, grow, tick, random, seeds: [0, 1], ticks: 3000 })
  assert.equal(rows.length, 2)
  assert(rows.every((r) => r.events <= 100 && r.people >= 8))
  assert(rows.every((r) => r.winnerShare >= 0 && r.winnerShare <= 100))
  const again = await varietyReport(null, { create, grow, tick, random, seeds: [0, 1], ticks: 3000 })
  assert.deepEqual(rows, again)
  assert.match(varietySummary(rows), /seeds/)
})
