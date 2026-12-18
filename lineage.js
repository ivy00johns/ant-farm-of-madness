export const houses = ['Morel', 'Bell', 'Finch']
const first = [
  'Pip',
  'Nell',
  'Kit',
  'Rue',
  'Clem',
  'Moss',
  'Ida',
  'Tansy',
  'Otis',
  'Juniper',
  'Lark',
  'Fig',
]
export const heirName = (r, n, trade = 0) =>
  first[(n * 5 + r * 3 + trade * 6) % first.length] + ' ' + houses[r] + ' · ' + n
// IDs 0–15 are permanent voter slots. Every generation owns six new ballot IDs.
// Reconstructing a name never requires retaining a growing family tree.
export const merchantId = (r, g, trade) => 16 + (g - 1) * 6 + 2 * r + trade
export const merchant = (i) => Number.isSafeInteger(i) && i >= 16
export function identity(i) {
  if (!merchant(i)) return
  const r = Math.floor(((i - 16) % 6) / 2),
    gen = 1 + Math.floor((i - 16) / 6),
    trade = i % 2
  return { i, r, gen, trade, name: heirName(r, gen, trade) }
}
export function official(w, i) {
  if (!merchant(i)) return w.people[i]
  const c = w.civic
  return c.office?.i === i ? c.office : c.race?.guest?.i === i ? c.race.guest : c.race?.sibling?.i===i?c.race.sibling:identity(i)
}
export const publicName = (w, i) => official(w, i)?.name ?? 'Unknown'
