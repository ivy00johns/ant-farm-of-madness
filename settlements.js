// Discrete terrain, skyline and building styles. Seeds keep their original
// layout and choices unless the owner explicitly changes style; style picks
// are deterministic and never consume simulation randomness.
export const biomes = [
  {
    key: 'meadow',
    label: 'Meadow',
    grass: '#a9d961', leaf: '#70b445', roof: '#ec5535', gold: '#ffc544',
    blue: '#29c5d5', wall: '#fff2c9', trim: '#ac6238', dark: '#693d32',
    rock: '#8c7d73', flower: '#f75635', haze: '#fff7d7', sky: '#9deaff',
  },
  {
    key: 'orchard',
    label: 'Orchard',
    grass: '#c6d978', leaf: '#ef8fae', roof: '#8456ad', gold: '#e86385',
    blue: '#54bbdd', wall: '#fff2d9', trim: '#9b5c47', dark: '#5c3348',
    rock: '#a58c90', flower: '#ffd35e', haze: '#fff1e6', sky: '#b4e7ff',
  },
  {
    key: 'autumn',
    label: 'Autumn',
    grass: '#d7c16b', leaf: '#ef832f', roof: '#276f84', gold: '#ffcd43',
    blue: '#57bfb2', wall: '#f6e2b7', trim: '#92562f', dark: '#563a2c',
    rock: '#968273', flower: '#f6a43d', haze: '#ffe8c0', sky: '#a6e1ea',
  },
]
export const biomeCount = biomes.length
export function biomeFor(w) {
  if (!w) return biomes[0]
  if (Number.isInteger(w.settlement) && w.settlement >= 0)
    return biomes[w.settlement % biomes.length]
  return biomes[(w.seed || 0) % biomes.length]
}
export function setSettlement(w, index) {
  const n = Math.max(0, Math.min(biomes.length - 1, Math.floor(Number(index) || 0)))
  w.settlement = n
  return biomes[n]
}
export function settlementColor(biome, key) {
  return (biome && biome[key]) || biomes[0][key]
}
