import { limiter, turnPrompt, parseTurn } from './brain.js'
import { script, parseLines } from './banter.js'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { names, roles } from './sim.js'
try {
  process.loadEnvFile()
} catch {}
const {
  FREELLMAPI_BASE_URL: base = 'http://localhost:3001/v1',
  FREELLMAPI_KEY: key,
  LLM_MODEL: model = 'auto',
  AI_LIMIT = '12',
  PORT = 4173,
} = process.env
const verbs = ['Building', 'Sharing', 'Stealing', 'Foraging', 'Talking']
const limit = key ? Math.floor(Math.max(0, Math.min(+AI_LIMIT || 0, 60))) : 0
// A planned restart can carry recent attempt times without losing the rolling window.
const budget = limiter(
  limit,
  process.env.AI_CALL_TIMES?.split(',').map(Number) ?? Number(process.env.AI_CALLS_USED),
)
let turns = 0,
  failovers = 0,
  reason = '',
  success = 0,
  exchanges = 0,
  status = limit ? 'Ready' : 'Local',
  route = ''
const files = [
  '/index.html',
  '/style.css',
  '/main.js',
  '/civilizations.js',
  '/swindle.js',
  '/franchise.js',
  '/portrait.js',
  '/brain.js',
  '/commerce.js',
  '/inquiry.js',
  '/lineage.js',
  '/nominations.js',
  '/frontier.js',
  '/habitats.js',
  '/business.js',
  '/generations.js',
  '/riverbugs.js',
  '/pond.js',
  '/bustle.js',
  '/settlements.js',
  '/variety.js',
  '/newspaper.js',
  '/world.js',
  '/sim.js',
  '/gossip.js',
  '/banter.js',
  '/society.js',
  '/replay.js',
  '/art.js',
  '/node_modules/three/build/three.module.js',
  '/node_modules/three/build/three.core.js',
  '/node_modules/lucide/dist/umd/lucide.min.js',
  '/node_modules/@fontsource/fredoka/files/fredoka-latin-600-normal.woff2',
  '/node_modules/@fontsource-variable/nunito/files/nunito-latin-wght-normal.woff2',
]
createServer(async (req, res) => {
  let path = new URL(req.url, 'http://localhost').pathname
  const send = (data) => {
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify(data))
  }
  if (!['localhost:' + PORT, '127.0.0.1:' + PORT].includes(req.headers.host)) {
    res.writeHead(403)
    return res.end()
  }
  const info = () => ({
    ...budget.state(Date.now()),
    success,
    exchanges,
    turns,
    failovers,
    reason,
    status,
    route,
    model,
  })
  if (path === '/status') return send(info())
  if (
    (path === '/turn' || path === '/plan' || path === '/banter') &&
    req.method === 'POST' &&
    req.headers['content-type'] === 'application/json'
  ) {
    if (!limit || info().retryMs) return send({ info: info() })
    let started = false,
      hint = 0,
      failure = 'Proxy unavailable'
    try {
      let raw = ''
      for await (let chunk of req) {
        raw += chunk
        if (raw.length > (path === '/turn' ? 8192 : 1024)) throw Error()
      }
      const data = JSON.parse(raw)
      let prompt, opening
      const dialogue = path === '/banter'
      const batch = path === '/turn'
      if (batch) prompt = turnPrompt(data, names, roles)
      else if (dialogue) {
        ;({ prompt, opening } = script(data, names))
      } else {
        const { i, food, grudges, tension, fire, plots } = data
        if (![i, food, grudges, tension, fire, plots].every(Number.isInteger) || !names[i])
          return send({})
        prompt = `Choose a single next action as ${names[i]}, a ${roles[i % 8]} in a village. Bread held: ${food}. Grudges: ${grudges}. Tension: ${tension}/100. Fires: ${fire}. Unfinished buildings: ${plots}. Building extinguishes fires too. Be true to your personality. Reply only with one word: ${verbs.join(', ')}.`
      }
      if (!budget.start(Date.now())) return send({ info: info() })
      started = true
      status = 'Thinking'
      let response = await fetch(base + '/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + key,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          messages: [{ role: 'user', content: prompt }],
          max_tokens: batch ? 400 + data.people.length * 90 : 128,
        }),
        signal: AbortSignal.timeout(batch ? 30000 : dialogue ? 6500 : 18000),
      })
      failovers = Number(response.headers.get('x-fallback-attempts')) || 0
      if (!response.ok) {
        const retry = response.headers.get('retry-after')
        if (retry) hint = Math.max(0, Number(retry) * 1000 || Date.parse(retry) - Date.now() || 0)
        failure = response.status === 429 ? 'Quota or rate limit' : 'Proxy HTTP ' + response.status
        throw Error()
      }
      failure = 'Invalid model reply'
      const text = (await response.json()).choices[0].message.content.trim()
      let result
      if (batch) {
        result = { plans: parseTurn(text, data.people.length) }
        turns++
      } else if (dialogue) {
        result = { lines: parseLines(text, opening) }
        exchanges++
      } else {
        const plan = verbs.find((x) => x.toLowerCase() === text.replace(/[.*!]/g, '').toLowerCase())
        if (!plan) throw Error()
        result = { plan }
      }
      route = response.headers.get('x-routed-via') || model
      budget.recover()
      reason = ''
      status = 'Connected'
      success++
      return send({ ...result, info: info() })
    } catch (err) {
      if (started) {
        budget.fail(Date.now(), hint)
        reason = err.name === 'TimeoutError' ? 'Proxy timeout' : failure
        status = 'Local fallback'
      }
      return send({ info: info() })
    }
  }
  if (path === '/' || path === '/lab') path = '/index.html'
  if (!files.includes(path)) {
    res.writeHead(404)
    return res.end()
  }
  res.setHeader(
    'Content-Type',
    {
      js: 'text/javascript',
      html: 'text/html',
      css: 'text/css',
      woff2: 'font/woff2',
    }[path.split('.').pop()],
  )
  try {
    res.end(await readFile('.' + path))
  } catch {
    res.writeHead(404)
    res.end()
  }
}).listen(+PORT, '127.0.0.1', () => console.log('http://localhost:' + PORT))
