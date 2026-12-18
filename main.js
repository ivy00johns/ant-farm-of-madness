import { traveler, settle, provinces, crew, beds, policies, ranks, goods } from './civilizations.js'
import { shift, stages, decide as pierDecision, berth, challengeRating } from './franchise.js'
import { position, invoice, order } from './swindle.js'
import { preview } from './portrait.js'
let watchingBarge = null
import { files, openInquiry, sourceLine, evidence } from './inquiry.js'
import { merchant, official, publicName } from './lineage.js'
import { prospects, funding } from './nominations.js'
import { houses, stage, policy, leaders, heirName } from './commerce.js'
import { active as resident } from './generations.js'
import { snapshot, installTurn, clearTurn } from './brain.js'
import { plant, suggestTarget } from './gossip.js'
import { scene, attach, dialogue } from './banter.js'
import { initSociety, allies, laws, rules, campaign, audit } from './society.js'
import { episode, recorder, sample, shot, duration } from './replay.js'
import {
  fields,
  reach,
  grow,
  routes,
  landmarks,
  ballot,
  marketPlot,
  create,
  collapse,
  workStage,
  commissionMarket,
  add,
  story,
  tick,
  colors,
  themes,
  roles,
  distance,
  river,
} from './sim.js'
import { world } from './world.js'
import { art, powers } from './art.js'
import { ports, vista } from './frontier.js'
import { biomes, biomeFor, setSettlement } from './settlements.js'
import { varietyReport, varietySummary } from './variety.js'
import {
  clipForStory,
  newspaper,
  evidenceRecords,
  storytellers,
  storytellerFor,
  setStoryteller,
  storyBadge,
  newspaperState,
  recordNewspaperClip,
  dispatchStoryteller,
  compareChapters,
  storylineReport,
} from './newspaper.js'
const $ = (s) => document.querySelector(s),
  icons = () => lucide.createIcons(),
  icon = (name) => '<i data-lucide="' + name + '"></i>'
let w =
  JSON.parse(localStorage.getItem('civilizations1') || localStorage.getItem('dish4') || 'null') ||
  create()
const civic = initSociety(w)
grow(w)
settle(w)
setStoryteller(w, w.storyteller || 'calm')
const filmKey = 'civ1Films' + w.seed
let archive = []
try {
  archive = JSON.parse(localStorage.getItem(filmKey) || '[]')
} catch {}
const film = recorder(
  w,
  (clips) => {
    try {
      localStorage.setItem(filmKey, JSON.stringify(clips))
    } catch {}
  },
  archive,
)
let playback = null,
  speechEnd = 0,
  nextSpeech = 0,
  spoken = null
const { view, pick, screen, draw, fx } = world(w)
draw(1)
let speed = 1,
  following = null,
  direct = false,
  cut = 0,
  power = null,
  hover = null,
  sound = false,
  audio,
  timeout,
  manualUntil = 0,
  lastEvent,
  lastPaperTop = newspaper(w).stories[0]?.id || '',
  ai = localStorage.ai !== 'off',
  nextAI = 0,
  planDue = 0
if (!ai) clearTurn(w)
let canvas = $('canvas'),
  dialog = $('dialog')
const esc = (v) =>
  String(v).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
let switching = false
function save() {
  localStorage.civilizations1 = JSON.stringify(w)
}
function tone(n = 520) {
  if (!sound) return
  audio ??= new AudioContext()
  for (let i = 0; i < 2; i++) {
    let osc = audio.createOscillator(),
      gain = audio.createGain(),
      t = audio.currentTime + i * 0.09
    osc.frequency.value = n * (i ? 1.5 : 1)
    gain.gain.setValueAtTime(0.048, t)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.43)
    osc.connect(gain).connect(audio.destination)
    osc.start(t)
    osc.stop(t + 0.44)
  }
}
function note(msg, hold = false) {
  clearTimeout(timeout)
  $('#toast').hidden = false
  $('#toast').textContent = msg
  if (!hold) timeout = setTimeout(() => ($('#toast').hidden = true), 3200)
}
function modal(html) {
  $('#modal').innerHTML = html
  dialog.showModal()
  icons()
}
$('#close').onclick = () => {
  if (location.pathname === '/lab') history.replaceState({}, '', '/')
  dialog.close()
}
dialog.onclose = () => {
  if (location.pathname === '/lab') history.replaceState({}, '', '/')
}
$('#town').onclick = () => {
  modal(
    '<h2>Choose your world</h2><p>Each village keeps its own history. Switch worlds to resume a saved story.</p>' +
      themes
        .map(
          ([name], i) =>
            '<button class="choice ' +
            (w.seed === i ? 'active' : '') +
            '" data-seed="' +
            i +
            '">' +
            name +
            ' · ' +
            ['Meadow', 'Blossom', 'Autumn'][i] +
            '</button>',
        )
        .join('') +
      '<button id="reset" class="choice">Restart this village</button>',
  )
  document.querySelectorAll('[data-seed]').forEach(
    (b) =>
      (b.onclick = () => {
        let i = +b.dataset.seed
        if (i === w.seed) return dialog.close()
        localStorage['civ1Save' + w.seed] = JSON.stringify(w)
        switching = true
        w =
          JSON.parse(localStorage['civ1Save' + i] || localStorage['save' + i] || 'null') ||
          create(i)
        save()
        location.reload()
      }),
  )
  $('#reset').onclick = () => {
    modal(
      '<h2>Restart ' +
        themes[w.seed][0] +
        '?</h2><p>This will erase this village’s history.</p><button class="choice" id="yes">Start over</button>',
    )
    $('#yes').onclick = () => {
      localStorage.removeItem(filmKey)
      switching = true
      w = create(w.seed)
      save()
      location.reload()
    }
  }
}
function wireNudge() {
  const press = $('#nudge')
  if (!press) return
  press.onclick = () => {
    if (dispatchStoryteller(w, 'Manual nudge')) {
      note('The narrator nudged the village. Tension ' + Math.round(w.tension) + '.', false)
      save()
    } else
      note(
        w.storyteller === 'calm'
          ? 'Calm leaves the village alone.'
          : 'The village is tense enough already.',
      )
    settings()
  }
}
function settings() {
  modal(
    '<h2>Petri Dish of Madness</h2><p>Follow a villager or choose a god power. Drag to pan, right-drag to orbit, scroll or pinch to zoom. Press C for Civilizations or 0 for the whole valley and select a farm to open its trail. Space pauses time. Esc clears your selection.</p><h3>Story director</h3><p>Chaotic shortens terms and increases shortages, corruption and betrayals. Press V for Town Hall or R for replays.</p>' +
      ['Peaceful', 'Unpredictable', 'Chaotic']
        .map(
          (s, i) =>
            '<button data-style="' +
            i +
            '" class="choice ' +
            (w.style === i ? 'active' : '') +
            '">' +
            s +
            '</button>',
        )
        .join('') +
      '<h3>Settlement style</h3>' +
      biomes
        .map(
          (b, i) =>
            '<button data-biome="' +
            i +
            '" class="choice ' +
            ((w.settlement ?? w.seed) % biomes.length === i ? 'active' : '') +
            '">' +
            b.label +
            '</button>',
        )
        .join('') +
      '<button id="quiet" class="choice">Live dialogue · ' +
      (localStorage.quiet === 'yes' ? 'Off' : 'On') +
      '</button>' +
      '<button id="lab" class="choice">' +
      icon('flask-conical') +
      'Simulation lab</button><button id="history" class="choice">Village chronicle</button><button id="paper" class="choice">' +
      icon('newspaper') +
      'The River Gazette</button>' +
      '<h3>Storyteller</h3><p>' +
      esc(storytellerFor(w).line) +
      '</p>' +
      Object.entries(storytellers)
        .map(
          ([key, beat]) =>
            '<button data-storyteller="' +
            key +
            '" class="choice ' +
            ((w.storyteller || 'calm') === key ? 'active' : '') +
            '">' +
            esc(beat.label) +
            '</button>',
        )
        .join('') +
      '<button class="choice" id="nudge">' +
      icon('zap') +
      'Nudge the village</button>',
  )
  document.querySelectorAll('[data-style]').forEach(
    (b) =>
      (b.onclick = () => {
        w.style = Number(b.dataset.style)
        w.crisis = w.t + [180, 100, 55][w.style]
        settings()
      }),
  )
  document.querySelectorAll('[data-biome]').forEach(
    (b) =>
      (b.onclick = () => {
        setSettlement(w, Number(b.dataset.biome))
        save()
        settings()
      }),
  )
  $('#quiet').onclick = () => {
    localStorage.quiet = localStorage.quiet === 'yes' ? 'no' : 'yes'
    settings()
  }
  $('#lab').onclick = () => {
    history.pushState({}, '', '/lab')
    lab()
  }
  $('#history').onclick = chronicle
  $('#paper').onclick = paper
  document.querySelectorAll('[data-storyteller]').forEach(
    (b) =>
      (b.onclick = () => {
        setStoryteller(w, b.dataset.storyteller)
        save()
        settings()
      }),
  )
  wireNudge()
}
function quote(e) {
  return (
    (e.generated ? '<small>FreeLLMAPI</small>' : '') +
    dialogue(e)
      .map((q) => '<em>' + publicName(w, q.i) + ' · “' + esc(q.text) + '”</em>')
      .join('')
  )
}
function storyClip(story) {
  return clipForStory(story, film.list())
}
function watchPaperCamera(camera, story) {
  if (!camera) return
  if (camera.target === 'rumor') {
    let h = (w.rumors || []).find((r) => r.id === camera.id)
    if (h) {
      let p = w.people[h.carrier ?? h.source]
      if (p) return visit(p.x, p.z, 1.72)
    }
  }
  if (camera.target === 'place' && w.frontier) return watchPlace(camera.place)
  if (camera.target === 'pier') return visitPier()
  if (camera.target === 'waterfront') return waterfront()
  if (camera.target === 'market') return marketRow()
  if (camera.target === 'museum') return visitMuseum()
  if (camera.target === 'podium' && camera.id === civic.office?.i) {
    visit(3.55, 0, 2.14)
    view.tilt = 0.65
    view.yaw = 0.23
    return
  }
  if (camera.target === 'well' || camera.target === 'podium') return visit(0, 0.5, 0.92)
  if (camera.target === 'garden' && w.habitat) {
    let g = w.habitat.gardens.find((g) => g.id === camera.id) || w.habitat.gardens[0]
    if (g) return visit(g.x, g.z + 1, 1.62)
  }
  if (camera.target === 'site') {
    let site = w.sites.find(
      (s) => camera.owner != null && s.owner === camera.owner && s.kind !== undefined,
    )
    if (camera.x != null) return visit(camera.x, camera.z + 1, 1.58)
    if (camera.kind) site = w.sites.find((s) => s.kind === camera.kind) || site
    if (site) return visit(site.x, site.z + 1.2, site.kind === 'Clocktower' ? 1.32 : 1.58)
  }
  if (camera.target === 'people' && camera.ids?.length) {
    let person = w.people.find(
      (p) => p.i === camera.ids.find((id) => w.people.some((q) => q.i === id)),
    )
    if (person) return visit(person.x, person.z, 1.72)
  }
  if (story?.id?.startsWith('rumor')) {
    let h = (w.rumors || []).find(
      (r) => 'rumor-' + r.id === story.id || 'rumor-open-' + r.id === story.id,
    )
    let p = h && w.people[h.carrier ?? h.source]
    if (p) return visit(p.x, p.z, 1.72)
  }
  visit(0, 0.5, 0.92)
}
function paper() {
  let { current: edition, previous } = compareChapters(w)
  modal(
    '<h2>🍂 The River Gazette</h2><p><small>Edition ' +
      edition.number +
      ' · Day ' +
      edition.day +
      ' · ' +
      esc(storytellerFor(w).name) +
      ' storyteller</small></p><p>' +
      esc(edition.digest) +
      '</p><p class="narratorLine"><small>Narrator · ' +
      esc(storytellerFor(w).line) +
      '</small></p>' +
      (edition.stories.length
        ? edition.stories
            .map(
              (story, i) =>
                '<article class="storyCard">' +
                '<small>' +
                storyBadge(story) +
                ' · ' +
                esc(story.source) +
                '</small><h3>' +
                esc(story.title) +
                '</h3><small>' +
                esc(story.sub || '') +
                '</small><p>' +
                esc(story.body) +
                '</p>' +
                (story.lineage ? '<p><small>' + esc(story.lineage) + '</small></p>' : '') +
                '<button class="choice" data-story="' +
                i +
                '">See the evidence</button></article>',
            )
            .join('')
        : '<p>Nothing has happened yet. The reporter is drinking tea and waiting for someone to steal a loaf.</p>') +
      (previous && previous.stamp !== edition.stamp
        ? '<p><small>Last edition (' +
          previous.number +
          '): ' +
          esc(previous.top || 'no headline') +
          '</small></p>'
        : '') +
      '<button class="choice" id="paperSkip">Skip to the next chapter</button>' +
      '<button class="choice" id="paperClose">Back to the village</button>',
  )
  document.querySelectorAll('[data-story]').forEach(
    (b) =>
      (b.onclick = () => {
        let story = edition.stories[+b.dataset.story]
        if (!story) return
        let records = evidenceRecords(w, story)
        let clip = storyClip(story)
        modal(
          '<h2>' +
            esc(story.title) +
            '</h2><p><small class="' +
            (story.verified ? 'verified' : 'alleged') +
            '">' +
            storyBadge(story) +
            ' · ' +
            esc(story.source) +
            '</small></p><p>' +
            esc(story.body) +
            '</p>' +
            records
              .map(
                (r) =>
                  '<div class="evidenceRow"><small>' +
                  esc(r.label) +
                  '</small><strong>' +
                  esc(r.face) +
                  '</strong></div>',
              )
              .join('') +
            (clip
              ? '<button class="choice" id="paperClip">' +
                icon('clapperboard') +
                'Watch the captured clip</button>'
              : '') +
            '<button class="choice" id="paperBack">Back to the Gazette</button>' +
            '<button class="choice" id="paperWatch">Watch the evidence in the village</button>',
        )
        if ($('#paperClip') && clip) $('#paperClip').onclick = () => startReplay(clip)
        $('#paperBack').onclick = () => paper()
        $('#paperWatch').onclick = () => {
          dialog.close()
          watchPaperCamera(story.camera, story)
        }
      }),
  )
  const skip = $('#paperSkip')
  skip.textContent =
    'Skip to the next chapter' +
    (w.t < Math.floor(w.t / 45) * 45 + 45
      ? ' · chapter ends in ' + Math.ceil(Math.floor(w.t / 45) * 45 + 45 - w.t) + 's'
      : '')
  skip.onclick = () => {
    const target = Math.floor(w.t / 45) * 45 + 45
    while (w.t < target) {
      tick(w, Math.min(0.05, target - w.t))
      film.record()
    }
    save()
    paper()
  }
  $('#paperClose').onclick = () => dialog.close()
  icons()
}
function chronicle() {
  modal(
    '<h2>Village chronicle</h2>' +
      w.events
        .map(
          (e) =>
            '<p><small>Day ' +
            day(e.t) +
            ' · ' +
            clock(e.t) +
            '</small>' +
            esc(e.msg) +
            quote(e) +
            '</p>',
        )
        .join(''),
  )
}
function sourceState(info) {
  if (!ai) return 'AI off'
  if (!info) return 'Connecting'
  if (!info.limit) return info.status === 'Offline' ? 'Server offline' : 'Local only'
  if (info.calls >= info.limit) return 'Request cap reached · automatic renewal'
  if (info.failures) return 'Local fallback · ' + info.reason
  if (info.status === 'Ready') return 'Configured · awaiting first turn'
  return info.status
}
function track(info) {
  const wait = info?.limit && info.retryMs > 0 ? info.retryMs + 250 : 45000
  nextAI = Date.now() + wait
  planDue = nextAI + (info?.status === 'Connected' ? 1500 : 0)
  const live = info?.status === 'Connected' && !info.failures
  $('#settings').dataset.provider = ai && live ? 'online' : 'local'
  $('#settings').title = 'Settings · ' + sourceState(info)
}
async function lab() {
  const s = await fetch('/status')
    .then((r) => r.json())
    .catch(() => ({ status: 'Offline', calls: 0, limit: 0, success: 0 }))
  const ready = w.people.reduce((n, a) => n + (a.agendaUntil > w.t ? a.agenda?.length || 0 : 0), 0)
  modal(
    '<h2>Simulation lab</h2><h3>FreeLLMAPI · ' +
      esc(sourceState(s)) +
      '</h3>' +
      '<section class="mandate"><strong>' +
      esc(s.route ? 'Last route · ' + s.route : s.model || 'Local') +
      '</strong><p>' +
      s.calls +
      ' / ' +
      s.limit +
      ' requests in 10 minutes · ' +
      (s.failovers || 0) +
      ' proxy failovers on last request</p>' +
      (s.retryMs
        ? '<small>Next eligible request in ' +
          Math.ceil(s.retryMs / 1000) +
          's while playing</small>'
        : '') +
      '</section><p>This server · ' +
      (s.turns || 0) +
      ' village batches and ' +
      (s.exchanges || 0) +
      ' event rewrites.</p>' +
      (w.lastBatch
        ? '<p>Last batch · ' +
          w.lastBatch.count +
          ' of ' +
          w.lastBatch.size +
          ' villagers received plans at ' +
          clock(w.lastBatch.time) +
          '.</p>'
        : '') +
      '<p>This village · ' +
      (w.modelStats?.arrivals || 0) +
      ' model choices reached their destination. ' +
      (w.modelStats?.spoken || 0) +
      ' planned conversations took place. ' +
      ready +
      ' moves queued.</p>' +
      '<p>Generations · ' +
      (w.people.filter((p) => !p.retired && !p.archived).length || 0) +
      ' living, ' +
      (w.generation?.apprentices.length || 0) +
      ' apprenticeships, ' +
      (w.generation?.museum.length || 0) +
      ' museum exhibits, ' +
      (w.generation?.inherited || 0) +
      ' inherited tools.</p>' +
      '<p>Businesses · ' +
      (w.business?.venues.length || 0) +
      ' venues, ' +
      (w.business?.venues.filter((v) => v.state === 'open').length || 0) +
      ' open, ' +
      (w.business?.earned || 0) +
      ' coins earned, ' +
      (w.business?.failed || 0) +
      ' failures.</p>' +
      '<p>Habitats · ' +
      (w.habitat?.gardens.length || 0) +
      ' gardens, ' +
      (w.habitat?.nests.length || 0) +
      ' nests, ' +
      (w.habitat?.ducks.length || 0) +
      ' ducks, ' +
      (w.habitat?.migrated || 0) +
      ' migrations, ' +
      (w.habitat?.harvested || 0) +
      ' harvests.</p>' +
      '<p>Frontier · ' +
      (w.frontier?.returns || 0) +
      ' voyages returned, ' +
      (w.frontier?.shops?.length || 0) +
      ' shops open, ' +
      (w.frontier?.poached || 0) +
      ' customers poached, ' +
      (w.frontier?.aiReturns || 0) +
      ' model-ordered voyages.</p>' +
      '<p>Variety check · <span id="variety">sampling seeded local runs…</span></p><p>River Gazette · edition ' +
      (newspaperState(w).number || 0) +
      ', ' +
      (newspaper(w).stories.length || 0) +
      ' stories, ' +
      (newspaper(w).clips.length || 0) +
      ' captured clips, ' +
      (storylineReport(w).linked || 0) +
      ' linked storylines.</p>' +
      '<p>FreeLLMAPI chooses endorsements, actions, targets and dialogue. See Town Hall for signatures. Simulation rules handle travel, emergencies, voting and gossip. Local behavior fills gaps. Raw whispers stay here.</p>' +
      '<button class="choice" id="ai">AI plans and banter · ' +
      (ai ? 'On' : 'Off') +
      '</button><button class="choice" id="back">Back to settings</button>',
  )
  const sampleLabel = $('#variety')
  varietyReport(w, {
    create,
    grow,
    tick,
    keepGoing: () => sampleLabel.isConnected && dialog.open,
    random: (seed) => {
      let x = seed >>> 0
      return () => (x = (Math.imul(1664525, x) + 1013904223) >>> 0) / 4294967296
    },
  })
    .then((rows) => {
      if (sampleLabel.isConnected) sampleLabel.textContent = varietySummary(rows)
    })
    .catch(() => {
      if (sampleLabel.isConnected) sampleLabel.textContent = 'Variety check unavailable'
    })
  $('#ai').onclick = () => {
    ai = !ai
    localStorage.ai = ai ? 'on' : 'off'
    if (!ai) clearTurn(w)
    track(s)
    if (ai && !s.retryMs) nextAI = planDue = 0
    lab()
  }
  $('#back').onclick = () => {
    history.replaceState({}, '', '/')
    settings()
  }
}
async function decide() {
  const target = w,
    state = snapshot(w)
  nextAI = Infinity
  try {
    const { plans, info } = await fetch('/turn', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(state),
      signal: AbortSignal.timeout(32000),
    }).then((r) => r.json())
    if (ai && target === w && plans?.length) installTurn(target, plans, state)
    track(info)
  } catch {
    track({ status: 'Offline', limit: 0 })
  }
}
$('#settings').onclick = settings
$('#sound').innerHTML = icon('volume-x')
$('#sound').onclick = () => {
  sound = !sound
  $('#sound').innerHTML = icon(sound ? 'volume-2' : 'volume-x')
  icons()
  tone()
}
$('#toggle').onclick = () => $('#feed').classList.toggle('fold')
if (innerWidth < 821) $('#feed').classList.add('fold')
matchMedia('(max-width:820px)').onchange = (e) => $('#feed').classList.toggle('fold', e.matches)
$('#logo').innerHTML = art('Dish')
$('#name').textContent = themes[w.seed][0]
function setSpeed(k) {
  speed = k
  $('#speeds').innerHTML = [0, 1, 2, 4]
    .map(
      (n) =>
        '<button title="' +
        (n ? n + '× speed' : 'Pause') +
        '" class="' +
        (n === k ? 'active' : '') +
        '">' +
        (n < 2 ? icon(n ? 'play' : 'pause') : n + '×') +
        '</button>',
    )
    .join('')
  Array.from($('#speeds').children).forEach((b, i) => (b.onclick = () => setSpeed([0, 1, 2, 4][i])))
  $('.live').textContent = k ? '● LIVE' : 'PAUSED'
  icons()
}
setSpeed(1)
const hints = [
  'Choose a building to ignite',
  'Choose a building to demolish · nearby bread is lost',
  'Rain puts out every fire',
  'Choose a villager to bless',
  'Choose a landing spot for a stranger',
  'Choose a villager to hear your rumor',
]
$('#powers').innerHTML = powers
  .map(
    (k, i) =>
      '<button title="' +
      hints[i] +
      '"><span style="background:' +
      ['#ffb188', '#dec8fc', '#a3e2ff', '#ffbfd0', '#c2ed96', '#e4c6ff'][i] +
      '">' +
      art(k) +
      '</span>' +
      k +
      '</button>',
  )
  .join('')
