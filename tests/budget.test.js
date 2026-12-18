import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { once } from 'node:events'

async function listen(server) {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  return server.address().port
}
test('Concurrent plans and banter share the same cooldown and request budget', async (t) => {
  let upstream = 0
  const mock = createServer(async (req, res) => {
    let body = ''
    for await (const chunk of req) body += chunk
    upstream++
    const isPlan = JSON.parse(body).messages[0].content.startsWith('Choose')
    res.end(
      JSON.stringify({
        choices: [
          {
            message: {
              content: isPlan ? 'Talking' : 'Who counted the loaves?\nThe tax collector.',
            },
          },
        ],
      }),
    )
  })
  const port = await listen(mock)
  t.after(() => mock.close())
  const placeholder = createServer()
  const app = await listen(placeholder)
  await new Promise((resolve) => placeholder.close(resolve))
  const child = spawn(process.execPath, ['server.js'], {
    env: {
      ...process.env,
      PORT: String(app),
      FREELLMAPI_KEY: 'local-test',
      FREELLMAPI_BASE_URL: 'http://127.0.0.1:' + port,
      AI_LIMIT: '12',
    },
  })
  t.after(() => child.kill())
  await once(child.stdout, 'data', { signal: AbortSignal.timeout(5000) })
  const url = 'http://127.0.0.1:' + app
  const send = (path, data) =>
    fetch(url + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }).then((r) => r.json())
  await Promise.all([
    send('/plan', {
      i: 0,
      fire: 0,
      food: 1,
      grudges: 1,
      tension: 65,
      plots: 0,
    }),
    send('/banter', { beat: 'won', actor: 2, other: 1, opponent: 1 }),
  ])
  const status = await fetch(url + '/status').then((r) => r.json())
  assert.equal(upstream, 1)
  assert.equal(status.calls, 1)
  assert.equal(status.limit, 12)
  assert.equal(status.success, 1)
})

test('A proxy 429 hands off to local play and the next eligible batch uses the recovered auto route', async (t) => {
  let hits = 0
  const proxy = createServer(async (req, res) => {
    let body = ''
    for await (const part of req) body += part
    const data = JSON.parse(body)
    assert.equal(data.model, 'auto')
    hits++
    if (hits === 1) {
      res.writeHead(429, { 'Retry-After': '60' })
      return res.end('{}')
    }
    res.writeHead(200, {
      'x-routed-via': 'other/test',
      'x-fallback-attempts': '2',
    })
    res.end(
      JSON.stringify({
        choices: [
          {
            message: {
              content:
                '0|V0:3 H0:1 I4 Y1 Z3 T1 F|Give me my boots.|I saw your feet first.\n1|P16 Q F B|Who owns the podium?|I lease it by the insult.',
            },
          },
        ],
      }),
    )
  })
  const port = await listen(proxy)
  t.after(() => proxy.close())
  const placeholder = createServer()
  const app = await listen(placeholder)
  await new Promise((resolve) => placeholder.close(resolve))
  const clock =
    'data:text/javascript,' +
    encodeURIComponent(
      'let now=100000; Date.now=()=>now; process.on("message",x=>{now=x;process.send(now)})',
    )
  const child = spawn(process.execPath, ['--import', clock, 'server.js'], {
    stdio: ['ignore', 'pipe', 'inherit', 'ipc'],
    env: {
      ...process.env,
      PORT: String(app),
      FREELLMAPI_KEY: 'test',
      FREELLMAPI_BASE_URL: 'http://127.0.0.1:' + port,
      LLM_MODEL: 'auto',
      AI_LIMIT: '12',
      AI_CALLS_USED: '0',
    },
  })
  t.after(() => child.kill())
  await once(child.stdout, 'data', { signal: AbortSignal.timeout(5000) })
  const { snapshot, installTurn } = await import('../brain.js'),
    { create, grow } = await import('../sim.js')
  const { advanceCommerce } = await import('../commerce.js')
  const w = create()
  grow(w)
  w.frontier.shops.push({ owner: 0, route: 0, price: 2, stock: 2, sold: 0, till: 0, level: 1 })
  advanceCommerce(w)
  w.t = 12
  Object.assign(w.commerce.routes[0], { gen: 1, trade: 0 })
  const { launch } = await import('../swindle.js')
  w.harbor.bridge = true
  assert(launch(w, w.people[0]))
  const { lease } = await import('../franchise.js')
  w.harbor.sales = 2
  assert(lease(w, 0))
  w.civic.term = 4
  w.civic.history = [
    { term: 4, winner: 3, loser: 2, ballots: [], pledge: { goal: 18, paid: 18, closed: true } },
  ]
  const { settle } = await import('../civilizations.js')
  settle(w)
  const state = snapshot(w)
  const turn = () =>
    fetch('http://127.0.0.1:' + app + '/turn', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(state),
    }).then((r) => r.json())
  const failed = await turn()
  assert.equal(failed.info.status, 'Local fallback')
  assert.equal(failed.info.retryMs, 60000)
  assert.equal((await turn()).plans, undefined)
  assert.equal(hits, 1)
  child.send(160001)
  await once(child, 'message')
  const success = await turn()
  assert.equal(success.info.status, 'Connected')
  assert.equal(success.info.route, 'other/test')
  assert.equal(success.info.failovers, 2)
  assert.equal(success.plans[0].steps[0].target, 1)
  installTurn(w, success.plans, state)
  assert.equal(w.realm.orders, 1)
  assert.equal(w.realm.towns[0].policy, 3)
  assert.equal(w.commerce.routes[0].choice, 1)
  assert.equal(w.commerce.orders, 1)
  assert.equal(w.harbor.barge.source, 'FreeLLMAPI')
  assert.equal(w.harbor.barge.choice, 1)
  assert.equal(w.harbor.pier.phase, 1)
  assert.equal(w.harbor.pier.source, 'FreeLLMAPI')
  assert.equal(w.civic.hearing.source, 'FreeLLMAPI')
  const { campaign } = await import('../society.js')
  campaign(w, () => 0.4)
  assert.equal(w.civic.race.guest.i, 16)
  assert.equal(w.events[0].reply.text, 'I lease it by the insult.')
  assert.equal(success.info.calls, 2)
  assert.equal(hits, 2)
})
