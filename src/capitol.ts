import * as THREE from 'three'
import { addDome } from './capitol/dome'
import { addOrnament } from './capitol/ornament'
import { bronze, gold, Masonry, recess, shade, stone, trim } from './capitol/masonry'

// Dimensions in metres. X east, Z south, origin directly below the lantern.
// The front portico is open. Use the same rise and run for walking and rendering.
const porch = 6
const top = 32
const bottom = 48
const steps = 40
const rise = porch / steps
// Kletting's revised south entrance, July 1913, sheet 83. Utah Archives,
// https://images.archives.utah.gov/digital/collection/p17010coll23/id/35
const foot = 0.3048
const bay = 14 * foot
const landing = 5 * foot
const lowerSteps = 16
const run = (bottom - top - landing) / steps
const lowerEnd = bottom - lowerSteps * run
const upperStart = lowerEnd - landing
const entryFace = 26.5

export function capitolFloor(x: number, z: number) {
  if (Math.abs(x) > 15 || z > bottom || z < entryFace) return 0
  if (z <= top) return porch
  const acrossLanding = THREE.MathUtils.clamp(lowerEnd - z, 0, landing)
  return (bottom - z - acrossLanding) * rise / run
}

function windows(m: Masonry, x: number, front: number, index: number, entry: boolean) {
  const deep = [0x526584, 0x4c5f74, 0x41516c, 0x5a6e83][Math.abs(index) % 4]
  const sill = (y: number, h: number) => {
    m.box(x, y, front + 0.04, 2.64, h + 0.29, 0.15, shade)
    m.box(x, y, front + 0.15, 2.44, h + 0.09, 0.11, bronze)
    m.pane(x, y, front + 0.2, 2.22, h - 0.13, deep)
    m.box(x, y, front + 0.27, 0.1, h, 0.075, bronze)
    m.box(x, y + h * 0.07, front + 0.27, 2.35, 0.1, 0.075, bronze)
    m.box(x, y - h / 2 - 0.12, front + 0.17, 2.75, 0.17, 0.45, trim)
  }
  sill(17.18, 2.46)
  sill(12.7, 3.15)
  if (!entry) {
    sill(8.05, 3.22)
    return
  }
  m.box(x, 8.02, front + 0.12, 3.55, 4.14, 0.46, stone)
  m.box(x, 10.16, front + 0.21, bay, 0.33, 0.74, trim)
  m.box(x, 9.98, front + 0.19, 3.93, 0.15, 0.63, shade)
  m.box(x, 8, front + 0.36, 3, 4, 0.22, 0x282325)
  m.pane(x, 9.4, front + 0.5, 2.72, 0.75, 0x322e2a)
  for (let i = -3; i <= 3; i++) {
    m.box(x + i * 0.35, 9.4, front + 0.56, 0.055, 0.8, 0.12, bronze)
  }
  for (const side of [-1, 1]) {
    const jamb = x + side * 0.68
    m.box(x + side * 1.65, 9.65, front + 0.44, 0.28, 0.54, 0.33, trim)
    m.orb(x + side * 1.65, 9.48, front + 0.63, 0.15, 0.22, 0.15, shade)
    m.box(jamb, 7.5, front + 0.47, 1.28, 2.87, 0.11, 0x423731)
    m.pane(jamb, 7.82, front + 0.54, 1.07, 1.85, 0x364052)
    for (const dir of [-1, 1]) {
      for (const y of [7.36, 8.28]) {
        m.box(jamb, y, front + 0.61, 0.046, 1.37, 0.07, bronze, dir * 0.86)
      }
    }
    m.box(jamb, 7.82, front + 0.61, 1.07, 0.06, 0.07, bronze)
    m.box(jamb, 7.82, front + 0.61, 0.06, 1.85, 0.07, bronze)
    m.box(x + side * 0.22, 7.25, front + 0.66, 0.08, 0.62, 0.14, gold)
  }
}