function choose(k) {
  power = k
  Array.from($('#powers').children).forEach((b, i) => b.classList.toggle('active', powers[i] === k))
  canvas.style.cursor = k ? 'crosshair' : 'grab'
  if (k) {
    stop()
    note(hints[powers.indexOf(k)], true)
  } else $('#toast').hidden = true
}
Array.from($('#powers').children).forEach(
  (b, i) =>
    (b.onclick = () => {
      choose(powers[i] === power ? null : powers[i])
      if (power === 'Rain') {
        w.rain = 17
        let fires = w.sites.filter((s) => s.fire)
        fires.forEach((s) => (s.fire = 0))
        story(
          w,
          'rain',
          fires.length
            ? 'Rain saved ' +
                fires.length +
                ' building' +
                (fires.length === 1 ? '' : 's') +
                ' from the flames.'
            : 'A shower rolled over ' + themes[w.seed][0] + '.',
          null,
          -12,
        )
        choose(null)
        tone(340)
      }
    }),
)
function nearest(list, p) {
  return list.slice().sort((a, b) => distance(a, p) - distance(b, p))[0]
}
function use(p, a) {
  if (!power) {
    if (a) inspect(a)
    else if (view.zoom < 0.8) {
      stop()
      view.x = clampLand(p.x)
      view.z = clampLand(p.z)
    } else reset()
    return
  }
  if (power === 'Fire' || power === 'Storm') {
    let target = w.sites.filter((s) => s.p > 0.1).map((s) => ({ s, point: screen(s.x, 2, s.z) }))
    let aim = screen(p.x, 0, p.z)
    let found = target.find(
      ({ point }) => Math.hypot(point.x - aim.x, point.y - aim.y) < innerHeight * 0.085 * view.zoom,
    )
    if (found) p = found.s
  }
  if (power === 'Spawn') {
    if (
      Math.abs(p.x) > reach ||
      Math.abs(p.z) > reach ||
      Math.abs(p.x - river(p.z, w.seed)) < 2 ||
      w.sites.some((s) => s.p && distance(p, s) < 2.35)
    )
      return note('Choose open grass inside the valley.', true)
    a = add(w, p.x, p.z)
    if (!a) {
      choose(null)
      return note('The village is full.')
    }
    story(w, 'home', a.name + ' arrived with a bag of bread.', a, 5)
  } else if (power === 'Fire' || power === 'Storm') {
    let site = nearest(
      w.sites.filter((s) => s.p > 0.1),
      p,
    )
    if (!site || distance(site, p) > 5) return note('Aim closer to a building.', true)
    if (site.fire) return note('Already burning. Choose another building.', true)
    w.rain = 0
    if (power === 'Fire') site.fire = 11
    p = site
    if (power === 'Storm') {
      canvas.animate([{ filter: 'brightness(3)' }, { filter: 'brightness(1)' }], 420)
      w.people.forEach((a) => {
        if (distance(a, p) < 6) a.food = 0
      })
    }
    if (power === 'Storm') collapse(w, site, true)
    else
      story(
        w,
        'fire',
        'You set fire to the ' + site.kind.toLowerCase() + '!',
        w.people[site.owner],
        30,
      )
    w.events[0].site = site.owner
  } else {
    a = a || nearest(w.people, p)
    p = a
    if (power === 'Bless') {
      a.food += 6
      story(w, 'heart', a.name + ' received six loaves from the sky.', a, -9)
    }
    if (power === 'Whisper') {
      modal(
        '<h2>Whisper to ' +
          a.name +
          '</h2><form id="whisperForm"><label>What did you hear?</label><input autocomplete="off" placeholder="The mill is haunted…" maxlength="80" required><label for="subject">Who gets blamed?</label><select id="subject"><option value="">Pick from the story</option>' +
          w.people
            .filter((p) => p !== a)
            .map(
              (p) =>
                '<option value="' +
                p.i +
                '">' +
                p.name +
                (civic.race?.ids.includes(p.i)
                  ? ' · Candidate'
                  : p.i === civic.mayor
                    ? ' · Mayor'
                    : allies(w, p).length
                      ? ' · In a pact'
                      : '') +
                '</option>',
            )
            .join('') +
          '</select><p id="targetHint"></p><button type="button" class="choice" id="idea">Give me a terrible idea</button><button class="choice active">Plant rumor</button></form>',
      )
      const field = $('form input'),
        subject = $('#subject')
      const target = () =>
        subject.value === '' ? suggestTarget(w, a, field.value) : w.people[Number(subject.value)]
      const hint = () => {
        const p = target()
        $('#targetHint').textContent =
          p.name +
          ' gets blamed. ' +
          (allies(w, p).length
            ? 'Their allies may be the first to hear.'
            : 'Two believers can push them into the mayoral race.')
      }
      field.oninput = subject.onchange = hint
      let idea = 0
      $('#idea').onclick = () => {
        const p = target()
        field.value =
          p.name +
          [
            ' married a duck for the tax benefits.',
            ' pays a ghost to vote twice.',
            ' keeps the good butter in the ballot box.',
            ' is teaching the orchard to sing at funerals.',
          ][idea++ % 4]
        hint()
      }
      hint()
      field.focus()
      $('form').onsubmit = (e) => {
        e.preventDefault()
        const h = plant(w, a, field.value, target())
        if (!h) return
        story(w, 'chat', 'You whispered a secret to ' + a.name + '.', a, 6)
        w.events[0].thread = h.id
        showRadio('rumors', h.id)
        dialog.close()
      }
    }
  }
  fx(p.x, p.z)
  choose(null)
  tone()
}
let tracking = null,
  speakerId = null
