import * as T from 'three'
import { Parts, material, type Point } from '../game/geometry'
import type { GroundHeight } from './terrain'
import type { BuildingBounds } from './buildings'

// Sugar House Pioneer Monument, OSM node 356680057 (40.7252968, -111.860174).
// Shift the modeled plinth 1.87 m into the plaza to clear the wide road mesh.
const cx = 2367.343, cz = 5791.5
const pi = Math.PI, tau = 2 * pi
const sandstone = material(0xd2ae90), lip = material(0xe1bea0), shadow = material(0x9a775e)
const granite = material(0xb2a294), metal = material(0x2f3b39), verdigris = material(0x3e574f)
const bronze = material(0x635b43), dark = material(0x1a2223), brass = material(0xb08e58)

function tapered(p: Parts, mat: T.Material, y: number, top: number, base: number, end: number) {
  p.add(new T.CylinderGeometry(end / Math.SQRT2, base / Math.SQRT2, top - y, 4)
    .rotateY(pi / 4), mat, 0, (top + y) / 2)
}
function segment(p: Parts, mat: T.Material, a: Point, b: Point, start: number, end: number, count = 9) {
  const u = new T.Vector3(...a), v = new T.Vector3(...b)
  const geometry = new T.CylinderGeometry(end, start, u.distanceTo(v), count)
  geometry.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.clone().sub(u).normalize()))
  const center = u.lerp(v, .5)
  p.add(geometry, mat, center.x, center.y, center.z)
}

function relief() {
  if (typeof document === 'undefined') return bronze
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 768
  const c = canvas.getContext('2d')!
  c.fillStyle = '#4d4833'
  c.fillRect(0, 0, 512, 768)
  c.strokeStyle = '#c19c5f'
  c.lineWidth = 7
  c.strokeRect(15, 15, 482, 738)
  c.strokeRect(28, 28, 456, 712)
  c.fillStyle = '#d6b37a'
  c.textAlign = 'center'
  c.font = 'bold 61px Georgia,serif'
  c.fillText('SUGAR HOUSE', 256, 126, 413)
  c.font = 'bold 31px Georgia,serif'
  c.fillText('M O N U M E N T', 256, 178, 355)
  c.fillRect(72, 583, 368, 7)
  // A schematic mill and waterwheel, drawn specifically for the game.
  c.beginPath()
  c.moveTo(73, 380)
  c.lineTo(198, 262)
  c.lineTo(437, 335)
  c.lineTo(347, 406)
  c.closePath()
  c.fill()
  c.fillRect(93, 392, 222, 186)
  c.fillRect(334, 403, 76, 177)
  c.fillStyle = '#433d32'
  for (let i = 0; i < 3; i++) {
    c.fillRect(118 + 68 * i, 412, 42, 56)
    c.fillRect(118 + 68 * i, 503, 42, 66)
  }
  c.beginPath()
  c.arc(348, 514, 76, 0, 2 * pi)
  c.fill()
  c.stroke()
  for (let i = 0; i < 12; i++) {
    c.beginPath()
    c.moveTo(348, 514)
    c.lineTo(348 + 71 * Math.sin(i * pi / 6), 514 + 71 * Math.cos(i * pi / 6))
    c.stroke()
  }
  c.fillStyle = '#d6b37a'
  c.font = 'bold 56px Georgia,serif'
  c.fillText('1934', 256, 690)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return new T.MeshStandardMaterial({ map, metalness: .44, roughness: .66 })
}