function columns(m: Masonry) {
  const shaft = m.lathe([
    [1.03, 0.76], [1.03, 0.89], [0.95, 1.02], [0.9, 1.14],
    [0.86, 1.23], [0.78, 1.33], [0.73, 6.7], [0.65, 12.32],
    [0.72, 12.34], [0.72, 12.53], [0.66, 12.55], [0.83, 13.31],
    [1.03, 13.75], [1.09, 13.77], [1.09, 13.96],
  ], 20, [[0.81, 0.76], [0.68, 12.68], [1.09, 13.96]])
  const { position, uv } = shaft.attributes
  for (let i = 0; i < uv.count; i++) uv.setY(i, position.getY(i) / 11.5)
  // Carved leaf profile derived from Kletting's section of the granite
  // capital, Utah State Archives series 1135, sheet 112 (item 36).
  const leaf = new THREE.BufferGeometry()
  const vertices: number[] = []
  const triangles: number[] = []
  for (const [y, r, w] of [
    [0, 0.55, 0.1], [0.24, 0.73, 0.16], [0.47, 0.78, 0.23],
    [0.64, 0.9, 0.26], [0.63, 1.04, 0.22], [0.49, 1.1, 0.13],
  ]) {
    const i = vertices.length / 3
    vertices.push(-w, y, r, 0, y, r + 0.09, w, y, r)
    if (i) {
      triangles.push(i - 3, i - 2, i, i, i - 2, i + 1)
      triangles.push(i - 2, i - 1, i + 1, i + 1, i - 1, i + 2)
    }
  }
  leaf.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  leaf.setIndex(triangles)
  leaf.computeVertexNormals()
  const scroll = new THREE.TorusGeometry(0.19, 0.065, 4, 9)
  return (x: number, z: number) => {
    m.box(x, 6.46, z, 1.8, 0.93, 1.8, stone)
    m.mesh(shaft, trim, x, 6, z, 0.88, 1, 0.88, 0, m.shaft)
    m.box(x, 19.96, z, 2.15, 0.26, 2.15, trim)
    // Two staggered rings of carved leaves and corner volutes.
    for (let i = 0; i < 8; i++) {
      m.turn(i * Math.PI / 4, () => {
        m.mesh(leaf, stone, 0, 18.52, 0)
        if (i % 2) m.mesh(scroll, trim, 0, 19.66, 1.18)
      }, x, z)
      m.turn((i + 0.5) * Math.PI / 4, () => {
        m.mesh(leaf, trim, 0, 18.98, 0.07)
      }, x, z)
    }
  }
}

function basement(m: Masonry, x: number, z: number) {
  // Typical front-wall detail, sheet 35B (Utah Archives 1135, item 16).
  const w = 6.5 * foot
  m.box(x, 3.15, z, w + 0.32, 3.57, 0.21, shade)
  m.box(x, 3.15, z + 0.07, w, 3.28, 0.14, bronze)
  m.pane(x, 3.15, z + 0.14, w - 0.18, 3.1, 0x4c5b67)
  m.box(x, 3.15, z + 0.27, 0.11, 3.2, 0.09, bronze)
  m.box(x, 3.41, z + 0.27, w, 0.1, 0.09, bronze)
  m.box(x, 1.41, z + 0.08, 2.7, 0.25, 0.61, trim)
}

function entranceLights(m: Masonry) {
  const globe = new THREE.SphereGeometry(1, 10, 7)
  const cage = new THREE.TorusGeometry(0.215, 0.017, 5, 14)
  const equator = cage.clone().rotateX(Math.PI / 2)
  cage.rotateY(Math.PI / 2)
  const porcelain = new THREE.MeshStandardMaterial({
    color: 0xf6ede1, roughness: 0.35, emissive: 0xffdfab, emissiveIntensity: 0.46,
  })
  for (let i = -3; i <= 3; i++) {
    m.box(i * bay, 19.91, 30.52, 0.32, 0.22, 0.32, bronze)
    m.mesh(globe, 0xffffff, i * bay, 19.69, 30.52, 0.21, 0.24, 0.21, 0, porcelain)
  }
  for (const i of [-1.5, -0.5, 0.5, 1.5]) {
    const x = i * bay
    const z = entryFace + 0.59
    m.box(x, 8.31, entryFace + 0.36, 0.09, 0.11, 0.52, bronze)
    m.orb(x, 8.29, entryFace + 0.08, 0.15, 0.25, 0.14, bronze)
    m.box(x, 8.61, z, 0.083, 0.69, 0.083, bronze)
    m.mesh(globe, 0xffffff, x, 9.01, z, 0.21, 0.27, 0.21, 0, porcelain)
    m.box(x, 9.28, z, 0.26, 0.07, 0.26, bronze)
    m.mesh(cage, bronze, x, 9.01, z, 1, 1.26, 1)
    m.mesh(equator, bronze, x, 9.01, z)
  }
}