function stop() {
  caravan = null
  featured = null
  watchingBarge = null
  tracking = null
  following = null
  direct = false
  $('#director').classList.remove('active')
  $('#detail').hidden = true
}
function reset() {
  stop()
  choose(null)
  Object.assign(view, { zoom: 1, x: 0, z: -1.7, yaw: 0, tilt: 0.57 })
}
function inspect(a) {
  stop()
  choose(null)
  following = a
  view.zoom = 1.85
  $('#detail').hidden = false
  detail()
}
function detail() {
  let a = following
  if (!a || direct || tracking) return
  const party = civic.factions?.find((f) => f.members.includes(a.i))
  const rivals = (civic.feuds || [])
    .filter((f) => f.pair.includes(a.i))
    .map((f) => cast(f.pair.find((i) => i !== a.i)))
  let ties = Object.entries(a.bonds)
    .filter(([, v]) => v)
    .map(([i, v]) => (v > 0 ? 'Trusts ' : 'Resents ') + w.people[i].name)
    .join(' · ')
  $('#detail').innerHTML =
    '<button class="close">✕</button><h2 style="color:' +
    colors[a.i % 8] +
    '">' +
    a.name +
    '</h2>' +
    roles[a.i % 8] +
    (civic.mayor === a.i ? ' · Mayor' : '') +
    (a.retired ? ' · Retired' : a.mentor != null ? ' · Apprentice to ' + cast(a.mentor) : '') +
    (a.tool ? ' · ' + a.tool : '') +
    (w.business?.venues?.some((v) => v.crew.includes(a.i))
      ? ' · ' +
        w.business.venues
          .filter((v) => v.crew.includes(a.i))
          .map((v) => v.kind)
          .join(', ')
      : '') +
    (party ? '<p>' + esc(party.name) + (party.leader === a.i ? ' · Leader' : '') + '</p>' : '') +
    (rivals.length ? '<p>Feuding with ' + rivals.join(', ') + '</p>' : '') +
    '<p>Allies · ' +
    (allies(w, a)
      .map((f) => f.name)
      .join(', ') || 'None') +
    '<br>Reputation · ' +
    a.rep +
    ' · Works · ' +
    a.work +
    '</p>' +
    '<p>' +
    a.action +
    (a.action === 'Tending' ? ' · garden' : '') +
    (a.aiMove && a.dest ? ' · FreeLLMAPI' : ' · Local') +
    (a.lastChoice
      ? '<small>Last AI move · ' +
        esc(a.lastChoice.action) +
        (a.lastChoice.target != null ? ' → ' + cast(a.lastChoice.target) : '') +
        ' · ' +
        clock(a.lastChoice.t) +
        '</small>'
      : '') +
    '<br>' +
    a.food +
    ' bread · ' +
    (a.coins ?? 4) +
    ' coins' +
    (a.away
      ? '<br>Exploring ' +
        (ports[w.frontier?.trip?.route]?.name || 'upstream') +
        (w.frontier?.trip?.left != null
          ? ' · back in ' + Math.max(0, Math.ceil(w.frontier.trip.back - w.t)) + 's'
          : ' · boarding')
      : '') +
    '</p>' +
    (() => {
      const shop = w.frontier?.shops?.find((s) => s.owner === a.i)
      return shop
        ? '<p>' +
            esc(ports[shop.route].brand) +
            ' · level ' +
            shop.level +
            ' · ' +
            shop.price +
            ' coins · ' +
            shop.stock +
            ' in stock · ' +
            shop.sold +
            ' sold</p>'
        : ''
    })() +
    '<p>' +
    ties +
    '</p><small>' +
    esc(w.events.find((e) => e.msg.includes(a.name))?.msg || '') +
    '</small>'
  $('#detail .close').onclick = reset
}
$('#director').onclick = () => {
  if (direct) return reset()
  reset()
  direct = true
  cut = -1
  $('#director').classList.add('active')
  note('Director is following the story.')
}
const clampLand = (v) => Math.min(reach, Math.max(-reach, v))
function mapZoom() {
  const aspect = innerWidth / innerHeight
  return Math.max(0.09, Math.min(1, aspect) * 0.225 * (aspect < 1 ? 1.28 : 1))
}
function overview() {
  visit(0, 0, mapZoom())
  view.yaw = 0
}
function zoom(k) {
  if (playback) return
  stop()
  view.zoom = Math.min(2.8, Math.max(mapZoom(), view.zoom * k))
}
$('#valley').onclick = overview
$('#plus').onclick = () => zoom(1.25)
$('#minus').onclick = () => zoom(0.8)
$('#center').onclick = reset
function wheel(e) {
  e.preventDefault()
  const units = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1
  zoom(Math.exp(-e.deltaY * units * (e.ctrlKey ? 0.009 : 0.0018)))
}
canvas.onwheel = wheel
$('#labels').onwheel = wheel
canvas.oncontextmenu = (e) => e.preventDefault()
let drag = null
const touches = new Map()
const span = () => distance(...touches.values())
function hit(x, y) {
  return w.people
    .filter(resident)
    .map((a) => ({ ...screen(a.x, 1.25, a.z), a }))
    .map((p) => ({ ...p, d: Math.hypot(p.x - x, p.y - y) }))
    .sort((a, b) => a.d - b.d)
    .find((p) => p.d < innerHeight * 0.047 * view.zoom)?.a
}
canvas.onpointerdown = (e) => {
  if (e.pointerType === 'touch') touches.set(e.pointerId, { x: e.clientX, z: e.clientY })
  drag = { moved: touches.size > 1, x: e.clientX, y: e.clientY, button: e.button }
  canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove = (e) => {
  let x = e.clientX,
    y = e.clientY
  if (touches.has(e.pointerId)) {
    const old = touches.size === 2 ? span() : 0
    touches.set(e.pointerId, { x, z: y })
    if (touches.size > 1) {
      if (touches.size === 2 && old > 4 && span() > 4) zoom(span() / old)
      return
    }
  }
  if (!drag) {
    hover = hit(x, y)
    canvas.style.cursor = power ? 'crosshair' : hover ? 'pointer' : 'grab'
    return
  }
  let dx = x - drag.x,
    dy = y - drag.y
  if (!drag.moved && Math.hypot(dx, dy) < 4) return
  stop()
  manualUntil = performance.now() + 2600
  direct = false
  drag.moved = true
  drag.x = x
  drag.y = y
  if (drag.button === 2) {
    view.yaw -= dx * 0.007
    view.tilt = Math.min(1.38, Math.max(0.37, view.tilt + dy * 0.004))
  } else {
    let a = pick(x, y),
      b = pick(x - dx, y - dy)
    view.x = clampLand(view.x + b.x - a.x)
    view.z = clampLand(view.z + b.z - a.z)
  }
}
canvas.onpointerup = (e) => {
  touches.delete(e.pointerId)
  if (drag && !drag.moved && !drag.button)
    use(pick(e.clientX, e.clientY), hit(e.clientX, e.clientY))
  drag = null
}
canvas.onpointercancel = (e) => {
  touches.delete(e.pointerId)
  drag = null
}
window.onkeydown = (e) => {
  if (dialog.open) return
  if (playback) {
    if (e.key === 'Escape') endReplay()
    if (e.code === 'Space') {
      e.preventDefault()
      $('#playclip').click()
    }
    return
  }
  if (!e.metaKey && !e.ctrlKey && !e.altKey && !e.target.matches('input,textarea,select')) {
    if (e.key === '0') return overview()
    if (e.key === '-') return zoom(0.8)
    if (['+', '='].includes(e.key)) return zoom(1.25)
  }
  if (e.key.toLowerCase() === 'c') return atlas()
  if (e.key.toLowerCase() === 'g') return $('#radio').hidden ? showRadio('chat') : closeRadio()
  if (e.key === 'Escape' && !$('#radio').hidden) return closeRadio()
  if (e.key.toLowerCase() === 'r') reels()
  if (e.key.toLowerCase() === 'm') marketBook()
  if (e.key.toLowerCase() === 'b') district()
  if (e.key.toLowerCase() === 'h') waterfront()
  if (e.key.toLowerCase() === 'n') paper()
  if (e.key.toLowerCase() === 'u') watchPlace(w.frontier?.trip?.left != null ? 'boat' : 'dock')
  if (e.key.toLowerCase() === 'v') townHall()
  if (e.key === 'Escape') reset()
  if (e.code === 'Space') {
    e.preventDefault()
    setSpeed(speed ? 0 : 1)
  }
}
const day = (t) => 1 + Math.floor((t + 96) / 240)
const clock = (t) => {
  let m = Math.floor((t + 96) * 6) % 1440
  return (
    (Math.floor(m / 60) % 12 || 12) +
    ':' +
    String(m % 60).padStart(2, '0') +
    (m < 720 ? ' AM' : ' PM')
  )
}
let pendingSpeech = false
function showExchange(line) {
  const now = performance.now()
  const lines = dialogue(line)
  const timings = line.crowd
    ? lines.map((q) => Math.min(5300, 2800 + q.text.length * 26))
    : line.retort
      ? [3800, 3350, 3050]
      : line.reply
        ? [4300, 3800]
        : [5500]
  let at = now
  turns = lines
    .map((q, i) => {
      const turn = { q, at }
      at += timings[i]
      return turn
    })
    .slice(1)
  speechEnd = at
  nextSpeech = Math.max(now + 10500, at + 300)
  say(line.quote)
}
async function speak(line) {
  spoken = line
  const request = ai && Date.now() >= nextAI && scene(w, line)
  if (!request) {
    showExchange(line)
    return
  }
  pendingSpeech = true
  nextAI = Date.now() + 47000
  planDue = nextAI
  try {
    const { lines, info } = await fetch('/banter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(7000),
    }).then((r) => r.json())
    if (info) track(info)
    if (ai && localStorage.quiet !== 'yes' && attach(civic, line, request, lines)) {
      recordNewspaperClip(w, { event: line })
      film.persist()
    }
  } catch {
  } finally {
    pendingSpeech = false
  }
  if (
    playback ||
    dialog.open ||
    document.hidden ||
    localStorage.quiet === 'yes' ||
    w.t - line.t > 28
  )
    return
  showExchange(line)
}
function say(q) {
  speakerId = q.i
  const speaker = official(w, q.i)
  $('#speech').innerHTML =
    '<strong style="color:' +
    colors[speaker.i % 8] +
    '">' +
    speaker.name +
    (spoken?.generated && (q === spoken.quote || q === spoken.reply) ? ' · AI' : '') +
    (q.side != null ? ' · backs ' + cast(q.side) : '') +
    '</strong>“' +
    esc(q.text) +
    '”'
  $('#speech').onclick = () => (merchant(speaker.i) ? townHall() : inspect(speaker))
}
let turns = []
function highlights() {
  const rank = (e) => (e.score || 0) - (w.t - e.t) * 0.34
  return w.events
    .filter(
      (e, i, all) =>
        (e.t === 0 || e.score >= 5 || e.quote || e.msg.includes('“') || e.msg.includes('sky')) &&
        !all.slice(0, i).some((f) => f.msg === e.msg),
    )
    .sort((a, b) => rank(b) - rank(a))
}
const eventsPanel = $('#events'),
  latest = $('#latest')
let displayed = [],
  held = false,
  reading = false
const storyNodes = new WeakMap()
function resumeFeed() {
  held = reading = false
  eventsPanel.scrollTop = 0
  latest.hidden = true
  feed()
}
latest.onclick = resumeFeed
eventsPanel.onpointerenter = (e) => {
  if (e.pointerType === 'mouse') reading = true
}
eventsPanel.onpointerleave = () => {
  reading = false
  if (held && eventsPanel.scrollTop <= 1) resumeFeed()
}
eventsPanel.onscroll = () => {
  if (eventsPanel.scrollTop > 1) {
    held = true
    latest.hidden = false
  } else if (held) resumeFeed()
}
function feed() {
  let styles = {
    realm: ['castle', '#a7e6d3', '#165356'],
    plot: ['drama', '#dfccff', '#64349d'],
    town: ['flag', '#c7eeeb', '#236254'],
    gossip: ['ear', '#dfccff', '#7340ac'],
    race: ['megaphone', '#ffdfa1', '#9b5016'],
    vote: ['crown', '#ffdf83', '#945313'],
    franchise: ['store', '#ffcc99', '#743720'],
    swindle: ['ship', '#b1eee6', '#165356'],
    inquiry: ['scale', '#f5d6ea', '#6e244f'],
    recall: ['gavel', '#ffbca3', '#9e3618'],
    pact: ['handshake', '#aaebd1', '#1c7658'],
    betrayal: ['heart-crack', '#ffc5d6', '#c03255'],
    scandal: ['eye', '#efcaff', '#692892'],
    theft: ['venetian-mask', '#ffcc9d', '#a54c24'],
    heart: ['heart', '#ffc7d2', '#c33657'],
    home: ['house', '#cfeaa2', '#42783c'],
    chat: ['messages-square', '#d7c4ff', '#7754aa'],
    fire: ['flame', '#ffaf95', '#be332b'],
    rain: ['cloud-rain', '#b9e6fc', '#2974b9'],
    journey: ['compass', '#bdeede', '#1e6b5c'],
    habitat: ['sprout', '#d9f0b4', '#3d6b35'],
    business: ['store', '#ffe0a8', '#8a4d17'],
    newspaper: ['newspaper', '#f5e3b5', '#6b4315'],
  }
  // Stable sort preserves newest insertion first for events on the same tick.
  const list = [...w.events].sort((a, b) => b.t - a.t)
  if (held || (reading && displayed.length) || eventsPanel.scrollTop > 1) {
    held = true
    latest.hidden = false
    latest.textContent = list.some((e) => !storyNodes.has(e))
      ? '↑ New stories · Latest'
      : '↑ Back to latest'
    return
  }
  latest.textContent = '↑ Back to latest'
  const retained = new Set(list)
  for (const e of displayed) if (!retained.has(e)) storyNodes.get(e).remove()
  displayed = list
  let changed = false
  list.forEach((e, i) => {
    let button = storyNodes.get(e)
    if (!button) {
      changed = true
      button = document.createElement('button')
      storyNodes.set(e, button)
      let [svg, bg, c] = styles[e.type] || styles.town
      button.innerHTML =
        '<span class="badge" style="background:' +
        bg +
        ';color:' +
        c +
        '">' +
        icon(svg) +
        '</span><div>' +
        esc(e.msg) +
        '<small>Day ' +
        day(e.t) +
        ' · ' +
        clock(e.t) +
        (e.journey ? ' · Follow story' : '') +
        '</small></div>'
      button.onclick = () => {
        if (e.journey) {
          const a = traveler(w.realm, e.journey)
          if (a) return watchCaravan(a)
          const clip = film.list().find((c) => sameJourney(c.event.journey, e.journey))
          if (clip) return startReplay(clip)
        }
        if (e.province != null) return visitTown(e.province)
        if (e.place != null && w.frontier) return watchPlace(e.place)
        if (e.pier) return visitPier()
        if (e.manifest && w.harbor.barge?.id === e.manifest) return followFreight()
        if (e.harbor) return waterfront()
        if (e.type === 'plot' || e.type === 'inquiry') return townHall()
        if (e.site != null && w.sites[e.site]) {
          const s = w.sites[e.site]
          return visit(s.x, s.z + 1.2, 1.56)
        }
        if (e.platform || merchant(e.i) || merchant(e.other)) return townHall()
        if (e.thread) return showRadio('rumors', e.thread)
        let a = w.people[e.i]
        if (a) inspect(a)
        else chronicle()
      }
    }
    const at = eventsPanel.children[i]
    if (at !== button) eventsPanel.insertBefore(button, at || null)
  })
  if (changed) icons()
}
const works = Array.from({ length: 12 }, () => {
  const tag = document.createElement('div')
  tag.className = 'workTag'
  $('#labels').append(tag)
  return tag
})
const speakerTag = document.createElement('button')
speakerTag.className = 'tag merchantTag'
speakerTag.onclick = townHall
$('#labels').append(speakerTag)
function visitTown(i) {
  const p = provinces[i]
  visit(p.x, p.z, 1.62)
  view.tilt = 0.87
}
let caravan = null,
  featured = null
