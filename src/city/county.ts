import * as T from 'three'
import type { BuildingBounds } from './buildings'
import type { GroundHeight } from './terrain'

// The 16 mapped parts of Washington Square's City and County Building occupy
// one 44.7 × 83.7 metre envelope. Work in metres relative to its clock tower.
const cx = 120, cz = 1984.5
export function isCountyPart(x: number, z: number) {
  return Math.abs(x - cx) < 24 && Math.abs(z - cz) < 44
}

type P = [number, number, number]
const pi = Math.PI, tau = pi * 2
const sandstone = 0xc6aa8b, pale = 0xdac3a3, buff = 0xbba184, ochre = 0xb08c6a
const under = 0x8c735d, reveal = 0x594737, molding = 0xcfb38f, foundation = 0xa8957e
const dark = 0x251d1b, frame = 0x695544, wood = 0x895022, door = 0x633516
const lead = 0x666864, tile = 0x474951, iron = 0x36413e, copper = 0x837b62, gold = 0xc39e57

function canvas(size: number) {
  const source = document.createElement('canvas')
  source.width = source.height = size
  const ctx = source.getContext('2d')!
  const map = new T.CanvasTexture(source)
  map.anisotropy = 4
  map.colorSpace = T.SRGBColorSpace
  return { ctx, map }
}

// Split-face Kyune stone with irregular joints, bedding layers and a chipped
// lip on each course. The atlas is generated locally, not a façade photograph.
function masonry() {
  if (typeof document === 'undefined') return null
  const { ctx, map } = canvas(768)
  let seed = 37277
  const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296
  ctx.fillStyle = '#988e7d'
  ctx.fillRect(0, 0, 768, 768)
  for (let i = 0; i < 12; i++) {
    const y = i * 64
    for (let j = -1; j <= 6; j++) {
      const w = 128
      const x = j * w + (i % 2) * 64
      const value = 210 + Math.round(32 * random())
      ctx.fillStyle = 'rgb(' + value + ',' + (value - random() * 8) + ',' + (value - random() * 13) + ')'
      ctx.fillRect(x + 1, y + 2, w - 2, 61)
      ctx.fillStyle = '#fffdfc98'
      ctx.fillRect(x + 3, y + 2, w - 7, 3)
      ctx.fillStyle = '#5d49383e'
      ctx.fillRect(x + 2, y + 58, w - 3, 4)
      for (let k = 0; k < 59; k++) {
        ctx.fillStyle = random() > .5 ? '#ffffff22' : '#62544817'
        ctx.fillRect(x + random() * 114 + 3, y + random() * 52 + 4, 4 + random() * 15, 1 + random() * 5)
      }
    }
  }
  const texture = ctx.getImageData(0, 0, 768, 768)
  for (let i = 0; i < texture.data.length; i += 4) {
    const grain = (random() - .5) * 46
    texture.data[i] += grain
    texture.data[i + 1] += grain
    texture.data[i + 2] += grain
  }
  ctx.putImageData(texture, 0, 0)
  map.wrapS = map.wrapT = T.RepeatWrapping
  return map
}

function dial() {
  if (typeof document === 'undefined') return null
  const { ctx, map } = canvas(512)
  ctx.translate(256, 256)
  const circle = (r: number, color: string, stroke = 0) => {
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, tau)
    if (stroke) {
      ctx.strokeStyle = color
      ctx.lineWidth = stroke
      ctx.stroke()
    } else {
      ctx.fillStyle = color
      ctx.fill()
    }
  }
  circle(256, '#282823')
  circle(247, '#d3c199')
  circle(241, '#e6e6dc')
  circle(228, '#343735', 3)
  circle(164, '#3b3c38', 4)
  circle(155, '#838777', 2)
  ctx.fillStyle = '#242728'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = 'bold 49px Georgia,serif'
  const roman = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']
  for (let i = 0; i < 60; i++) {
    if (i % 5 === 0) ctx.fillText(roman[i / 5], 0, -191, 82)
    ctx.fillRect(-2, -227, 4, i % 5 === 0 ? 13 : 6)
    ctx.rotate(tau / 60)
  }
  for (const [angle, length, width] of [[-55, 151, 11], [60, 219, 8]]) {
    ctx.save()
    ctx.rotate(angle * pi / 180)
    ctx.beginPath()
    ctx.moveTo(0, -length)
    ctx.lineTo(-width * 1.72, -length + 45)
    ctx.lineTo(-width, -length + 62)
    ctx.lineTo(-width, 37)
    ctx.lineTo(width, 37)
    ctx.lineTo(width, -length + 62)
    ctx.lineTo(width * 1.72, -length + 45)
    ctx.fill()
    ctx.restore()
  }
  circle(18, '#242728')
  circle(8, '#c8ab69')
  return map
}

