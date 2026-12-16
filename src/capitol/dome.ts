import * as THREE from 'three'
import { bronze, copper, gold, Masonry, recess, shade, stone, trim } from './masonry'
import type { Profile } from './masonry'

// Subtle horizontal copper seams and rain streaks beneath each meridian.
function copperTiles() {
  const width = 96 * 12
  const height = 512
  const pixels = new Uint8Array(width * height * 4)
  let seed = 1913
  const noise = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const band = Array.from({ length: width }, () => noise() * 9)
  const plate = Array.from({ length: 96 * 16 }, () => noise() * 21)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = 4 * (x + y * width)
      const cell = Math.floor(x / 12) + Math.floor(y / 32) * 96
      const seam = y % 32 === 0 ? 49 : x % 12 === 0 ? 24 : 0
      const value = 232 - plate[cell] - band[x] + noise() * 19 - seam
      pixels[i] = pixels[i + 1] = pixels[i + 2] = value
      pixels[i + 3] = 255
    }
  }
  const tex = new THREE.DataTexture(pixels, width, height)
  tex.magFilter = THREE.LinearFilter
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.generateMipmaps = true
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

// Circular drum, open peristyle, clerestory and ribbed copper crown.
export function addDome(m: Masonry) {
  const ring = (profile: Profile, tint: number, segments = 64) =>
    m.mesh(m.lathe(profile, segments), tint, 0, 0, 0)
  const count = 24
  const bay = Math.PI * 2 / count
  m.wall(0, 25.65, 0, 35, 4.5, 35, stone)
  m.box(0, 28.1, 0, 35.75, 0.42, 35.75, trim)
  m.box(0, 28.5, 0, 35.1, 0.44, 35.1, shade)
  ring([
    [16.3, 28.6], [16.3, 29.1], [15.65, 29.1], [15.5, 29.4], [15.5, 32.25],
    [15.96, 32.55], [15.96, 32.83], [15.45, 32.92], [15.45, 33.35],
    [14.94, 33.65], [11.5, 33.65], [11.5, 43.25], [0, 43.25],
  ], stone)
  const col = m.lathe([
    [0.69, 0], [0.69, 0.29], [0.55, 0.4], [0.51, 0.53], [0.44, 8.12],
    [0.56, 8.24], [0.51, 8.32], [0.71, 8.93], [0.76, 9.04], [0.76, 9.3],
  ], 14, [[0.58, 0], [0.45, 8.3], [0.76, 9.3]])
  // Alternate tall, arched window bays with solid granite panels.
  const brow = new THREE.TorusGeometry(2.62, 0.18, 6, 12, 1.3)
  const swag = new THREE.TorusGeometry(1.85, 0.12, 5, 10, 1.56)
  for (let i = 0; i < count; i++) {
    m.turn(bay * (i + 0.5), () => {
      m.box(0, 33.87, 14, 1.56, 0.48, 1.55)
      m.mesh(col, trim, 0, 34.05, 14)
      m.box(0, 43.22, 14, 1.66, 0.25, 1.66)
      for (const sign of [-1, 1]) {
        m.orb(sign * 0.5, 42.84, 14.39, 0.31, 0.36, 0.34, stone, -sign * 0.5)
      }
      m.box(0, 45.86, 12.63, 0.65, 1.38, 0.62, stone)
      m.box(0, 46.54, 12.64, 0.76, 0.18, 0.78, trim)
      for (let j = 0; j < 5; j++) {
        m.box(j * 0.75 - 1.5, 44.45, 15.32, 0.35, 0.48, 0.63, trim)
      }
    })
    m.turn(bay * i, () => {
      if (i % 2 === 0) {
        m.box(0, 34.9, 11.55, 2.33, 0.25, 0.59, trim)
        m.box(0, 40.63, 11.53, 2.72, 0.22, 0.46, shade)
        m.mesh(brow, trim, 0, 38.84, 11.83, 1, 1, 1, Math.PI / 2 - 0.65)
        m.box(0, 37.83, 11.48, 2.04, 5.66, 0.32, stone)
        m.pane(0, 37.83, 11.67, 1.64, 5.21, 0x4a5661)
        for (let k = 0; k < 5; k++) {
          m.box(0, 36.04 + k * 0.87, 11.76, 1.7, k === 3 ? 0.21 : 0.069, 0.09, trim)
        }
        for (const offset of [-0.39, 0, 0.39]) {
          m.box(offset, 37.83, 11.76, 0.064, 5.24, 0.09, stone)
        }
      }
      m.box(0, 46.25, 12.63, 3.4, 0.19, 0.36, trim)
      m.box(0, 47.75, 11.51, 1.9, 2.52, 0.36, trim)
      m.pane(0, 47.72, 11.73, 1.5, 2.12, 0x34475a)
      m.box(0, 47.72, 11.81, 0.09, 2.1, 0.15, stone)
      m.box(0, 47.72, 11.81, 1.5, 0.09, 0.13, trim)
      m.box(0, 49, 11.54, 2.04, 0.18, 0.63, trim)
      for (let j = 0; j < 6; j++) {
        m.box((j - 2.5) * 0.48, 45.78, 12.58, 0.21, 0.89, 0.23, stone)
      }
    })
  }
  ring([
    [0, 43.31], [15.15, 43.31], [15.15, 43.67], [15.43, 43.7], [15.43, 44.12],
    [15.16, 44.26], [15.16, 44.7], [15.9, 44.7], [15.9, 44.97], [15.52, 45.12],
    [15.52, 45.34], [11.65, 45.34], [11.62, 49.37], [12.3, 49.54],
    [12.3, 49.84], [12.82, 49.94], [12.82, 50.3], [12.15, 50.46],
    [12.12, 50.85], [11.5, 51.1], [0, 51.1],
  ], stone)
  ring([[15.44, 44.07], [15.44, 44.25], [15.15, 44.25]], recess)
  ring([[12.34, 49.79], [12.34, 49.98]], shade)

  const skin: Profile = []
  const rib = new THREE.CatmullRomCurve3()
  for (let i = 0; i <= 20; i++) {
    const a = i * 1.35 / 20
    const r = 11.18 * Math.cos(a)
    const y = 51 + 14.9 * Math.sin(a)
    skin.push([r, y])
    rib.points.push(new THREE.Vector3(0, y + 0.05, r + 0.04))
  }
  const tiles = copperTiles()
  const metal = new THREE.MeshStandardMaterial({
    map: tiles, roughness: 0.51, metalness: 0.38, roughnessMap: tiles, bumpMap: tiles, bumpScale: 0.14,
  })
  m.mesh(m.lathe(skin, 96), 0x635d58, 0, 0, 0, 1, 1, 1, 0, metal)
  const seam = new THREE.TubeGeometry(rib, 20, 0.126, 5)
  for (let i = 0; i < count; i++) {
    m.turn(i * bay, () => {
      m.mesh(seam, 0x524a45, 0, 0, 0)
      m.box(0, 51.18, 11.47, 1, 0.97, 0.75, stone)
      m.orb(0, 51.92, 11.5, 0.39, 0.53, 0.39, trim)
      m.box(0, 67.31, 2.69, 0.16, 1.06, 0.16, bronze)
    })
    m.turn((i + 0.5) * bay, () =>
      m.mesh(swag, trim, 0, 52.9, 11.72, 1, 1, 1, 1.5 * Math.PI - 0.78))
  }
  ring([
    [0, 65.45], [3.2, 65.45], [3.2, 65.88], [2.9, 65.97], [2.9, 66.5],
    [3.19, 66.63], [3.19, 66.94], [2.64, 67], [2.64, 67.62],
    [2.23, 67.82], [2.23, 68.21], [1.36, 68.21], [1.36, 71.23], [0, 71.23],
  ], copper, 32)
  for (let i = 0; i < 10; i++) {
    m.turn(i * Math.PI / 5, () => {
      m.box(0, 69.79, 1.86, 0.32, 3.21, 0.46, trim)
      m.box(0, 71.1, 1.87, 0.48, 0.38, 0.6, bronze)
      m.orb(0, 71.62, 2.02, 0.18, 0.44, 0.18, copper)
    })
  }
  ring([
    [0, 71.12], [2.21, 71.12], [2.21, 71.57], [1.97, 71.74], [1.89, 72.1],
    [1.71, 72.61], [1.35, 73.11], [0.66, 73.62], [0.54, 74.34], [0, 74.4],
  ], copper, 32)
  ring([[0.54, 74.28], [0.54, 74.46], [0.22, 75.32], [0, 76.2]], gold, 16)
  m.orb(0, 74.89, 0, 0.56, 0.57, 0.56, gold)
}