function sameJourney(a, b) {
  return !!a && !!b && a.actor === b.actor && a.start === b.start
}
function rideTitle(a) {
  const trip = a.trip
  const goal = provinces[trip.dest]?.name || themes[w.seed][0]
  const mission =
    trip.kind === 'found'
      ? 'Founding '
      : trip.kind === 'move'
        ? 'Moving to '
        : trip.kind === 'return'
          ? 'Returning to '
          : 'Delivering to '
  return a.name + ' · ' + mission + goal
}
function rideLabel(a) {
  const b = $('#journey')
  b.hidden = !a
  if (!a) return
  const p = screen(a.x, 2.9, a.z)
  const caption = rideTitle(a)
  if (b.textContent !== caption) b.textContent = caption
  b.style.left = Math.max(118, Math.min(innerWidth - 118, p.x)) + 'px'
  b.style.top = Math.max(92, Math.min(innerHeight - 120, p.y)) + 'px'
}
function frameRide(a) {
  following = null
  Object.assign(view, { x: a.x, z: a.z, zoom: 1.92, tilt: 0.78, yaw: 0 })
  featured = a.trip.story || null
}
function watchCaravan(a) {
  visit(a.x, a.z, 1.92)
  caravan = a.id
  frameRide(a)
}
function atlas(id) {
  const c = w.realm,
    t = c.towns[id],
    p = provinces[id],
    count = c.towns.filter((s) => s.founded !== null).length
  const traffic = c.folk.filter((a) => a.trip && (!t || a.home === id || a.trip.dest === id))
  const route = (a) => (a.trip.dest < 0 ? themes[w.seed][0] : provinces[a.trip.dest].name)
  const summary = (s) => {
    const q = provinces[s.id]
    return (
      '<button class="choice province" data-town="' +
      s.id +
      '" style="--flag:' +
      q.color +
      '"><strong>' +
      q.name +
      '</strong><small>' +
      (s.founded === null
        ? s.dispatched
          ? 'On the road'
          : 'Open land'
        : ranks[s.houses] +
          ' · ' +
          crew(c, s.id).length +
          ' here' +
          (s.ban > w.t ? ' · Embargo' : '')) +
      '</small></button>'
    )
  }
  const badge = (n, label) => '<div><strong>' + n + '</strong><small>' + label + '</small></div>'
  const stats = t
    ? t.stock.map((n, i) => badge(n, goods[i])).join('')
    : badge(count, 'towns') + badge(c.folk.length, 'settlers') + badge(c.shipments, 'deliveries')
  const details = t
    ? '<p>' +
      (t.founded === null
        ? t.dispatched
          ? 'Pioneers are travelling.'
          : 'Unclaimed land.'
        : 'Founded on day ' +
          day(t.founded) +
          ' · ' +
          crew(c, id).length +
          ' here · ' +
          beds(t) +
          ' beds') +
      '</p>' +
      '<div class="civStats">' +
      stats +
      '</div><p>' +
      esc(w.people[t.patron]?.name || 'Council') +
      ' · ' +
      policies[t.policy] +
      ' · ' +
      t.source +
      '</p>' +
      (t.houses === 5
        ? '<p>' +
          ['Windmill', 'Water tower', 'Watchtower'][p.rich] +
          ' · ' +
          goods[p.rich] +
          ' specialty</p>'
        : '') +
      (t.build ? '<p>Construction · ' + Math.floor(t.build.progress * 100) + '%</p>' : '') +
      (t.drought > w.t ? '<p>Drought · grain fields need emergency harvest</p>' : '') +
      (t.ban > w.t
        ? '<p>Border closed to ' +
          provinces[t.rival].name +
          ' · ' +
          Math.ceil(t.ban - w.t) +
          's</p>'
        : '') +
      '<button class="choice active" id="tourTown">Visit ' +
      p.name +
      '</button><button class="choice" id="allTowns">All settlements</button>'
    : '<div class="civStats">' +
      stats +
      '</div><p>' +
      c.births +
      ' born · ' +
      c.migrations +
      ' arrivals · ' +
      c.disputes +
      ' disputes</p><small>' +
      c.orders +
      ' direct AI orders · ' +
      (c.signals || 0) +
      ' inferred priorities</small>' +
      '<div class="civGrid">' +
      c.towns.map(summary).join('') +
      '</div><button class="choice active" id="seeValley">Whole valley</button>'
  modal(
    '<h2>' +
      (p ? p.name : 'Civilizations') +
      '</h2>' +
      details +
      (traffic.length
        ? '<h3>On the road</h3>' +
          traffic
            .slice(0, 6)
            .map(
              (a) =>
                '<button class="choice" data-trip="' +
                a.id +
                '">' +
                icon('footprints') +
                a.name +
                ' → ' +
                route(a) +
                (a.trip.cargo ? ' · ' + a.trip.cargo.n + ' ' + goods[a.trip.cargo.good] : '') +
                '</button>',
            )
            .join('')
        : '') +
      '<h3>Regional history</h3>' +
      c.log
        .filter((e) => !p || e.province === id)
        .slice(0, 10)
        .map(
          (e) =>
            '<p>' + esc(e.msg) + '<small>Day ' + day(e.t) + ' · ' + clock(e.t) + '</small></p>',
        )
        .join('') +
      (!c.log.length
        ? '<p>The first families are packing. Close this window to let time run.</p>'
        : ''),
  )
  for (const b of dialog.querySelectorAll('[data-town]')) b.onclick = () => atlas(+b.dataset.town)
  for (const b of dialog.querySelectorAll('[data-trip]'))
    b.onclick = () => watchCaravan(c.folk[+b.dataset.trip])
  if (t) {
    $('#tourTown').onclick = () => visitTown(id)
    $('#allTowns').onclick = () => atlas()
  } else $('#seeValley').onclick = overview
}
$('#atlas').onclick = () => atlas()
const flags = provinces.map((p) => {
  const b = document.createElement('button')
  b.className = 'tag realmTag'
  b.style.background = p.color
  b.onclick = () => atlas(p.id)
  $('#labels').append(b)
  return b
})
function markTowns(wide) {
  const used = []
  const panels = ['#feed', '#dock', 'aside', '#speech', '#time', '#town']
    .map((sel) => $(sel).getBoundingClientRect())
    .filter((r) => r.width)
  const clear = (x, y) =>
    !panels.some(
      (r) => x > r.left - 53 && x < r.right + 53 && y > r.top - 3 && y < r.bottom + 33,
    ) && !used.some((v) => Math.abs(v.x - x) < 104 && Math.abs(v.y - y) < 31)
  for (const p of provinces) {
    const b = flags[p.id],
      t = w.realm.towns[p.id]
    b.hidden = true
    if (!t.dispatched || power || (!wide && Math.hypot(view.x - p.x, view.z - p.z) > 9)) continue
    const q = screen(p.x, wide ? 0 : 5.3, p.z)
    if (q.y < 40 || q.y > innerHeight - 40 || q.x < 0 || q.x > innerWidth) continue
    const x = Math.min(innerWidth - 57, Math.max(57, q.x))
    const y = [0, -32, 32, -58, 58]
      .map((d) => q.y + d)
      .find((y) => y > 60 && y < innerHeight - 47 && clear(x, y))
    if (!y) continue
    used.push({ x, y })
    b.hidden = false
    const label = p.name + ' · ' + (t.founded === null ? '…' : crew(w.realm, p.id).length)
    if (b.textContent !== label) b.textContent = label
    b.style.left = x + 'px'
    b.style.top = y + 'px'
  }
  return used
}

const fieldTags = fields.map((f, i) => {
  const b = document.createElement('button')
  b.className = 'tag'
  b.style.background = '#306750'
  b.textContent = f.name
  b.onclick = () => fieldMenu(i)
  $('#labels').append(b)
  return b
})
function fieldMenu(i) {
  const f = fields[i]
  const enabled = w.trail === i
  modal(
    '<h2>' +
      esc(f.name) +
      '</h2><p>One fed forager can travel here for six food instead of two. Hungry villagers stay close to town. Only one trail can be open.</p><button class="choice" id="trail">' +
      (enabled ? 'Close this trail' : 'Open trail to ' + f.name) +
      '</button><button class="choice" id="lookField">Visit ' +
      f.name +
      '</button>',
  )
  $('#trail').onclick = () => {
    w.trail = enabled ? null : i
    save()
    visit(f.x, f.z, 1.45)
    note(enabled ? 'Trail closed' : f.name + ' trail open')
  }
  $('#lookField').onclick = () => visit(f.x, f.z, 1.45)
}
let tags = []
function labels() {
  while (tags.length < w.people.length) {
    let a = w.people[tags.length],
      b = document.createElement('button')
    b.className = 'tag'
    b.textContent = a.name
    b.style.background = colors[a.i % 8]
    b.onclick = () => use(a, a)
    $('#labels').append(b)
    tags.push(b)
  }
  const wide = view.zoom < 0.57
  const occupied = markTowns(wide)
  if (featured || caravan !== null) for (const b of flags) b.hidden = true
  fieldTags.forEach((b, i) => {
    const f = fields[i],
      p = screen(f.x, 3, f.z)
    b.hidden =
      !wide ||
      !!power ||
      occupied.some((q) => Math.abs(q.x - p.x) < 103 && Math.abs(q.y - p.y) < 34) ||
      p.y < 95 ||
      p.y > innerHeight - 80 ||
      p.x < 50 ||
      p.x > innerWidth - 50
    if (!b.hidden) {
      const panel = $('#feed').getBoundingClientRect()
      if (p.y >= panel.top && p.x < panel.right + 58) p.x = panel.right + 58
      b.style.left = p.x + 'px'
      b.style.top = p.y + 'px'
      const name = (w.trail === i ? '✓ ' : '') + f.name
      if (b.textContent !== name) b.textContent = name
    }
  })
  if (wide || featured || caravan !== null) {
    for (const b of [...tags, ...works, speakerTag]) b.hidden = true
    return
  }
  let spots = []
  const guest = civic.race?.guest || civic.office
  speakerTag.hidden = true
  if (guest && view.zoom > 1.25) {
    const p = screen(civic.race?.sibling ? 0.5 : civic.race?.guest ? 1.75 : 3.55, 3.06, 1)
    if (p.y > 114 && p.y < innerHeight - 92 && p.x > 94 && p.x < innerWidth - 94) {
      speakerTag.hidden = false
      speakerTag.textContent = civic.race?.sibling
        ? civic.race.sibling.name + ' vs ' + guest.name
        : (civic.race?.guest ? 'Candidate ' : 'Mayor ') + guest.name
      speakerTag.style.left = p.x + 'px'
      speakerTag.style.top = p.y + 'px'
      spots.push(p)
    }
  }
  w.sites.forEach((s, i) => {
    const tag = works[i]
    tag.hidden = !s.rebuild
    if (tag.hidden) return
    const p = screen(s.x, 1.9 + s.p * (i === 1 ? 6 : 3.6), s.z)
    tag.hidden =
      p.y < 105 ||
      p.y > innerHeight - 90 ||
      p.x < 68 ||
      p.x > innerWidth - 68 ||
      spots.some((q) => Math.abs(q.x - p.x) < 150 && Math.abs(q.y - p.y) < 44)
    if (tag.hidden) return
    tag.style.left = p.x + 'px'
    tag.style.top = p.y + 'px'
    tag.textContent = workStage(w, s)
    spots.push(p)
  })
  const workCount = spots.length
  const talking =
    performance.now() < speechEnd && localStorage.quiet !== 'yes' ? w.people[speakerId] : null
  for (let a of [...new Set([hover, following, talking, ...w.people])].filter(Boolean)) {
    let p = screen(a.x, civic.mayor === a.i ? 3.74 : a.i % 4 === 1 ? 3.12 : 2.64, a.z),
      b = tags[a.i]
    b.classList.toggle('speaking', talking === a)
    b.hidden =
      !resident(a) ||
      spots.length - workCount >= (view.zoom > 1.4 ? 2 : innerWidth < 820 ? 2 : 3) ||
      p.y < 100 ||
      p.y > innerHeight - 105 ||
      p.x < 38 ||
      p.x > innerWidth - 38 ||
      spots.some((q) => Math.abs(q.x - p.x) < 90 && Math.abs(q.y - p.y) < 74)
    if (!b.hidden) {
      spots.push(p)
      b.style.left = p.x + 'px'
      b.style.top = p.y + 'px'
    }
  }
}
let lastView = '',
  animateUntil = 0
let prev = performance.now(),
  lastUpdate = -Infinity
function frame(now) {
  if (switching) return
  let dt = Math.min(0.22, (now - prev) / 1000)
  prev = now
  if (playback) {
    if (!document.hidden) project(dt)
    requestAnimationFrame(frame)
    return
  }
  if (manualUntil && now > manualUntil) manualUntil = 0
  film.record()
  if (!dialog.open && !document.hidden && speed) {
    let step = dt * speed
    while (step > 0) {
      tick(w, Math.min(0.05, step))
      film.record()
      step -= 0.05
    }
  }
  if (tracking) {
    const h = w.rumors?.find((h) => h.id === tracking)
    if (!h || h.done === 'Faded' || h.exposed + 5 < w.t) reset()
    else following = w.people[h.carrier ?? h.caughtBy ?? h.target]
  }
  const frontFocus =
    w.frontier?.place != null &&
    w.t < w.frontier.focus &&
    (!(w.t < w.harbor.focus) || w.frontier.focus >= w.harbor.focus)
  const barge = w.harbor.barge
  const ride =
    caravan !== null ? w.realm.folk[caravan] : direct ? traveler(w.realm, w.realm.onAir) : null
  if (ride?.trip) {
    frameRide(ride)
    cut = w.t + 4
  } else if (featured || caravan !== null) {
    const end = w.realm.ending
    if (sameJourney(featured, end?.journey)) {
      note(end.msg)
      const p = provinces[end.province]
      Object.assign(view, { x: p.x, z: p.z, zoom: 1.55 })
    }
    featured = null
    caravan = null
  } else if (direct && w.realm.focus?.end > w.t) {
    const p = provinces[w.realm.focus.id]
    following = null
    Object.assign(view, { x: p.x, z: p.z, zoom: 1.52, tilt: 0.83, yaw: 0.15 })
    cut = w.t + 3
  } else if (direct && w.harbor.pier?.focus > w.t && !manualUntil) {
    const p = berth(w.seed)
    following = null
    Object.assign(view, { x: p.x, z: p.z, zoom: 2.65, tilt: 0.52, yaw: 0.34 })
    cut = w.t + 6
  } else if (
    barge &&
    (watchingBarge === barge.id || (direct && barge.focus > w.t && !manualUntil))
  ) {
    following = null
    Object.assign(view, position(barge, w.t, w.seed), { zoom: 2.23, tilt: 0.63, yaw: -0.65 })
    cut = w.t + 4
  } else if (direct && frontFocus) {
    following = null
    const pose = vista(w.frontier.place, w.seed, w.frontier, w.t)
    Object.assign(view, {
      x: pose.x,
      z: pose.z,
      zoom: pose.zoom,
      tilt: pose.tilt ?? 0.6,
      yaw: pose.yaw ?? 0.1,
    })
    cut = w.t
  } else if (direct && w.t < w.harbor.focus) {
    following = null
    Object.assign(view, { x: river(7, w.seed), z: 7, zoom: 1.53, tilt: 0.56 })
    cut = w.t
  } else if (direct && (w.boom.show || w.boom.flight)) {
    const point = w.boom.show ? w.sites.find((s) => s.kind === 'Big Top') : w.boom.flight
    following = null
    Object.assign(view, {
      x: point.x,
      z: point.z + (w.boom.show ? 2.2 : 0),
      zoom: w.boom.show ? 1.42 : 1.22,
      tilt: 0.64,
    })
    cut = w.t
  } else if (direct && w.t > cut && !manualUntil) {
    let e = highlights().find((e) => e.i != null && w.people[e.i] !== following)
    if (e && (merchant(e.i) || merchant(e.other)) && (civic.race?.guest || civic.office)) {
      following = null
      Object.assign(view, {
        x: civic.race?.sibling ? 0.5 : civic.race?.guest ? 1.75 : 3.55,
        z: 0,
        zoom: 1.86,
        tilt: 0.51,
        yaw: 0.04,
      })
    } else {
      following = w.people[e?.i ?? 0]
      view.zoom = 1.58
    }
    cut = w.t + 10
  }
  if (following) {
    view.x = following.x
    view.z = following.z
    view.tilt = 0.79
  }
  const viewKey = [
    innerWidth,
    innerHeight,
    view.x,
    view.z,
    view.zoom,
    view.yaw,
    view.tilt,
    following?.i,
  ].join()
  if (lastView !== viewKey || lastEvent !== w.events[0]) animateUntil = now + 1500
  lastView = viewKey
  if ((!dialog.open && speed) || now < animateUntil) draw(dt, following)
  labels()
  rideLabel(ride?.trip ? ride : null)
  if (lastEvent !== w.events[0]) {
    lastEvent = w.events[0]
    const recent = w.events.filter((e) => w.t - e.t <= 2.5)
    let line = recent.find((e) => e.quote)
    // A ballot defection shares its timestamp with the election result.
    // Use the vote's existing speech slot for the betrayal, never a second slot.
    if (
      ai &&
      localStorage.quiet !== 'yes' &&
      now >= nextSpeech &&
      Date.now() >= nextAI &&
      line?.beat === 'won' &&
      !line.reckoning &&
      !line.crowd
    ) {
      const betrayal = recent.find((e) => e.beat === 'ballot' && e.t === line.t)
      if (betrayal && !betrayal.quote) {
        betrayal.quote = {
          i: betrayal.other,
          text: 'You voted against me? I saved you a seat.',
        }
        delete line.quote
        delete line.reply
        line = betrayal
      }
    }
    if (line && spoken !== line && now >= nextSpeech && localStorage.quiet !== 'yes') {
      if (!pendingSpeech && !dialog.open && !document.hidden && !power) speak(line)
    }
    feed()
    if (lastEvent.score >= 7) tone(400)
  }
  // A political exchange on this frame can claim the slot before a batch.
  if (
    !dialog.open &&
    !document.hidden &&
    speed &&
    ai &&
    Date.now() >= nextAI &&
    dt > 0 &&
    Date.now() >= planDue
  )
    decide()
  while (turns.length && now >= turns[0].at) {
    const { q } = turns.shift()
    if (now < speechEnd) say(q)
  }
  $('#speech').hidden = now > speechEnd || !!power || !!dialog.open || localStorage.quiet === 'yes'
  if (now - lastUpdate > 300) {
    $('#council').classList.toggle('election', !!civic.race)
    $('#council').title = civic.race ? 'Polls open · Endorse a candidate' : 'Town hall'
    $('#reels').classList.toggle('ready', film.list().length > 0)
    if (w.newspaper) {
      let top = w.newspaper.stories[0]
      if (top && top.id !== lastPaperTop && w.t >= (w.newspaper.nextNotice || 0)) {
        w.newspaper.nextNotice = w.t + 45
        lastPaperTop = top.id
        note('River Gazette: ' + top.title, false)
      }
    }
    lastUpdate = now
    detail()
    updateRadio()
    const frontierLive = w.frontier?.trip
    $('#reels').classList.toggle(
      'cutReady',
      !!w.harbor.cuts?.length && w.harbor.seenCut !== w.harbor.cuts[0].id,
    )
    const special =
      barge?.phase === 4
        ? 'Stranded!'
        : barge?.phase === 2
          ? 'Bakery!'
          : barge?.phase === 1
            ? 'Swindle!'
            : barge?.phase === 0
              ? 'Barge!'
              : w.harbor.partyUntil > w.t
                ? 'Lanterns!'
                : w.harbor.raid
                  ? 'Duck raid!'
                  : w.harbor.arrived
                    ? 'Ship in!'
                    : frontierLive?.left != null
                      ? 'Expedition!'
                      : frontierLive
                        ? 'Setting sail'
                        : w.frontier?.sky != null && w.t - w.frontier.sky < 32
                          ? 'Sky whale!'
                          : w.boom.show
                            ? 'Pie Trials'
                            : w.boom.flight
                              ? 'Balloon'
                              : w.business?.venues?.some((v) => v.state === 'open')
                                ? 'Business open!'
                                : 'Town map'
    $('#district span').textContent = special
    $('#district').classList.toggle('happening', special !== 'Town map')
    const count = w.realm.towns.filter((t) => t.founded !== null).length
    $('#atlas span').textContent = count
      ? count + (count === 1 ? ' town · ' : ' towns · ') + w.realm.folk.length
      : 'Civilizations'
    $('#pop').textContent = w.people.filter(resident).length + w.realm.folk.length + ' people'
    $('#tension').textContent = Math.round(w.tension) + '% tension'
    $('#day').textContent = 'Day ' + day(w.t)
    $('#clock').textContent = clock(w.t)
  }
  requestAnimationFrame(frame)
}
setInterval(save, 3000)
window.addEventListener('pagehide', save)
if (location.pathname === '/lab') lab()
requestAnimationFrame(frame)