// Original stylized bronzes in work clothes. The builder faces west with a
// mill wheel, and the east figure holds the harvest in the crook of one arm.
function figure(p: Parts, s: number) {
  const at = (u: number, y: number, d: number): Point => [s * d, y, -s * u]
  const volume = (u: number, y: number, d: number, w: number, h: number, depth: number, mat = verdigris) =>
    p.add(new T.SphereGeometry(1, 10, 7).scale(depth, h, w), mat, ...at(u, y, d))
  const pipe = (a: Point, b: Point, r: number, radius: number, mat = metal) =>
    segment(p, mat, at(...a), at(...b), r, radius)
  const back = s === 1 ? 1.341 : 1.386
  p.box(granite, .764, .786, 1.207, s * 1.364, 1.241, 0)
  volume(0, 1.719, back + .044, .414, .309, .387, metal)
  pipe([0, 1.644, back + .065], [0, 2.515, back], .321, .457, verdigris)
  volume(0, 2.525, back, .502, .313, .306)
  for (const side of [-1, 1]) {
    pipe([side * .347, 1.809, back + .177], [side * .415, 2.561, back + .117], .063, .054)
    pipe([side * .427, 2.515, back], [side * .336, 2.628, back + .206], .111, .129)
  }
  pipe([0, 2.588, back], [0, 2.904, back + .038], .183, .122)
  volume(0, 3.05, back + .083, .184, .262, .209)
  volume(0, 3.135, back + .028, .204, .218, .222, metal)
  volume(0, 3.061, back + .269, .046, .076, .053)
  volume(0, 2.932, back + .185, .128, .116, .111)
  if (s === 1) volume(0, 3.033, back - .127, .161, .174, .147, metal)
  else volume(0, 2.928, back + .196, .155, .12, .114, metal)
  for (const side of [-1, 1]) {
    const hip: Point = [side * .211, 1.742, back]
    const knee: Point = [side * .281, 1.781 + side * .041, 2.086 - .089 * side]
    const boot: Point = [side * .284, 1.119, 2.014 + .11 * side]
    pipe(hip, knee, .249, .162, metal)
    volume(...knee, .165, .174, .187)
    pipe(knee, boot, .163, .115, verdigris)
    volume(boot[0], 1.04, boot[2] + .127, .133, .109, .242, metal)
    const shoulder: Point = [side * .425, 2.52, back + .053]
    const elbow: Point = [side * .541, 2.164 - side * .092, back + .316]
    const palm: Point = [side * .229, side === -1 ? 2.439 : 2.063, 1.958]
    volume(...shoulder, .163, .183, .171)
    pipe(shoulder, elbow, .141, .096, verdigris)
    pipe(elbow, palm, .117, .066, metal)
    volume(...palm, .092, .106, .083)
  }
  if (s < 0) {
    p.add(new T.TorusGeometry(.378, .062, 6, 28), bronze, s * 2.063, 1.255, -.483)
    for (let i = 0; i < 8; i++) {
      const a = i * pi / 4
      segment(p, bronze, [s * 2.063, 1.255, -.483],
        [s * 2.063 + .361 * Math.sin(a), 1.255 + .361 * Math.cos(a), -.483], .027, .031, 6)
    }
    pipe([-.329, 2.184, 1.719], [-.038, 2.123, 2.126], .126, .241, bronze)
    pipe([-.038, 2.123, 2.126], [.141, 2.028, 2.353], .241, .115, bronze)
  } else {
    pipe([.197, 2.046, 1.997], [-.382, 2.606, 1.755], .2, .12, bronze)
    for (let i = 0; i < 7; i++) {
      const a = i * tau / 7
      volume(-.355 + Math.sin(a) * .108, 2.55 + .089 * Math.cos(a), 1.836 + .129 * Math.cos(a), .063, .079, .064)
    }
  }
}

