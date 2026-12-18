// Life-performance helpers: pond bathers, nappers and lawn-mowing on top of
// the core villager actions. Nothing here uses simulation randomness; the
// schedule is a pure function of the village clock and resident ID.
export const napSpots = [
  { x: -9.8, z: 4.8, yaw: 0.3 },
  { x: 6.8, z: 7.4, yaw: -0.4 },
  { x: -10.8, z: -0.8, yaw: 0.7 },
  { x: 2.9, z: 6.2, yaw: -0.15 },
]
export const bathSpots = [
  { x: 12.2, z: 5.0, yaw: -1.1 },
  { x: 12.8, z: 8.4, yaw: -1.2 },
  { x: 12.1, z: -2.0, yaw: -1.0 },
]
export const mowLanes = [
  { x: -5.2, z: 2.4, yaw: 0.2 },
  { x: -3.0, z: 3.9, yaw: -0.3 },
  { x: 5.8, z: 4.8, yaw: 0.5 },
  { x: -7.3, z: -6.0, yaw: -0.5 },
]

export function bustleFor(w, p, t = w.t) {
  const h = w.harbor
  const hot = h?.partyUntil > t
  const n = w.people.length || 8
  const phase = (t + p.i * 37) % 240
  if (p.retired || p.archived || p.away || p.dest || p.wait > 0) return null
  if (p.i % 9 === 0 && phase < 26 && p.action === 'Resting') {
    return { kind: 'mowing', ...mowLanes[p.i % mowLanes.length] }
  }
  if ((p.i % 11 === 1 || (hot && p.i % 5 === 0)) && phase > 80 && phase < 112) {
    return { kind: 'bathing', ...bathSpots[p.i % bathSpots.length] }
  }
  if ((p.i % 7 === 2) && phase > 150 && phase < 188) {
    return { kind: 'napping', ...napSpots[p.i % napSpots.length] }
  }
  if (p.i % 13 === 3 && phase > 40 && phase < 62) {
    return { kind: 'fishing', x: 7.5, z: 4.2, yaw: 1.3 }
  }
  return null
}