function poster(f, j, active) {
  return (
    '<section class="poster camp' +
    j +
    '"><small>' +
    (active ? 'VOTE ' : '') +
    cast(f.leader).toUpperCase() +
    '</small><strong>' +
    esc(f.name) +
    '</strong><p>“' +
    esc(f.pledge) +
    '”</p><small>Members · ' +
    f.members.map(cast).join(', ') +
    '</small></section>'
  )
}
function ledger(p) {
  const facts = p.originFacts,
    rows = p.payments || []
  if (!facts && !rows.length) return ''
  const earlier = p.paid - rows.reduce((sum, row) => sum + row.n, 0)
  return (
    '<details class="ledger"><summary>' +
    (facts ? 'From rumor to ballot' : 'Bread payments') +
    '</summary>' +
    (facts
      ? '<p>' +
        cast(facts.target) +
        ' had ' +
        facts.actual +
        (facts.actual === 1 ? ' loaf' : ' loaves') +
        '. ' +
        cast(facts.source) +
        ' claimed ' +
        facts.alleged +
        '.</p>' +
        '<strong>' +
        facts.alleged +
        ' − ' +
        facts.actual +
        ' = ' +
        (facts.alleged - facts.actual) +
        ' imaginary loaves</strong>' +
        '<p>' +
        facts.age +
        ' elections later, ' +
        facts.rivals.map(cast).join(' and ') +
        ' took opposite sides and launched rival campaigns.</p>'
      : '') +
    (p.goal
      ? '<small>From the public pantry</small>' +
        (earlier > 0 ? '<small>Earlier payments · ' + earlier + '</small>' : '') +
        rows
          .map(
            (row) =>
              '<div class="payment"><span>Day ' +
              day(row.t) +
              ' · ' +
              clock(row.t) +
              '</span><span>' +
              cast(row.to) +
              ' +' +
              row.n +
              '</span></div>',
          )
          .join('') +
        (p.paid ? '' : '<small>No payments made.</small>')
      : '<small>The debt was canceled. No bread was spent.</small>') +
    '</details>'
  )
}
function mandate(p) {
  if (!p) return ''
  return (
    '<section class="mandate"><small>' +
    esc(p.name) +
    ' · Winning pledge</small>' +
    esc(p.text) +
    (p.goal
      ? '<progress max="' +
        p.goal +
        '" value="' +
        p.paid +
        '"></progress><small>' +
        p.paid +
        ' / ' +
        p.goal +
        ' real loaves delivered' +
        (p.last != null ? ' · Last to ' + cast(p.last) : '') +
        '</small>' +
        (p.paid ? '<small>Paid by · ' + esc(sourceLine(w, p)) + '</small>' : '') +
        (p.verdict ? '<p>' + esc(p.verdict) + '</p>' : '')
      : '') +
    (p.hearing
      ? '<details><summary>Mayor on the spot</summary>' +
        p.hearing
          .map((q) => '<p><strong>' + cast(q.i) + '</strong> · ' + esc(q.text) + '</p>')
          .join('') +
        '</details>'
      : '') +
    ledger(p) +
    '</section>'
  )
}
function backroom(c) {
  const q = c.plot || c.mutiny,
    b = c.bloc || c.lastBloc
  if (!q && !b) return ''
  const report = q
    ? '<section class="mandate"><small>FreeLLMAPI · TERM ' +
      q.term +
      '</small><strong>' +
      (c.plot
        ? 'Coup in ' + Math.ceil(q.ends - w.t) + 's · ' + cast(q.rival) + ' vs. ' + cast(q.mayor)
        : esc(q.result)) +
      '</strong><p>At filing · ' +
      esc(q.reason) +
      '. ' +
      q.yes.length +
      ' signed for ' +
      cast(q.rival) +
      '. ' +
      (Math.floor((q.total || w.people.filter(resident).length) / 2) + 1) +
      ' needed.</p>' +
      '<small>Signatures · ' +
      q.yes.map(cast).join(', ') +
      '</small>' +
      (q.insider.length
        ? '<p>Turned on their own mayor · ' + q.insider.map(cast).join(', ') + '</p>'
        : '') +
      (q.dissolved ? '<p>' + esc(q.dissolved) + ' dissolved.</p>' : '') +
      (q.newLeader != null ? '<p>' + cast(q.newLeader) + ' took over the party.</p>' : '') +
      (q.switches || [])
        .map(
          (s) =>
            '<small>' +
            cast(s.i) +
            ' · ' +
            esc(s.from || 'Independent') +
            ' → ' +
            esc(s.to) +
            '</small>',
        )
        .join('') +
      '</section>'
    : ''
  const roll = b
    ? '<details><summary>FreeLLMAPI endorsements · Term ' +
      b.term +
      '</summary>' +
      Object.entries(b.picks)
        .map(([id, i]) => '<small>' + cast(id) + ' backs ' + cast(i) + '</small>')
        .join('') +
      b.switches
        .map(
          (s) =>
            '<p>' + cast(s.i) + ' · ' + esc(s.from || 'Independent') + ' → ' + esc(s.to) + '</p>',
        )
        .join('') +
      '<p>Endorsements influence the ballot. A majority can force a snap election.</p></details>'
    : ''
  return '<h3>The back room</h3>' + report + roll
}
function inquiryPanel(c) {
  const q = c.hearing,
    ready = files(c)
  const report = (x) => {
    const rows = evidence(w, x.file)
      .map(
        ([label, face]) =>
          '<div><small>' + esc(label) + '</small><strong>' + esc(face) + '</strong></div>',
      )
      .join('')
    const positions = Object.entries(x.stances)
      .map(([id, k]) => cast(id) + (k === 'W' ? ' called for censure' : ' defended the mayor'))
      .join(' · ')
    return (
      '<section class="caseFile"><small>TERM ' +
      x.file.term +
      ' · ' +
      esc(x.source) +
      '</small><h3>' +
      esc(publicName(w, x.file.winner)) +
      '</h3><p>Called by ' +
      esc(cast(x.caller)) +
      '</p>' +
      rows +
      (positions ? '<p>' + esc(positions) + '</p>' : '') +
      (x.closed
        ? '<p class="finding">' + esc(x.verdict) + ' ' + esc(x.sanction || '') + '</p>'
        : '<p>Hearing open · ' +
          Math.max(0, Math.ceil(x.ends - w.t)) +
          's left. Findings wait for polls and challenges to close.</p>') +
      '</section>'
    )
  }
  return (
    '<details class="inquiryDesk" ' +
    (q ? 'open' : '') +
    '><summary>Public inquiries · ' +
    (q ? 'In session' : (c.inquiries?.length || 0) + ' findings') +
    '</summary>' +
    (q
      ? report(q)
      : c.recess > w.t
        ? '<p>Recess · ' + Math.ceil(c.recess - w.t) + 's</p>'
        : ready
            .map(
              (h) =>
                '<button class="choice" data-inquire="' +
                h.term +
                '">Investigate term ' +
                h.term +
                ' · ' +
                esc(cast(h.winner)) +
                '</button>',
            )
            .join('') ||
          '<p>Waiting for a campaign payment, donor decision, pantry diversion or settled bread pledge.</p>') +
    (c.inquiries || []).map(report).join('') +
    '</details>'
  )
}
function campaignFinance(guest, favor) {
  if (!guest) return ''
  const result = favor
    ? favor.result
      ? favor.result === 'Granted'
        ? 'Supply pact signed · +1 scandal'
        : 'Sponsor refused · boycott'
      : favor.closed
        ? 'Left office before the decision'
        : 'Sponsor wants a supply pact · ' + Math.max(0, Math.ceil(favor.due - w.t)) + 's left'
    : ''
  return (
    '<section class="mandate moneyTrail"><small>' +
    (guest.returning ? 'RETURNING SIBLING' : 'MERCHANT HEIR') +
    (guest.nominations ? ' · ' + guest.nominations + ' AI endorsements' : '') +
    '</small><strong>' +
    esc(funding(guest)) +
    '</strong><p>' +
    esc(guest.pitch) +
    '</p>' +
    (result ? '<small>' + result + (favor.ai ? ' · AI decision' : '') + '</small>' : '') +
    '</section>'
  )
}
function townHall() {
  const c = civic,
    m = official(w, c.mayor),
    race = c.race
  const name = (i) => publicName(w, i)
  let results = c.history
    .map(
      ({
        winner,
        loser,
        ballots,
        term,
        law,
        tie,
        pledge,
        political,
        guest,
        sibling,
        favor,
        rumors = [],
      }) => {
        let n = ballots.filter((i) => i === winner).length
        return (
          '<details><summary>Term ' +
          term +
          ' · ' +
          name(winner) +
          ' ' +
          n +
          '–' +
          (ballots.filter(Number.isInteger).length - n) +
          ' ' +
          name(loser) +
          '</summary><p>' +
          laws[law] +
          (tie ? ' · Decided by coin toss' : '') +
          '</p>' +
          campaignFinance(guest, favor) +
          campaignFinance(sibling) +
          mandate(pledge) +
          (political?.length
            ? '<p>Factions and feuds changed these votes · ' +
              political.map(name).join(', ') +
              '</p>'
            : '') +
          rumors
            .map(
              (h) =>
                '<p>' +
                esc(h.msg) +
                '<small>Switched · ' +
                h.changed.map(name).join(', ') +
                '</small></p>',
            )
            .join('') +
          ballots
            .map((i, j) => (i == null ? '' : '<small>' + name(j) + ' → ' + name(i) + '</small>'))
            .join('') +
          '</details>'
        )
      },
    )
    .join('')
  modal(
    '<h2>Town hall</h2><div class="office">' +
      icon('crown') +
      '<div><strong>' +
      (m ? 'Mayor ' + m.name : 'No sitting mayor') +
      '</strong><small>' +
      c.treasury +
      ' public loaves · ' +
      (m ? laws[c.law] : 'Caretaker fund') +
      '</small></div></div>' +
      (m
        ? '<p>' +
          rules[c.law] +
          '</p><small>Scandal · ' +
          c.scandal +
          ' / 3' +
          (c.lastPayment != null ? ' · Last paid ' + name(c.lastPayment) : '') +
          '</small>'
        : '') +
      (m ? mandate(c.history[0]?.pledge) : '') +
      (c.office ? campaignFinance(c.history[0].guest, c.history[0].favor) : '') +
      (race?.guest || c.office
        ? '<button class="choice active" id="platformView">Watch the podium</button>'
        : '') +
      inquiryPanel(c) +
      backroom(c) +
      (race
        ? '<h3>Polls close in ' +
          Math.ceil(race.ends - w.t) +
          's</h3><p>Endorse one candidate to sway undecided voters. Close this panel to resume the clock.</p>' +
          (race.sibling ? '<h3>Sibling showdown</h3>' + campaignFinance(race.sibling) : '') +
          campaignFinance(race.guest) +
          race.ids
            .map(
              (i, j) =>
                (race.ticket ? poster(race.ticket[j], j, true) : '') +
                '<button class="choice endorsement ' +
                (race.endorse === i ? 'active' : '') +
                '" data-endorse="' +
                i +
                '" ' +
                (race.endorse != null ? 'disabled' : '') +
                '>' +
                name(i) +
                ' · ' +
                laws[race.laws[j]] +
                (race.endorse === i ? ' ✓' : '') +
                '</button><small>' +
                rules[race.laws[j]] +
                '</small>',
            )
            .join('')
        : '<button class="choice active" id="snap">' +
          icon('vote') +
          'Call election now</button><small>Next campaign in ' +
          Math.ceil(c.due - w.t) +
          's of village time</small>') +
      (!race && prospects(w).length
        ? '<details><summary>Merchant hopefuls · campaign funds</summary>' +
          prospects(w)
            .map((p) => '<p>' + esc(funding({ ...p, returning: p.port >= 0 })) + '</p>')
            .join('') +
          '</details>'
        : '') +
      (m && c.scandal ? '<button id="audit" class="choice">Force recall vote</button>' : '') +
      (c.factions && !race?.ticket
        ? '<h3>' +
          (c.ticket.pending ? 'Running next' : 'Village factions') +
          '</h3>' +
          c.factions.map((f, j) => poster(f, j, false)).join('')
        : '') +
      (c.feuds?.length
        ? '<h3>Personal feuds</h3>' +
          c.feuds
            .map(
              (f) =>
                '<div class="rivalry">' +
                f.pair.map(name).join(' vs. ') +
                ' · ' +
                ['', 'Sore', 'Bitter', 'Furious'][f.heat] +
                '<small>' +
                esc(f.reason) +
                '</small></div>',
            )
            .join('') +
          '<small>A bread gift cools a feud. Theft makes it worse.</small>'
        : '') +
      '<h3>Covered market</h3>' +
      (w.sites[7]
        ? '<p>' +
          (w.sites[7].p === 1 && !w.sites[7].fire ? 'Open' : 'Closed') +
          ' · ' +
          w.sites[7].stock +
          ' loaves in stock · ' +
          w.sites[7].served +
          ' served</p><button class="choice" data-job="7">Visit market</button>'
        : '<p>Build a market for hungry villagers. Three public loaves fill the first stall. Neighbors donate surplus at tax time.</p><button class="choice" id="market" ' +
          (c.treasury < 3 ? 'disabled' : '') +
          '>Commission market · 3 loaves</button>') +
      (w.sites.some((s) => s.rebuild)
        ? '<h3>Reconstruction</h3>' +
          w.sites
            .filter((s) => s.rebuild)
            .map(
              (s) =>
                '<div class="mandate">' +
                cast(s.owner) +
                '’s ' +
                s.kind +
                ' · ' +
                workStage(w, s) +
                '<progress max="1" value="' +
                s.p +
                '"></progress><small>' +
                s.rebuild.loads +
                '/' +
                s.rebuild.need +
                ' loads · ' +
                (s.rebuild.crew.map(cast).join(', ') || 'Awaiting crew') +
                '</small><button class="choice" data-job="' +
                s.owner +
                '">Watch crew</button></div>',
            )
            .join('')
        : '') +
      '<h3>Bread pacts</h3>' +
      (c.allies
        .map(([a, b]) => '<div class="duo">' + name(a) + icon('handshake') + name(b) + '</div>')
        .join('') || '<p>Gifts can turn strangers into allies.</p>') +
      '<h3>Election results</h3>' +
      (results || '<p>No ballots counted yet.</p>') +
      '<button class="choice" id="townPaper">' +
      icon('newspaper') +
      'Read the River Gazette</button><button class="choice" id="nudge">' +
      icon('zap') +
      'Nudge the village</button><h3>Behind the vote</h3><p>Voters weigh trust, public service, hunger and alliances. Faction members favor each other and penalize personal rivals. Every 22 seconds the mayor collects a loaf from each household with four or more, up to a fund of 12. Three scandal points trigger a recall.</p>' +
      c.records
        .slice(0, 5)
        .map((e) => '<p>' + esc(e.msg) + quote(e) + '</p>')
        .join(''),
  )
  for (const b of document.querySelectorAll('[data-job]'))
    b.onclick = () => {
      const s = w.sites[+b.dataset.job]
      dialog.close()
      reset()
      Object.assign(view, { x: s.x, z: s.z, zoom: 1.9, tilt: 0.69 })
    }
  for (const btn of document.querySelectorAll('[data-inquire]'))
    btn.onclick = () => {
      if (openInquiry(w, +btn.dataset.inquire)) {
        save()
        townHall()
      }
    }
  if ($('#platformView'))
    $('#platformView').onclick = () => {
      visit(race?.sibling ? 0.5 : race?.guest ? 1.75 : 3.55, 0, 2.14)
      view.tilt = race?.sibling ? 0.86 : 0.65
      view.yaw = race?.sibling ? 0.59 : 0.23
    }
  if ($('#townPaper')) $('#townPaper').onclick = paper
  wireNudge()
  if ($('#market'))
    $('#market').onclick = () => {
      commissionMarket(w)
      save()
      townHall()
    }
  if ($('#snap'))
    $('#snap').onclick = () => {
      campaign(w)
      townHall()
    }
  if ($('#audit'))
    $('#audit').onclick = () => {
      audit(w)
      townHall()
    }
  document.querySelectorAll('[data-endorse]').forEach(
    (b) =>
      (b.onclick = () => {
        race.endorse = +b.dataset.endorse
        dialog.close()
        note('You endorsed ' + name(race.endorse) + '.')
      }),
  )
}
$('#council').onclick = townHall
$('#reels').onclick = reels
function visit(x, z, zoom = 1.8) {
  dialog.close()
  closeRadio()
  reset()
  Object.assign(view, { x, z, zoom, tilt: 0.71 })
}
function waterfront() {
  visit(river(7, w.seed), 7, 1.38)
  Object.assign(view, { tilt: 0.65, yaw: 0.12 })
}
function marketRow() {
  visit(-5.6, 12.75, 1.26)
  Object.assign(view, { tilt: 0.51, yaw: 0.02 })
}
function visitPort(j) {
  const p = ports[j]
  if (!p) return
  visit(river(p.z, w.seed) + 3.65, p.z, 1.48)
  Object.assign(view, { tilt: 0.89, yaw: -0.88 })
}
function watchPlace(place) {
  if (!w.frontier) return
  if (place === 'shops') return marketRow()
  if (typeof place === 'number' && ports[place]) return visitPort(place)
  const pose = vista(place, w.seed, w.frontier, w.t)
  visit(pose.x, pose.z, pose.zoom)
  Object.assign(view, {
    tilt: pose.tilt ?? 0.62,
    yaw: pose.yaw ?? 0.1,
  })
}
function freightPanel() {
  const h = w.harbor,
    b = h.barge
  if (!b && !h.invoice)
    return '<p>After Lantern Bridge opens, order a duck parade to launch the bread barge.</p>'
  const bill = h.invoice ? '<p>' + esc(invoice(w, h.invoice)) + '</p>' : ''
  const watch = b ? '<button class="choice active" id="followFreight">Watch the barge</button>' : ''
  const choice =
    b && b.phase < 2 && b.choice == null
      ? [
          'Tow both loaves home',
          b.phase ? 'Buy the evidence · 1 coin' : 'Divert to the bakery',
          ...(!b.waited ? ['Stall for 20 seconds'] : []),
        ]
          .map((s, i) => '<button class="choice" data-barge="' + i + '">' + s + '</button>')
          .join('')
      : ''
  const status = b
    ? '<strong>#' +
      b.id +
      ' · ' +
      [
        'Inbound',
        'Rescue underway',
        'The Floating Loaf',
        'Tow home',
        'Stranded · waiting for the next dockhand',
      ][b.phase] +
      '</strong><p>' +
      esc(cast(b.captain)) +
      ' captains · ' +
      esc(cast(b.rescue)) +
      ' rescues<br>' +
      b.stock +
      ' aboard · ' +
      b.sold +
      ' sold · ' +
      b.delivered +
      ' returned<br>' +
      esc(b.source) +
      (b.phase === 4 ? '' : ' · ' + Math.max(0, Math.ceil(b.due - w.t)) + 's to next stop') +
      '</p>'
    : ''
  return (
    '<section class="mandate" id="manifest"><small>THE GREAT RIVER SWINDLE</small>' +
    status +
    watch +
    choice +
    bill +
    (h.cuts?.length ? '<button class="choice" id="seeCuts">Watch the social cut</button>' : '') +
    '</section>'
  )
}
function followFreight() {
  const b = w.harbor.barge
  if (!b) return waterfront()
  const pose = position(b, w.t, w.seed)
  visit(pose.x, pose.z, 2.23)
  watchingBarge = b.id
  Object.assign(view, { tilt: 0.63, yaw: -0.65 })
}
function portrait(cut) {
  modal(
    '<h2>' +
      (cut.branch ? 'The Floating Franchise' : 'The River Swindle') +
      '</h2><canvas id="printFilm" width="720" height="1280"></canvas><p id="printStatus">Rendering 12 seconds locally…</p><a id="saveFilm" class="choice active" hidden>Download vertical video</a>',
  )
  preview(cut, w.people, canvas, draw, dialog, () => {
    animateUntil = performance.now() + 1800
  })
}
function riverPanel() {
  const h = w.harbor
  return (
    '<section class="mandate"><small>RIVER TRADE · ' +
    h.voyages +
    ' VOYAGES</small><strong>' +
    (h.raid
      ? 'Admiral Quacks has ' + h.stolen + ' loaves!'
      : routes[h.route] + (h.arrived ? ' · Unloading' : ' · Inbound')) +
    '</strong><p>' +
    h.stock[0] +
    ' seed crates · ' +
    h.stock[1] +
    ' fair kits · ' +
    h.stock[2] +
    ' broods · ' +
    h.rescues +
    ' rescues</p>' +
    '<small>' +
    (h.bridge
      ? 'Lantern Bridge open · ' + (h.dances || 0) + ' dances · Busy roads move faster'
      : 'Import all three cargoes to build Lantern Bridge.') +
    '</small>' +
    '<button id="wharf"  class="choice active">' +
    icon('ship') +
    'Visit the riverfront</button><details><summary>Choose the next cargo</summary>' +
    routes
      .map(
        (route, j) =>
          '<button class="choice ' +
          (h.next === j ? 'active' : '') +
          '" data-route="' +
          j +
          '">' +
          route +
          (h.next === j ? ' ✓' : '') +
          '</button><small>' +
          [
            'Moonfruit trees feed the hungry',
            'A Ferris wheel calms the town',
            'Duck parades earn public bread',
          ][j] +
          '</small>',
      )
      .join('') +
    '<p>Leave it to the crew for the least imported cargo.</p></details>' +
    (h.history.length
      ? '<details><summary>Captain’s log</summary>' +
        h.history.map((e) => '<p>' + clock(e.t) + ' · ' + esc(e.msg) + '</p>').join('') +
        '</details>'
      : '') +
    '</section>'
  )
}
function habitatPanel() {
  const h = w.habitat
  if (!h) return ''
  const full = h.gardens.filter((g) => g.stage === 3).length
  const ducks = h.ducks.filter((d) => !d.away).length
  return (
    '<section class="mandate"><small>LIVING HABITATS · ' +
    h.gardens.length +
    ' GARDENS</small><strong>' +
    (h.gardens.length
      ? full +
        ' full of glowing moonfruit · ' +
        ducks +
        ' duck' +
        (ducks === 1 ? '' : 's') +
        ' about'
      : 'Surplus moonfruit will seed the first garden.') +
    '</strong><p>' +
    h.nests.length +
    ' nest' +
    (h.nests.length === 1 ? '' : 's') +
    ' · ' +
    h.ducks.filter((d) => d.away).length +
    ' migrated · ' +
    (h.harvested || 0) +
    ' garden harvests · ' +
    (h.footprints || []).length +
    ' footprints kept</p>' +
    '<button class="choice active" id="visitGardens">' +
    icon('sprout') +
    'Visit the gardens</button></section>'
  )
}
function visitGardens() {
  const g =
    w.habitat?.gardens.find((g) => g.stage === 3) || w.habitat?.gardens[0] || w.habitat?.nests[0]
  if (!g) return note('No garden has sprouted yet. Bring home moonfruit first.', true)
  visit(g.x, g.z, 2.25)
  Object.assign(view, { tilt: 1.02, yaw: 0.03 })
}
function settlementPanel() {
  const b = biomeFor(w)
  return (
    '<section class="mandate"><small>SETTLEMENT · ' +
    esc(b.label.toUpperCase()) +
    '</small><strong>Terrain, skyline and building trim follow this style. Seeds keep their original look.</strong>' +
    '<div class="biomeRow">' +
    biomes
      .map(
        (v, i) =>
          '<button class="choice ' +
          (v.key === b.key ? 'active' : '') +
          '" data-biome-pick="' +
          i +
          '">' +
          esc(v.label) +
          '</button>',
      )
      .join('') +
    '</div></section>'
  )
}
function generationsPanel() {
  const g = w.generation
  if (!g) return ''
  const living = w.people.filter((p) => !p.retired && !p.archived)
  const apprentices = g.apprentices || []
  return (
    '<section class="mandate"><small>GENERATIONS · ' +
    living.length +
    ' LIVING · ' +
    g.museum.length +
    ' MUSEUM</small><strong>' +
    (g.inherited
      ? g.inherited + ' tools inherited · ' + apprentices.length + ' apprenticeships'
      : 'Elders teach apprentices; tools pass on and the museum keeps the rest.') +
    '</strong>' +
    apprentices
      .slice(0, 4)
      .map((a) => {
        const mentor = w.people[a.mentor],
          learner = w.people[a.learner]
        return (
          '<div class="portRow"><strong>' +
          esc(mentor?.name || '?') +
          ' → ' +
          esc(learner?.name || '?') +
          '<small>apprentice · ' +
          esc(mentor?.tool || 'tool') +
          '</small></strong></div>'
        )
      })
      .join('') +
    g.museum
      .slice(0, 3)
      .map(
        (m) =>
          '<div class="portRow"><strong>' +
          esc(m.name) +
          '’s ' +
          esc(m.text) +
          '<small>museum exhibit</small></strong></div>',
      )
      .join('') +
    '<button class="choice active" id="visitMuseum">' +
    icon('book-open') +
    'Visit the town museum</button></section>'
  )
}
function visitMuseum() {
  visit(-6.2, 1.9, 1.9)
  Object.assign(view, { tilt: 0.78, yaw: -0.12 })
}
function pierPanel() {
  const f = w.harbor.pier
  if (!f)
    return '<p>Two sales at the Floating Loaf can fund a permanent franchise. A captain needs two coins to sign the lease.</p>'
  const state = shift(w)
  const name = (i) => esc(w.people[i]?.name ?? 'Vacant')
  const buttons =
    f.phase === 0
      ? state
          .slice(10)
          .map((id, j) =>
            id < 0
              ? ''
              : (j === 3 ? 'Hire ' : 'Poach ') + name(id) + (j === 3 ? '' : ' · ' + ports[j].brand),
          )
      : f.phase === 2
        ? ['Pay the baker', 'Withhold pay']
        : f.phase === 3
          ? ['Walk out', 'Settle for back pay']
          : f.phase === 4
            ? ['Appoint an outsider', 'Appoint the owner']
            : f.phase === 5
              ? f.inspector === f.owner
                ? ['Recuse', 'Give myself five stars']
                : ['Inspect the books']
              : []
  const a = f.audit
  return `<article id="pierCard">
 <small>THE FLOATING FRANCHISE · SHIFT ${f.serial}</small>
 <div class="tradeTitle"><b>Loaf &amp; Co.</b><span class="status${f.strike ? 2 : 0}">${f.strike ? 'On strike' : stages[f.phase]}</span></div>
 <p>${name(f.owner)} owns the lease · ${name(f.worker)} on shift</p>
 <strong>${f.till} in till · ${f.sales} sold · ${f.wages} wages paid</strong>
 <p>${f.owed ? 'One coin owed. ' : ''}${f.strike ? 'Counter closed. ' : ''}${f.premium ? 'Five-star price · 4 coins' : 'Sandwich · 3 coins'} · ${f.strikes} walkouts</p>
 <button id="watchPier">Visit the floating bakery ↗</button>
 ${state.length ? `<p>Decision by ${name(state[2])} · ${Math.max(0, Math.ceil(f.due - w.t))}s</p>` + buttons.map((s, i) => (s ? `<button data-pier="${i}">${s}</button>` : '')).join(' ') : ''}
 ${a ? `<p>Shift ${a.serial} · ${name(a.appointed)} appointed ${name(a.nominee ?? a.inspector)}. ${a.nominee != null && a.nominee !== a.inspector ? 'Owner recused.' : ''} ${a.revoked ? 'Rating revoked.' : a.self ? 'The owner awarded five stars.' : 'Independent review.'} ${a.overdue ? 'Back pay recovered.' : ''}</p>` : ''}
 ${f.premium ? '<button id="revoke">Challenge the self-rating</button>' : ''}
 <details><summary>Pier ledger · ${f.stamps} self-ratings</summary>${f.log.map((x) => `<p><b>#${x.shift} · ${esc(x.source)}</b> ${esc(x.msg)}</p>`).join('')}</details></article>`
}
function visitPier() {
  const p = berth(w.seed)
  visit(p.x, p.z, 2.65)
  Object.assign(view, { tilt: 0.52, yaw: 0.34 })
}
function wirePier() {
  if (!$('#watchPier')) return
  $('#watchPier').onclick = visitPier
  const s = shift(w)
  for (const button of document.querySelectorAll('[data-pier]')) {
    button.onclick = () => {
      if (pierDecision(w, s, s[2], +button.dataset.pier)) {
        save()
        marketBook()
      } else {
        button.disabled = true
        button.textContent = 'Unavailable · Crew or offer changed'
      }
    }
  }
  if ($('#revoke'))
    $('#revoke').onclick = () => {
      challengeRating(w)
      save()
      marketBook()
    }
}
function marketBook() {
  const c = w.commerce
  const cases = c.routes
    .slice()
    .sort((a, b) => Number(b.phase === 2) - Number(a.phase === 2) || a.r - b.r)
  modal(`<h2>Market Row</h2><div class="charterBook">
 <div class="tradeHead"><small>RIVER EXCHANGE · ${c.orders} AI ORDERS</small>
 <strong>${c.strikes} walkouts · ${cases.length} houses</strong>
 <button id="toLine">Watch the counters ↗</button></div>
 ${pierPanel()}
 ${cases.length ? '' : '<p>The first returning expedition will found a trading house. Watch for a striped awning by the river.</p>'}
 ${cases
   .map((h) => {
     const s = w.frontier.shops.find((s) => s.route === h.r)
     const port = ports[h.r]
     const due = Math.max(0, Math.ceil(h.due - w.t))
     return `<article style="--ink:${port.color}">
 <div class="tradeTitle"><b>${port.brand}</b><span class="status${h.phase}">${stage[h.phase]}</span></div>
 <p>${esc(w.people[s.owner].name)} manages · ${esc(w.people[h.worker]?.name || 'Vacancy')} on shift</p>
 <strong>${s.stock} in stock · ${s.sold} sold · ${h.wages} paid</strong>
 <p>${[h.empty + ' empty checks this contract', 'Pay talks · ' + due + 's left', h.held + ' goods held · ' + due + 's left', 'First coin to labor · ' + due + 's left', 'One-coin prices · ' + due + 's left'][h.phase]}</p>
 <details><summary>House ${houses[h.r]} · ${esc(h.head)}</summary>
 <p>${h.bank} family coins · ${h.grudge} inherited disputes</p>
 <p>Next heir in ${Math.max(0, Math.ceil(h.succession - w.t))}s · ${['Undecided', 'Union steward', 'Upstream trader'][h.choice + 1]}</p>
 <small>${heirName(h.r, h.gen + 1)} · steward</small>
 <small>${heirName(h.r, h.gen + 1, 1)} · trader</small>
 ${h.exile ? '<p>' + esc(h.exile.name) + ' took ' + h.exile.stake + ' coins to ' + ports[h.exile.port].name + '.</p>' : ''}
 ${h.line.map((x) => '<small>' + esc(x.name) + ' left ' + x.bank + ' coins and ' + x.grudge + ' grudges</small>').join('')}</details>
 <button data-rival="${h.r}">${port.name} ↗ · ${policy[h.policy]}</button>
 <p>${leaders[h.r]}${c.champion === h.r ? ' · River contract holder' : ''}</p><p>${h.pop} people · ${h.supply} goods · ${h.wealth} coins · ties ${h.relation > 0 ? '+' : ''}${h.relation}</p>
 <small>${h.exports} exported${h.partner != null ? ' · Last rival buyer ' + ports[h.partner].name : ''}</small>
 </article>`
   })
   .join('')}
 ${c.log.length ? '<h3>Signed &amp; sealed</h3>' : ''}
 ${c.log
   .slice(0, 7)
   .map(
     (e) =>
       '<p><b>' +
       (e.ai ? 'AI · ' : '') +
       Math.floor(w.t - e.t) +
       's ago</b> ' +
       esc(e.msg) +
       '</p>',
   )
   .join('')}</div>`)
  wirePier()
  $('#toLine').onclick = marketRow
  for (const el of document.querySelectorAll('[data-rival]'))
    el.onclick = () => visitPort(+el.dataset.rival)
}
function businessPanel() {
  const b = w.business
  if (!b) return ''
  const open = b.venues.filter((v) => v.state === 'open')
  const income = b.venues.reduce((n, v) => n + v.till, 0)
  return (
    '<section class="mandate"><small>RIVAL BUSINESSES · ' +
    b.venues.length +
    ' VENUES</small><strong>' +
    (open.length
      ? open.length + ' open · ' + income + ' coins in tills · ' + b.earned + ' earned'
      : 'Crews with four coins can open a bakery barge, repair shop or moonfruit café.') +
    '</strong>' +
    b.venues
      .map(
        (v) =>
          '<div class="portRow shopRow"><strong>' +
          esc(v.kind) +
          ' · ' +
          cast(v.owner) +
          '<small>' +
          (v.state === 'open' ? 'open' : 'closed') +
          ' · level ' +
          v.level +
          ' · ' +
          v.price +
          ' coins · ' +
          v.stock +
          ' in stock · ' +
          v.sold +
          ' sold</small></strong><small>Crew ' +
          v.crew.map(cast).join(' + ') +
          (v.till ? ' · ' + v.till + ' coins in till' : '') +
          '</small></div>',
      )
      .join('') +
    '<button class="choice active" id="visitBusiness">' +
    icon('store') +
    'Visit the businesses</button></section>'
  )
}
function visitBusiness() {
  const v = w.business?.venues.find((x) => x.state === 'open') || w.business?.venues[0]
  if (!v) return note('No rival business has opened yet.', true)
  visit(v.x, v.z + 1.6, 1.72)
  Object.assign(view, { tilt: 0.68, yaw: 0.08 })
}
function frontierPanel() {
  const f = w.frontier
  if (!f) return ''
  const q = f.trip,
    name = (i) => w.people[i]?.name || cast(i),
    shops = f.shops || []
  const tripLine = q
    ? q.left != null
      ? name(q.crew[0]) +
        ' & ' +
        name(q.crew[1]) +
        ' at ' +
        ports[q.route].name +
        ' · back in ' +
        Math.max(0, Math.ceil(q.back - w.t)) +
        's'
      : name(q.crew[0]) + ' & ' + name(q.crew[1]) + ' boarding for ' + ports[q.route].name
    : w.t < f.due
      ? 'Next crew leaves in ' + Math.max(0, Math.ceil(f.due - w.t)) + 's'
      : 'Waiting for a free crew'
  return (
    '<section class="mandate"><small>UPSTREAM · ' +
    f.returns +
    ' VOYAGES BACK' +
    (f.aiReturns ? ' · ' + f.aiReturns + ' MODEL ORDERS' : '') +
    '</small><strong>' +
    esc(tripLine) +
    '</strong><p>Pairs discover routes, bring goods home and open shops on Market Row. Prices and stock drive who buys from whom.</p>' +
    (q
      ? '<button class="choice active" id="followBoat">' +
        icon('ship') +
        'Follow the expedition</button>'
      : '') +
    ports
      .map(
        (p, j) =>
          '<button class="choice portRow" data-port="' +
          j +
          '"><strong>' +
          p.name +
          '<small>' +
          (f.visits[j] ? 'visited ' + f.visits[j] + '× · ' + p.goods : 'uncharted · ' + p.goods) +
          '</small></strong><small>' +
          p.brand +
          ' · ' +
          p.effect +
          '</small></button>',
      )
      .join('') +
    '<h3>Market Row</h3>' +
    (shops.length
      ? shops
          .map(
            (s) =>
              '<div class="portRow shopRow"><strong>' +
              esc(ports[s.route].brand) +
              ' · ' +
              cast(s.owner) +
              '<small>' +
              s.price +
              ' coins · ' +
              s.stock +
              ' ' +
              ports[s.route].goods +
              '</small></strong><small>Level ' +
              s.level +
              ' · ' +
              s.sold +
              ' sold' +
              (s.ai ? ' · model price' : '') +
              '</small></div>',
          )
          .join('')
      : '<p>No shops yet. A crew returning with discoveries opens the first stall.</p>') +
    '<button class="choice" id="marketRow">' +
    icon('store') +
    'Visit Market Row</button>' +
    (f.log?.length
      ? '<details><summary>Expedition log</summary>' +
        f.log.map((e) => '<p>' + clock(e.t) + ' · ' + esc(e.msg) + '</p>').join('') +
        '</details>'
      : '') +
    '</section>'
  )
}
function district() {
  const b = w.boom
  const choices = ballot(w)
  const land = w.sites.slice(7)
  const flight = b.flight
  const tent = land.find((s) => s.kind === 'Big Top')
  const head = b.show
    ? 'Pie Trials · ' + b.show.pair.map(cast).join(' vs. ')
    : flight && !flight.landed
      ? 'Incoming · ' + (flight.project?.kind || 'New neighbor')
      : w.people.filter(resident).length +
        ' residents · ' +
        w.sites.filter((s) => s.p === 1 && !s.fire).length +
        ' open buildings'
  const spots = [marketPlot, ...landmarks]
  const timers = b.next - w.t
  const detail = (s) =>
    s.rebuild
      ? workStage(w, s)
      : s.fire
        ? 'Burning'
        : s.kind === 'Glasshouse'
          ? b.harvest + ' loaves grown'
          : s.kind === 'Market'
            ? s.stock + ' in stock'
            : s.kind === 'Skyport'
              ? b.visitors + ' extra arrivals'
              : s.kind === 'Clocktower'
                ? 'Crews +50%'
                : b.show
                  ? 'On stage'
                  : 'Ready'
  modal(
    '<h2>' +
      themes[w.seed][0] +
      ' grows</h2><section class="almanac"><small>' +
      head +
      '</small><div class="atlas">' +
      '<svg viewBox="0 0 330 186" preserveAspectRatio="none"><path d="M215 -5 Q280 45 237 90 T252 200" stroke="#74cee1" stroke-width="26" fill="none"/><path d="M84 36 L62 140 L176 151 L138 105 L278 105 L274 134" stroke="#e5bd7b" stroke-width="9" fill="none" stroke-linejoin="round"/><path d="M218 105H259" stroke="#a86841" stroke-width="12" /></svg>' +
      spots
        .map((l, j) => {
          const s = land.find((v) => v.kind === l.kind)
          const [x, y] = [
            [39, 48],
            [17, 72],
            [54, 76],
            [21, 19],
            [82, 64],
          ][j]
          return (
            '<button class="pin ' +
            (!s ? 'future' : s.rebuild ? 'building' : '') +
            '" data-place="' +
            j +
            '" style="left:' +
            x +
            '%;top:' +
            y +
            '%">' +
            icon(l.icon || 'store') +
            '<span>' +
            l.kind +
            '</span></button>'
          )
        })
        .join('') +
      '</div><small>Tap a location to visit · Dotted plots are proposals</small></section>' +
      (b.show
        ? '<button class="choice active" id="watchTrial">Watch the Pie Trials</button>'
        : '') +
      (flight ? '<button class="choice active" id="watchFlight">Follow the balloon</button>' : '') +
      '<button class="choice active" id="openBook">Market Row · Franchise, strikes &amp; rivals (M)</button>' +
      freightPanel() +
      settlementPanel() +
      generationsPanel() +
      habitatPanel() +
      businessPanel() +
      riverPanel() +
      frontierPanel() +
      (choices.length
        ? '<h3>What goes up next?</h3><p>' +
          (!w.sites[7]
            ? 'The market comes first. '
            : timers > 0
              ? 'Next review in ' + Math.ceil(timers) + 's. '
              : 'Waiting for a free crew. ') +
          'Villagers vote on need and taste. Back a proposal for three extra votes.</p>' +
          choices
            .map(
              (l) =>
                '<button class="proposal ' +
                (l.kind === b.back ? 'supported' : '') +
                '" data-back="' +
                l.kind +
                '">' +
                icon(l.icon) +
                '<span>' +
                l.kind +
                '<small>' +
                l.effect +
                '</small></span><strong>' +
                (l.voters.length + l.bonus) +
                '</strong></button>',
            )
            .join('')
        : '') +
      (land.length
        ? '<h3>On the ground</h3>' +
          land
            .map(
              (s) =>
                '<button class="choice districtRow" data-stop="' +
                s.owner +
                '">' +
                s.kind +
                '<small>' +
                detail(s) +
                '</small></button>',
            )
            .join('')
        : '') +
      b.founders
        .map(
          (f) =>
            '<details><summary>' +
            cast(f.owner) +
            ' · ' +
            f.kind +
            '</summary><p>Votes · ' +
            (f.voters.map(cast).join(', ') || 'None') +
            (f.bonus ? ' · Your backing +3' : '') +
            '</p></details>',
        )
        .join('') +
      (b.trials.length
        ? '<h3>Pie Trials</h3>' +
          b.trials
            .map(
              (t) =>
                '<details><summary>' +
                esc(t.msg) +
                '</summary>' +
                t.jury
                  .map((id, j) => '<small>' + cast(id) + ' backed ' + cast(t.votes[j]) + '</small>')
                  .join('') +
                '</details>',
            )
            .join('')
        : '') +
      '<button id="overview" class="choice">' +
      icon('map') +
      'See the whole valley</button><button id="journal" class="choice">' +
      icon('book-open') +
      'Previously in ' +
      themes[w.seed][0] +
      '</button>',
  )
  $('#wharf').onclick = waterfront
  for (const el of document.querySelectorAll('[data-biome-pick]'))
    el.onclick = () => {
      setSettlement(w, Number(el.dataset.biomePick))
      save()
      district()
    }
  if ($('#followFreight')) $('#followFreight').onclick = followFreight
  if ($('#seeCuts')) $('#seeCuts').onclick = reels
  const b0 = w.harbor.barge
  for (const el of document.querySelectorAll('[data-barge]'))
    el.onclick = () => {
      if (order(w, b0.id, b0.phase, b0.phase ? b0.rescue : b0.captain, +el.dataset.barge)) {
        save()
        followFreight()
      } else note('That crew member is unavailable.')
    }
  if ($('#visitGardens')) $('#visitGardens').onclick = visitGardens
  $('#openBook').onclick = marketBook
  if ($('#visitBusiness')) $('#visitBusiness').onclick = visitBusiness
  if ($('#visitMuseum')) $('#visitMuseum').onclick = visitMuseum
  if ($('#marketRow')) $('#marketRow').onclick = marketRow
  if ($('#followBoat'))
    $('#followBoat').onclick = () => watchPlace(w.frontier.trip?.left != null ? 'boat' : 'dock')
  for (const el of document.querySelectorAll('[data-port]'))
    el.onclick = () => visitPort(Number(el.dataset.port))
  for (const el of document.querySelectorAll('[data-route]'))
    el.onclick = () => {
      const j = Number(el.dataset.route)
      w.harbor.next = w.harbor.next === j ? undefined : j
      district()
      const panel = $('[data-route]').parentElement
      panel.open = true
      panel.scrollIntoView({ block: 'center' })
    }
  $('#overview').onclick = overview
  $('#journal').onclick = reels
  if ($('#watchFlight')) $('#watchFlight').onclick = () => visit(flight.x, flight.z, 1.35)
  if ($('#watchTrial')) $('#watchTrial').onclick = () => visit(tent.x, tent.z + 2.2, 1.62)
  for (const el of document.querySelectorAll('[data-place],[data-stop]'))
    el.onclick = () => {
      const s = el.dataset.place != null ? spots[+el.dataset.place] : w.sites[+el.dataset.stop]
      visit(s.x, s.z + 1, s.kind === 'Clocktower' ? 1.37 : 1.65)
    }
  for (const el of document.querySelectorAll('[data-back]'))
    el.onclick = () => {
      b.back = b.back === el.dataset.back ? null : el.dataset.back
      save()
      const y = dialog.scrollTop
      district()
      dialog.scrollTop = y
    }
}
$('#district').onclick = district