// Aggregate stone, untextured detail, and glazing independently. Independent
// face vertices preserve the hard edges of archivolts and planar roof hips.
class Batch {
  vertices: number[] = []
  colors: number[] = []
  uv: number[] = []
  indices: number[] = []
  tint = new T.Color()
  face(color: number, a: P, b: P, c: P, d?: P) {
    const n = this.vertices.length / 3
    this.tint.set(color)
    const plane = Math.abs(a[0] - b[0]) + Math.abs(c[0] - b[0]) >= Math.abs(a[2] - b[2]) + Math.abs(c[2] - b[2]) ? 0 : 2
    for (const p of d ? [a, b, c, d] : [a, b, c]) {
      this.vertices.push(p[0], p[1], p[2])
      this.colors.push(this.tint.r, this.tint.g, this.tint.b)
      this.uv.push(p[plane] / 5.46, p[1] / 5.46)
    }
    this.indices.push(n, n + 1, n + 2)
    if (d) this.indices.push(n, n + 2, n + 3)
  }
  addTo(group: T.Group, material: T.Material, cast = true) {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.vertices, 3))
    geometry.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    geometry.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    geometry.setIndex(this.indices)
    geometry.computeVertexNormals()
    material.vertexColors = true
    material.side = T.DoubleSide
    const mesh = new T.Mesh(geometry, material)
    mesh.castShadow = cast
    mesh.receiveShadow = true
    group.add(mesh)
  }
}

