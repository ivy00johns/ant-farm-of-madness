import { test } from 'node:test'
import assert from 'node:assert/strict'
import { create, grow } from '../sim.js'
import { settle, advanceRealm, traveler } from '../civilizations.js'
import { recorder, shot, sample, duration } from '../replay.js'

function start() {
  const w = create()
  grow(w)
  settle(w)
  return w
}
function advance(w, seconds, film) {
  for (let n = 0; n < seconds * 4; n++) {
    w.t += 0.25
    advanceRealm(w)
    film?.record()
  }
}
test('A departure tracks the actual pioneer, survives reload, and expires on arrival', () => {
  let w = start()
  advance(w, 12)
  const departure = w.events[0].journey
  assert.equal(traveler(w.realm, departure).name, 'Ada Mallow')
  w = JSON.parse(JSON.stringify(w))
  const pioneer = traveler(w.realm, departure)
  assert(pioneer)
  advance(w, 30)
  assert.equal(pioneer.home, departure.dest)
  assert.equal(traveler(w.realm, departure), undefined)
  assert.equal(w.realm.ending.journey.start, departure.start)
  assert.equal(w.realm.ending.journey.arrived, true)
  assert.equal(w.realm.towns[departure.dest].arrivals, 3)
  assert.equal(w.realm.log.filter((e) => e.journey?.arrived).length, 1)
})
test('A quiet arrival can be replayed without reposting it or advancing the live world', () => {
  const w = start(),
    film = recorder(w)
  advance(w, 14, film)
  w.realm.notice = w.t + 15
  advance(w, 25, film)
  assert(!w.events.some((e) => e.journey?.arrived))
  const clips = film.list().filter((c) => c.event.journey?.arrived)
  assert.equal(clips.length, 1)
  const clip = clips[0],
    original = JSON.stringify(w)
  for (const time of [0, 0.12, duration(clip) - 0.1, 0]) {
    const frame = sample(clip, time)
    const actor = frame.valleyFrame.folk.find((a) => a[0] === clip.event.journey.actor)
    const pose = shot(frame, clip.event, time / duration(clip))
    assert.deepEqual([pose.x, pose.z], actor.slice(1, 3))
  }
  assert.equal(JSON.stringify(w), original)
})
test('A four-grain recruitment closes the old border and follows the worker to the new town', () => {
  const w = start()
  let worker
  for (let j = 0; j < 2400 && !worker; j++) {
    advance(w, 0.25)
    worker = w.realm.folk.find((a) => a.trip?.kind === 'move' && a.trip.story)
  }
  assert(worker)
  const trip = worker.trip,
    from = w.realm.towns[worker.home]
  assert.equal(from.rival, trip.dest)
  assert(from.ban > w.t)
  assert.match(trip.story.lead, /four grain/)
  for (let i = 0; i < 300 && worker.trip === trip; i++) advance(w, 0.25)
  assert.equal(worker.home, trip.dest)
  assert.equal(
    w.realm.log.filter(
      (e) => e.journey?.start === trip.start && e.journey.actor === worker.id && e.journey.arrived,
    ).length,
    1,
  )
})

test('The founding party clears all three fenced farms on its way out of town', async () => {
  const { road, provinces, capital } = await import('../civilizations.js')
  const { fields } = await import('../sim.js')
  for (const [i, farm] of fields.entries()) {
    let prev = capital
    for (const point of road(capital, provinces[i], 0)) {
      for (let n = 0; n <= 200; n++) {
        const x = prev.x + ((point.x - prev.x) * n) / 200,
          z = prev.z + ((point.z - prev.z) * n) / 200
        assert(Math.abs(x - farm.x) > 6 || Math.abs(z - farm.z) > 4.5, farm.name)
      }
      prev = point
    }
  }
})