function reels() {
  if (w.harbor.cuts?.length) w.harbor.seenCut = w.harbor.cuts[0].id
  const instant = film.instant(),
    clips = film.list()
  const feature = episode(w, clips)
  modal(
    '<h2>Highlight reel</h2>' +
      (w.harbor.cuts || [])
        .map(
          (c, i) =>
            '<button class="choice active" data-print="' +
            i +
            '">' +
            (c.branch ? 'Floating Franchise · ' + esc(c.id) : 'River Swindle #' + esc(c.id)) +
            ' · Preview &amp; save · 9:16</button>',
        )
        .join('') +
      (feature
        ? '<section class="feature"><small>PREVIOUSLY IN ' +
          themes[w.seed][0].toUpperCase() +
          '</small><h3>' +
          esc(feature.title) +
          '</h3>' +
          feature.story.map((text) => '<p>' + esc(text) + '</p>').join('') +
          (feature.clip
            ? '<button class="choice" id="featureFilm">Watch this moment</button>'
            : '') +
          '</section>'
        : '') +
      '<button class="choice" id="paperFromReels">' +
      icon('newspaper') +
      'Read the River Gazette</button>' +
      '<button class="choice active" id="instant" ' +
      (duration(instant) < 0.3 ? 'disabled' : '') +
      '>' +
      icon('rewind') +
      (duration(instant) < 0.3
        ? 'Recording…'
        : 'Rewind ' + duration(instant).toFixed(1) + ' seconds') +
      '</button>' +
      (clips.length > 1
        ? '<button id="recap" class="choice">' +
          icon('film') +
          'Three highlights · ' +
          themes[w.seed][0] +
          '</button>'
        : '') +
      (clips.length
        ? '<h3>Village highlights</h3>'
        : '<p>Let the village run. The next big story will appear here.</p>') +
      clips
        .map(
          (c, i) =>
            '<button class="choice clip" data-clip="' +
            i +
            '">' +
            icon('circle-play') +
            '<div><small>Day ' +
            day(c.event.t) +
            ' · ' +
            clock(c.event.t) +
            ' · ' +
            duration(c).toFixed(1) +
            's</small>' +
            esc(c.event.msg) +
            quote(c.event) +
            '</div></button>',
        )
        .join('') +
      '<p>Replays pause the village. Up to six highlights stay on this device.</p>',
  )
  for (const el of document.querySelectorAll('[data-print]'))
    el.onclick = () => portrait(w.harbor.cuts[+el.dataset.print])
  if ($('#featureFilm')) $('#featureFilm').onclick = () => startReplay(feature.clip)
  if ($('#paperFromReels')) $('#paperFromReels').onclick = paper
  if ($('#recap'))
    $('#recap').onclick = () => {
      let queue = clips
        .slice()
        .sort((a, b) => b.event.score - a.event.score)
        .slice(0, 3)
        .sort((a, b) => a.event.t - b.event.t)
      startReplay(queue.shift(), queue)
    }
  $('#instant').onclick = () => startReplay(instant)
  document
    .querySelectorAll('[data-clip]')
    .forEach((b) => (b.onclick = () => startReplay(clips[+b.dataset.clip])))
}
function startReplay(clip, queue = []) {
  dialog.close()
  playback = { clip, queue, pos: 0, rate: 1, paused: false }
  document.body.classList.add('watching')
  $('#cinema').hidden = false
  $('#rate').textContent = '1×'
  $('#scrub').value = 0
  playIcon()
}
function endReplay() {
  playback = null
  document.body.classList.remove('watching')
  $('#cinema').hidden = true
  animateUntil = performance.now() + 1800
}
function playIcon() {
  $('#playclip').innerHTML = icon(playback.paused ? 'play' : 'pause')
  icons()
}
$('#return').onclick = endReplay
$('#moreclips').onclick = () => {
  endReplay()
  reels()
}
$('#rewatch').onclick = () => {
  playback.pos = 0
  playback.paused = false
  playIcon()
}
$('#playclip').onclick = () => {
  if (playback.pos >= duration(playback.clip)) playback.pos = 0
  playback.paused = !playback.paused
  playIcon()
}
$('#rate').onclick = () => {
  playback.rate = playback.rate === 1 ? 0.5 : playback.rate === 0.5 ? 2 : 1
  $('#rate').textContent = playback.rate + '×'
}
$('#scrub').oninput = (e) => {
  playback.pos = (duration(playback.clip) * Number(e.target.value)) / 1000
  playback.paused = true
  playIcon()
}
function project(dt) {
  const p = playback,
    c = p.clip,
    e = c.event,
    len = duration(c)
  if (!p.paused) {
    p.pos = Math.min(len, p.pos + dt * p.rate)
    if (p.pos >= len) {
      if (p.queue.length) {
        startReplay(p.queue.shift(), p.queue)
        return
      }
      p.paused = true
      playIcon()
    }
  }
  if (p.drawn === p.pos && p.width === innerWidth && p.height === innerHeight) return
  p.drawn = p.pos
  p.width = innerWidth
  p.height = innerHeight
  const state = sample(c, p.pos),
    progress = p.pos / len
  draw(dt, null, state, shot(state, e, progress))
  $('#scrub').value = progress * 1000
  let caption =
    state.t >= e.t - 0.3
      ? esc(e.msg) + quote(e)
      : e.journey
        ? esc(e.journey.lead)
        : 'Day ' + day(state.t) + ' · ' + clock(state.t) + ' · ' + themes[w.seed][0]
  if ($('#subtitles').innerHTML !== caption) $('#subtitles').innerHTML = caption
}

