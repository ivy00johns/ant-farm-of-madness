import { provinces, nodes } from './civilizations.js'
import { berth } from './franchise.js'
import { position } from './swindle.js'
import { active as resident } from './generations.js'
import * as T from '/node_modules/three/build/three.module.js'
import {
  colors,
  themes,
  random,
  river,
  boatZ,
  distance,
  yards,
  marketPlot,
  fields,
  reach,
  landmarks,
} from './sim.js'
import { sites as stalls, ports, vessel, whaleAt } from './frontier.js'
import { habitatCap, duckCap, footprintCrops } from './habitats.js'
import { businessSites, businessCap } from './business.js'
import { fishCap, riverFish, fishCount } from './riverbugs.js'
import { bustleFor } from './bustle.js'
import { biomeFor } from './settlements.js'
const pi = Math.PI
const mixColor = (a, b, k) =>
  '#' +
  [1, 3, 5]
    .map((j) =>
      Math.round(parseInt(a.slice(j, j + 2), 16) * (1 - k) + parseInt(b.slice(j, j + 2), 16) * k)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')
export function world(w) {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    canvas: document.querySelector('canvas'),
  })
  let density = Math.min(devicePixelRatio, 1.5),
    slow = 0
  renderer.setPixelRatio(density)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(36, 1, 0.1, 650)
  const biome = biomeFor(w)
  let activeBiome = biome
  scene.background = new T.Color(biome.sky)
  scene.fog = new T.FogExp2(biome.haze, 0.008)
  const hemi = new T.HemisphereLight(0xfffaff, 0xffd9c2, 1.4),
    sun = new T.DirectionalLight(0xfff4d9, 2.12)
  sun.position.set(-16, 26, 11)
  sun.castShadow = true
  sun.shadow.mapSize.set(1536, 1536)
  Object.assign(sun.shadow.camera, {
    left: -25,
    right: 25,
    top: 25,
    bottom: -25,
    far: 80,
  })
  sun.shadow.normalBias = 0.024
  sun.shadow.bias = -0.00025
  sun.shadow.radius = 2
  scene.add(hemi, sun)
  const r = random(734 + w.seed),
    [, seedGrass, seedLeaf, seedRoof, seedGold, seedBlue] = themes[w.seed],
    grass = biome.grass || seedGrass,
    leaf = biome.leaf || seedLeaf,
    roof = biome.roof || seedRoof,
    gold = biome.gold || seedGold,
    blue = biome.blue || seedBlue,
    dark = biome.dark || '#693d32',
    wood = biome.trim || '#ac6238',
    white = biome.wall || '#fff2c9'
  const cube = new T.BoxGeometry(),
    orb = new T.DodecahedronGeometry(0.5),
    cone = new T.ConeGeometry(0.5, 1, 8),
    tube = new T.CylinderGeometry(0.5, 0.5, 1, 12)
  function group(parent = scene, x = 0, y = 0, z = 0) {
    let g = new T.Group()
    g.position.set(x, y, z)
    parent.add(g)
    return g
  }
  const materials = new Map()
  function colorRole(c) {
    const key = new T.Color(c).getHexString()
    const base = new T.Color()
    for (const [name, hex] of [
      ['grass', seedGrass],
      ['leaf', seedLeaf],
      ['roof', seedRoof],
      ['gold', seedGold],
      ['blue', seedBlue],
      ['wall', biome.wall],
      ['wood', biome.trim],
      ['dark', biome.dark],
      ['flower', biome.flower || '#f75635'],
      ['rock', biome.rock || '#8c7d73'],
    ]) {
      base.set(hex)
      if (base.getHexString() === key) return name
    }
    return null
  }
  function shape(g, geo, c, x, y, z, a, b = a, d = a) {
    if (!materials.has(c)) {
      const mat = new T.MeshStandardMaterial({ color: c, flatShading: true })
      const role = colorRole(c)
      if (role) mat.userData.styleRole = role
      materials.set(c, mat)
    }
    let m = new T.Mesh(geo, materials.get(c))
    g.add(m)
    m.position.set(x, y, z)
    m.scale.set(a, b, d)
    m.castShadow = m.receiveShadow = true
    return m
  }
  const box = (g, ...args) => shape(g, cube, ...args),
    ball = (g, ...args) => shape(g, orb, ...args),
    cyl = (g, ...args) => shape(g, tube, ...args)
  function batch(g) {
    let map = new Map()
    g.updateWorldMatrix(true, true)
    let inv = g.matrixWorld.clone().invert()
    g.traverse((o) => {
      if (o.isMesh) {
        let list = map.get(o.geometry) || []
        list.push(o)
        map.set(o.geometry, list)
      }
    })
    g.clear()
    for (let [geo, list] of map) {
      const role = list.find((m) => m.material.userData?.styleRole)?.material.userData.styleRole
      const mat = new T.MeshStandardMaterial({ flatShading: true })
      if (role) mat.userData.styleRole = role
      let mesh = new T.InstancedMesh(geo, mat, list.length)
      if (role) {
        const base = new T.Color(activeBiome[role])
        mesh.userData.baseColors = []
        list.forEach((m, i) => {
          mesh.setMatrixAt(i, new T.Matrix4().multiplyMatrices(inv, m.matrixWorld))
          const c = m.material.color
          mesh.setColorAt(i, c)
          const ratio = new T.Color(
            base.r ? c.r / base.r : 1,
            base.g ? c.g / base.g : 1,
            base.b ? c.b / base.b : 1,
          )
          mesh.userData.baseColors.push(ratio)
        })
        mesh.instanceColor.needsUpdate = true
      } else
        list.forEach((m, i) => {
          mesh.setMatrixAt(i, new T.Matrix4().multiplyMatrices(inv, m.matrixWorld))
          mesh.setColorAt(i, m.material.color)
        })
      mesh.receiveShadow = mesh.castShadow = true
      g.add(mesh)
    }
  }
  const land = group(),
    rx = (z) => river(z, w.seed)
  function height(x, z) {
    let bank = Math.abs(x - rx(z)),
      hill = Math.min(32, Math.max(0, Math.max(Math.abs(x), Math.abs(z)) - reach - 1))
    return (
      Math.min(0, (bank - 1.95) * 0.9) +
      hill *
        Math.min(1, Math.max(0, (bank - 2.3) / 3)) *
        Math.min(
          1,
          ...ports.map((p) => Math.max(0, (Math.hypot(x - rx(p.z) - 4, z - p.z) - 3.6) / 2)),
        ) *
        (0.24 + 0.13 * Math.sin(x * 0.4 + z * 0.2) + 0.09 * Math.cos(z * 0.52))
    )
  }
  const plane = new T.PlaneGeometry(144, 144, 288, 288)
  plane.rotateX(-pi / 2)
  const pos = plane.attributes.position,
    cs = []
  // Keep the half-unit mesh in the playable valley and stretch only the distant hills.
  const horizon = (n) => n + Math.sign(n) * Math.pow(Math.max(0, Math.abs(n) - 60), 2) * 2
  for (let i = 0; i < pos.count; i++) {
    let x = horizon(pos.getX(i)),
      z = horizon(pos.getZ(i)),
      y = height(x, z)
    pos.setXYZ(i, x, y, z)
    let c = new T.Color(Math.abs(x - rx(z)) < 2.28 ? '#ffda8c' : grass).multiplyScalar(
      0.91 + 0.06 * Math.sin(x + z * 0.3) + 0.035 * r() + 0.06 * Math.sin(z * 1.4),
    )
    cs.push(c.r, c.g, c.b)
  }
  plane.setAttribute('color', new T.Float32BufferAttribute(cs, 3))
  const grassBase = new T.Color(grass)
  const groundRatios = []
  for (let i = 0; i < pos.count; i++) {
    const rr = cs[i * 3],
      gg = cs[i * 3 + 1],
      bb = cs[i * 3 + 2]
    groundRatios.push(
      new T.Color(
        grassBase.r ? rr / grassBase.r : 1,
        grassBase.g ? gg / grassBase.g : 1,
        grassBase.b ? bb / grassBase.b : 1,
      ),
    )
  }
  const groundRatiosReady = groundRatios
  let ground = new T.Mesh(
    plane,
    new T.MeshStandardMaterial({ vertexColors: true, flatShading: true }),
  )
  ground.receiveShadow = true
  ground.material.userData.styleRole = 'grass'
  ground.userData.colorRatios = groundRatiosReady
  scene.add(ground)
  box(scene, blue, 9, -0.49, 0, 13, 0.2, 740)
  let glitter = group()
  for (let i = 0; i < 230; i++) {
    let z = r() * 50 - 26
    box(
      glitter,
      i % 3 ? '#88eff0' : '#e6ffff',
      rx(z) + r() * 2.8 - 1.4,
      -0.38,
      z,
      0.1 + r() * 0.68,
      0.01,
      0.06,
    )
  }
  batch(glitter)
  glitter.children[0].castShadow = false
  let bridge = group(land, rx(1), 0, 1)
  for (let i = -7; i <= 7; i++)
    box(bridge, i % 2 ? '#cf8146' : '#df9957', i * 0.38, 0.26 - i * i * 0.005, 0, 0.36, 0.18, 2.45)
  for (let j of [-1, 1]) {
    for (let i = -2; i <= 2; i++) cyl(bridge, dark, i * 1.26, 0.38, j * 1.15, 0.21, 1.15)
    box(bridge, wood, 0, 0.84, j * 1.15, 5.2, 0.15, 0.16)
  }
  const pineColors = activeBiome.pine ?? [
    mixColor(activeBiome.leaf, '#1f6b52', 0.56),
    mixColor(activeBiome.leaf, '#267a52', 0.44),
    mixColor(activeBiome.leaf, '#61b947', 0.36),
  ]
  function tree(x, z, size, pine) {
    const site = berth(w.seed)
    if (Math.abs(x - site.x) < 3.8 && Math.abs(z - site.z) < 4) x = site.x - 5
    let g = group(land, x, height(x, z) - 0.12, z)
    g.scale.setScalar(size)
    cyl(g, dark, 0, 1, 0, 0.44, 2.5)
    if (pine) {
      for (let i = 0; i < 3; i++)
        shape(g, cone, pineColors[i], 0, 1.7 + i * 0.86, 0, 2.5 - i * 0.44, 2.5, 2.5 - i * 0.44)
    } else {
      let c = r() < 0.16 ? gold : leaf
      for (let [a, b, d, k] of [
        [0, 2.45, 0, 3],
        [-0.83, 2.36, 0.2, 1.9],
        [0.82, 2.6, 0.14, 2],
        [0.12, 3.35, 0, 2.2],
        [0, 2.6, 0.83, 1.75],
      ])
        ball(g, new T.Color(c).multiplyScalar(0.73 + r() * 0.37), a, b, d, k, k * 0.95, k)
      if (r() < 0.48)
        for (let i = 0; i < 12; i++) {
          let t = r() * pi * 2
          ball(g, '#f04426', Math.cos(t) * 1.42, 2.2 + r(), Math.sin(t) * 1.42, 0.31)
        }
    }
  }
  for (let i = 0; i < 540; i++) {
    let x = r() * 74 - 37,
      z = r() * 65 - 39
    if (
      !provinces.some((p) => Math.abs(x - p.x) < 8.5 && Math.abs(z - p.z) < 6.5) &&
      !fields.some((f) => Math.abs(x - f.x) < 7 && Math.abs(z - f.z) < 6) &&
      !ports.some((p) => Math.hypot(x - rx(p.z) - 4.3, z - p.z) < 4.6) &&
      Math.abs(x - rx(z)) > 2.6 &&
      Math.hypot(x, z) > 15 &&
      Math.hypot(x - rx(10) - 3.65, z - 10) > 4 &&
      !(z > 10 && z < 23 && Math.abs(x - rx(7)) < 10) &&
      !stalls.some(([sx, sz]) => Math.hypot(x - sx, z - sz) < 2.9) &&
      !(z > 8 && z < 29 && x > -14 && x < 4) &&
      !(x < -9 && x > -16 && z < -5 && z > -12) &&
      Math.abs(z - 1) > 1.5
    )
      if (!landmarks.some((l) => Math.hypot(l.x - x, l.z - z) < 3.8))
        tree(x, z, 0.7 + r() * 1.18, r() < 0.55)
  }
  for (let [x, z, k] of [
    [-12, -6, 1.5],
    [-5, -8, 1.15],
    [2, -10, 0.89],
    [3, -15, 1.5],
    [-10, 2, 1.24],
    [13, -3, 1.4],

    [-9, 8, 1.2],
    [-11, -14, 1.8],
    [14, 4, 1.3],
  ])
    if (
      !landmarks.some((l) => Math.hypot(l.x - x, l.z - z) < 3.5) &&
      !(x < -9 && x > -16 && z < -5 && z > -12)
    )
      tree(x, z, k, false)
  for (let i = 0; i < 1600; i++) {
    let x = r() * 40 - 20,
      z = r() * 35 - 21,
      y = height(x, z),
      edge = Math.abs(x - rx(z))
    if (
      [...w.sites.slice(0, 7), marketPlot, ...landmarks].some(
        (s) => Math.abs(x - s.x) < 2.15 && Math.abs(z - s.z) < 1.9,
      ) ||
      stalls.some(([sx, sz]) => Math.abs(x - sx) < 1.55 && Math.abs(z - sz) < 1.45) ||
      edge < 1.55 ||
      (Math.abs(z - 1) < 1.4 && edge < 3)
    )
      continue
    if (edge < 2.25 || r() < 0.035) {
      let k = 0.2 + r() * 0.6
      ball(land, i % 2 ? '#a8a59a' : '#ccc5b1', x, y, z, k, k * 0.8, k)
      continue
    }
    if (r() < 0.2 && Math.hypot(x, z) > 7) {
      for (let j = 0; j < 3; j++)
        ball(
          land,
          j ? '#65ad36' : '#46983a',
          x + j * 0.35,
          y + 0.26,
          z + r() * 0.4,
          0.86,
          0.7 + r() * 0.6,
          0.91,
        )
    } else if (r() < 0.28) {
      let c = ['#fffdf3', '#ffb013', '#ff7771', '#fffcda'][i % 4]
      for (let j = 0; j < 4; j++)
        ball(land, c, x + r() * 0.68, y + 0.15 + r() * 0.13, z + r() * 0.68, 0.16, 0.17, 0.17)
    } else
      for (let j = -1; j <= 1; j++)
        shape(
          land,
          cone,
          i % 2 ? '#7bb83a' : '#c6eb65',
          x + j * 0.09,
          y + 0.13,
          z,
          0.1,
          0.18 + r() * 0.21,
          0.1,
        ).rotation.z = -j * 0.4
  }
  function fence(x, z, n, rot) {
    let g = group(land, x, 0, z)
    g.rotation.y = rot
    for (let i = 0; i <= n; i++) box(g, wood, i * 1.3, 0.45, 0, 0.17, 1, 0.17)
    for (let y of [0.32, 0.72]) box(g, '#da914e', n * 0.65, y, 0, n * 1.3, 0.14, 0.11)
  }
  fence(-10, 0, 3, 0.14)
  fence(-6, -10, 3, pi / 2)
  fence(3, 5, 3, -0.16)
  fence(13, 3, 4, 0)
  for (let i = 0; i < 5; i++) {
    box(land, '#95552f', 3 + i * 0.77, 0.05, 6.65, 0.69, 0.15, 2.6)
    for (let j = 0; j < 5; j++) {
      let x = 3 + i * 0.77,
        z = 5.65 + j * 0.5
      ball(land, '#ff851b', x, 0.24, z, 0.48, 0.45, 0.48)
      ball(land, '#358329', x, 0.47, z, 0.33, 0.21, 0.29)
    }
  }
  // Stone well
  let well = group(land, -1.55, 0, -1.45)
  cyl(well, '#696365', 0, 0.4, 0, 1.82, 0.8)
  for (let i = 0; i < 12; i++) {
    let a = (i * pi) / 6
    box(
      well,
      i % 2 ? '#c3b19a' : '#eddbbb',
      Math.sin(a) * 0.83,
      0.82,
      Math.cos(a) * 0.83,
      0.45,
      0.32,
      0.36,
    ).rotation.y = a
  }
  cyl(well, blue, 0, 0.83, 0, 1.38, 0.04)
  for (let j of [-1, 1]) {
    box(well, wood, j * 0.83, 1.57, 0, 0.17, 2, 0.19)
    box(well, roof, j * 0.56, 2.57, 0, 1.43, 0.22, 1.94).rotation.z = -j * 0.5
  }
  box(well, dark, 0, 1.93, 0, 1.82, 0.14, 0.14)
  box(well, dark, 0, 1.54, 0, 0.05, 0.8, 0.05)

  const wild = random(w.seed + 815)
  for (let i = 0; i < 300; i++) {
    let x = wild() * 128 - 64,
      z = wild() * 128 - 64
    if (Math.max(Math.abs(x), Math.abs(z)) < 37 || Math.abs(x - rx(z)) < 4) continue
    tree(x, z, 1.2 + wild() * 1.8, true)
  }
  for (const [id, f] of fields.entries()) {
    // Broken dirt tracks lead from the edge of town to the farm gates.
    const start = [
      [-12, -13],
      [-9, 9],
      [14, -6],
    ][id]
    const endZ = f.z - Math.sign(f.z) * 4
    const count = Math.ceil(Math.hypot(f.x - start[0], endZ - start[1]) / 0.62)
    for (let n = 0; n <= count; n++) {
      const k = n / count
      const x = start[0] + (f.x - start[0]) * k + Math.sin(k * pi * 2) * 1.15
      const z = start[1] + (endZ - start[1]) * k
      cyl(land, n % 3 ? '#dfb876' : '#eac681', x, 0.014, z, 1.25, 0.025)
      if (n % 6 === 0) {
        box(land, wood, x - 0.91, 0.42, z, 0.12, 0.84, 0.12)
        box(land, '#ffe098', x - 0.91, 0.95, z, 0.36, 0.32, 0.36)
      }
    }
    const farm = group(land, f.x, 0, f.z)
    box(farm, '#e2bd73', 0, 0.025, 0, 11, 0.05, 8)
    box(farm, wood, 0, 1, -2, 0.2, 2, 0.2)
    box(farm, ['#bc4432', '#ef982a', '#167e71'][id], 0.88, 1.72, -2, 1.8, 0.88, 0.12)
    for (const side of [-1, 1]) {
      for (let j = -4; j <= 4; j += 2) box(farm, wood, side * 5.6, 0.52, j, 0.24, 1.04, 0.24)
      box(farm, '#ffdea4', side * 5.6, 0.68, 0, 0.14, 0.22, 8.2)
      for (let j = 0; j < 3; j++) {
        const z = j * 2.65 - 2.65
        if (id === 0) {
          const x = side * 3.3
          cyl(farm, dark, x, 1, z, 0.42, 2)
          ball(farm, leaf, x, 2.35, z, 2.85, 2.6, 2.85)
          for (let k = 0; k < 7; k++)
            ball(farm, '#f54c29', x + Math.sin(k) * 1.19, 2.87, z + Math.cos(k) * 1.19, 0.48)
        } else if (id === 1) {
          const x = side * 3
          box(farm, white, x, 0.62, z, 1.6, 1.2, 1.55)
          box(farm, '#ffad27', x, 1.31, z, 1.95, 0.26, 1.94)
          box(farm, dark, x, 0.49, z + 0.79, 0.82, 0.17, 0.1)
          for (let k = 0; k < 10; k++)
            ball(
              farm,
              k % 2 ? '#fff' : '#bd78dd',
              x + wild() * 3 - 1.5,
              0.25,
              z + 1 + wild() * 0.35,
              0.38,
            )
        } else {
          for (let k = 0; k < 7; k++)
            box(
              farm,
              k % 2 ? '#ffce55' : '#e79923',
              side * (1.6 + k * 0.55),
              0.49,
              z,
              0.46,
              0.8 + wild() * 0.58,
              2.26,
            )
        }
      }
    }
  }
  // Split static scenery into chunks so distant forests can be culled.
  const chunks = new Map()
  for (let item of [...land.children]) {
    let key = Math.floor(item.position.x / 14) + ',' + Math.floor(item.position.z / 14)
    if (!chunks.has(key)) chunks.set(key, group())
    chunks.get(key).add(item)
  }
  for (let chunk of chunks.values()) batch(chunk)
  let hands,
    hour,
    sails,
    smoke = []
  const plots = [...w.sites.slice(0, 7), marketPlot, ...landmarks]
  const houses = plots.map((s, i) => {
    let g = group(scene, s.x, 0, s.z)
    g.rotation.y = [0.4, 0.2, -0.51, 0.82, 0.32, -0.6, 0.2, -0.13, 0.08, -0.11, 0.26, -0.35][i]
    let mill = s.kind === 'Mill',
      c = i === 2 ? '#278a96' : roof
    let base = group(g),
      walls = group(g),
      top = group(g)
    box(base, '#937967', 0, 0.16, 0, 3.95, 0.36, 3.24)
    if (s.kind === 'Big Top') {
      const red = '#dc3751'
      for (let j = 0; j < 16; j++) {
        const a = ((j + 0.5) * pi) / 8,
          color = j % 2 ? '#ffefc9' : red
        if (j !== 0 && j !== 15) {
          const curtain = box(
            walls,
            color,
            Math.sin(a) * 1.88,
            1.31,
            Math.cos(a) * 1.88,
            0.76,
            2.16,
            0.16,
          )
          curtain.rotation.y = a
        }
        shape(
          top,
          new T.ConeGeometry(2.35, 2.65, 1, 1, false, (j * pi) / 8, pi / 8),
          color,
          0,
          3.7,
          0,
          1,
        )
        ball(top, gold, Math.sin(a) * 2.17, 2.32, Math.cos(a) * 2.17, 0.23)
      }
      for (const j of [-1, 1]) {
        cyl(walls, dark, j * 0.73, 1.25, 1.76, 0.12, 2.35)
        ball(walls, gold, j * 0.73, 2.32, 1.76, 0.32)
      }
      cyl(top, dark, 0, 5.34, 0, 0.09, 1.5)
      box(top, red, 0.55, 5.79, 0, 1.09, 0.55, 0.08)
      ball(top, gold, 0, 5, 0, 0.44)
      box(walls, dark, 0, 2, 1.89, 1.44, 0.44, 0.14)
      for (let n = -2; n <= 2; n++) ball(walls, gold, n * 0.27, 2, 2, 0.16)
    } else if (s.kind === 'Glasshouse') {
      for (const j of [-1, 1]) {
        for (let n = -2; n <= 2; n++) {
          box(walls, '#74d8c1', n * 0.73, 1.21, j * 1.4, 0.67, 1.77, 0.1)
          box(walls, white, n * 0.73, 1.21, j * 1.48, 0.06, 1.9, 0.09)
          box(top, '#abeee2', n * 0.79, 2.61, j * 0.8, 0.75, 0.16, 2).rotation.x = j * 0.55
          box(top, white, n * 0.79, 2.7, j * 0.8, 0.09, 0.14, 2).rotation.x = j * 0.55
        }
        box(walls, '#328475', j * 1.78, 1.2, 0, 0.15, 1.82, 2.95)
        box(walls, wood, 0, 0.65, j * 1.67, 3.65, 0.42, 0.49)
        for (let n = -4; n <= 4; n++) {
          ball(walls, '#4e9443', n * 0.39, 1, j * 1.68, 0.51, 0.67, 0.46)
          ball(walls, n % 2 ? '#ffbb37' : '#f75635', n * 0.39, 1.22, j * 1.81, 0.33)
        }
      }
      box(top, '#14786c', 0, 3.18, 0, 4, 0.19, 0.17)
      box(walls, '#255d59', 0, 1.21, 1.87, 0.84, 1.89, 0.12)
      ball(walls, gold, 0.24, 1.11, 2, 0.17)
    } else if (s.kind === 'Skyport') {
      for (const j of [-1, 1])
        for (const k of [-1, 1]) {
          cyl(walls, wood, j * 1.44, 1.66, k * 1.18, 0.32, 3.12)
          box(walls, dark, j * 1.44, 1.54, 0, 0.15, 0.17, 3.48).rotation.x = k * 0.74
        }
      for (let n = -4; n <= 4; n++)
        box(top, n % 2 ? '#cb7643' : '#e09756', n * 0.47, 3.24, 0, 0.46, 0.23, 3.45)
      for (const j of [-1, 1]) {
        box(top, '#276785', j * 1.87, 3.8, 0, 0.14, 0.17, 3.45)
        for (let n = -2; n <= 2; n++) box(top, white, j * 1.87, 3.5, n * 0.77, 0.09, 0.73, 0.09)
      }
      for (let n = 0; n < 8; n++) box(walls, '#ffbe51', 0, 0.45 + n * 0.36, 1.4, 1.09, 0.1, 0.16)
      for (const j of [-1, 1]) box(walls, dark, j * 0.53, 1.72, 1.4, 0.12, 2.96, 0.14)
      cyl(top, dark, 1.1, 4.47, -0.85, 0.11, 2.7)
      for (let n = 0; n < 5; n++)
        cyl(
          top,
          n % 2 ? white : '#ff5248',
          1.22 + n * 0.29,
          5.5 - n * 0.07,
          -0.85,
          0.5 - n * 0.06,
          0.33,
        ).rotation.z = 1.32
    } else if (s.kind === 'Clocktower') {
      box(walls, '#dd7851', 0, 2.41, 0, 2.45, 4.45, 2.45)
      for (let j of [-1, 1])
        for (let k of [-1, 1]) box(walls, white, j * 1.19, 2.44, k * 1.19, 0.23, 4.3, 0.23)
      for (let y of [0.57, 2.4, 4.56]) box(walls, dark, 0, y, 0, 2.83, 0.23, 2.83)
      box(walls, dark, 0, 1.33, 1.26, 0.95, 1.84, 0.19)
      cyl(walls, gold, 0, 3.48, 1.35, 1.89, 0.26).rotation.x = pi / 2
      cyl(walls, white, 0, 3.48, 1.5, 1.51, 0.15).rotation.x = pi / 2
      for (let j = 0; j < 12; j++)
        ball(
          walls,
          dark,
          0.63 * Math.sin((j * pi) / 6),
          3.48 + 0.63 * Math.cos((j * pi) / 6),
          1.59,
          0.11,
        )
      hands = group(g, 0, 3.48, 1.63)
      box(hands, dark, 0, 0.25, 0, 0.08, 0.58, 0.1)
      hour = group(g, 0, 3.48, 1.66)
      box(hour, dark, 0, 0.16, 0, 0.12, 0.42, 0.11)
      ball(hour, gold, 0, 0, 0.05, 0.18)
      shape(top, new T.ConeGeometry(2.42, 3, 4), '#34627d', 0, 6.1, 0, 1).rotation.y = pi / 4
      ball(top, gold, 0, 7.61, 0, 0.48)
    } else if (s.kind === 'Market') {
      for (let sign of [-1, 1]) {
        for (let j of [-1, 1]) box(walls, wood, sign * 1.68, 1.56, j * 1.36, 0.19, 2.7, 0.19)
        box(walls, dark, 0, 2.72, sign * 1.35, 3.7, 0.19, 0.19)
        box(walls, wood, sign * 1.62, 0.77, 0, 0.42, 0.9, 2.7)
        for (let n = 0; n < 9; n++) {
          const color = n % 2 ? '#fff0cb' : '#148d8a'
          box(top, color, (n - 4) * 0.47, 3.32, sign * 0.91, 0.48, 0.16, 2.22).rotation.x =
            sign * 0.49
          ball(top, color, (n - 4) * 0.47, 2.74, sign * 1.9, 0.51, 0.53, 0.23)
        }
      }
      box(walls, wood, 0, 0.8, 1.34, 3.5, 0.9, 0.67)
      for (let k = -4; k <= 4; k++)
        ball(walls, k < 0 ? '#ffb146' : '#e65937', k * 0.34, 1.36, 1.35, 0.36)
      box(top, dark, 0, 2.72, 1.98, 1.25, 0.63, 0.15)
      ball(top, gold, 0, 2.72, 2.1, 1, 0.42, 0.25)
      for (let j = -1; j <= 1; j++)
        box(top, white, j * 0.23, 2.76, 2.22, 0.07, 0.24, 0.06).rotation.z = -0.4
    } else if (mill) {
      shape(walls, new T.CylinderGeometry(1.25, 1.93, 5, 12), white, 0, 2.65, 0, 1, 1, 1)
      for (let y of [1, 3.25, 5]) cyl(walls, wood, 0, y, 0, 4.1 - y * 0.27, 0.23)
      shape(top, cone, roof, 0, 6.1, 0, 3.75, 2.35, 3.75)
      ball(top, gold, 0, 7.36, 0, 0.46)
      sails = group(g, 0, 4.75, 2.1)
      for (let k = 0; k < 4; k++) {
        let blade = group(sails)
        blade.rotation.z = (k * pi) / 2
        box(blade, dark, 0, 1.79, 0, 0.14, 3.58, 0.15)
        box(blade, white, 0.38, 2.32, 0, 0.7, 2.34, 0.1)
        for (let j = 0; j < 5; j++) box(blade, wood, 0.36, 1.2 + j * 0.57, 0.07, 0.79, 0.06, 0.06)
      }
      cyl(sails, wood, 0, 0, 0.12, 0.63, 0.58).rotation.x = pi / 2
      batch(sails)
    } else {
      box(walls, white, 0, 1.52, 0, 3.65, 2.68, 3)
      for (let j of [-1, 1]) {
        for (let k of [-1, 1]) box(walls, wood, 1.76 * j, 1.5, k * 1.46, 0.22, 2.75, 0.23)
        box(walls, wood, 0, 2.7, j * 1.5, 3.8, 0.2, 0.2)
        if (j === 1)
          for (let k = 0; k < 10; k++)
            box(top, white, 0, 2.83 + k * 0.15, 0, 3.6 - k * 0.35, 0.16, 3.02)
        for (let k = 0; k < 6; k++) {
          let x = 0.19 + k * 0.395
          box(
            top,
            k % 2 ? c : new T.Color(c).multiplyScalar(0.84),
            x * j,
            4.48 - x * 0.79,
            0,
            0.6,
            0.27,
            3.93,
          ).rotation.z = -j * 0.68
        }
        box(top, dark, j * 1.19, 3.46, 1.98, 3.13, 0.2, 0.18).rotation.z = -j * 0.68
        for (let k = 0; k < 3; k++) {
          box(walls, wood, j * 1.86, 1.64, (k - 1) * 0.82, 0.12, 1.12, 0.68)
          box(walls, '#ffbd45', j * 1.94, 1.64, (k - 1) * 0.82, 0.08, 0.88, 0.48)
        }
      }
      box(top, c, 0, 4.57, 0, 0.42, 0.33, 4)
      cyl(top, dark, 0, 3.37, 1.54, 0.75, 0.14).rotation.x = pi / 2
      cyl(top, '#ffb539', 0, 3.37, 1.62, 0.51, 0.1).rotation.x = pi / 2
      box(top, '#a85639', 1.07, 4, -0.71, 0.62, 1.87, 0.62)
      box(top, '#eed1a4', 1.07, 4.93, -0.71, 0.82, 0.26, 0.82)
      for (let k = 0; k < 4; k++) smoke.push({ p: ball(g, '#fffbec', 1, 5, -0.7, 0.35), site: i })
      for (let j of [-1, 1]) {
        box(walls, dark, j * 1.12, 1.53, 1.54, 0.86, 1.07, 0.16)
        box(walls, '#ffc24f', j * 1.12, 1.53, 1.64, 0.7, 0.88, 0.1)
        box(walls, wood, j * 1.12, 1.53, 1.72, 0.075, 0.95, 0.08)
        box(walls, wood, j * 1.12, 1.53, 1.72, 0.8, 0.08, 0.08)
        box(walls, wood, j * 1.12, 0.93, 1.73, 1, 0.23, 0.43)
        for (let k = -1; k <= 1; k++)
          ball(walls, k ? '#fe6165' : gold, j * 1.12 + k * 0.3, 1.14, 1.81, 0.31)
      }
      if (i === 2)
        for (let k = -4; k <= 4; k++)
          box(
            walls,
            k % 2 ? '#fff6e4' : '#fa6845',
            k * 0.41,
            2.39,
            2,
            0.41,
            0.14,
            1.13,
          ).rotation.x = 0.32
    }
    if (i < 7) {
      box(walls, dark, 0, 1, 1.58, 1, 2, 0.23)
      box(walls, wood, 0, 1, 1.74, 0.79, 1.78, 0.14)
      ball(walls, gold, 0.26, 1, 1.84, 0.14)
      box(base, '#debe94', 0, 0.18, 1.89, 1.4, 0.31, 0.56)
    }
    for (let part of [base, walls, top]) batch(part)
    // Keep the wreck, temporary framing and permanent repairs separate for playback.
    const wreck = group(g),
      frame = group(g),
      scaffold = group(g),
      upgrade = group(g)
    const ash = random(830 + i)
    box(wreck, '#493c42', 0, 0.38, 0, 3.86, 0.13, 3.18)
    for (let j = 0; j < 26; j++) {
      const m = box(
        wreck,
        j % 3 ? '#6a5050' : '#b65d40',
        ash() * 3.4 - 1.7,
        0.47 + ash() * 0.3,
        ash() * 2.8 - 1.4,
        0.35 + ash() * 0.52,
        0.34,
        0.46,
      )
      m.rotation.set(ash() * 0.4, ash() * pi, ash() * 0.6)
    }
    for (const sign of [-1, 1]) {
      const post = box(wreck, '#392f34', sign * 1.55, 1, -1.1, 0.28, 2 + sign * 0.55, 0.26)
      post.rotation.z = sign * 0.19
      box(wreck, '#462e29', 0, 0.92, sign * 0.72, 3.65, 0.25, 0.3).rotation.z = sign * 0.28
      for (const k of [-1, 1]) {
        box(frame, wood, sign * 1.65, 1.5, 1.35 * k, 0.2, 2.9, 0.2)
        box(frame, '#f0b662', 0, 2.76, 1.35 * k, 3.6, 0.18, 0.18)
        box(scaffold, wood, sign * 2, 1.65, 1.6 * k, 0.15, 3.3, 0.15)
      }
      box(frame, wood, sign * 1.65, 1.6, 0, 0.16, 0.17, 3.68).rotation.x = sign * 0.69
      box(scaffold, '#ffd07c', sign * 2, 2.4, 0, 0.69, 0.16, 3.86)
      box(scaffold, wood, sign * 2, 1.5, 0, 0.14, 0.16, 4.1).rotation.x = sign * 0.7
      box(upgrade, '#ffcd57', sign * 1.64, 1.45, 1.61, 0.17, 2.54, 0.16)
    }
    for (let k = 0; k < 8; k++)
      box(wreck, k % 2 ? '#aa6751' : '#804433', 1.12, 0.54 + k * 0.26, -0.69, 0.72, 0.25, 0.65)
    for (let k = 0; k < 5; k++) box(scaffold, '#f4cb8a', 0, 0.5 + k * 0.43, 1.93, 1.08, 0.12, 0.16)
    for (let k of [-1, 1]) box(scaffold, wood, k * 0.49, 1.47, 1.93, 0.12, 2.6, 0.13)
    box(upgrade, dark, 0, 2.41, 1.89, 1.3, 0.56, 0.16)
    for (let j = -1; j <= 1; j++) ball(upgrade, gold, j * 0.37, 2.41, 2, 0.26)
    for (const part of [wreck, frame, scaffold, upgrade]) batch(part)
    return { g, base, walls, top, wreck, frame, scaffold, upgrade }
  })
  const stacks = [...yards, { x: 15, z: 0 }].map(({ x, z }) => {
    const rack = group(scene, x, 0, z)
    for (let j = 0; j < 6; j++) {
      const m = box(
        rack,
        j % 2 ? wood : '#dd9455',
        0,
        0.14 + Math.floor(j / 2) * 0.23,
        j % 2 ? 0.16 : -0.16,
        1.65,
        0.21,
        0.28,
      )
      m.rotation.y = 0.14
    }
    for (const j of [-1, 1]) box(rack, dark, 0.54 * j, 0.4, 0, 0.09, 0.78, 0.79)
    batch(rack)
    return rack
  })
  const actors = []
  function actor(a) {
    let i = a.i,
      c = colors[i % 8],
      skin = ['#ffbe88', '#f7a575', '#965035', '#ffd19a'][i % 4],
      hair = ['#773929', '#392535', '#412428', '#c75f25'][i % 4]
    let g = group(),
      body = group(g),
      limbs = []
    for (let j of [-1, 1]) {
      let leg = group(g, 0.16 * j, 0.54, 0)
      limbs.push(leg)
      cyl(leg, '#344054', 0, -0.17, 0, 0.24, 0.37)
      ball(leg, dark, 0, -0.39, 0.06, 0.32, 0.29, 0.42)
      let arm = group(g, j * 0.4, 1, 0)
      limbs.push(arm)
      cyl(arm, c, 0, -0.14, 0, 0.23, 0.38)
      ball(arm, skin, 0, -0.39, 0, 0.26)
    }
    shape(body, new T.CylinderGeometry(0.31, 0.41, 0.62, 10), c, 0, 0.79, 0, 1, 1, 1)
    cyl(body, '#fff5bf', 0, 1.08, 0, 0.76, 0.11)
    ball(body, skin, 0, 1.52, 0.025, 1.08, 1.01, 1.04)
    ball(body, hair, 0, 1.68, -0.12, 1.19, 1.1, 1.09)
    for (let j of [-1, 1]) {
      ball(body, '#261927', j * 0.205, 1.51, 0.483, 0.094, 0.157, 0.091)
      ball(body, '#eb795b', j * 0.345, 1.395, 0.38, 0.145, 0.08, 0.065)
      ball(body, skin, 0.5 * j, 1.45, 0, 0.23)
      ball(body, hair, 0.43 * j, 1.78, 0.21, 0.28, 0.42, 0.4)
    }
    for (let j = -1; j < 2; j++) ball(body, hair, j * 0.24, 1.87, 0.36, 0.41, 0.34, 0.3)
    if (i % 4 === 1) {
      shape(body, cone, c, 0, 2.31, 0, 1.12, 1.14, 1.12).rotation.z = 0.19
      cyl(body, c, 0, 1.96, 0, 1.55, 0.14)
      ball(body, gold, -0.1, 2.88, 0, 0.2)
    } else if (i % 4 === 2) {
      for (let j of [-1, 1]) ball(body, hair, j * 0.5, 1.9, 0, 0.57)
      for (let j = -2; j < 3; j++) ball(body, j % 2 ? white : gold, j * 0.21, 1.99, 0.33, 0.23)
    } else {
      cyl(body, i % 4 === 3 ? gold : c, 0, 1.98, 0.12, 1.26, 0.14)
      ball(body, i % 4 === 3 ? gold : c, 0, 2, 0, 1.12, 0.67, 1.11)
      ball(body, white, 0, 2.33, 0, 0.16)
    }
    let bread = ball(g, '#eca242', 0, 0.9, 0.54, 0.68, 0.35, 0.35)
    let pack = box(g, wood, 0, 0.87, -0.43, 0.57, 0.62, 0.36)
    let heart = group(g, 0, 2.85, 0)
    for (let j of [-1, 1])
      ball(heart, '#ff3564', j * 0.13, 0, 0, 0.36, 0.53, 0.28).rotation.z = -j * 0.68
    const crown = group(g, 0, 3.18, 0)
    cyl(crown, '#ffb81c', 0, 0, 0, 0.71, 0.16)
    for (let j = 0; j < 6; j++)
      shape(
        crown,
        cone,
        '#ffdc39',
        0.29 * Math.sin((j * pi) / 3),
        0.16,
        0.29 * Math.cos((j * pi) / 3),
        0.22,
        0.36,
        0.22,
      )
    ball(crown, '#ef4563', 0, 0.09, 0.36, 0.15)
    batch(crown)
    batch(body)
    const timber = group(g, 0, 1.02, 0.65)
    for (let k = 0; k < 3; k++)
      box(timber, k === 1 ? wood : '#fac279', 0, k * 0.15, 0, 1.84, 0.14, 0.36)
    batch(timber)
    const mallet = group(limbs[3], 0, -0.38, 0.03)
    box(mallet, wood, 0, 0, 0.21, 0.1, 0.1, 0.64)
    box(mallet, '#6c7482', 0, 0, 0.5, 0.25, 0.48, 0.24)
    const mower = group(g, 0, 0.56, 0.6)
    box(mower, '#4d8f6a', 0, 0.12, 0, 1.05, 0.26, 0.52)
    box(mower, '#d6e6a7', 0, 0.02, 0.3, 0.85, 0.14, 0.18)
    for (const x of [-0.34, 0.34]) {
      cyl(mower, '#263444', x, -0.02, 0.26, 0.28, 0.12).rotation.z = Math.PI / 2
      cyl(mower, '#263444', x, -0.02, -0.26, 0.28, 0.12).rotation.z = Math.PI / 2
    }
    box(mower, '#7b5d3b', 0, 0.55, -0.38, 0.08, 0.95, 0.08).rotation.x = 0.14
    box(mower, '#7b5d3b', 0, 0.98, -0.54, 0.72, 0.08, 0.08)
    const rod = group(limbs[3], 0, -0.4, 0.05)
    cyl(rod, '#7d5e42', 0, 0.45, 0.16, 0.045, 1.45).rotation.x = 0.46
    cyl(rod, '#d7efff', 0, -0.18, 0.96, 0.012, 0.86).rotation.x = 0.46
    const towel = box(g, '#ff986e', 0, 0.08, 0.32, 1.12, 0.06, 0.64)
    const book = group(limbs[2], 0, 0.05, 0.14)
    box(book, '#f4efe0', 0, 0, 0, 0.32, 0.1, 0.42)
    box(book, '#be5e5f', 0.01, 0.06, 0, 0.26, 0.025, 0.36)
    // Keep the articulated root intact. Rebatching flattens instance transforms
    // and detaches animated limbs and props from their visibility controls.
    for (const prop of [book, mower, mallet, rod, heart]) batch(prop)
    return { g, body, limbs, pack, bread, heart, crown, timber, mallet, mower, rod, towel, book }
  }
  const trail = new T.InstancedMesh(tube, new T.MeshStandardMaterial({ color: '#eaba76' }), 5000)
  trail.receiveShadow = true
  trail.frustumCulled = false
  scene.add(trail)
  let dummy = new T.Object3D(),
    trailTime = -1
  function paths(w) {
    let count = 0
    for (let [key, v] of Object.entries(w.wear)) {
      if (v < 0.65 || count >= 5000) continue
      let [x, z] = key.split(',').map((n) => n / 2)
      let k = Math.min(1.85, 0.52 + v * 0.29)
      dummy.position.set(x, 0.009 + count * 0.00001, z)
      dummy.scale.set(k, 0.02, k)
      dummy.updateMatrix()
      trail.setMatrixAt(count++, dummy.matrix)
    }
    trail.count = count
    trail.instanceMatrix.needsUpdate = true
  }
  const ring = new T.Mesh(
    new T.RingGeometry(0.76, 0.86, 40),
    new T.MeshBasicMaterial({ color: 0xfff695 }),
  )
  ring.rotation.x = -pi / 2
  scene.add(ring)
  const balloon = group()
  for (let j = 0; j < 12; j++) {
    shape(
      balloon,
      new T.SphereGeometry(1, 3, 12, (j * pi) / 6, pi / 6),
      j % 2 ? '#ff6049' : '#ffe3a4',
      0,
      4.4,
      0,
      1.91,
      2.24,
      1.91,
    )
  }
  cyl(balloon, '#b44537', 0, 2.37, 0, 1.42, 0.36)
  cyl(balloon, gold, 0, 2.18, 0, 1.32, 0.13)
  box(balloon, wood, 0, 0.58, 0, 1.46, 1.02, 1.28)
  box(balloon, dark, 0, 1.03, 0, 1.59, 0.16, 1.39)
  for (const j of [-1, 1])
    for (const k of [-1, 1]) cyl(balloon, dark, j * 0.56, 1.63, k * 0.52, 0.055, 1.27)
  batch(balloon)
  const bunting = group(scene, -7, 0, 8)
  for (const j of [-1, 1]) {
    cyl(bunting, wood, j * 3, 1.81, 2.56, 0.13, 3.62)
    ball(bunting, gold, j * 3, 3.68, 2.56, 0.3)
    for (let n = 0; n < 7; n++) {
      const flag = shape(
        bunting,
        cone,
        [gold, '#da395b', '#16b59a', white][n % 4],
        j * (0.2 + 0.43 * n),
        3.12 + n * 0.05,
        2.56,
        0.44,
        0.52,
        0.14,
      )
      flag.rotation.x = pi
    }
  }
  batch(bunting)
  const confetti = Array.from({ length: 62 }, (_, i) =>
    box(scene, colors[i % 8], 0, 0, 0, 0.15, 0.22, 0.055),
  )
  const flames = plots.map(() => {
    let g = group()
    for (let i = 0; i < 14; i++)
      shape(
        g,
        cone,
        i % 2 ? '#ff4a0c' : '#ffcb18',
        Math.sin(i * 8) * 1.63,
        2,
        Math.cos(i * 8) * 1.56,
        1.1,
        4,
        1.1,
      )
    return g
  })
  let rain = group()
  for (let i = 0; i < 1100; i++)
    box(rain, '#b2eaff', r() * 42 - 21, r() * 24, r() * 36 - 20, 0.028, 0.56, 0.027).rotation.z =
      0.23
  batch(rain)
  rain.children[0].castShadow = false
  let sparks = Array.from({ length: 42 }, () => ball(scene, gold, 0, 0, 0, 0.2)),
    burst
  function fx(x, z, c) {
    burst = { x, z, c, start: performance.now() }
    sparks.forEach((p, i) => (p.material = materials.get(i % 2 ? gold : white)))
  }
  let view = { x: 0, z: -1.7, zoom: 1, yaw: 0, tilt: 0.57 },
    focus = new T.Vector3(),
    zoom = 1
  function resize() {
    renderer.setSize(innerWidth, innerHeight, false)
    cam.aspect = innerWidth / innerHeight
    cam.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize', resize)
  const ray = new T.Raycaster()
  function pick(x, y) {
    ray.setFromCamera({ x: (2 * x) / innerWidth - 1, y: 1 - (2 * y) / innerHeight }, cam)
    let p = new T.Vector3()
    ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), p)
    return p
  }
  function screen(x, y, z) {
    let p = new T.Vector3(x, y, z).project(cam)
    return { x: ((p.x + 1) * innerWidth) / 2, y: ((1 - p.y) * innerHeight) / 2 }
  }
  // The landscape is static. Only the construction pieces and regional actors move.
  const regionLayer = group()
  const settlements = provinces.map((p) => {
    const root = group(regionLayer, p.x, 0, p.z)
    const plaza = group(root)
    cyl(plaza, '#e3bb79', 0, 0.02, 0, 11, 0.05, 9)
    cyl(plaza, wood, 0, 2, -1, 0.16, 4)
    box(plaza, p.color, 0.95, 3.55, -1, 1.95, 0.94, 0.12)
    box(plaza, white, 0.91, 3.54, -0.91, 0.52, 0.51, 0.08)
    const [field, trees, stone] = nodes(p.id)
    if (p.id >= 3) {
      for (let j = -2; j <= 2; j++)
        box(plaza, '#f5b339', field.x - p.x + j * 0.52, 0.34, field.z - p.z, 0.42, 0.69, 3)
    }
    for (let j = -1; j <= 1; j++) {
      const x = trees.x - p.x + j * 1.3
      cyl(plaza, dark, x, 1, -3, 0.39, 2)
      shape(plaza, cone, pineColors[1], x, 2.35, -3, 2.4, 3 + j * 0.47, 2.4)
      ball(
        plaza,
        j ? '#818395' : '#b1aec2',
        stone.x - p.x + j,
        0.42,
        2 + j * 0.55,
        1.65,
        1.5 + j * 0.48,
        1.45,
      )
    }
    for (const point of nodes(p.id)) {
      let d = Math.hypot(point.x - p.x, point.z - p.z)
      for (let j = 4; j < d; j += 0.56)
        cyl(plaza, '#e8c284', ((point.x - p.x) * j) / d, 0.04, ((point.z - p.z) * j) / d, 1, 0.03)
    }
    batch(plaza)
    const plots = [
      [-3, 0],
      [3, 0],
      [-3, 3.3],
      [0, -3.7],
      [3, 3.3],
    ].map(([x, z], i) => {
      const home = group(root, x, 0, z),
        h = i === 3 ? 3.6 : 1.86
      const base = group(home),
        walls = group(home),
        top = group(home)
      box(base, '#9a9485', 0, 0.24, 0, 2.55, 0.5, 2.3)
      for (const j of [-1, 1]) for (const k of [-1, 1]) box(base, wood, j, 1, k, 0.14, 1.9, 0.14)
      box(walls, white, 0, h / 2 + 0.35, 0, 2.18, h, 2.04)
      box(walls, dark, 0, 0.92, 1.06, 0.6, 1.18, 0.13)
      for (const j of [-1, 1]) {
        box(walls, '#4997a4', j * 0.72, 1.37, 1.08, 0.43, 0.55, 0.12)
        box(top, p.color, j * 0.66, h + 0.76, 0, 1.64, 0.24, 2.7).rotation.z = -j * 0.58
      }
      box(top, wood, 0.84, h + 1, -0.52, 0.44, 1.3, 0.46)
      if (i === 3) {
        cyl(top, white, 0, h + 1.85, 0, 1.22, 1.5)
        shape(top, cone, p.color, 0, h + 3, 0, 2, 1.6, 2)
      }
      for (const part of [base, walls, top]) batch(part)
      return [base, walls, top]
    })
    // The local building material determines the mature town's skyline.
    const landmark = group(root, p.x > 0 ? -5.35 : 5.35, 0, 0.6)
    const hub = group(root, landmark.position.x, 3.95, 2.16)
    if (p.rich === 0) {
      cyl(landmark, white, 0, 2.1, 0, 2.43, 4.2)
      shape(landmark, cone, p.color, 0, 5, 0, 3.2, 2.2, 3.2)
      for (let j = 0; j < 4; j++) {
        const blade = group(hub)
        blade.rotation.z = (j * pi) / 2
        box(blade, wood, 0, 1.43, 0, 0.16, 2.86, 0.16)
        box(blade, '#fff1b2', 0.3, 1.84, 0.05, 0.52, 1.92, 0.12)
      }
      ball(hub, dark, 0, 0, 0.08, 0.58)
      batch(hub)
    } else if (p.rich === 1) {
      for (let i of [-1, 1]) for (let j of [-1, 1]) box(landmark, dark, i, 1.8, j, 0.25, 3.6, 0.25)
      cyl(landmark, wood, 0, 4.23, 0, 2.88, 2.8)
      for (let k of [3.25, 5.1]) cyl(landmark, '#565173', 0, k, 0, 3, 0.27)
      shape(landmark, cone, p.color, 0, 6.22, 0, 3.5, 1.56, 3.5)
    } else {
      cyl(landmark, '#b9ad9e', 0, 2.32, 0, 2.75, 4.64)
      cyl(landmark, '#887e84', 0, 4.69, 0, 3.3, 0.52)
      for (let j = 0; j < 8; j++)
        box(
          landmark,
          '#b9ad9e',
          1.3 * Math.cos((j * pi) / 4),
          5.28,
          1.3 * Math.sin((j * pi) / 4),
          0.54,
          0.71,
          0.54,
        )
      box(landmark, dark, 0, 3.41, 1.36, 0.31, 0.97, 0.16)
      cyl(landmark, wood, 0, 5.88, 0, 0.16, 2.7)
      box(landmark, p.color, 0.86, 6.81, 0, 1.76, 0.8, 0.12)
    }
    batch(landmark)
    return { root, plots, landmark, hub }
  })
  // Fixed-size instance buffers bound draw calls independently of population.
  const marker = new T.Object3D()
  function instances(geo, max) {
    const mesh = new T.InstancedMesh(geo, new T.MeshStandardMaterial({ flatShading: true }), max)
    mesh.frustumCulled = false
    regionLayer.add(mesh)
    return mesh
  }
  const beads = instances(orb, 710),
    blocks = instances(cube, 330),
    caps = instances(tube, 110)
  const shade = new T.Color()
  function put(mesh, color, x, y, z, sx, sy, sz) {
    marker.position.set(x, y, z)
    marker.scale.set(sx, sy, sz)
    marker.updateMatrix()
    mesh.setColorAt(mesh.count, shade.set(color))
    mesh.setMatrixAt(mesh.count++, marker.matrix)
  }
  function renderRegion(w) {
    const snap = w.valleyFrame,
      realm = w.realm
    regionLayer.visible = !!(snap || realm)
    if (!regionLayer.visible) return
    settlements.forEach(({ root, plots, landmark, hub }, i) => {
      const t = realm?.towns[i]
      const level = t
        ? t.founded === null
          ? -1
          : t.houses + (t.build?.progress || 0)
        : snap.levels[i]
      root.visible = level >= 0
      landmark.visible = level >= 5
      hub.visible = landmark.visible
      hub.rotation.z = w.t * 1.1
      plots.forEach((parts, j) => parts.forEach((part, k) => (part.visible = level > j + k * 0.33)))
    })
    beads.count = blocks.count = caps.count = 0
    function actor(id, x, z, home, bundle, travel) {
      const color = provinces[home]?.color || '#c17b39'
      const bob = Math.abs(Math.sin(w.t * 6 + id)) * 0.14
      const skin = ['#ffcc94', '#c78050', '#975541', '#ffe4b5'][id % 4]
      put(beads, color, x, 0.67 + bob, z, 0.83, 0.95, 0.73)
      put(beads, skin, x, 1.24 + bob, z, 0.79, 0.8, 0.76)
      put(caps, travel ? '#ffd264' : color, x, 1.63 + bob, z, 0.97, 0.24, 0.94)
      for (const side of [-1, 1])
        put(
          blocks,
          dark,
          x + side * 0.19,
          0.19 + side * Math.sin(w.t * 6 + id) * 0.12,
          z,
          0.24,
          0.34,
          0.29,
        )
      for (const side of [-1, 1]) {
        put(beads, dark, x + side * 0.135, 1.3 + bob, z + 0.36, 0.084, 0.113, 0.09)
        put(
          beads,
          skin,
          x + side * 0.39,
          0.72 + bob,
          z + side * 0.18 * Math.sin(w.t * 6 + id),
          0.23,
          0.34,
          0.25,
        )
      }
      if (bundle >= 0)
        put(
          blocks,
          ['#ffcd43', '#ae6635', '#8e95b0'][bundle],
          x,
          0.86 + bob,
          z + 0.44,
          0.67,
          0.6,
          0.5,
        )
      if (travel) put(beads, '#ffd967', x, 2.19 + bob, z, 0.37, 0.47, 0.37)
    }
    if (realm)
      for (const a of realm.folk)
        actor(
          a.id,
          a.x,
          a.z,
          a.trip?.kind === 'found' ? a.trip.dest : a.home,
          a.trip?.cargo?.good ?? (a.load ? a.job : -1),
          !!a.trip,
        )
    else for (const a of snap.folk) actor(...a)
    for (const mesh of [beads, blocks, caps]) {
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  }

  const live = w
  let replayWear = null
  const harborScene = group(),
    pier = group(harborScene, rx(7) - 2.15, 0, 7)
  const coral = '#f44955',
    teal = '#138b9e',
    navy = '#273160',
    butter = '#ffcb35'
  for (let i = -4; i <= 4; i++)
    box(pier, i % 2 ? '#ed9951' : '#ffd18c', 0, 0.16, i * 0.25, 2.5, 0.2, 0.23)
  for (let x of [-1, 1])
    for (let z of [-1, 1]) {
      cyl(pier, dark, x, 0.08, z, 0.2, 1.5)
      cyl(pier, white, x, 0.62, z, 0.22, 0.12)
    }
  for (let z of [-1, 1]) cyl(pier, teal, -0.82, 1.22, z, 0.12, 2.2)
  for (let i = -3; i <= 3; i++) {
    const c = i % 2 ? coral : white
    box(pier, c, -0.82, 2.36, i * 0.34, 1.64, 0.16, 0.345).rotation.z = -0.18
    ball(pier, c, -0.02, 2.15, i * 0.34, 0.19, 0.37, 0.34)
  }
  batch(pier)
  function makeSkiff() {
    const skiff = group(harborScene)
    box(skiff, navy, 0, 0.25, 0, 1.48, 0.62, 2.95)
    box(skiff, coral, 0, 0.46, 0, 1.6, 0.21, 3.1)
    box(skiff, '#ecb472', 0, 0.58, 0, 1.47, 0.1, 2.98)
    for (let x of [-0.78, 0.78]) {
      for (let z of [-1, 0, 1]) ball(skiff, white, x, 0.36, z, 0.3, 0.45, 0.3)
      box(skiff, white, x, 0.7, 0, 0.09, 0.18, 3.1)
    }
    cyl(skiff, wood, 0, 2.08, -0.42, 0.1, 3)
    for (let i = 0; i < 9; i++) {
      const width = 1.68 - i * 0.13
      box(
        skiff,
        i % 3 === 0 ? coral : white,
        0,
        1.41 + i * 0.21,
        -0.42 - 0.32 * Math.sin((pi * i) / 9),
        width,
        0.22,
        0.09,
      )
    }
    box(skiff, butter, 0.36, 3.48, -0.42, 0.74, 0.32, 0.09)
    for (let i = 0; i < 3; i++) {
      box(skiff, wood, (i - 1) * 0.44, 0.86, 0.89, 0.4, 0.5, 0.67)
      box(skiff, butter, (i - 1) * 0.44, 0.89, 0.89, 0.41, 0.1, 0.7)
    }
    batch(skiff)
    return skiff
  }
  const skiff = makeSkiff(),
    voyager = makeSkiff()
  voyager.scale.setScalar(0.84)
  const marketScene = group(),
    stallMeshes = stalls.map(([x, z], i) => {
      const color = ports[i].color,
        g = group(marketScene, x, 0, z),
        base = group(g),
        trim = group(g),
        upper = group(g),
        crates = [],
        glow = new T.Mesh(
          new T.OctahedronGeometry(0.17),
          new T.MeshBasicMaterial({ color: '#fff0a0' }),
        )
      box(base, '#d8b47a', 0, 0.08, 0.25, 2.5, 0.16, 2.2)
      box(base, '#8d5233', 0, 0.58, 0.7, 2.1, 0.86, 0.46)
      box(base, '#f4d79c', 0, 1.05, 0.7, 2.25, 0.14, 0.56)
      box(base, color, 0, 1.32, -0.72, 1.95, 1.5, 0.16)
      for (const sx of [-0.96, 0.96])
        for (const sz of [-0.62, 0.6]) cyl(base, '#5e3b2c', sx, 1.45, sz, 0.14, 2.75)
      for (let j = 0; j < 5; j++) {
        const stripe = box(
          g,
          j % 2 ? '#fff4d8' : color,
          (j - 2) * 0.5,
          2.72,
          0.22,
          0.52,
          0.16,
          2.02,
        )
        stripe.rotation.x = 0.16
      }
      for (let j = 0; j < 5; j++)
        ball(trim, j % 2 ? '#fff4d8' : color, (j - 2) * 0.5, 2.53, 1.18, 0.27, 0.24, 0.12)
      box(upper, '#f4d79c', 0, 3.42, -0.22, 1.85, 1.05, 1.4)
      box(upper, color, 0, 4.02, -0.22, 2.05, 0.2, 1.62)
      box(upper, '#fff4d8', -0.48, 3.52, 0.5, 0.42, 0.42, 0.1)
      box(upper, '#fff4d8', 0.48, 3.52, 0.5, 0.42, 0.42, 0.1)
      box(base, color, 0, 1.42, 1.02, 1.15, 0.46, 0.12)
      glow.position.set(0, 2.24, 1.2)
      g.add(glow)
      for (const [cx, cz] of [
        [1.26, 0.55],
        [1.26, -0.08],
        [-1.26, 0.55],
        [-1.26, -0.08],
      ]) {
        const c = group(g, cx, 0, cz)
        box(c, '#b87b42', 0, 0.3, 0, 0.56, 0.52, 0.56)
        box(c, '#f4d79c', 0, 0.57, 0, 0.58, 0.08, 0.58)
        crates.push(c)
      }
      return { g, trim, upper, crates, glow }
    })
  const whale = group()
  ball(whale, '#8f82dc', 0, 0, 0, 3.3, 1.45, 1.9)
  ball(whale, '#f0e7ff', 0, -0.32, 0.02, 2.75, 0.78, 1.62)
  ball(whale, '#8f82dc', -1.96, 0.24, 0, 0.9, 0.72, 1.45)
  ball(whale, '#8f82dc', 0.05, -0.14, 1.02, 1.05, 0.28, 0.62)
  ball(whale, '#8f82dc', 0.05, -0.14, -1.02, 1.05, 0.28, 0.62)
  for (const sz of [-0.82, 0.82]) {
    ball(whale, '#2c2a52', 1.24, 0.32, sz, 0.26)
    ball(whale, '#fff7ef', 1.31, 0.39, sz, 0.09)
  }
  for (let j = 0; j < 3; j++) ball(whale, '#5e54b4', -0.7 - j * 0.35, 0.68, 0, 0.42, 0.2, 0.9)
  function duck(big) {
    const g = group(harborScene)
    ball(g, butter, 0, 0.47, 0, 1.4, 1.04, 1.76)
    ball(g, butter, 0, 1.17, 0.48, 1.18, 1.22, 1.13)
    ball(g, '#ff7521', 0, 1.04, 1.05, 0.88, 0.29, 0.6)
    for (const s of [-1, 1]) {
      ball(g, '#ff9e25', s * 0.62, 0.55, -0.12, 0.38, 0.66, 1.12)
      ball(g, navy, s * 0.32, 1.31, 0.93, 0.16)
      ball(g, white, s * 0.31, 1.35, 0.998, 0.055)
    }
    if (big) {
      cyl(g, navy, 0, 1.68, 0.47, 1.36, 0.12)
      cyl(g, navy, 0, 1.95, 0.47, 0.91, 0.56)
      cyl(g, coral, 0, 1.79, 0.47, 0.93, 0.15)
      ball(g, butter, 0, 1.87, 0.925, 0.22)
    }
    batch(g)
    return g
  }
  const admiral = duck(true),
    flock = Array.from({ length: 9 }, () => duck(false))
  admiral.scale.setScalar(1.57)
  const fair = group(harborScene, rx(10) + 3.65, 0, 10)
  fair.rotation.y = -0.4
  const stand = group(fair)
  for (let s of [-1, 1])
    for (let z of [-0.55, 0.55])
      box(stand, teal, s * 0.86, 1.91, z, 0.33, 4.35, 0.3).rotation.z = s * 0.43
  box(stand, navy, 0, 0.21, 0, 4.48, 0.46, 1.85)
  batch(stand)
  const spinner = group(fair, 0, 3.86, 0)
  for (let z of [-0.45, 0.45])
    shape(spinner, new T.TorusGeometry(2.78, 0.11, 6, 40), coral, 0, 0, z, 1)
  for (let j = 0; j < 8; j++) {
    let a = (j * pi) / 4
    box(spinner, white, 1.4 * Math.cos(a), 1.4 * Math.sin(a), 0, 2.86, 0.13, 0.13).rotation.z = a
    ball(spinner, butter, 2.78 * Math.cos(a), 2.78 * Math.sin(a), 0.47, 0.34)
  }
  ball(spinner, butter, 0, 0, 0, 1.22, 1.22, 1.65)
  batch(spinner)
  const cars = Array.from({ length: 8 }, (_, i) => {
    const g = group(fair),
      c = [coral, teal, butter, '#a875ff'][i % 4]
    for (let x of [-0.46, 0.46]) cyl(g, navy, x, -0.4, 0, 0.07, 0.91)
    box(g, c, 0, -0.79, 0, 1.07, 0.56, 0.9)
    box(g, white, 0, -0.59, 0, 1.1, 0.1, 0.95)
    shape(g, cone, c, 0, 0.03, 0, 1.42, 0.46, 1.23)
    batch(g)
    return g
  })
  const grove = Array.from({ length: 12 }, (_, i) => {
    const [x, z] = [
      [3, 6],
      [1, 8],
      [-2, 10],
      [-4, 11],
      [-9, 3],
      [-11, 1],
      [-4, -7],
      [-1, -6],
      [-10, -7],
      [-14, 10],
      [0, 14],
      [6, 13],
    ][i]
    const g = group(harborScene, x, 0, z)
    cyl(g, wood, 0, 1, 0, 0.28, 2.16)
    for (let j = 0; j < 4; j++) {
      const a = j * 2.4
      ball(
        g,
        j % 2 ? '#6759c5' : '#ac76eb',
        0.5 * Math.cos(a),
        1.78 + j * 0.26,
        0.5 * Math.sin(a),
        1.61,
        1.52,
        1.55,
      )
    }
    for (let j = 0; j < 9; j++)
      ball(g, '#84ffff', Math.cos(j * 2.4), 1.76 + (j % 4) * 0.25, Math.sin(j * 2.4), 0.46)
    batch(g)
    const glow = new T.Mesh(
      new T.OctahedronGeometry(0.34),
      new T.MeshBasicMaterial({ color: '#afffff' }),
    )
    glow.position.y = 3.68
    g.add(glow)
    return g
  })
  const cross = group(harborScene, rx(4.5), 0, 4.5)
  const bulb = '#ffec83'
  for (let i = -8; i <= 8; i++) {
    const y = 0.45 - i * i * 0.005
    box(cross, i % 2 ? coral : '#db593b', i * 0.36, y, 0, 0.35, 0.16, 1.7)
    for (let s of [-1, 1]) {
      box(cross, navy, i * 0.36, y + 0.57, s * 0.8, 0.38, 0.09, 0.1)
      if (i % 4 === 0) {
        cyl(cross, teal, i * 0.36, y + 0.45, s * 0.8, 0.14, 1.02)
        ball(cross, bulb, i * 0.36, y + 1, s * 0.8, 0.31)
      }
    }
  }
  batch(cross)
  const lanterns = group(harborScene)
  for (let i = 0; i < 48; i++) {
    const lamp = group(lanterns)
    const glow = new T.Mesh(
      tube,
      new T.MeshBasicMaterial({ color: [0xff895e, 0xffdc64, 0xfff2a3][i % 3] }),
    )
    glow.scale.set(0.38, 0.47, 0.38)
    lamp.add(glow)
    cyl(lamp, coral, 0, -0.235, 0, 0.34, 0.06)
    cyl(lamp, coral, 0, 0.235, 0, 0.34, 0.06)
  }
  const pavers = new T.InstancedMesh(cube, new T.MeshStandardMaterial({ color: '#edd2ac' }), 3200)
  pavers.frustumCulled = false
  pavers.receiveShadow = true
  scene.add(pavers)
  function paving(w) {
    let count = 0
    if (w.harbor?.bridge)
      for (const [key, v] of Object.entries(w.wear)) {
        if (v < 3 || count >= 3200) continue
        const [x, z] = key.split(',').map((n) => n / 2)
        if (Math.abs(x - rx(z)) < 2.3) continue
        dummy.position.set(x, 0.08, z)
        dummy.scale.set(0.47, 0.06, 0.46)
        dummy.updateMatrix()
        pavers.setMatrixAt(count++, dummy.matrix)
      }
    pavers.count = count
    pavers.instanceMatrix.needsUpdate = true
  }
  // The barge and the rescue dinghy are separate articulated props. Only
  // rigid pieces are batched so the cargo and the shop can change hands.
  const hull = group(harborScene),
    deck = group(hull),
    shop = group(hull),
    tender = group(harborScene)
  const plum = '#512c49',
    cherry = '#ed4841',
    cream = '#fff1bf',
    bargeTeal = '#107b82'
  box(deck, plum, 0, 0.19, 0, 2.02, 0.47, 3.42)
  box(deck, bargeTeal, 0, 0.33, 0, 2.12, 0.28, 3.53)
  for (let j = -4; j <= 4; j++)
    box(deck, j % 2 ? '#d18647' : '#f8b663', 0, 0.51, j * 0.39, 2.19, 0.13, 0.37)
  for (const side of [-1, 1]) {
    for (const z of [-1.4, 1.4]) {
      cyl(deck, plum, side * 0.94, 0.79, z, 0.15, 0.67)
      ball(deck, cream, side * 1.05, 0.36, z, 0.34)
    }
    cyl(shop, plum, side * 0.88, 1.52, -0.48, 0.1, 2)
    cyl(shop, cream, side * 0.86, 1.55, 0.56, 0.08, 1.95)
  }
  box(shop, cherry, 0, 0.89, 0.47, 1.9, 0.68, 0.59)
  box(shop, cream, 0, 1.26, 0.47, 2.09, 0.13, 0.69)
  for (let i = -3; i <= 3; i++) {
    const c = i % 2 ? cream : cherry
    box(shop, c, i * 0.32, 2.39, -0.01, 0.325, 0.14, 2.06).rotation.x = 0.17
    ball(shop, c, i * 0.32, 2.15, 1, 0.34, 0.43, 0.19)
  }
  function loaf(g, x, y, z, scale) {
    const bread = group(g, x, y, z)
    ball(bread, '#e98427', 0, 0, 0, 1.34, 0.69, 0.68)
    for (let j = -1; j <= 1; j++)
      box(bread, cream, j * 0.31, 0.28, 0.04, 0.105, 0.12, 0.38).rotation.y = 0.41
    bread.scale.setScalar(scale)
    return bread
  }
  loaf(shop, 0, 2.84, 0, 1.05)
  const goods = [-0.48, 0.48].map((x) => loaf(hull, x, 0.85, 1.01, 0.59))
  box(tender, plum, 0, 0.19, 0, 1.15, 0.4, 1.76)
  box(tender, '#fc8b2e', 0, 0.38, 0, 1.23, 0.22, 1.82)
  box(tender, cream, 0, 0.5, 0, 1.08, 0.06, 1.6)
  function sailor(parent, z, c) {
    const p = group(parent, 0, 0.52, z)
    cyl(p, c, 0, 0.31, 0, 0.64, 0.65)
    ball(p, '#ffbf89', 0, 0.86, 0, 0.86)
    for (const side of [-1, 1]) ball(p, plum, 0.16 * side, 0.9, 0.396, 0.08, 0.13, 0.075)
    cyl(p, c, 0, 1.2, 0, 1, 0.12)
    cyl(p, c, 0, 1.33, 0, 0.72, 0.22)
    batch(p)
    return p
  }
  const skipper = sailor(hull, -0.28, cream),
    rescuer = sailor(tender, 0, '#faaa2e')
  const flag = group(hull, -0.86, 2, -1.3)
  cyl(flag, plum, 0, -0.38, 0, 0.08, 2.24)
  const pennant = [bargeTeal, cherry].map((c) => box(flag, c, 0.46, 0.57, 0, 0.94, 0.52, 0.09))
  batch(deck)
  batch(shop)
  const payment = cyl(harborScene, '#ffbd28', 0, 0, 0, 0.45, 0.12)
  const sandwich = group(harborScene)
  for (const [i, c] of [cream, '#64ac38', cherry, '#ffb32f'].entries())
    box(sandwich, c, 0, i * 0.085, 0, 0.62, 0.09, 0.55)
  batch(sandwich)
  function animateFreight(t, b) {
    payment.visible = sandwich.visible = false
    hull.visible = !!b
    tender.visible = !!b && b.phase !== 0
    if (!b) return
    const { x, z } = position(b, t, w.seed)
    const age = t - b.since
    hull.position.set(x, -0.27 + Math.sin(t * 3) * 0.045, z)
    hull.rotation.z = 0.035 * Math.sin(t * 2)
    shop.visible = b.phase === 2
    shop.scale.y = Math.min(1, 0.1 + age * 1.8)
    skipper.position.x = shop.visible ? -0.69 : 0
    skipper.position.z = shop.visible ? 1.32 : -0.28
    if (shop.visible) {
      const paid = Math.min(1, Math.max(0, (age - 1.24) * 1.32))
      payment.visible = paid > 0 && paid < 1
      payment.position.set(x - 1.56 + 0.94 * paid, 1.62 + 1.23 * Math.sin(paid * Math.PI), z + 1)
      payment.rotation.set(1.32, paid * 8, 0)
      const given = Math.min(1, Math.max(0, (age - 2) * 1.8))
      sandwich.visible = given > 0 && age < 6
      sandwich.position.set(
        x - 0.69 - 0.91 * given,
        1.22 + 1.18 * Math.sin(given * Math.PI),
        z + 1.15,
      )
      sandwich.rotation.y = given * 4
    }
    goods.forEach((g, i) => {
      g.visible = i < b.stock
      g.position.y = shop.visible ? 1.47 : 0.83
      g.position.z = shop.visible ? 0.52 : 1.06
    })
    skipper.rotation.y = 0.38 * Math.sin(t * 2)
    rescuer.rotation.y = -0.55 + 0.22 * Math.sin(t * 3)
    flag.rotation.y = Math.sin(t * 4) * 0.19
    pennant[0].visible = b.phase === 0 || b.phase === 3
    pennant[1].visible = !pennant[0].visible
    tender.position.set(
      x - 1.6,
      -0.26 + 0.055 * Math.cos(t * 3),
      z + (b.phase === 1 ? -2.4 + Math.min(1, age / 5) * 3 : 0.6),
    )
    tender.rotation.y = 0.25
  }
  // Permanent bakery pontoon. Keep the walkway and the worker at the same
  // coordinates in the live scene, ordinary replay and portrait renderer.
  const branch = group(harborScene),
    planks = group(branch),
    canopy = group(branch)
  const signpost = group(branch),
    salmon = '#df4833',
    jam = '#572437',
    pistachio = '#137776'
  box(planks, jam, 0, 0.03, 0, 3, 0.62, 3.74)
  box(planks, pistachio, 0, 0.24, 0, 3.12, 0.25, 3.84)
  for (let i = -6; i <= 6; i++)
    box(planks, i % 2 ? '#ce8344' : '#e59e50', 0, 0.4, i * 0.29, 3.1, 0.12, 0.278)
  for (let i = 0; i < 6; i++)
    box(
      planks,
      i % 2 ? '#ac6544' : '#d79351',
      -1.5 - i * 0.31,
      0.37 - i * 0.06,
      0,
      0.32,
      0.14,
      1.08,
    ).rotation.z = 0.18
  for (const j of [-1, 1]) {
    for (const k of [-1, 1]) {
      cyl(planks, jam, j * 1.33, 0.72, k * 1.61, 0.16, 1.05)
      ball(planks, cream, j * 1.33, 1.24, k * 1.61, 0.21)
    }
    cyl(planks, pistachio, j * 1.27, 1.76, -0.7, 0.13, 2.6)
    cyl(planks, pistachio, j * 1.27, 1.76, 0.56, 0.13, 2.6)
    box(planks, cream, j * 1.32, 1.64, -1.2, 0.14, 2.36, 1.25)
  }
  box(planks, jam, 0, 1.58, -1.58, 2.66, 2.25, 0.17)
  box(planks, salmon, 0, 1.12, -1.15, 2.52, 1.3, 0.82)
  box(planks, cream, 0, 1.04, -0.72, 1.36, 1.07, 0.08)
  ball(planks, jam, 0, 1.1, -0.66, 1.15, 0.92, 0.16)
  box(planks, '#ffa63c', 0, 0.91, -0.57, 0.9, 0.2, 0.06)
  cyl(planks, jam, 1, 3.35, -1.3, 0.43, 1.33)
  cyl(planks, salmon, 1, 3.86, -1.3, 0.56, 0.18)
  box(planks, pistachio, 0, 0.88, 1.07, 2.46, 0.91, 0.49)
  box(planks, cream, 0, 1.36, 1.07, 2.61, 0.14, 0.65)
  for (let i = -4; i <= 4; i++) {
    const col = i % 2 ? salmon : cream
    box(canopy, col, i * 0.349, 3.02, -0.63, 0.355, 0.14, 2.29).rotation.x = 0.16
    ball(canopy, col, i * 0.349, 2.77, 0.51, 0.36, 0.41, 0.15)
  }
  loaf(canopy, 0, 3.59, -0.41, 1.32)
  const branchBread = group(branch)
  for (const i of [-1, 1]) loaf(branchBread, i * 0.72, 1.62, 1, 0.52)
  const billboards = []
  function board(parent, text, wid, bg, fg) {
    const label = document.createElement('canvas')
    label.width = 512
    label.height = 128
    const c = label.getContext('2d')
    c.fillStyle = bg
    c.fillRect(0, 0, 512, 128)
    c.fillStyle = fg
    c.font = '900 68px sans-serif'
    c.textAlign = 'center'
    c.fillText(text, 256, 88, 476)
    const tex = new T.CanvasTexture(label)
    tex.colorSpace = T.SRGBColorSpace
    const mesh = new T.Mesh(
      new T.PlaneGeometry(wid, wid / 4),
      new T.MeshBasicMaterial({ map: tex }),
    )
    parent.add(mesh)
    return mesh
  }
  for (const [text, bg, fg] of [
    ['LOAF & CO.', jam, cream],
    ['ON STRIKE', salmon, '#ffffff'],
    ['SELF RATED', pistachio, cream],
  ]) {
    const m = board(branch, text, 2.26, bg, fg)
    m.position.set(0, 0.92, 1.33)
    billboards.push(m)
  }
  const protest = board(signpost, 'PAY US!', 1.56, salmon, 'white')
  protest.position.set(0, 1.05, 0.04)
  cyl(signpost, jam, 0, 0.41, 0, 0.084, 1.45)
  signpost.position.set(-1.29, 1.32, 1.36)
  const stars = group(branch, 0, 3.12, 0.52)
  for (let i = -2; i <= 2; i++) {
    const star = new T.Shape()
    for (let j = 0; j < 10; j++) {
      const a = (Math.PI * j) / 5,
        r = j % 2 ? 0.105 : 0.233
      if (!j) star.moveTo(0, r)
      else star.lineTo(Math.sin(a) * r, Math.cos(a) * r)
    }
    star.closePath()
    const mesh = new T.Mesh(
      new T.ExtrudeGeometry(star, {
        depth: 0.065,
        bevelSize: 0.015,
        bevelThickness: 0.02,
        bevelSegments: 1,
      }),
      new T.MeshStandardMaterial({ color: '#ffbe14', emissive: '#aa6100' }),
    )
    mesh.position.x = i * 0.48
    stars.add(mesh)
  }
  const steam = Array.from({ length: 4 }, () => ball(branch, cream, 1, 4, -1.3, 0.21))
  batch(planks)
  batch(canopy)
  batch(branchBread)
  const rubber = group(branch)
  box(rubber, jam, 0, 0, 0, 1.9, 0.24, 0.82)
  box(rubber, salmon, 0, -0.13, 0, 1.84, 0.08, 0.79)
  cyl(rubber, jam, 0, 0.34, 0, 0.3, 0.65)
  ball(rubber, salmon, 0, 0.73, 0, 0.78, 0.72, 0.76)
  batch(rubber)
  const certificate = board(branch, 'APPROVED', 1.93, pistachio, cream)
  certificate.position.set(0, 1.96, 1.2)
  certificate.rotation.z = 0.12
  function animatePier(f, t) {
    branch.visible = !!f
    if (!f) return
    const point = berth(w.seed)
    branch.position.set(point.x, 0.027 * Math.sin(t * 2.5), point.z)
    signpost.visible = !!f.strike
    signpost.rotation.z = 0.15 * Math.sin(t * 5) - 0.16
    const elapsed = t - (f.audit?.t ?? -100)
    rubber.visible = f.premium && elapsed < 1.48
    rubber.position.set(0, 1.57 + Math.min(3.5, 6 * (elapsed - 0.8) ** 2), 1.35)
    rubber.rotation.z = 0.07 * (elapsed - 0.8)
    certificate.visible = !!f.premium && elapsed > 0.8 && f.phase === 6
    stars.visible = !!f.premium && !f.strike && elapsed > 0.8
    stars.rotation.z = Math.sin(t * 3) * 0.05
    stars.position.y = 3.14 + 0.09 * Math.sin(t * 3)
    branchBread.visible = !f.strike && f.phase >= 2 && f.phase < 6
    billboards.forEach((m, i) => (m.visible = i === (f.strike ? 1 : f.premium ? 2 : 0)))
    steam.forEach((p, i) => {
      const u = (t * 0.52 + i / 4) % 1
      p.visible = branchBread.visible
      p.scale.setScalar(0.34 * (1 - u))
      p.position.set(1 + 0.6 * u, 4 + u * 1.41, -1.3 + 0.13 * Math.sin(t + i))
    })
  }
  function animateHarbor(t, h) {
    harborScene.visible = !!h
    if (!h) return
    animatePier(h.pier, t)
    animateFreight(t, h.barge)
    cross.visible = !!h.bridge
    lanterns.visible = h.partyUntil > t
    if (lanterns.visible)
      lanterns.children.forEach((lamp, i) => {
        const f = ((t + i * 3.76) % 17) / 17
        lamp.position.set(
          rx(7) + Math.cos(i * 4.1) * 8 + Math.sin(t * 0.61 + i),
          0.55 + f * 10,
          5 + 6 * Math.sin(i * 3.3) + f * 2,
        )
        lamp.scale.setScalar(Math.min(1, f * 10, (1 - f) * 7))
      })
    const z = boatZ(t, h)
    skiff.position.set(rx(z), -0.38 + 0.065 * Math.sin(t * 3), z)
    skiff.rotation.set(
      0.03 * Math.sin(t * 2),
      Math.atan2(rx(z + 0.1) - rx(z), 0.1),
      0.046 * Math.sin(t * 3),
    )
    const raiding = h.raid || (t < h.start && h.lastRaid)
    // At launch the unloaded parade boat becomes the barge. Subsequent
    // arrivals pass along the opposite bank instead of through the stall.
    const passing = h.barge && Math.abs(hull.position.z - z) < 3.3
    if (passing) skiff.position.x -= 1.24
    skiff.visible =
      !raiding &&
      !(t < h.start && h.barge?.launch != null && Math.abs(h.barge.launch + 19 - h.start) < 0.01)
    admiral.visible = !!raiding
    admiral.position.copy(skiff.position)
    admiral.rotation.set(0, -0.61 + 0.23 * Math.sin(t * 2), 0.11 * Math.sin(t * 4))
    fair.visible = !!h.stock[1]
    spinner.rotation.z = t * 0.36
    cars.forEach((car, i) => {
      const a = t * 0.36 + (i * pi) / 4
      car.position.set(2.78 * Math.cos(a), 3.86 + 2.78 * Math.sin(a), 0)
      car.rotation.z = 0.11 * Math.sin(t * 2 + i)
    })
    flock.forEach((d, i) => {
      d.visible = i < h.stock[2] * 3
      if (!d.visible) return
      const a = t * 0.36 - i * 0.32,
        dz = 7.2 + 3.72 * Math.sin(a)
      d.scale.setScalar(i ? 0.42 : 0.68)
      d.position.set(rx(dz) + 1.02 * Math.cos(a), -0.35 + 0.05 * Math.sin(i + t * 5), dz)
      d.rotation.y = Math.atan2(-Math.sin(a), 3.72 * Math.cos(a))
    })
    grove.forEach((g, i) => {
      g.visible = i < 3 * h.stock[0]
      g.rotation.z = Math.sin(t + i) * 0.05
      g.children.at(-1).rotation.y = t + i
    })
  }
  const gardens = Array.from({ length: habitatCap }, (_, i) => {
    const g = group()
    cyl(g, wood, 0, 0.42, 0, 0.15, 0.9)
    const leaves = group(g)
    for (let j = 0; j < 4; j++) {
      const a = j * 1.7
      ball(
        leaves,
        j % 2 ? '#79c35a' : '#5da94c',
        Math.cos(a) * 0.42,
        1.0 + (j % 2) * 0.16,
        Math.sin(a) * 0.42,
        1.05,
        0.86,
        1.05,
      )
    }
    const fruit = group(g)
    for (let j = 0; j < 5; j++) {
      const a = j * 1.3
      ball(
        fruit,
        j % 2 ? '#b18cff' : '#8ef5ff',
        Math.cos(a) * 0.66,
        1.18 + (j % 2) * 0.2,
        Math.sin(a) * 0.66,
        0.28,
      )
    }
    const glow = new T.Mesh(
      new T.OctahedronGeometry(0.17),
      new T.MeshBasicMaterial({ color: '#b7ffff' }),
    )
    glow.position.y = 1.75
    g.add(glow)
    for (let j = 0; j < 3; j++) {
      const a = j * 2.1 + 0.4
      ball(
        g,
        ['#fff2a4', '#ff8a7a', '#f6c7ff'][i % 3],
        Math.cos(a) * 0.72,
        0.16,
        Math.sin(a) * 0.72,
        0.15,
        0.22,
        0.15,
      )
    }
    return { g, leaves, fruit, glow }
  })
  const nestProps = Array.from({ length: 3 }, () => {
    const g = group()
    cyl(g, '#9b6a3d', 0, 0.12, 0, 1.08, 0.22)
    cyl(g, '#f6e2b1', 0, 0.22, 0, 0.72, 0.12)
    for (let j = 0; j < 4; j++) {
      const a = j * 1.57
      ball(g, '#f4d08c', Math.cos(a) * 0.3, 0.3, Math.sin(a) * 0.3, 0.24)
    }
    return g
  })
  const pondDucks = Array.from({ length: duckCap }, (_, i) => {
    const g = group()
    ball(g, '#ffd43b', 0, 0.42, 0, 0.74, 0.58, 1.02)
    ball(g, '#ffd43b', 0, 0.84, 0.42, 0.58, 0.6, 0.54)
    ball(g, '#ff7921', 0, 0.68, 0.84, 0.36, 0.16, 0.34)
    ball(g, '#273160', 0.2, 0.92, 0.72, 0.085)
    ball(g, '#273160', -0.2, 0.92, 0.72, 0.085)
    g.scale.setScalar(0.42 + (i % 3) * 0.05)
    return g
  })
  const cropMeshes = Array.from({ length: 8 }, () => {
    const g = group()
    for (let j = 0; j < 3; j++)
      shape(g, cone, j % 2 ? '#8fcf55' : '#b6e46a', (j - 1) * 0.12, 0.13, 0, 0.12, 0.3, 0.12)
    ball(g, '#ffe76b', 0, 0.3, 0, 0.14)
    return g
  })
  function animateHabitats(t, w) {
    const h = w.habitat,
      gs = h?.gardens || []
    gardens.forEach((g, i) => {
      const garden = gs[i]
      g.g.visible = !!garden
      if (!garden) return
      g.g.position.set(garden.x, 0.02, garden.z)
      g.g.scale.setScalar([0.42, 0.7, 0.9, 1][Math.min(3, garden.stage)])
      g.leaves.visible = garden.stage >= 2
      g.fruit.visible = garden.stage >= 3
      g.glow.visible = garden.stage >= 3
      g.leaves.rotation.y = t * 0.08 + i
      g.glow.rotation.y = t + i
    })
    const nests = h?.nests || []
    nestProps.forEach((n, i) => {
      const nest = nests[i]
      n.visible = !!nest
      if (!nest) return
      n.position.set(nest.x, 0.02, nest.z)
      n.scale.setScalar(nest.food ? 1 + nest.food * 0.08 : 1)
    })
    const ducks = h?.ducks || []
    pondDucks.forEach((d, i) => {
      const duck = ducks[i]
      d.visible = !!duck && !duck.away
      if (!d.visible) return
      d.position.set(duck.x, 0.05 + 0.04 * Math.sin(t * 5 + i), duck.z)
      d.rotation.y = Math.atan2(Math.sin(t * 0.7 + i), Math.cos(t * 0.7 + i)) * 0.4
    })
    const crops = footprintCrops(w)
    cropMeshes.forEach((c, i) => {
      const p = crops[i]
      c.visible = !!p
      if (!p) return
      c.position.set(p.x, 0.04, p.z)
      c.scale.setScalar(0.55 + p.stage * 0.28)
    })
  }
  const museum = group(scene, -6.2, 0, 0.6)
  box(museum, '#e3c58e', 0, 0.12, 0, 3.8, 0.24, 2.6)
  box(museum, '#f4e4bd', 0, 1.1, 0, 2.9, 1.75, 2.0)
  box(museum, '#b46c3e', 0, 2.13, 0, 3.45, 0.3, 2.45)
  box(museum, '#e8d3a3', 0, 1.15, 1.02, 0.82, 1.12, 0.08)
  box(museum, '#2b5e84', 0, 2.45, -0.15, 1.9, 0.3, 1.2)
  for (const x of [-1.0, 1.0]) {
    box(museum, '#f7c74e', x, 1.25, 1.04, 0.66, 0.6, 0.08)
    box(museum, '#78d4d9', x, 1.25, 1.09, 0.5, 0.44, 0.04)
  }
  const museumPlaque = group(museum, 0, 1.55, 1.08)
  box(museumPlaque, '#f9eac6', 0, 0, 0, 1.15, 0.34, 0.05)
  const museumCount = group(museum, 0, 2.82, 0.2)
  box(museumCount, '#5c3a2b', 0, 0, 0, 1.35, 0.36, 0.22)
  for (let j = 0; j < 3; j++)
    ball(museumCount, ['#f5b642', '#9bc8e8', '#f28b6b'][j], (j - 1) * 0.34, 0.02, 0.14, 0.16)
  function animateMuseum(t, w) {
    const n = w.generation?.museum?.length || 0
    museum.visible = n > 0
    if (!museum.visible) return
    museumCount.scale.setScalar(0.9 + 0.06 * Math.sin(t * 1.4))
    museumCount.rotation.y = 0.04 * Math.sin(t * 0.8)
    museumPlaque.rotation.x = 0.02 * Math.sin(t * 0.7)
  }
  const fish = Array.from({ length: fishCap }, (_, i) => {
    const g = group(scene)
    const ripple = new T.Mesh(
      new T.RingGeometry(0.24, 0.31, 12),
      new T.MeshBasicMaterial({
        color: '#d6ffff',
        transparent: true,
        opacity: 0.42,
        side: T.DoubleSide,
      }),
    )
    ripple.rotation.x = -pi / 2
    ripple.position.y = -0.33
    g.add(ripple)
    ball(g, ['#ffb942', '#ff7c5c', '#ffe07a'][i % 3], 0, 0, 0, 0.28, 0.16, 0.46)
    ball(g, '#ffd776', 0, 0.02, 0.36, 0.18, 0.12, 0.18)
    shape(
      g,
      cone,
      ['#ff8a2a', '#e5553a', '#ffbc42'][i % 3],
      0,
      0.01,
      -0.46,
      0.24,
      0.3,
      0.34,
    ).rotation.x = Math.PI / 2
    for (const x of [-0.13, 0.13]) ball(g, '#273160', x, 0.04, 0.3, 0.035)
    const eye = group(g, 0.13, 0.05, 0.31)
    ball(eye, '#273160', 0, 0, 0, 0.032)
    g.userData.blink = eye
    g.userData.ripple = ripple
    return g
  })
  function animatePond(t, w) {
    const n = fishCount(w)
    fish.forEach((g, i) => {
      g.visible = i < n
      if (!g.visible) return
      const f = riverFish(w, i, t)
      g.position.set(f.x, f.y + 0.03 * Math.sin(t * 2.5 + i), f.z)
      g.rotation.y = f.angle
      g.rotation.z = 0.12 * Math.sin(t * 3 + i) + (f.splash ? -0.35 : 0)
      const rp = g.userData.ripple
      if (rp) {
        const s = 0.62 + 0.34 * ((t * 0.8 + i * 0.3) % 1)
        rp.scale.set(s, s, s)
        rp.material.opacity = 0.16 + 0.22 * (1 - ((t * 0.8 + i * 0.3) % 1)) + (f.splash ? 0.22 : 0)
      }
      if (g.userData.blink) g.userData.blink.scale.y = f.blink ? 0.1 : 1
    })
  }
  const venues = businessSites.map((site, i) => {
    const g = group(scene, site.x, 0, site.z)
    const sign = group(g, 0, 3.15, 0.35)
    const trim = group(g, 0, 0, 0)
    const color = ['#ec8b3a', '#5d9fd6', '#b06fe0'][i]
    box(g, '#f3d9a4', 0, 0.12, 0, 2.8, 0.24, 2.45)
    box(g, '#d8ad72', 0, 0.84, 0.98, 2.46, 0.2, 0.14)
    box(g, '#c08b58', 0, 1.34, 0.9, 2.56, 0.18, 0.1)
    for (let j = 0; j < 5; j++)
      box(trim, j % 2 ? '#fff4d8' : color, (j - 2) * 0.5, 2.78, 0.18, 0.52, 0.16, 1.9).rotation.x =
        0.14
    for (const [x, z] of [
      [-1.12, -0.86],
      [1.12, 0.88],
    ]) {
      cyl(g, '#5f3c2d', x, 1.4, z, 0.13, 2.7)
      cyl(g, color, x, 2.67, z, 0.18, 0.16)
    }
    box(sign, color, 0, 0.18, 0, 1.48, 0.46, 0.12)
    box(sign, '#172b31', 0.55, 0.18, 0.08, 0.18, 0.2, 0.06)
    if (site.kind === 'Bakery barge') {
      box(g, '#9a6a3e', 0, 0.34, -0.35, 2.3, 0.3, 1.5)
      cyl(g, '#6d472c', 0, 0.99, -0.36, 0.22, 1.34)
      for (let j = 0; j < 3; j++) {
        box(g, '#dffeef', (j - 1) * 0.55, 0.86, 0.2, 0.42, 0.24, 0.08)
        ball(g, '#fff7d8', (j - 1) * 0.55, 1.04, 0.2, 0.24)
      }
    } else if (site.kind === 'Repair shop') {
      box(g, '#7c9eb0', -0.82, 1.45, 0.1, 0.34, 1.1, 1.35)
      box(g, '#4e6c7e', 0.8, 1.15, -0.5, 0.8, 0.82, 0.58)
      for (let j = 0; j < 3; j++) {
        ball(g, '#465766', 0.72 + (j - 1) * 0.12, 0.82, -0.5, 0.28, 0.28, 0.28)
        cyl(g, '#c8d3da', 0.72 + (j - 1) * 0.12, 1.12, -0.5, 0.1, 0.38)
      }
    } else {
      for (let j = 0; j < 3; j++) {
        cyl(g, '#995f3e', (j - 1) * 0.6, 0.82, 0.3, 0.2, 1.6)
        ball(g, j % 2 ? '#8d6be5' : '#ae82ee', (j - 1) * 0.6, 1.7, 0.3, 0.72)
        ball(g, '#a8ffff', (j - 1) * 0.6, 1.92, 0.42, 0.16)
      }
      box(g, '#fff3ca', 0, 0.7, 0.95, 1.2, 0.18, 0.5)
    }
    return { g, sign, trim, i }
  })
  const venueSigns = ['🥖', '🔧', '☕']
  function animateBusinesses(t, w) {
    const b = w.business
    venues.forEach((v, i) => {
      const venue = b?.venues?.find((x) => x.kind === businessSites[i].kind)
      const open = venue && venue.state === 'open'
      v.g.visible = !!open
      if (!open) return
      v.trim.visible = venue.level >= 2
      if (i === 0) {
        v.g.position.y = -0.02 + 0.05 * Math.sin(t * 1.5)
        v.g.rotation.z = 0.025 * Math.sin(t * 1.1)
      }
      v.sign.rotation.z = 0.035 * Math.sin(t * 2 + i)
      v.sign.position.y = 3.08 + 0.06 * Math.sin(t * 3 + i)
      v.g.children.forEach((c) => {
        if (c.isGroup) c.visible = venue.level >= 2 || c !== v.trim
      })
    })
  }
  // Each charter has a staffed counter, picket, and growing riverbank village.
  const riverTowns = ports.map(({ z, color }, i) => {
    const x = rx(z) + 3.65
    const port = group(scene, x, Math.max(0, height(x, z)), z)
    const quay = group(port)
    for (let j = 0; j < 10; j++)
      box(quay, j % 2 ? '#d89755' : '#edb977', -2 + j * 0.31, 0.11, 0, 0.29, 0.22, 2.2)
    for (const k of [-1, 1]) cyl(quay, wood, -2, -0.14, k, 0.22, 1.65)
    cyl(quay, wood, -1.2, 1.45, -0.85, 0.13, 3)
    batch(quay)
    const flag = group(port, -1.2, 2.65, -0.85)
    const banners = ['#ffe9a8', '#20b697', '#db413b'].map((c) =>
      box(flag, c, 0.52, 0, 0, 1.04, 0.61, 0.09),
    )
    const trophy = group(port, -1.2, 3.27, -0.85)
    ball(trophy, '#ffce33', 0, 0, 0, 0.52)
    for (const k of [-1, 1])
      box(trophy, '#fff4b2', k * 0.33, 0.08, 0, 0.32, 0.14, 0.1).rotation.z = k * 0.45
    const roofs = Array.from({ length: 4 }, (_, j) => {
      const dx = (j % 2) * 1.86,
        dz = Math.floor(j / 2) * 2.2 - 1.35
      const y = Math.max(0, height(x + dx, z + dz) - port.position.y)
      const hut = group(port, dx, y, dz)
      box(hut, wood, 0, -0.55, 0, 1.63, 1.45, 1.63)
      box(hut, '#fff1cc', 0, 0.83, 0, 1.48, 1.41, 1.48)
      shape(hut, cone, color, 0, 1.99, 0, 2.55, 1.18, 2.55).rotation.y = Math.PI / 8
      cyl(hut, '#fff6cb', 0, 2.55, 0, 0.19, 0.42)
      ball(hut, color, 0, 2.83, 0, 0.32)
      for (const sign of [-1, 1]) {
        box(hut, wood, sign * 0.46, 0.97, 0.75, 0.37, 0.5, 0.04)
        box(hut, '#ffc75d', sign * 0.46, 0.97, 0.79, 0.27, 0.4, 0.04)
      }
      box(hut, color, 0, 0.55, 0.78, 0.42, 0.83, 0.07)
      batch(hut)
      return hut
    })
    const [sx, sz] = stalls[i],
      line = group(scene, sx, 0, sz + 1.36)
    for (const k of [-1, 1]) {
      box(line, wood, k * 0.97, 0.58, 0, 0.11, 1.16, 0.12)
      box(line, '#fff0c1', k * 0.97, 1.53, 0, 0.78, 0.76, 0.14)
      box(line, '#db382e', k * 0.97, 1.53, 0.09, 0.62, 0.14, 0.08).rotation.z = 0.78
    }
    box(line, '#bd3224', 0, 0.75, 0, 2.34, 0.33, 0.16)
    for (let j = -3; j <= 3; j++)
      box(line, '#fff0c1', j * 0.32, 0.75, 0.1, 0.16, 0.35, 0.04).rotation.z = -0.42
    batch(line)
    const heir = group(scene, sx, 0, sz + 1.21)
    for (const k of [-1, 1]) ball(heir, wood, k * 0.14, 0.12, 0, 0.23, 0.23, 0.33)
    cyl(heir, color, 0, 0.44, 0, 0.59, 0.56)
    ball(heir, '#ffd6a6', 0, 0.94, 0, 0.78)
    for (const k of [-1, 1]) ball(heir, '#322134', k * 0.13, 0.96, 0.35, 0.065, 0.1, 0.06)
    cyl(heir, wood, 0, 1.26, 0, 0.91, 0.1)
    cyl(heir, color, 0, 1.43, 0, 0.58, 0.33)
    cyl(heir, '#ffe7a0', 0, 1.34, 0, 0.6, 0.09)
    batch(heir)
    return { port, flag, banners, roofs, line, heir, trophy }
  })
  // The office and the open ballot can belong to different generations.
  const hustings = [1.75, 3.55, -0.75].map((x, j) => {
    const g = group(scene, x, 0, 1),
      body = group(g),
      crown = group(body)
    const colors = ports.map((p) => p.color)
    const jackets = colors.map((c) => {
      const coat = group(body)
      cyl(coat, c, 0, 0.96, 0, 0.83, 0.97)
      cyl(coat, c, 0, 2.24, 0, 0.83, 0.38)
      return coat
    })
    const flags = colors.map((c) => box(g, c, 0.89, 2.7, 0, 0.72, 0.47, 0.08))
    const pole = cyl(g, wood, 0.51, 1.59, 0, 0.085, 2.9)
    ball(body, '#ffcb93', 0, 1.72, 0, 1.05)
    for (const k of [-1, 1]) {
      ball(body, '#302337', k * 0.19, 1.75, 0.47, 0.085, 0.13, 0.08)
      cyl(body, wood, k * 0.22, 0.39, 0, 0.24, 0.58)
      ball(body, '#ffcb93', k * 0.41, 1.22, 0.26, 0.26)
    }
    cyl(body, wood, 0, 2.08, 0, 1.24, 0.14)
    cyl(body, '#ffe4a0', 0, 2.17, 0, 0.86, 0.1)
    cyl(crown, '#ffc631', 0, 2.52, 0, 0.88, 0.21)
    for (let k = -1; k <= 1; k++) ball(crown, '#ffe665', k * 0.31, 2.69, 0.19, 0.19, 0.32, 0.2)
    crown.visible = j === 1
    box(g, '#883f24', 0, 0.51, 0.51, 1.26, 1, 0.41)
    box(g, '#d18b42', 0, 1.05, 0.51, 1.42, 0.15, 0.57)
    cyl(g, '#ffd35b', 0, 0.57, 0.75, 0.52, 0.08).rotation.x = Math.PI / 2
    return (p, t) => {
      g.visible = !!p
      if (!p) return
      body.position.y = 0.045 * Math.sin(t * 5)
      body.rotation.y = 0.31 * Math.sin(t * 1.6)
      pole.visible = p.port >= 0
      flags.forEach((m, k) => (m.visible = k === p.port))
      jackets.forEach((m, k) => (m.visible = k === p.r))
    }
  })
  function animateFrontier(t, w) {
    const challenger = w.civic?.race?.guest || w.contender,
      office = w.civic?.office || w.office,
      sibling = w.civic?.race?.sibling || w.sibling
    hustings[0](challenger, t)
    hustings[1](office, t)
    hustings[2](sibling, t)
    riverTowns.forEach(({ port, flag, banners, roofs, line, heir, trophy }, i) => {
      trophy.visible = w.commerce?.champion === i
      const h = w.commerce?.routes.find((h) => h.r === i)
      port.visible = !!h
      line.visible = h?.phase === 2
      heir.visible =
        !!h?.gen &&
        ![challenger, office, sibling].some(
          (p) => p && p.r === i && p.gen === h.gen && p.port === -1,
        )
      if (!h) return
      flag.rotation.y = 0.27 * Math.sin(t * 3 + i)
      banners.forEach((m, j) => (m.visible = j === h.policy))
      roofs.forEach((m, j) => (m.visible = h.pop >= [2, 5, 7, 10][j]))
      line.rotation.z = 0.045 * Math.sin(t * 4)
      heir.position.x = stalls[i][0] + 0.72 * Math.sin(t * 0.9 + i)
      heir.position.y = 0.09 * Math.abs(Math.sin(t * 4 + i))
      heir.rotation.y = 0.6 * Math.cos(t * 0.9 + i)
    })
    const f = w.frontier,
      shops = f?.shops || []
    stallMeshes.forEach((stall, i) => {
      const shop = shops.find((s) => s.route === i)
      stall.g.visible = !!shop
      if (!shop) return
      stall.trim.visible = shop.level >= 2
      stall.upper.visible = shop.level >= 3
      const n = shop.stock ? Math.min(4, Math.max(1, Math.ceil(shop.stock / 2))) : 0
      stall.crates.forEach((crate, j) => (crate.visible = j < n))
      stall.glow.scale.setScalar(0.85 + 0.18 * Math.sin(t * 5 + i))
    })
    const spot = f && whaleAt(f, t)
    whale.visible = !!spot
    if (spot) {
      whale.position.set(spot.x, spot.y, spot.z)
      const dx = 24 / 32,
        dz = (-1.4 * 6.28 * Math.sin(((t - f.sky) / 32) * 6.28)) / 32
      whale.rotation.set(0.06 * Math.sin(t * 2), -Math.atan2(dz, dx), 0.08 * Math.sin(t * 1.6))
    }
    const q = f?.trip,
      sailing = q && q.left != null
    voyager.visible = !!sailing
    if (sailing) {
      const v = vessel(t, q, w.seed)
      voyager.position.set(v.x, -0.38 + 0.065 * Math.sin(t * 3), v.z)
      voyager.rotation.set(0.03 * Math.sin(t * 2), v.angle, 0.046 * Math.sin(t * 3))
    }
  }
  function draw(dt, selected, w = live, viewOverride) {
    const playback = w !== live
    if (dt > 0.08 && ++slow === 10) {
      renderer.setPixelRatio(Math.max(0.68, density * 0.62))
      resize()
    }
    const t = w.t
    renderRegion(w)
    animateHarbor(t, w.harbor)
    animateHabitats(t, w)
    animateBusinesses(t, w)
    animateMuseum(t, w)
    animatePond(t, w)
    animateFrontier(t, w)
    if ((playback && replayWear !== w.wear) || (!playback && (replayWear || t - trailTime > 0.5))) {
      paths(w)
      paving(w)
      replayWear = playback ? w.wear : null
      trailTime = t
    }
    while (actors.length < w.people.length) actors.push(actor(w.people[actors.length]))
    actors.forEach(
      (
        { g, limbs, body, pack, bread, heart, crown, timber, mallet, mower, rod, towel, book },
        i,
      ) => {
        g.visible = resident(w.people[i]) && (!w.people[i].away || !!w.frontier?.trip)
        if (!g.visible) return
        crown.visible = w.mayor === i || w.civic?.mayor === i
        crown.position.y = 3.15 + 0.055 * Math.sin(t * 3)

        let a = w.people[i],
          walk = a.dest && distance(a, a.dest) > 0.18 && a.wait <= 0
        const working =
          ['Building', 'Clearing'].includes(a.action) && a.dest && distance(a, a.dest) <= 0.45
        if (working) walk = false
        const onboard = w.harbor?.pier?.worker === i && w.harbor.pier.phase >= 2
        const bustle = playback || onboard ? null : bustleFor(w, a, t)
        const posing = !!bustle
        if (posing) walk = false
        timber.visible =
          (a.action === 'Hauling' && !!a.dest) || (!!bustle && bustle.kind === 'fishing')
        mallet.visible = !!working
        book.visible = (a.action === 'Judging' && !posing) || bustle?.kind === 'napping'
        book.rotation.x = 0.2
        mower.visible = !playback && !!bustle && bustle.kind === 'mowing'
        rod.visible = !playback && !!bustle && bustle.kind === 'fishing'
        towel.visible = !playback && !!bustle && bustle.kind === 'bathing'
        pack.visible =
          ['Building', 'Fetching', 'Clearing', 'Tending', 'Shopping'].includes(a.action) &&
          !!a.dest &&
          !posing
        bread.visible =
          a.action === 'Sharing' ||
          (a.action === 'Stealing' && !a.dest) ||
          (['Foraging', 'Collecting'].includes(a.action) && !a.dest) ||
          (!!bustle && bustle.kind === 'mowing') ||
          (a.action === 'Tending' && !a.dest)
        heart.visible = a.action === 'Sharing' && a.wait > 0 && !posing
        heart.position.y = 2.85 + 0.14 * Math.sin(t * 5)
        let phase = Math.sin(t * 10 + i)
        const dancing =
          !a.dest &&
          ((a.action === 'Dancing' && a.wait > 0) || (a.action === 'Judging' && bunting.visible))
        const px = bustle ? bustle.x : a.x
        const pz = bustle ? bustle.z : a.z
        const poseY = bustle?.kind === 'bathing' ? 0.5 : bustle?.kind === 'napping' ? -0.04 : 0.05
        g.position.set(
          px,
          (onboard
            ? 0.46
            : posing
              ? poseY
              : a.away && w.frontier?.trip?.left != null
                ? 0.2
                : w.harbor?.bridge && Math.abs(a.z - 4.5) < 0.85 && Math.abs(a.x - rx(4.5)) < 3.1
                  ? 0.53 - 0.035 * (a.x - rx(4.5)) ** 2
                  : Math.abs(a.x - rx(1)) < 2.8 && Math.abs(a.z - 1) < 1
                    ? 0.36
                    : 0.05) +
            (dancing
              ? 0.35 * Math.abs(phase)
              : walk
                ? 0.1 * Math.abs(phase)
                : 0.025 * Math.sin(t * 3 + i)),
          pz,
        )
        if (bustle)
          g.rotation.y = bustle.yaw + (bustle.kind === 'mowing' ? 0.1 * Math.sin(t * 2 + i) : 0)
        if (playback) g.rotation.y = a.angle
        else
          g.rotation.y +=
            Math.atan2(Math.sin(a.angle - g.rotation.y), Math.cos(a.angle - g.rotation.y)) * 0.19
        limbs.forEach(
          (o, k) =>
            (o.rotation.x =
              bustle?.kind === 'bathing'
                ? k % 2
                  ? -2.2 + 0.8 * Math.sin(t * 2.5 + i + k)
                  : 0.15 * Math.sin(t * 2.1 + i)
                : bustle?.kind === 'napping'
                  ? k % 2
                    ? 0.1
                    : -0.12
                  : bustle?.kind === 'fishing'
                    ? k === 3
                      ? -0.34 + 0.13 * Math.sin(t * 1.5 + i)
                      : 0.15
                    : bustle?.kind === 'mowing'
                      ? k === 3
                        ? -0.52
                        : k < 2
                          ? phase * (k ? -0.5 : 0.5)
                          : 0.2
                      : dancing && k % 2
                        ? -2.35 + 0.65 * phase
                        : timber.visible && k % 2
                          ? -1.35
                          : working && k === 3
                            ? -1.48 + 1.04 * Math.sin(t * 9 + i)
                            : walk
                              ? phase * (k < 2 ? 1 : -1) * (k % 2 ? -0.66 : 0.75)
                              : k % 2 && a.action !== 'Resting'
                                ? -0.85 +
                                  0.57 * Math.sin(t * (a.action === 'Building' ? 11 : 4) + i)
                                : 0),
        )
        body.rotation.z =
          bustle?.kind === 'mowing'
            ? 0.035 * Math.sin(t * 4 + i)
            : bustle?.kind === 'napping'
              ? 0.12
              : 0.035 * Math.sin(t * 4 + i)
        if (bustle?.kind === 'napping') g.rotation.x = -0.42 + 0.02 * Math.sin(t * 1.3 + i)
        else if (playback || !bustle) g.rotation.x = 0
        mower.position.y = 0.56 + 0.02 * Math.sin(t * 8 + i)
        rod.position.y = -0.4 + 0.03 * Math.sin(t * 1.8 + i)
        if (bustle?.kind === 'napping') book.rotation.x = 0.35
      },
    )
    ring.visible = !!selected
    if (selected) ring.position.set(selected.x, 0.075, selected.z)
    const supply = w.sites.some((s) => s.rebuild)
    for (const rack of stacks) rack.visible = supply
    houses.forEach(({ g, base, walls, top, wreck, frame, scaffold, upgrade }, i) => {
      const site = i < 8 ? w.sites[i] : w.sites.find((s) => s.kind === plots[i].kind)
      g.visible = !!site
      if (plots[i].kind === 'Clocktower') {
        hands.visible = hour.visible = !!site && site.p > 0.72
        hands.rotation.z = (-(t + 96) * pi) / 5
        hour.rotation.z = (-(t + 96) * pi) / 60
      }
      if (!g.visible) {
        flames[i].visible = false
        return
      }
      let s = site,
        p = s.p
      base.visible = p > 0 || !!s.ruin
      wreck.visible = !!s.rebuild && s.rebuild.clear < 12
      if (wreck.visible) wreck.scale.y = 1 - (0.82 * s.rebuild.clear) / 12
      frame.visible = p > 0 && p < 0.52
      scaffold.visible = p > 0 && p < 1 && !s.fire
      upgrade.visible = !!s.restored && p === 1
      walls.visible = p >= 0.44
      top.visible = p >= 0.76
      walls.scale.y = Math.min(1, Math.max(0.1, (p - 0.44) / 0.28))
      top.position.y = (p - 1) * (i === 1 ? 4 : 2)
      top.rotation.z = s.fire ? (1 - p) * 0.65 : 0
      if (i === 1) sails.visible = p >= 0.95
      let f = flames[i]
      f.visible = !!s.fire
      if (f.visible) {
        f.position.copy(g.position)
        f.children.forEach((m, j) => (m.scale.y = 3 + Math.sin(t * 12 + j) * 1.5))
      }
    })
    const flight = w.boom?.flight
    balloon.visible = !!flight
    if (flight) {
      const k = t - flight.land
      const h = k < 0 ? Math.pow(-k / 10, 1.6) : Math.max(0, (k - 1) / 6) ** 2
      balloon.position.set(
        flight.x + h * 5 * (k < 0 ? -1 : 1),
        0.15 + h * 10 + 0.11 * Math.sin(3 * t),
        flight.z - h * 6,
      )
      balloon.rotation.z = 0.048 * Math.sin(t * 1.5)
    }
    const elapsed = t - (w.boom?.celebrate ?? -20)
    bunting.visible = !!w.boom?.show || elapsed < 5
    confetti.forEach((m, j) => {
      m.visible = elapsed >= 0 && elapsed < 5
      if (!m.visible) return
      const u = elapsed / 5
      m.position.set(
        -7 + Math.sin(j * 2.4) * (1 + u * 4),
        0.5 + (4 + (j % 5)) * 4 * u * (1 - u),
        11 + Math.cos(j * 2.4) * u * 3,
      )
      m.rotation.set(j + t * 4, t * 7 + j, j + u)
    })
    sails.rotation.z = t * 0.41 + 0.65
    smoke.forEach(({ p, site }, i) => {
      let f = (t * 0.32 + i * 0.25) % 1
      p.visible = w.sites[site].p === 1 && !w.sites[site].fire
      p.position.set(1 + f * 1.34, 5 + f * 2.46, -0.71)
      p.scale.setScalar(0.51 * Math.sin(f * pi))
    })
    glitter.position.z = Math.sin(t) * 0.25
    rain.visible = w.rain > 0
    rain.position.y = -((t * 14) % 12)
    const wantBiome = biomeFor(w)
    if (wantBiome !== activeBiome) {
      activeBiome = wantBiome
      scene.background.set(wantBiome.sky)
      hemi.color.set('#fffaff')
      sun.color.set('#fff4d9')
      // Refresh flat-color materials that carry a settlement role.
      scene.traverse((o) => {
        if (!o.isMesh || !o.material) return
        const role = o.material.userData?.styleRole
        if (!role || !activeBiome[role]) return
        const next = new T.Color(activeBiome[role])
        if (o.isInstancedMesh && o.instanceColor) {
          for (let k = 0; k < o.count; k++) {
            const ratio = o.userData.baseColors?.[k]
            o.setColorAt(
              k,
              ratio ? new T.Color(next.r * ratio.r, next.g * ratio.g, next.b * ratio.b) : next,
            )
          }
          o.instanceColor.needsUpdate = true
        } else if (o.geometry?.attributes?.color) {
          const arr = o.geometry.attributes.color
          const ratios = o.userData.colorRatios
          for (let k = 0; k < arr.count; k++) {
            const ratio = ratios?.[k]
            arr.setXYZ(
              k,
              next.r * (ratio?.r ?? 1),
              next.g * (ratio?.g ?? 1),
              next.b * (ratio?.b ?? 1),
            )
          }
          arr.needsUpdate = true
        } else o.material.color.set(activeBiome[role])
      })
      // Trees keep their varied per-blob shades; tint the whole forest by role.
    }
    let night = Math.max(0, -Math.cos((((t % 240) - 24) * pi) / 120))
    sun.intensity = w.rain ? 1 : 2.12 - night * 1.6
    hemi.intensity = w.rain ? 1.25 : 1.4 - night * 0.5
    hemi.color.set('#fffaff').lerp(new T.Color('#699eff'), night)
    scene.fog.color.set(w.rain ? '#acbfcc' : activeBiome.haze).lerp(new T.Color('#4d548f'), night)
    sparks.forEach((p, i) => {
      let f = burst ? (performance.now() - burst.start) / 1250 : 2
      p.visible = !playback && f < 1
      if (p.visible) {
        p.position.set(
          burst.x + Math.cos(i * 13) * f * 4,
          1 + f * (10 + (i % 9)) - 14 * f * f,
          burst.z + Math.sin(i * 13) * f * 4,
        )
        p.scale.setScalar(0.33 * (1 - f))
      }
    })
    let ease = playback ? 1 : 1 - Math.exp(-dt * 4)
    const pose = viewOverride || view
    const facingPier =
      branch.visible && Math.hypot(pose.x - branch.position.x, pose.z - branch.position.z) < 0.8
    focus.lerp(new T.Vector3(pose.x, pose.y ?? (facingPier ? 1.64 : 0), pose.z), ease)
    zoom += (pose.zoom - zoom) * ease
    let length = (32 / zoom) * (cam.aspect < 1 ? 1.28 : 1),
      wide = T.MathUtils.smoothstep(zoom, 0.32, 0.82),
      pitch = T.MathUtils.lerp(1.48, pose.tilt, wide),
      h = length * Math.cos(pitch)
    scene.fog.density = 0.008 * Math.min(1, zoom)
    cam.position.set(
      focus.x + Math.sin(pose.yaw) * h,
      focus.y + length * Math.sin(pitch),
      focus.z + Math.cos(pose.yaw) * h,
    )
    cam.lookAt(focus)
    renderer.render(scene, cam)
  }
  return { view, pick, screen, draw, fx }
}