export function sugarMonument(heightAt: GroundHeight, obstacles: BuildingBounds[], dusk: {value: number}) {
  const group = new T.Group()
  group.name = 'Sugar House Pioneer Monument'
  const y0 = heightAt(cx, cz)
  group.position.set(cx, y0, cz)
  const p = new Parts()
  const ground = (x: number, z: number) => heightAt(cx + x, cz + z) - y0
  p.box(granite, 6.241, 1.272, 2.878, 0, -.298, 0)
  p.box(lip, 5.815, .12, 2.704, 0, .399, 0)
  p.box(shadow, 5.537, .264, 2.469, 0, .587, 0)
  p.box(sandstone, 5.481, .214, 2.39, 0, .825, 0)
  tapered(p, sandstone, .872, 3.53, 2.128, 1.961)
  for (const h of [.924, 1.232, 1.739, 3.451, 3.594]) {
    const w = 2.269 - .05 * h
    tapered(p, shadow, h, h + .067, w - .055, w)
    tapered(p, lip, h + .064, h + .138, w, w)
  }
  // Tapering Art Deco stone courses, stepped ribs and stylized leaf carvings.
  const width = (y: number) => 1.958 - (y - 3.68) * .081
  for (let j = 0; j < 18; j++) {
    const y = 3.68 + j * .558
    tapered(p, j % 4 === 1 ? lip : sandstone, y, y + .556, width(y), width(y + .556))
  }
  for (let i = 0; i < 4; i++) {
    const angle = i * pi / 2
    const at = (u: number, h: number, d: number): Point =>
      [Math.sin(angle) * d + Math.cos(angle) * u, h, Math.cos(angle) * d - Math.sin(angle) * u]
    const beam = (u: number, y: number, d: number, w: number, h: number, depth: number, mat: T.Material) =>
      p.add(new T.BoxGeometry(w, h, depth).rotateY(angle), mat, ...at(u, y, d))
    for (const k of [-1, 1]) {
      beam(k * .909, 2.476, 1.027, .081, 1.627, .089, lip)
      beam(k * .799, 2.477, 1.029, .044, 1.627, .056, shadow)
    }
    for (const [h, w] of [[4.083, 1.657], [4.354, 1.587], [5.214, 1.653], [5.67, 1.473]]) {
      beam(0, h, width(h) * .5, w, .093, .141, lip)
      beam(0, h - .075, width(h) * .5, w, .052, .125, shadow)
    }
    for (let j = -2; j <= 2; j++) {
      const low = 7.067 + (2 - Math.abs(j)) * .838
      const high = j === 0 ? 13.149 : 12.478
      const a = at(j * .171, low, width(low) / 2)
      const b = at(j * .123, high, width(high) / 2 + .058)
      segment(p, j % 2 === 0 ? lip : sandstone, a, b, .113, .071, 5)
    }
    const crown = at(0, 12.898, .686)
    p.add(new T.IcosahedronGeometry(.171, 1), lip, ...crown)
    for (const k of [-1, 1]) {
      segment(p, lip, at(0, 12.639, .693), at(k * .51, 12.795, .633), .102, .029, 6)
      segment(p, sandstone, at(k * .048, 12.659, .682), at(k * .15, 12.171, .681), .18, .12, 6)
    }
    segment(p, lip, at(0, 12.711, .699), at(0, 12.122, .714), .113, .075, 8)
  }
  tapered(p, lip, 13.709, 13.957, 1.155, .874)
  tapered(p, metal, 13.951, 14.113, .741, .762)
  tapered(p, bronze, 14.121, 14.251, .844, .615)
  for (const s of [-1, 1]) for (const t of [-1, 1]) p.box(metal, .055, .586, .052, .235 * s, 14.482, .235 * t)
  tapered(p, metal, 14.765, 14.855, .653, .682)
  tapered(p, bronze, 14.855, 15, .718, .105)
  const prism = new T.MeshStandardMaterial({ color: 0xd8e4e8, metalness: .258, roughness: .234 })
  prism.onBeforeCompile = shader => {
    shader.uniforms.dusk = dusk
    shader.fragmentShader = 'uniform float dusk;\n' + shader.fragmentShader.replace('#include <opaque_fragment>',
      'outgoingLight += vec3(2.53,1.85,.96)*dusk;\n#include <opaque_fragment>')
  }
  const lantern = new T.Mesh(new T.BoxGeometry(.443, .535, .443), prism)
  lantern.position.y = 14.501
  group.add(lantern)
  const plate = relief()
  for (const s of [-1, 1]) {
    const plaque = new T.Mesh(new T.PlaneGeometry(1.164, 1.601), plate)
    plaque.position.set(0, 2.524, 1.064 * s)
    plaque.rotation.y = s === 1 ? 0 : pi
    group.add(plaque)
    figure(p, s)
  }

  // Curving stone flower beds and the paving around the monument.
  const foliage = [0x687339, 0x718741, 0x48582e, 0x919638].map(c => material(c))
  const petals = [0xf8bf2a, 0xee8326, 0xcf4b32].map(c => material(c))
  let seed = 19133
  const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296
  for (const s of [-1, 1]) {
    const x = s * 4.138
    const h = ground(x, 0)
    p.add(new T.CylinderGeometry(1.56, 1.377, 1.047, 24).scale(1.29, 1, 1), sandstone, x, h - .08, 0)
    p.add(new T.CylinderGeometry(1.586, 1.589, .129, 24).scale(1.29, 1, 1), lip, x, h + .48, 0)
    p.add(new T.CylinderGeometry(1.419, 1.421, .038, 24).scale(1.29, 1, 1), shadow, x, h + .562, 0)
    for (let i = 0; i < 130; i++) {
      const angle = random() * pi * 2, radius = Math.sqrt(random()) * 1.262
      const a = x + radius * 1.29 * Math.cos(angle), b = radius * Math.sin(angle)
      const height = h + .603 + random() * .224 + (1.256 - radius) * .191
      p.add(new T.IcosahedronGeometry(.136 + random() * .128).scale(1, 1.266, 1),
        foliage[i % 4], a, height - .102, b)
      if (i % 4 !== 0) p.add(new T.OctahedronGeometry(.048 + random() * .067), petals[i % 3], a, height + .193, b)
    }
  }
  const pavers = [0xc5b9a6, 0xc2b5a2, 0xb49880].map(c => material(c))
  const point = (x: number, z: number): Point => [x, ground(x, z) + .054, z]
  for (let i = -13; i <= 15; i++) for (let j = -1; j <= 6; j++) {
    const x = 1.613 * i, z = 1.682 * j
    const mat = pavers[j === 2 || i === -5 || i === 4 ? 2 : Math.abs(i + j) % 2]
    p.surface(mat, [[point(x, z), point(x, z + 1.682)], [point(x + 1.613, z), point(x + 1.613, z + 1.682)]])
  }
  const scene = p.fabric(new T.MeshStandardMaterial({ vertexColors: true, roughness: .667, side: T.DoubleSide }))
  group.add(scene)
  obstacles.push({ minX: cx - 2.871, maxX: cx + 2.871, minZ: cz - 1.337, maxZ: cz + 1.337, maxY: y0 + 15 })
  for (const s of [-1, 1]) obstacles.push({
    minX: cx + s * 4.138 - 1.851, maxX: cx + s * 4.138 + 1.851, minZ: cz - 1.314, maxZ: cz + 1.314, maxY: y0 + .865,
  })
  return group
}