// A live transcript is separate from the chronological story feed. It never pauses time.
let channel = 'chat',
  thread = null,
  rendered = ''
const cast = (i) => publicName(w, i)
const tally = (h) =>
  h.chain.length +
  (h.chain.length === 1 ? ' retelling' : ' retellings') +
  ' · ' +
  h.believers.length +
  (h.believers.length === 1 ? ' believer' : ' believers')
function showRadio(mode, id = null) {
  channel = mode
  thread = id
  rendered = ''
  $('#feed').classList.add('tuned')
  $('#radio').hidden = false
  updateRadio()
  $('#stream').scrollTop = 0
}
function closeRadio() {
  $('#radio').hidden = true
  $('#feed').classList.remove('tuned')
}
$('#stories').onclick = closeRadio
$('#listen').onclick = () => showRadio('chat')
$('#hideRadio').onclick = () => {
  closeRadio()
  $('#feed').classList.add('fold')
}
$('#chatTab').onclick = () => showRadio('chat')
$('#gossipTab').onclick = () => showRadio('rumors')
const bubble = ({ i, text }) =>
  '<div class="bubble"><button data-person="' +
  i +
  '" style="color:' +
  colors[i % 8] +
  '">' +
  cast(i) +
  '</button>' +
  esc(text) +
  '</div>'