// Continuous frieze, modillions and balustrade over the wings.
function cornice(m: Masonry, half: number, z: number, centerGap: boolean) {
  for (const side of [-1, 1]) {
    const inner = centerGap ? 17 : 0
    const w = half - inner
    const mid = side * (inner + w / 2)
    m.box(mid, 21.4, z - 2.7, w, 2.8, 5.4, stone)
    m.box(mid, 20.55, z, w, 0.22, 0.37, trim)
    m.box(mid, 21.75, z, w, 0.16, 0.56, trim)
    m.box(mid, 22.14, z + 0.08, w, 0.61, 0.16, recess)
    m.box(mid, 22.61, z, w + 0.16, 0.38, 1.94, trim)
    m.box(mid, 22.92, z, w, 0.26, 1.36, stone)
    m.box(mid, 23.32, z - 0.7, w, 0.58, 1.3, shade)
    m.box(mid, 24.94, z - 0.72, w, 0.29, 0.91, trim)
    for (let i = inner + 0.28; i < half; i += 0.76) {
      m.box(i * side, 22.15, z + 0.39, 0.29, 0.51, 0.57, trim)
    }
    for (let i = inner + 0.2; i < half; i += 0.47) {
      m.box(i * side, 24.17, z - 0.74, 0.21, 1.26, 0.31, stone)
    }
    for (let i = 2.2; i < half; i += bay) {
      if (i < inner) continue
      const x = i * side
      m.box(x, 24.32, z - 0.7, 1.24, 1.77, 0.94, stone)
      m.box(x, 25.23, z - 0.7, 1.43, 0.22, 1.16, trim)
      m.wreath(x, 21.18, z, 0.82)
    }
  }
}

function pediment(m: Masonry, front: number, half: number) {
  const peak = 4.75
  const angle = Math.atan2(peak, half)
  const triangle = new THREE.Shape()
  triangle.moveTo(-half, 0)
  triangle.lineTo(0, peak)
  triangle.lineTo(half, 0)
  triangle.closePath()
  const gable = new THREE.ExtrudeGeometry(triangle, { depth: 8, bevelEnabled: false })
  const { uv } = gable.attributes
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 5, uv.getY(i) / 5)
  m.mesh(gable, stone, 0, 23.8, front - 8, 1, 1, 1, 0, m.masonry)
  m.box(0, 21.96, front - 4.89, 2 * half, 3.94, 10, stone)
  m.box(0, 20.57, front, 2 * half + 0.2, 0.31, 0.52, trim)
  m.box(0, 20.91, front, 2 * half, 0.13, 0.44, shade)
  m.box(0, 22.26, front, 2 * half, 0.18, 0.74, trim)
  m.box(0, 22.81, front + 0.12, 2 * half, 0.64, 0.15, recess)
  m.box(0, 23.41, front, 2 * half + 1, 0.44, 2.15, trim)
  m.box(0, 23.78, front, 2 * half + 1.41, 0.3, 2.44, trim)
  for (const s of [-1, 1]) {
    for (let i = 0; i < half - 6; i += bay) {
      m.wreath(s * (half - 1.55 - i), 21.54, front + 0.12, 0.95)
    }
    const roll = -s * angle
    const length = Math.hypot(half, peak) + 0.73
    m.box(s * half / 2, 23.82 + peak / 2, front, length, 0.27, 0.64, shade, roll)
    m.box(s * half / 2, 24.36 + peak / 2, front - 3.28, length + 0.54, 0.53, 8.78, trim, roll)
    for (let j = 0.36; j < half; j += 0.73) {
      m.box(s * j, 22.85, front + 0.51, 0.36, 0.59, 0.68, trim)
      m.box(s * j, 23.93 + peak * (1 - j / half), front + 0.47, 0.32, 0.44, 0.74, trim, roll)
    }
  }
}