export function countyBuilding(heightAt: GroundHeight, obstacles: BuildingBounds[], dusk: { value: number }) {
  const group = new T.Group()
  group.name = 'Salt Lake City and County Building · Washington Square'
  const y0 = heightAt(cx, cz)
  group.position.set(cx, y0, cz)
  const wall = new Batch(), trim = new Batch(), glass = new Batch()
  const clock = new T.MeshStandardMaterial({ map: dial(), roughness: .53, emissive: 0x49443b })
  const clockGeo = new T.CircleGeometry(2.13, 48)
  const glazes = [0x384752, 0x424e53, 0x51616c, 0x31373b, 0x55636a]
  let sequence = 0
  const shade = () => glazes[sequence++ % glazes.length]
  const box = (x: number, z: number, h: number, w: number, d: number, h2: number, color: number, batch = trim) =>
    hip(x, z, h, w, d, h2, w, d, color, batch)
  // Rectangular masses, sloped caps, and steep slate mansards.
  function hip(x: number, z: number, h: number, w: number, d: number, h2: number,
    w2: number, d2: number, color: number, batch = trim) {
    const corners = (width: number, depth: number, y: number): P[] => [
      [x - width / 2, y, z - depth / 2], [x + width / 2, y, z - depth / 2],
      [x + width / 2, y, z + depth / 2], [x - width / 2, y, z + depth / 2],
    ]
    const base = corners(w, d, h), top = corners(w2, d2, h2)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      batch.face(color, base[i], top[i], top[j], base[j])
    }
    if (w2 > .01 && d2 > .01) batch.face(color, top[0], top[3], top[2], top[1])
  }
  function shaft(x: number, z: number, y: number, radius: number, high: number, end: number, color: number,
    count = 12, batch = trim) {
    const point = (i: number, h: number, r: number): P =>
      [x + r * Math.sin(tau * (i + .5) / count), h, z + r * Math.cos(tau * (i + .5) / count)]
    for (let i = 0; i < count; i++) {
      batch.face(color, point(i, y, radius), point(i + 1, y, radius), point(i + 1, high, end), point(i, high, end))
    }
  }
  function spire(x: number, z: number, y: number, height: number) {
    shaft(x, z, y, height * .104, y + height * .38, height * .065, copper, 8)
    shaft(x, z, y + height * .38, height * .081, y + height, .012, iron, 8)
  }
  function cornice(x: number, z: number, y: number, w: number, d: number, size = 1) {
    box(x, z, y, w + .28 * size, d + .28 * size, y + .244 * size, under)
    hip(x, z, y + .244 * size, w + .28 * size, d + .28 * size, y + .531 * size, w + .62 * size, d + .62 * size, molding)
    box(x, z, y + .531 * size, w + .82 * size, d + .82 * size, y + .75 * size, pale)
  }
  function block(x: number, z: number, w: number, d: number, top: number) {
    box(x, z, -4, w, d, top, sandstone, wall)
    box(x, z, -4.1, w + .178, d + .178, 1.84, foundation, wall)
    for (const y of [1.84, 4.43, 9.19, 14.61, 19.95]) {
      box(x, z, y, w + .213, d + .213, y + .193, molding)
      box(x, z, y - .106, w + .15, d + .15, y, under)
    }
    cornice(x, z, top - .67, w, d)
  }

  // Local façade coordinates: u across the wall, h up, d outward. The same
  // mouldings and window reveals work on street faces and octagonal turrets.
  function facade(x: number, z: number, angle: number) {
    const c = Math.cos(angle), s = Math.sin(angle)
    const pt = (u: number, h: number, d = 0): P => [x + u * c + d * s, h, z - u * s + d * c]
    function panel(u: number, h: number, w: number, high: number, d: number, color: number, batch = trim) {
      batch.face(color, pt(u - w / 2, h, d), pt(u + w / 2, h, d), pt(u + w / 2, high, d), pt(u - w / 2, high, d))
    }
    function beam(u: number, h: number, w: number, high: number, d: number, color: number) {
      const a = u - w / 2, b = u + w / 2
      panel(u, h, w, high, d, color)
      trim.face(color, pt(a, high, d), pt(b, high, d), pt(b, high), pt(a, high))
      trim.face(under, pt(a, h), pt(b, h), pt(b, h, d), pt(a, h, d))
      for (const k of [a, b]) trim.face(buff, pt(k, h), pt(k, high), pt(k, high, d), pt(k, h, d))
    }
    function column(u: number, h: number, high: number, radius: number, d: number, color: number) {
      const [a, , b] = pt(u, 0, d)
      shaft(a, b, h, radius * 1.22, h + radius * 1.08, radius * 1.04, molding, 8)
      shaft(a, b, h + radius * 1.08, radius * 1.04, high - radius * 1.36, radius, color, 8)
      shaft(a, b, high - radius * 1.36, radius, high, radius * 1.49, pale, 8)
    }
    function fan(u: number, h: number, r: number, d: number, color: number, batch = trim) {
      const at = (i: number) => pt(u + Math.cos(pi * i / 12) * r, h + Math.sin(pi * i / 12) * r, d)
      for (let i = 0; i < 12; i++) batch.face(color, pt(u, h, d), at(i), at(i + 1))
    }
    function arch(u: number, h: number, r: number, thickness: number, d: number, color: number, carved = false) {
      const steps = carved ? 19 : 10
      const at = (i: number, radius: number, depth: number) =>
        pt(u + radius * Math.cos(pi * i / steps), h + radius * Math.sin(pi * i / steps), depth)
      for (let i = 0; i < steps; i++) {
        const tint = carved ? [molding, color, buff, color][i % 4] : color
        const e = carved ? i + .962 : i + 1
        const front = d + (carved && i === 9 ? .062 : 0)
        trim.face(tint, at(i, r, front), at(i, r + thickness, front), at(e, r + thickness, front), at(e, r, front))
        trim.face(reveal, at(i, r, .014), at(i, r, front), at(e, r, front), at(e, r, .014))
        if (carved) trim.face(buff, at(i, r + thickness, .01), at(i, r + thickness, front), at(e, r + thickness, front), at(e, r + thickness, .01))
      }
    }
    function window(u: number, bottom: number, w: number, h: number, round: boolean, d = .032) {
      const y = bottom + h - (round ? w / 2 : 0)
      const tint = shade()
      panel(u, bottom, w, y, d, reveal)
      panel(u, bottom + .083, w - .175, y - .045, d + .012, tint, glass)
      const top = y - h * .247
      panel(u, top, w, top + .071, d + .036, frame)
      panel(u, bottom + .04, .049, y - .009, d + .027, frame)
      for (const sign of [-1, 1]) panel(u + sign * (w / 2 + .049), bottom, .104, y, d + .012, under)
      if (round) {
        fan(u, y, w / 2, d, tint, glass)
        arch(u, y, w / 2, .181, d + .147, molding)
        panel(u, y - .057, w, y + .042, d + .039, frame)
      } else {
        panel(u, y - .073, w, y + .02, d + .017, dark)
        beam(u, y, w + .272, y + .183, d + .11, molding)
      }
      beam(u, bottom - .145, w + .313, bottom + .034, d + .172, pale)
    }
    function bays(n: number, step: number, width: number, center = 0) {
      for (let j = 0; j < n; j++) {
        const u = center + (j - (n - 1) * .5) * step
        window(u, .59, width * .91, .991, false, .121)
        window(u, 2.46, width, 1.761, false)
        window(u, 5.21, width, 3.14, true)
        window(u, 10.01, width, 3.72, true)
        window(u, 15.24, width, 3.43, false)
      }
    }
    function corbels(w: number, y: number, count: number) {
      for (let i = 0; i < count; i++) {
        const a = w * ((i + .5) / count - .5)
        beam(a, y, .262, y + .446, .272, buff)
        panel(a, y + .117, .163, y + .263, .277, under)
      }
    }
    function gable(u: number, y: number, width: number, height: number, d: number) {
      const a = width / 2
      wall.face(sandstone, pt(u - a, y, d), pt(u + a, y, d), pt(u, y + height, d))
      for (const sign of [-1, 1]) {
        const x = u + a * sign
        trim.face(under, pt(x, y, d), pt(x, y, -1.8), pt(u, y + height, -1.8), pt(u, y + height, d))
        trim.face(pale, pt(x, y, d + .087), pt(x + sign * .351, y, d + .087),
          pt(u, y + height + .52, d + .087), pt(u, y + height, d + .087))
        trim.face(ochre, pt(x, y, d + .092), pt(x - sign * .232, y, d + .092),
          pt(u, y + height - .411, d + .092), pt(u, y + height, d + .092))
      }
    }
    return { pt, panel, beam, column, fan, arch, window, bays, corbels, gable }
  }

  function slateHip(x: number, z: number, start: number, width: number, depth: number,
    end: number, topWidth: number, topDepth: number) {
    hip(x, z, start, width, depth, end, topWidth, topDepth, tile)
    // Raised standing seams and metal edging catch the low afternoon light.
    for (const s of [-1, 1]) {
      for (let i = -3; i <= 3; i++) {
        const a = i / 6
        const color = Math.abs(i) === 3 ? lead : 0x535458
        trim.face(color,
          [x + s * (width / 2 + .012), start, z + a * depth - .037],
          [x + s * (width / 2 + .012), start, z + a * depth + .037],
          [x + s * (topWidth / 2 + .012), end, z + a * topDepth + .037],
          [x + s * (topWidth / 2 + .012), end, z + a * topDepth - .037])
        trim.face(color,
          [x + a * width - .037, start, z + s * (depth / 2 + .012)],
          [x + a * width + .037, start, z + s * (depth / 2 + .012)],
          [x + a * topWidth + .037, end, z + s * (topDepth / 2 + .012)],
          [x + a * topWidth - .037, end, z + s * (topDepth / 2 + .012)])
      }
    }
    box(x, z, end, topWidth + .106, topDepth + .106, end + .122, lead)
  }

  function dormer(x: number, z: number, angle: number, y: number, w: number) {
    const f = facade(x, z, angle)
    const [a, , b] = f.pt(0, y, -1.06)
    const long = Math.abs(Math.cos(angle)) > .5
    box(a, b, y, long ? w : 2.12, long ? 2.12 : w, y + 3.43, sandstone, wall)
    f.gable(0, y + 3.42, w, 3.24, .025)
    f.window(0, y + .427, w * .465, 3.888, true, .081)
    f.panel(0, y + .427, .151, y + 3.344, .155, molding)
    spire(x, z, y + 6.749, 1.35)
  }

  function roundTurret(s: number, t: number) {
    const x = s * 16.18, z = t * 21.15
    const r = 2.697
    shaft(x, z, -3.35, r, 21.43, r, sandstone, 12, wall)
    shaft(x, z, -3.4, r + .136, 1.861, r + .136, foundation, 12, wall)
    for (const y of [1.86, 4.42, 9.2, 14.61, 19.95, 21.37, 23.69]) {
      shaft(x, z, y - .149, r, y, r + .161, under)
      shaft(x, z, y, r + .161, y + .19, r + .166, pale)
    }
    shaft(x, z, 21.4, r - .083, 23.72, r - .083, ochre)
    for (let i = -2; i <= 2; i++) {
      const angle = pi * .5 * s + i * pi / 6
      const offset = r * Math.cos(pi / 12)
      const f = facade(x + Math.sin(angle) * offset, z + Math.cos(angle) * offset, angle)
      f.window(0, 2.52, .806, 1.609, false)
      f.window(0, 5.31, .913, 3.085, true)
      f.window(0, 10.06, .913, 3.673, true)
      f.window(0, 15.28, .913, 3.377, false)
      f.window(0, 21.858, .785, 1.579, true)
    }
    shaft(x, z, 23.724, r + .237, 24.047, r + .203, lead)
    shaft(x, z, 24.047, r + .203, 29.356, .228, tile)
    shaft(x, z, 27.643, 1.16, 29.432, .229, lead)
    spire(x, z, 29.37, 2.18)
  }

  function endPavilion(t: number) {
    const z = t * 35.79
    const end = t * 42.189
    block(0, z, 39.84, 12.796, 20.694)
    slateHip(0, z, 20.72, 39.46, 12.45, 27.18, 29, 1.3)
    const angle = t > 0 ? 0 : pi
    const f = facade(0, end, angle)
    for (const s of [-1, 1]) {
      const x = 15.88 * s
      block(x, z, 8.34, 13.02, 23.59)
      const main = facade(x + s * 4.17, z, s * pi / 2)
      main.bays(5, 2.312, 1.434)
      main.corbels(12.54, 22.517, 25)
      for (const side of [-1, 1]) main.beam(5.775 * side, 19.969, .582, 23.066, .231, molding)
      const flank = facade(x, z + t * 6.51, angle)
      flank.bays(3, 2.351, 1.341)
      flank.corbels(8.15, 22.517, 15)
      f.bays(2, 2.303, 1.391, s * 8.644)
      const inner = facade(18.211 * s, z - t * 6.51, angle + pi)
      inner.bays(1, 1, 1.456)
      slateHip(x, z, 23.54, 8.31, 12.978, 30.428, 1.181, 5.089)
      dormer(s * 19.918, z, s * pi / 2, 23.46, 4.087)
      for (const j of [-1, 1]) {
        spire(x, z + j * 2.5, 30.433, 1.235)
        shaft(x + s * 3.779, z + j * 5.943, 23.349, .342, 24.529, .306, pale, 8)
        spire(x + s * 3.779, z + j * 5.943, 24.492, 1.969)
      }
      box(x, z, 30.594, .122, 4.977, 30.743, iron)
      for (let j = -5; j <= 5; j++) box(x, z + j * .418, 30.411, .042, .083, 30.898, iron)
      roundTurret(s, t)
    }
    block(0, z + t * 2.52, 10.178, 8.439, 23.59)
    const center = facade(0, z + t * 6.74, angle)
    center.bays(4, 2.247, 1.249)
    center.corbels(9.986, 22.513, 20)
    slateHip(0, z + t * 2.52, 23.524, 10.307, 8.507, 29.758, 2.984, 1.2)
    dormer(0, t * 42.33, angle, 23.46, 4.897)
    // A deep carved portal below the central end windows.
    center.beam(0, -.206, 4.625, 4.983, .248, buff)
    center.panel(0, .46, 3.041, 3.377, .257, door)
    center.fan(0, 3.377, 1.518, .257, dark)
    center.arch(0, 3.377, 1.518, .603, .538, pale, true)
    for (const s of [-1, 1]) {
      center.column(s * 1.868, .31, 3.377, .297, .357, ochre)
      center.panel(.731 * s, 1.535, 1.181, 2.845, .272, shade(), glass)
    }
  }

  function entryTower(s: number, t: number) {
    const x = s * 19.053, z = t * 10.106
    block(x, z, 6.373, 6.545, 31.724)
    for (const f of [facade(s * 22.24, z, s * pi / 2), facade(x, z + t * 3.273, t === 1 ? 0 : pi)]) {
      f.bays(2, 2.163, 1.452)
      f.beam(0, 20.32, 6.479, 20.702, .186, pale)
      for (let i = -1; i <= 1; i++) {
        f.window(i * 1.492, 21.373, 1.069, 7.175, true)
        f.panel(i * 1.492, 24.039, 1.185, 24.818, .128, sandstone)
        f.panel(i * 1.492, 25.974, 1.185, 26.159, .136, molding)
      }
      for (const side of [-1, 1]) {
        f.beam(side * 2.779, 20.711, .587, 29.682, .135, buff)
        f.column(side * 2.451, 20.693, 29.334, .155, .173, ochre)
      }
      f.corbels(6.413, 29.176, 13)
    }
    cornice(x, z, 29.575, 6.373, 6.545, .8)
    slateHip(x, z, 31.733, 6.525, 6.68, 37.479, .299, .294)
    shaft(x, z, 36.518, .761, 37.697, .211, lead, 8)
    spire(x, z, 37.67, 2.303)
  }

  function entrance(s: number) {
    const x = s * 21.323
    const angle = s * pi / 2
    box(s * 17.821, 0, -3.59, 7.004, 14.33, 25.456, sandstone, wall)
    const f = facade(x, 0, angle)
    const floor = 1.151
    const ground = heightAt(cx + x + 4.2 * s, cz) - y0
    const n = Math.max(4, Math.round((floor - ground) / .144))
    for (let i = 0; i < n; i++) {
      const [u, , v] = f.pt(0, 0, .573 + .287 * i)
      box(u, v, ground - 1.45, 1.182, 13.865, floor - i * (floor - ground) / n, i % 2 ? foundation : buff)
    }
    // Three entrance arches and paired polished columns recessed into stone.
    for (let j = -1; j <= 1; j++) {
      const a = j * 4.526, r = j ? 1.357 : 1.753
      const spring = j ? 4.941 : 5.029
      f.panel(a, floor, r * 2, spring, .035, dark)
      f.fan(a, spring, r, .035, dark)
      f.arch(a, spring, r, .188, .364, pale)
      f.arch(a, spring, r + .177, .453, .498, buff, true)
      f.arch(a, spring, r + .626, .085, .537, pale)
      f.panel(a, floor, r * 1.55, spring - .241, .073, door)
      for (const side of [-1, 1]) {
        const offset = a + r * .374 * side
        f.column(a + (r + .148) * side, floor, spring, .186, .217, 0x814934)
        f.column(a + (r + .443) * side, floor, spring, .157, .346, 0x854f37)
        f.panel(offset, floor + .238, r * .64, floor + 1.114, .096, wood)
        f.panel(offset, floor + 1.203, r * .637, spring - .529, .1, 0x443b2f, glass)
        f.panel(offset, floor + 1.45, .036, spring - .563, .118, gold)
        f.panel(a + side * .116, floor + .897, .059, floor + 1.425, .135, gold)
      }
      if (!j) {
        f.fan(a, spring - .122, 1.488, .088, 0x524737, glass)
        for (let k = 0; k < 9; k++) {
          const b = pi * k / 8
          trim.face(gold, f.pt(-.02, spring - .122, .114), f.pt(.02, spring - .122, .114),
            f.pt(1.463 * Math.cos(b) + .021, spring - .122 + 1.463 * Math.sin(b), .114),
            f.pt(1.463 * Math.cos(b) - .021, spring - .122 + 1.463 * Math.sin(b), .114))
        }
      }
    }
    f.beam(0, 7.905, 14.29, 8.359, .38, molding)
    f.beam(0, 8.342, 14.32, 8.529, .43, pale)
    // The deep four-bay loggia sits above a balustrade.
    for (let i = 0; i < 4; i++) {
      const a = (i - 1.5) * 3.268
      f.panel(a, 8.5, 2.97, 17.896, .06, reveal)
      f.fan(a, 17.896, 1.488, .06, dark)
      f.arch(a, 17.896, 1.481, .362, .473, pale, true)
      for (const y of [9.703, 14.28]) {
        f.panel(a, y - .141, 1.816, y + 3.119, .076, dark)
        f.panel(a, y, 1.555, y + 2.895, .095, shade(), glass)
        f.panel(a, y, .072, y + 2.905, .111, frame)
        f.panel(a, y + 2.053, 1.597, y + 2.116, .114, frame)
      }
    }
    for (let i = -2; i <= 2; i++) {
      const a = i * 3.268
      f.beam(a, 8.484, .419, 17.961, .291, buff)
      f.column(a, 8.55, 17.79, .247, .402, sandstone)
    }
    for (let i = -21; i <= 21; i++) f.beam(i * .307, 8.497, .112, 9.304, .605, molding)
    f.beam(0, 9.234, 13.886, 9.482, .679, pale)
    f.beam(0, 20.052, 14.336, 20.457, .386, pale)
    for (let i = -3; i <= 3; i++) f.window(i * 1.924, 21.097, 1.246, 2.63, true)
    f.corbels(14.25, 24.157, 28)
    f.beam(0, 24.768, 14.27, 25.279, .339, molding)
    const px = s * 19.412
    box(px, 0, 25.198, 4.349, 7.694, 31.46, sandstone, wall)
    slateHip(px, 0, 31.39, 4.532, 7.739, 36.209, 1.039, .361)
    const crest = facade(s * 21.586, 0, angle)
    crest.gable(0, 31.359, 7.724, 4.743, .013)
    crest.fan(0, 29.782, 2.548, .091, ochre)
    crest.arch(0, 29.782, 2.58, .432, .454, pale, true)
    crest.arch(0, 29.782, 3.038, .188, .42, buff)
    for (let i = -1; i <= 1; i++) {
      crest.window(i * 1.458, 25.918, 1.179, 3.655, false)
      crest.panel(i * 1.458, 27.459, 1.193, 27.574, .126, frame)
    }
    for (let i = 0; i < 11; i++) {
      const a = i * pi / 10
      trim.face(molding, crest.pt(0, 29.812, .226), crest.pt(Math.cos(a) * 2.326, 29.812 + Math.sin(a) * 2.326, .219),
        crest.pt(Math.cos(a + .104) * 2.326, 29.812 + Math.sin(a + .104) * 2.326, .219))
    }
    for (const side of [-1, 1]) {
      crest.column(side * 2.761, 25.463, 29.796, .226, .216, ochre)
      crest.column(side * 3.597, 25.243, 32.301, .275, .135, buff)
      spire(s * 21.65, side * 3.598, 32.235, 2.211)
    }
    spire(s * 21.65, 0, 36.179, 3.653)
  }

  block(0, 0, 32.85, 58.94, 20.55)
  slateHip(0, 0, 20.57, 32.74, 58.8, 28.4, 4.74, 53.6)
  for (const s of [-1, 1]) {
    endPavilion(s)
    entrance(s)
    for (const t of [-1, 1]) {
      const f = facade(s * 16.425, 0, s * pi / 2)
      f.bays(2, 2.143, 1.371, t * 16.164)
      f.bays(2, 2.121, 1.437, t * 26.584)
      entryTower(s, t)
    }
  }
  // The belfry, four illuminated dials and upper open arcade occupy three
  // progressively smaller square stages. The lantern rises above the hips.
  box(0, 0, 21.3, 11.08, 11.08, 45.392, sandstone, wall)
  box(0, 0, 45.276, 10.202, 10.202, 55.036, buff, wall)
  box(0, 0, 54.982, 9.719, 9.719, 60.02, sandstone, wall)
  for (const level of [29.96, 34.16, 43.61, 45.015, 54.314]) {
    const w = level < 46 ? 11.08 : 10.21
    cornice(0, 0, level, w, w)
  }
  slateHip(0, 0, 59.912, 9.871, 9.871, 67.41, 2.267, 2.267)
  const bronze = 0x8d8464
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    const x = s * 4.976, z = t * 4.976
    shaft(x, z, 27.586, 1.106, 43.813, 1.057, sandstone, 10, wall)
    for (const y of [30.05, 34.45, 43.461]) {
      shaft(x, z, y, 1.085, y + .39, 1.305, molding, 10)
      shaft(x, z, y + .389, 1.305, y + .569, 1.107, pale, 10)
    }
    shaft(x, z, 43.96, 1.171, 45.699, 1.221, buff, 10)
    shaft(x, z, 45.698, 1.233, 46.049, .899, pale, 10)
    const a = s * 4.591, b = t * 4.591
    shaft(a, b, 45.38, .934, 55.12, .922, sandstone, 10, wall)
    shaft(a, b, 54.512, .938, 55.113, 1.059, pale, 10)
    shaft(a, b, 55.113, 1.059, 59.576, .926, ochre, 10)
    shaft(a, b, 59.53, .919, 59.971, 1.146, molding, 10)
    shaft(a, b, 59.971, 1.161, 63.29, .099, lead, 10)
    for (let j = 0; j < 4; j++) {
      const r = 1.05 - j * .228
      shaft(a, b, 60.392 + j * .673, r + .053, 60.497 + j * .673, r, copper, 10)
    }
    spire(a, b, 63.251, .839)
  }
  for (let i = 0; i < 4; i++) {
    const angle = i * pi / 2, dx = Math.sin(angle), dz = Math.cos(angle)
    const bells = facade(dx * 5.54, dz * 5.54, angle)
    for (const s of [-1, 1]) {
      bells.window(s * 1.846, 30.959, 1.624, 2.995, true)
      const u = s * 1.83
      bells.panel(u, 35.496, 2.93, 40.919, .029, dark)
      bells.fan(u, 40.916, 1.466, .029, dark)
      bells.arch(u, 40.916, 1.475, .351, .339, pale, true)
      bells.beam(u, 40.185, 3.148, 40.476, .177, molding)
      bells.column(u, 35.407, 40.228, .156, .135, sandstone)
      for (let j = 0; j < 8; j++) bells.panel(u, 35.57 + j * .501, 2.885, 35.693 + j * .501, .073, frame)
    }
    for (const j of [-1, 0, 1]) bells.column(j * 3.612, 35.113, 40.976, .296, .31, buff)
    bells.corbels(9.02, 43.14, 17)
    for (let j = -7; j <= 7; j++) bells.panel(.579 * j, 44.467, .272, 44.968, .016, reveal)
    const dialFace = facade(5.102 * dx, 5.102 * dz, angle)
    dialFace.beam(0, 47.889, 5.598, 53.537, .161, under)
    dialFace.panel(0, 48.104, 5.152, 53.315, .169, reveal)
    const ring = new T.Mesh(new T.RingGeometry(2.101, 2.336, 48), new T.MeshStandardMaterial({ color: copper, metalness: .63, roughness: .48 }))
    ring.position.set(dx * 5.341, 50.716, dz * 5.341)
    ring.rotation.y = angle
    const face = new T.Mesh(clockGeo, clock)
    face.position.set(dx * 5.397, 50.716, dz * 5.397)
    face.rotation.y = angle
    group.add(face, ring)
    for (const s of [-1, 1]) {
      dialFace.window(s * 3.287, 48.214, .645, 4.827, true)
      dialFace.column(s * 2.805, 47.711, 53.497, .168, .209, molding)
    }
    for (let j = -2; j <= 2; j++) dialFace.panel(j * 1.27, 46.226, .819, 47.397, .027, reveal)
    dialFace.beam(0, 47.41, 7.752, 47.752, .181, molding)
    dialFace.corbels(8.69, 53.773, 16)
    const crown = facade(4.86 * dx, 4.86 * dz, angle)
    crown.gable(0, 59.8, 6.438, 4.157, .136)
    crown.beam(0, 55.241, 5.924, 59.876, .121, sandstone)
    crown.panel(0, 55.663, 4.132, 59.827, .179, dark)
    crown.fan(0, 59.816, 2.069, .173, dark)
    crown.arch(0, 59.812, 2.078, .319, .438, molding, true)
    for (let k = -1; k <= 1; k++) crown.column(k * 2.207, 55.355, 59.31, .182, .294, pale)
    crown.beam(0, 59.053, 4.46, 59.321, .469, molding)
    for (let j = -5; j <= 5; j++) crown.beam(j * .469, 55.219, .161, 56.263, .505, sandstone)
    crown.beam(0, 56.125, 5.403, 56.421, .562, pale)
    spire(dx * 5.038, dz * 5.038, 64.291, 1.321)
  }
  shaft(0, 0, 66.413, 1.616, 67.671, 1.365, lead)
  shaft(0, 0, 67.669, 1.344, 68.12, 1.607, copper)
  shaft(0, 0, 68.116, 1.072, 70.612, .973, dark)
  for (let i = 0; i < 10; i++) shaft(1.25 * Math.cos(i * tau / 10), 1.25 * Math.sin(i * tau / 10),
    68.104, .131, 70.536, .118, pale, 6)
  shaft(0, 0, 70.442, 1.329, 70.816, 1.588, lead)
  shaft(0, 0, 70.812, 1.586, 73.317, .533, bronze)
  shaft(0, 0, 73.317, .573, 73.632, .762, gold)
  // Small bronze finial interpreted as drapery, raised arm and round head.
  shaft(0, 0, 73.59, .688, 75.583, .349, bronze)
  shaft(0, 0, 75.582, .349, 76.93, .542, copper)
  shaft(0, 0, 76.91, .542, 77.325, .165, bronze)
  shaft(0, 0, 77.299, .175, 77.686, .304, gold)
  shaft(0, 0, 77.682, .304, 78.018, .028, bronze)
  shaft(0, -.528, 76.492, .147, 77.845, .162, bronze, 8)
  shaft(0, -.529, 77.798, .238, 78.432, .022, gold, 8)

  // Paved walks follow the city terrain rather than a flat plane at the
  // tower datum. Keep the four central sight lines clear across the lawns.
  const ground = (x: number, z: number) => heightAt(cx + x, cz + z) - y0
  function promenade(angle: number, from: number, to: number, width: number) {
    const p = facade(0, 0, angle)
    const vertex = (u: number, d: number): P => {
      const [x, , z] = p.pt(u, 0, d)
      return [x, ground(x, z) + .069, z]
    }
    for (let d = from; d < to; d += 1.75) {
      const half = width + Math.max(0, 1 - (d - from) / 13) * 2.63
      const next = width + Math.max(0, 1 - (d + 1.75 - from) / 13) * 2.63
      const end = Math.min(d + 1.75, to)
      for (let i = -2; i < 2; i++) {
        const color = Math.round((d - from) / 1.75 + i) % 2 ? 0xbeb6a9 : 0xbcb3a6
        const a = i * .5, b = (i + 1) * .5
        trim.face(color, vertex(a * half, d), vertex(a * next, end), vertex(b * next, end), vertex(b * half, d))
      }
      for (const s of [-1, 1]) trim.face(0x9a7963,
        vertex(s * half, d), vertex(s * next, end), vertex(s * (next + .317), end), vertex(s * (half + .317), d))
    }
  }
  function pole(x: number, z: number, flag: boolean) {
    const y = ground(x, z)
    shaft(x, z, y - .27, .521, y + .357, .48, foundation)
    shaft(x, z, y + .354, .484, y + .534, .113, bronze)
    shaft(x, z, y + .513, .104, y + 18.131, .063, 0xa4a4a5, 8)
    shaft(x, z, y + 18.127, .145, y + 18.369, .039, gold, 8)
    const cloth = (u: number, v: number): P =>
      [x + u * .43 + Math.sin(u * 4 - v) * (.068 + .061 * u), y + 18.017 - v - u * .165, z + u]
    if (flag) {
      for (let i = 0; i < 13; i++) for (let j = i < 7 ? 6 : 0; j < 15; j++) {
        const u = j * .28, v = i * .177
        trim.face(i % 2 ? 0xfffbeb : 0xb52335, cloth(u, v), cloth(u + .28, v), cloth(u + .28, v + .177), cloth(u, v + .177))
      }
      for (let i = 0; i < 7; i++) for (let j = 0; j < 6; j++) {
        const u = j * .28, v = i * .177
        trim.face(0x243c73, cloth(u, v), cloth(u + .28, v), cloth(u + .28, v + .177), cloth(u, v + .177))
      }
      for (let i = 0; i < 9; i++) for (let j = 0; j < 6 - i % 2; j++) {
        const u = .147 + j * .272 + (i % 2) * .136, v = .108 + i * .125
        const [a, b, c] = cloth(u, v)
        box(a, c, b - .027, .065, .053, b + .027, 0xffffff)
      }
    }
  }
  for (const s of [-1, 1]) {
    promenade(s * pi / 2, 23.21, s === 1 ? 109.313 : 106.591, 4.614)
    promenade(s === 1 ? 0 : pi, 42.48, s === 1 ? 102.391 : 100.972, 2.619)
    pole(s * 39.48, s * 7.147, true)
    pole(s * 39.48, -s * 7.147, false)
    for (const t of [-1, 1]) {
      const x = s * 39.48, z = t * 7.147
      obstacles.push({ minX: cx + x - .267, maxX: cx + x + .267, minZ: cz + z - .267, maxZ: cz + z + .267, maxY: y0 + 18.3 })
      for (const offset of [29.24, 53.91, 79.06, 102.14]) {
        const a = s * offset, b = t * (offset < 32 ? 7.93 : 5.726), h = ground(a, b)
        shaft(a, b, h - .21, .295, h + .981, .168, iron, 8)
        shaft(a, b, h + .972, .166, h + 3.614, .078, iron, 8)
        shaft(a, b, h + 3.605, .077, h + 3.892, .259, iron, 8)
        shaft(a, b, h + 3.875, .157, h + 4.142, .286, 0xffefd1, 8)
        shaft(a, b, h + 4.142, .286, h + 4.43, .043, 0xffefd1, 8)
      }
    }
  }

  const bound = (x: number, z: number, w: number, d: number, height: number) => obstacles.push({
    minX: cx + x - w / 2, maxX: cx + x + w / 2, minZ: cz + z - d / 2, maxZ: cz + z + d / 2, maxY: y0 + height,
  })
  bound(0, 0, 33.1, 59, 28.4)
  bound(0, 0, 44.74, 26.8, 37.9)
  bound(0, 0, 11.15, 11.15, 78)
  for (const t of [-1, 1]) {
    bound(0, t * 35.8, 40.13, 13.611, 30.77)
    bound(0, t * 21.15, 37.83, 5.43, 29.38)
  }
  wall.addTo(group, new T.MeshLambertMaterial({ map: masonry() }))
  trim.addTo(group, new T.MeshLambertMaterial())
  const windows = new T.MeshStandardMaterial({ roughness: .254, metalness: .323 })
  windows.onBeforeCompile = shader => {
    shader.uniforms.dusk = dusk
    shader.fragmentShader = 'uniform float dusk;\n' + shader.fragmentShader.replace('#include <opaque_fragment>',
      'outgoingLight += vec3(.69,.435,.227)*dusk*step(.044,vColor.r);\n#include <opaque_fragment>')
  }
  glass.addTo(group, windows, false)
  return group
}