function crowdMarkup(e, link = true) {
  if (!e.crowd) return ''
  const old = link && e.grudge?.thread
  return (
    '<section class="hecklers"><small>' +
    (e.grudge ? 'OLD GRUDGES' : 'FROM THE CROWD') +
    (e.generated ? ' · LOCAL' : '') +
    '</small>' +
    e.crowd
      .map(
        ({ i, text, side }) =>
          '<div class="aside"><button data-person="' +
          i +
          '" style="color:' +
          colors[i % 8] +
          '">' +
          cast(i) +
          '</button> <span>backs ' +
          cast(side) +
          '</span><div>' +
          esc(text) +
          '</div></div>',
      )
      .join('') +
    (e.answer ? bubble(e.answer) : '') +
    (e.feud ? '<small>Feud · ' + e.feud.map(cast).join(' vs. ') + '</small>' : '') +
    (e.formed ? '<small>New factions · ' + e.formed.map(esc).join(' vs. ') + '</small>' : '') +
    e.crowd
      .filter((q) => q.joined)
      .map((q) => '<small>' + cast(q.i) + ' joined ' + esc(q.joined) + '</small>')
      .join('') +
    (old && w.rumors?.some((h) => h.id === old)
      ? '<button data-thread="' + old + '">See the original lie →</button>'
      : '') +
    '</section>'
  )
}
function transcript() {
  const scenes = w.events.filter((e) => e.quote).slice(0, 16)
  if (!scenes.length)
    return '<p class="empty">Waiting for the first indiscretion. Try whispering to a villager.</p>'
  return scenes
    .map(
      (e) =>
        '<article><small>' +
        clock(e.t) +
        (e.generated ? ' · FreeLLMAPI' : ' · Local') +
        '</small><p>' +
        esc(e.msg) +
        '</p>' +
        [e.quote, e.reply, e.retort].filter(Boolean).map(bubble).join('') +
        crowdMarkup(e) +
        (e.thread
          ? '<button data-thread="' +
            e.thread +
            '">' +
            (e.overheard != null ? 'Overheard by ' + cast(e.overheard) : 'Trace this rumor') +
            ' →</button>'
          : '') +
        '</article>',
    )
    .join('')
}
function rumorTrail() {
  const list = w.rumors || []
  const h = list.find((h) => h.id === thread)
  if (!list.length)
    return '<p class="empty">Villagers can start rumors when they overhear a conversation. Let the village run or plant a whisper of your own.</p>'
  if (!h)
    return list
      .map(
        (h) =>
          '<button class="case" data-thread="' +
          h.id +
          '"><small>' +
          cast(h.source) +
          ' → ' +
          cast(h.target) +
          ' · ' +
          (h.done ||
            (h.returning ? 'Checking the story' : h.evidence ? 'Overheard' : 'Spreading')) +
          '</small>“' +
          esc(h.text) +
          '”<small>' +
          tally(h) +
          (h.flip ? ' · Flipped election' : '') +
          '</small></button>',
      )
      .join('')
  const holder = w.people[h.carrier]
  return (
    '<article class="origin"><button data-thread="0">‹ All rumors</button>' +
    (h.evidence
      ? '<div class="proof"><small>WHAT HAPPENED</small>' +
        esc(h.evidence.fact) +
        '<details><summary>Original conversation</summary>' +
        h.evidence.heard.map(bubble).join('') +
        '</details></div>' +
        '<small class="claim">' +
        cast(h.source).toUpperCase() +
        '’S VERSION</small>'
      : '') +
    '<p>“' +
    esc(h.text) +
    '”</p><small>' +
    cast(h.source) +
    (h.evidence ? ' overheard it · ' : ' started it · ') +
    cast(h.target) +
    ' blamed</small><small>' +
    tally(h) +
    '</small>' +
    (holder && !h.done
      ? '<button class="choice active" data-follow="' +
        h.id +
        '">' +
        (tracking === h.id
          ? 'Stop following'
          : h.returning && h.evidence
            ? 'Follow the witness'
            : 'Follow the rumor') +
        ' · ' +
        holder.name +
        '</button>'
      : '') +
    h.effects.map((m) => '<p class="effect">' + esc(m) + '</p>').join('') +
    (h.changed?.length
      ? '<small>Changed votes · ' + h.changed.map(cast).join(', ') + '</small>'
      : '') +
    '</article>' +
    w.events
      .filter((e) => e.grudge?.thread === h.id)
      .map(
        (e) =>
          '<article><small>Still arguing · ' +
          clock(e.t) +
          '</small>' +
          esc(e.msg) +
          crowdMarkup(e, false) +
          '</article>',
      )
      .join('') +
    (h.confrontation
      ? '<article><small>' +
        (h.caughtBy != null ? 'Caught lying' : 'Confrontation') +
        ' · ' +
        clock(h.exposed) +
        '</small>' +
        h.confrontation.map(bubble).join('') +
        '</article>'
      : '') +
    [...h.chain]
      .reverse()
      .map(
        (l, i) =>
          '<article><small>#' +
          (h.chain.length - i) +
          ' · ' +
          clock(l.t) +
          ' · ' +
          (l.to === h.evidence?.witness
            ? 'Recognized the lie'
            : l.to === h.target
              ? 'Reached the subject'
              : l.belief
                ? 'Believed'
                : 'Skeptical') +
          '</small>' +
          bubble({ i: l.from, text: l.version }) +
          bubble({ i: l.to, text: l.reply }) +
          bubble({ i: l.from, text: l.retort }) +
          '</article>',
      )
      .join('')
  )
}
function updateRadio() {
  const news = (w.rumors || []).filter((h) => !h.done).length
  $('#news').textContent = news ? String(news) : ''
  if ($('#radio').hidden) return
  $('#chatTab').classList.toggle('on', channel === 'chat')
  $('#gossipTab').classList.toggle('on', channel === 'rumors')
  const html = channel === 'chat' ? transcript() : rumorTrail()
  if (html === rendered) return
  rendered = html
  const stream = $('#stream'),
    top = stream.scrollTop,
    old = stream.scrollHeight
  stream.innerHTML = html
  if (top > 8) stream.scrollTop = top + stream.scrollHeight - old
}
$('#stream').onclick = (e) => {
  const b = e.target.closest('button')
  if (!b) return
  if (b.dataset.follow) {
    const id = Number(b.dataset.follow)
    if (tracking === id) reset()
    else {
      stop()
      choose(null)
      tracking = id
      view.zoom = 1.72
      if (innerWidth < 821) closeRadio()
    }
    return
  }
  if (b.dataset.thread != null) return showRadio('rumors', Number(b.dataset.thread))
  if (b.dataset.person != null) {
    if (merchant(Number(b.dataset.person))) return townHall()
    inspect(w.people[Number(b.dataset.person)])
    if (innerWidth < 821) closeRadio()
  }
}