function stairs(m: Masonry) {
  m.wall(0, 2.73, 29.5, 34, 6.32, 5, stone)
  m.box(0, 5.94, 29.5, 34.3, 0.12, 5.2, trim)
  const tread = new THREE.BoxGeometry(30, rise, run)
  const { uv } = tread.attributes
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 5, uv.getY(i) * 0.125)
  for (let i = 0; i < steps; i++) {
    const z = bottom - run * (i + 0.5) - (i < lowerSteps ? 0 : landing)
    const h = (i + 1) * rise
    m.mesh(tread, i % 2 ? 0xdcd8d1 : 0xdedbd3, 0, h - rise / 2, z, 1, 1, 1, 0, m.masonry)
    m.box(0, h - 0.025, z + run / 2, 30, 0.049, 0.063, trim)
    m.box(0, h - 0.094, z + run / 2, 30, 0.08, 0.02, shade)
  }
  const mid = (upperStart + lowerEnd) / 2
  const height = lowerSteps * rise
  m.box(0, height - rise / 2, mid, 30, rise, landing, stone)
  const slope = Math.atan2(rise, run)
  const cheek = new THREE.Shape()
  cheek.moveTo(top, -0.1)
  cheek.lineTo(top, porch + 0.96)
  cheek.lineTo(upperStart, height + 0.96)
  cheek.lineTo(lowerEnd, height + 0.96)
  cheek.lineTo(bottom, 0.96)
  cheek.lineTo(bottom, -0.1)
  cheek.closePath()
  const plinth = new THREE.ExtrudeGeometry(cheek, { depth: 2.15, bevelEnabled: false })
  const coords = plinth.attributes.uv
  for (let i = 0; i < coords.count; i++) coords.setXY(i, coords.getX(i) / 5, coords.getY(i) / 5)
  // Local X runs down the steps, so that rails and plinths share the same slope.
  m.turn(-Math.PI / 2, () => {
    for (const side of [-1, 1]) {
      const z = side * 16
      m.mesh(plinth, stone, 0, 0, z - 1.075, 1, 1, 1, 0, m.masonry)
      for (const x of [32.4, mid, 46.94]) {
        const y = x > lowerEnd ? 0.66 : x === mid ? height + 0.18 : 6.3
        m.box(x, y / 2, z, 2.26, y + 1.38, 2.38, stone)
        m.box(x, y + 0.81, z, 2.51, 0.25, 2.72, trim)
        m.box(x, y + 1.12, z, 2.12, 0.39, 2.14, stone)
      }
      for (const [start, end, posts] of [[top, upperStart, 6], [upperStart, lowerEnd, 1], [lowerEnd, bottom, 4]]) {
        const center = (start + end) / 2
        const floor = capitolFloor(0, center)
        const angle = start === upperStart ? 0 : -slope
        const length = (end - start) / Math.cos(angle)
        m.box(center, floor + 1, z, length, 0.23, 2.42, trim, angle)
        for (const rail of [side * bay * 0.5, side * bay * 1.5]) {
          m.box(center, floor + 1.12, rail, length + 0.03, 0.084, 0.096, bronze, angle)
          m.box(center, floor + 0.69, rail, length + 0.03, 0.046, 0.064, bronze, angle)
          for (let i = 0; i <= posts; i++) {
            if (i === posts && end !== bottom) continue
            const x = start + (end - start) * i / posts
            m.box(x, capitolFloor(0, x) + 0.54, rail, 0.075, 1.14, 0.075, bronze)
          }
        }
      }
    }
  })
}

// The curved skylights and north projection follow the overhead imagery.
function roof(m: Masonry) {
  const glass = new THREE.MeshStandardMaterial({ roughness: 0.34, metalness: 0.24 })
  const panel = new THREE.BoxGeometry()
  const arc = (x: number) => 23.59 + 4.34 * Math.cos(x * Math.PI / 36)
  for (const s of [-1, 1]) {
    m.turn(s * Math.PI / 2, () => {
      for (const [z, depth] of [[28.4, 21.6], [47.65, 9.1]]) {
        for (let i = -6; i < 6; i++) {
          const x1 = i * 3
          const x = x1 + 1.5
          const y = (arc(x1) + arc(x1 + 3)) / 2
          const dy = arc(x1 + 3) - arc(x1)
          const roll = Math.atan2(dy, 3)
          const length = Math.hypot(dy, 3)
          m.mesh(panel, 0x92a3ab, x, y, z, length, 0.2, depth, roll, glass)
          m.box(x1, arc(x1) + 0.13, z, 0.1, 0.12, depth, 0x646c70)
          const bays = Math.round(depth / 3.5)
          for (let j = 0; j <= bays; j++) {
            const p = z - depth / 2 + j * depth / bays
            m.box(x, y + 0.12, p, length, 0.15, 0.14, 0x646c70, roll)
          }
        }
      }
      for (const [z, w] of [[41.21, 3.84], [53.1, 1.8]]) {
        m.box(0, 25.82, z, 35, 4.9, w, shade)
        m.box(0, 28.37, z, 35.55, 0.31, w + 0.4, stone)
      }
    })
  }
}

