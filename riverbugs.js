// River life: goldfish drift along the river channel, nibble, blink and
// occasionally react to a villager standing on the bank. Counts are bounded.
export const fishCap = 6
export const fishBend = (z, seed) => 9 + 2.25 * Math.sin(z * 0.24 + seed * 1.4)
export function fishZ(w, i, t = w.t) {
  const slot = [4.2, 6.8, 8.9, -2.6, -5.2, -8.1][i % 6]
  return slot + 1.15 * Math.sin(t * 0.17 + i * 1.3 + w.seed)
}
export function riverFish(w, i, t = w.t) {
  const z = fishZ(w, i, t)
  const side = i % 2 ? 1 : -1
  const x = fishBend(z, w.seed) + side * (0.5 + (i % 3) * 0.22)
  const dz = 1.15 * Math.cos(t * 0.17 + i * 1.3 + w.seed)
  const dx =
    fishBend(z + 0.05, w.seed) - fishBend(z, w.seed)
  return {
    x,
    z,
    y: -0.3 + 0.05 * Math.sin(t * 2.4 + i * 1.7),
    angle: Math.atan2(dx, dz),
    blink: ((t + i * 0.8) % 3.9) < 0.13,
    splash: Math.sin(t * 1.6 + i * 1.9) > 0.9,
  }
}
export function fishCount(w) {
  const h = w.harbor
  if (!h) return 0
  const stock = (h.stock || []).reduce((n, v) => n + v, 0)
  const harvest = w.boom?.harvest || 0
  return Math.max(0, Math.min(fishCap, Math.floor((stock * 2 + harvest) / 3)))
}
export function advanceRiverLife(w) {
  w.pond ??= { maxFish: 0, nibbles: 0, blinks: 0, watcher: null }
  const n = fishCount(w)
  if (n > w.pond.maxFish) w.pond.maxFish = n
  for (let i = 0; i < n; i++) {
    const f = riverFish(w, i, w.t)
    const prev = riverFish(w, i, w.t - 0.05)
    if (f.blink && !prev.blink) w.pond.blinks++
    if (f.splash && !prev.splash) w.pond.nibbles++
  }
  let near = null
  for (const p of w.people) {
    if (p.away || p.retired || p.archived) continue
    for (let i = 0; i < n; i++) {
      const f = riverFish(w, i, w.t)
      const d = Math.hypot(p.x - f.x, p.z - f.z)
      if (!near || d < near.d) near = { id: p.i, d }
    }
  }
  w.pond.watcher = near && near.d < 2.2 ? near.id : null
  if (w.pond.watcher != null && w.t > (w.pond.nextWatch || 0)) {
    w.pond.nextWatch = w.t + 55
    const p = w.people.find((x) => x.i === w.pond.watcher)
    if (p) {
      const msg = p.name + ' found a goldfish staring back. The fish blinked first.'
      if (!w.events.some((e) => e.msg === msg && w.t - e.t < 90)) {
        w.events.unshift({ type: 'pond', msg, i: p.i, t: w.t, score: 5 })
        w.events.length = Math.min(100, w.events.length)
      }
    }
  }
}