function northEntry(m: Masonry) {
  m.turn(Math.PI, () => {
    m.wall(0, 2.7, 32, 36, 6.32, 10, stone)
    m.box(0, 5.9, 32, 36.18, 0.41, 10.24, trim)
    m.wall(0, 13, 31.8, 34.42, 14, 9.8, stone)
    m.box(0, 21.64, 31.67, 35.52, 3.34, 10.21, stone)
    m.box(0, 23.46, 31.64, 36, 0.48, 10.6, shade)
    for (let i = -3; i <= 3; i++) {
      windows(m, i * bay, 36.7, i, false)
      if (Math.abs(i) <= 1) {
        m.box(i * bay, 2.18, 37.13, 3.48, 4.36, 0.42, bronze)
        m.pane(i * bay, 2.23, 37.37, 3.13, 4, 0x586978)
        m.box(i * bay, 2.25, 37.46, 0.11, 4.12, 0.11, bronze)
        m.box(i * bay, 3.31, 37.46, 3.17, 0.11, 0.11, bronze)
      } else basement(m, i * bay, 37)
    }
    for (let i = -4; i <= 3; i++) {
      m.box((i + 0.5) * bay, 13, 36.74, 1.31, 14, 0.85, trim)
      m.box((i + 0.5) * bay, 19.78, 36.78, 1.99, 0.51, 0.87, shade)
    }
    cornice(m, 18, 37.2, false)
  })
}

export function createCapitol(): THREE.Group {
  const m = new Masonry()
  const column = columns(m)
  m.wall(0, 2.65, 0, 124, 6.4, 54, 0xdcd9d2, true)
  m.box(0, 0.42, 0, 124.53, 0.79, 54.52, shade)
  m.box(0, 5.72, 0, 124.72, 0.56, 54.64, stone)
  m.box(0, 5.37, 0, 124.19, 0.22, 54.19, recess)
  m.wall(0, 13.02, 0, 113, 14.02, 43, 0xbcbab4)
  m.wall(0, 13.02, 24, 33.8, 14.02, 5, 0xc8c5bc)
  m.box(0, 21.46, 0, 124, 2.82, 54, stone)
  m.box(0, 23.15, 0, 122.36, 0.67, 52.4, shade)
  for (let face = 0; face < 4; face++) {
    const south = face === 0
    const north = face === 2
    const end = face % 2 === 1
    const depth = end ? 62 : 27
    const half = end ? 27 : 62
    const row = end ? 5 : 12
    m.turn(face * Math.PI / 2, () => {
      for (let i = -row; i <= row; i++) {
        const x = i * bay
        if (north && Math.abs(i) <= 4) continue
        const underPediment = south && Math.abs(i) <= 3
        if (!(end && Math.abs(i) === 5)) windows(m, x, underPediment ? entryFace : depth - 5.5, i, south && Math.abs(i) <= 1)
        if (!south || Math.abs(i) >= 4) basement(m, x, depth)
      }
      cornice(m, half, depth, true)
      for (let i = -row - 1; i <= row; i++) {
        const x = (i + 0.5) * bay
        if (north && Math.abs(x) < 18) continue
        if (north) {
          m.box(x, 13, depth - 0.85, 1.43, 14, 1.51, stone)
          m.box(x, 19.7, depth - 0.85, 2.2, 0.64, 2.15, trim)
        } else {
          column(x, south && Math.abs(x) < 17 ? 30.52 : depth - 1.33)
        }
        if (south && Math.abs(x) < 17) continue
        m.box(x, 6.54, depth - 0.46, 1.48, 1.17, 0.97, stone)
        m.box(x, 7.14, depth - 0.46, 1.65, 0.18, 1.14, trim)
        if (i < row && !(south && Math.abs(x + bay / 2) < 18)) {
          m.box(x + bay / 2, 6.95, depth - 0.46, bay, 0.17, 0.65, trim)
          for (let j = 0; j < 7; j++) {
            m.box(x + 0.94 + j * 0.42, 6.48, depth - 0.46, 0.18, 0.93, 0.24, stone)
          }
        }
      }
      if (!end) {
        for (const s of [-1, 1]) {
          basement(m, s * bay * 13, depth)
          m.box(s * 56.39, 6.95, depth - 0.46, 6.27, 0.17, 0.65, trim)
          if (south) column(s * bay * 13.5, depth - 1.33)
        }
      }
      if (end) {
        pediment(m, 62.52, 16.9)
        m.wall(0, 2.64, 64, 22, 5.12, 4, stone)
        m.box(0, 5.32, 64, 22.55, 0.49, 4.68, trim)
        for (let i = -2; i <= 2; i++) basement(m, i * bay, 66)
        for (let i = 0; i < 4; i++) {
          m.box(0, 0.1 * i, 66.97 - 0.29 * i, 21, 0.21, 0.32, stone)
        }
      }
    })
  }
  pediment(m, top, 17)
  entranceLights(m)
  northEntry(m)
  roof(m)
  stairs(m)
  addDome(m)
  addOrnament(m)
  return m.finish()
}
