import * as T from 'three'
import type { Point } from './geometry'
import { patches, trimMaterial } from './vehicleAtlas'

type Region = keyof typeof patches
const { smoothstep, lerp } = T.MathUtils
const white = 0xffffff, dark = 0x11141a, trim = 0x222731, alloy = 0xb5bec6

// Keep all original paint in the instance-tinted batch, all fixed trim in
// one textured batch. Shared vertices give smooth highlights on the body.
class Panels {
  xyz: number[] = []
  rgb: number[] = []
  uv: number[] = []
  indices: number[] = []
  private color = new T.Color()
  private vertex(p: Point, tint: number, gain: number, patch: Region, u: number, v: number) {
    this.xyz.push(...p)
    this.color.setHex(tint).multiplyScalar(gain)
    this.rgb.push(this.color.r, this.color.g, this.color.b)
    const [x, y, width, height] = patches[patch]
    this.uv.push((x + u * width) / 1024, 1 - (y + v * height) / 1024)
  }
  grid(rows: Point[][], tint = white, patch: Region = 'blank', gain?: number[]) {
    const n = rows[0].length
    for (let i = 0; i < rows.length; i++) {
      for (let j = 0; j < n; j++) {
        const k = this.xyz.length / 3
        this.vertex(rows[i][j], tint, gain?.[j] ?? 1, patch, j / (n - 1), i / (rows.length - 1))
        if (i && j) this.indices.push(k - n - 1, k - n, k, k - n - 1, k, k - 1)
      }
    }
  }
  triangle(a: Point, b: Point, c: Point) {
    const k = this.xyz.length / 3
    for (const p of [a, b, c]) this.vertex(p, white, 1, 'blank', 0, 0)
    this.indices.push(k, k + 1, k + 2)
  }
  // Width and depth specify the horizontal half-extents.
  box(x: number, y: number, z: number, w: number, h: number, d: number, tint = white) {
    const face = (s: number): Point[] => [
      [x - w, y + s * h, z - d], [x + w, y + s * h, z - d],
      [x + w, y + s * h, z + d], [x - w, y + s * h, z + d], [x - w, y + s * h, z - d],
    ]
    const a = face(-.5), b = face(.5)
    this.grid([a, b], tint)
    this.grid([[a[0], a[1]], [a[3], a[2]]], tint)
    this.grid([[b[0], b[1]], [b[3], b[2]]], tint)
  }
  wheel(side: number, x: number, z: number, radius: number) {
    const segments = 18
    const tread: Point[][] = []
    const center = this.xyz.length / 3
    this.vertex([side * (x + .016), radius, z], white, 1, 'wheel', .5, .5)
    for (let i = 0; i < segments; i++) {
      const a = Math.PI * 2 * i / segments, c = Math.cos(a), s = Math.sin(a)
      this.vertex([side * (x + .022), radius * (1 + c * .917), z + radius * s * .917],
        white, 1, 'wheel', .5 + s * .482, .5 - c * .482)
      this.indices.push(center, center + i + 1, center + (i + 1) % segments + 1)
      tread.push([
        [side * (x + .022), radius * (1 + c * .917), z + radius * s * .917],
        [side * (x - .007), radius * (1 + c), z + radius * s],
        [side * (x - .231), radius * (1 + c), z + radius * s],
      ])
    }
    tread.push(tread[0])
    this.grid(tread, 0x1f2124, 'blank', [.71, 1.13, .69])
  }
  build(material: T.Material) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.rgb, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.indices)
    g.computeVertexNormals()
    return new T.Mesh(g, material)
  }
}

// One normalized axle for every style of moving car. Both tire faces
// rotate around local X. The vehicle transform supplies the road slope.
export function trafficAxle(){
  const pair=new Panels()
  for(const s of [-1,1])pair.wheel(s,1,0,1)
  const mesh=pair.build(trimMaterial())
  mesh.geometry.translate(0,-1,0)
  return mesh
}
export const trafficSizes=[
  {w:.917,wheelbase:1.345,r:.332},
  {w:.949,wheelbase:1.393,r:.363},
  {w:.994,wheelbase:1.585,r:.402},
]

export function bodywork(style: number, fixedWheels=true) {
  const utility = style === 1, pickup = style === 2
  const {w,wheelbase,r}=trafficSizes[style]
  const length = pickup ? 2.55 : utility ? 2.286 : 2.207
  const opening = r + .046
  const clearance = pickup ? .269 : utility ? .206 : .166
  const belt = pickup ? 1.18 : utility ? 1.053 : .914
  const roof = pickup ? 1.868 : utility ? 1.744 : 1.438
  const shell = new Panels(), parts = new Panels()
  const contour = (z: number) => {
    const nose = smoothstep(-z, length - .936, length)
    const stern = smoothstep(z, length - .65, length)
    const taper = smoothstep(Math.abs(z), length - .271, length)
    const flank = 1 - smoothstep(Math.abs(Math.abs(z) - wheelbase), .08, .71)
    const width = w * (.967 + .033 * flank - .074 * taper)
    const y = belt - nose * (pickup ? .074 : utility ? .115 : .199) + stern * (pickup ? -.028 : .017)
    return { width, y }
  }
  const slices: number[] = [-length, -length + .112, -length + .269, 0, length - .269, length - .112, length]
  const segments = 7
  for (const axle of [-wheelbase, wheelbase]) {
    slices.push(axle - opening - .016, axle + opening + .016)
    for (let i = 0; i <= segments; i++) slices.push(axle - opening * Math.cos(i * Math.PI / segments))
  }
  const rows: Point[][] = []
  const shading = [.31, .55, .9, 1, .94, .93, 1, .93, .94, 1, .9, .55, .31]
  for (const z of slices.sort((a, b) => a - b)) {
    const { y, width } = contour(z)
    const d = Math.abs(Math.abs(z) - wheelbase)
    const base = d <= opening + .00001 ? r + Math.sqrt(Math.max(0, opening ** 2 - d ** 2)) : clearance
    const rise = y - base
    const side = (s: number): Point[] => [
      [s * width * .948, base, z],
      [s * width * .987, base + rise * .114, z],
      [s * width, base + rise * .696, z],
      [s * width * .994, y - rise * .138, z],
      [s * width * .956, y - .026, z],
      [s * width * .864, y + .008, z],
    ]
    rows.push([...side(-1), [0, y + .024, z], ...side(1).reverse()])
  }
  shell.grid(rows, white, 'blank', shading)
  for (const cap of [rows[0], rows[rows.length - 1]]) {
    shell.grid(cap.slice(0, 6).map((p, j) => [p, cap[12 - j]]))
    shell.triangle(cap[5], cap[6], cap[7])
  }
  // Sample the rendered body, not its continuous design curve: the tessellated
  // surface is what door cuts and wraparound lenses have to sit flush against.
  const edge = (s: number, z: number, j: number, gap = .0025): Point => {
    const i = Math.max(1, rows.findIndex(row => row[0][2] >= z))
    const a = rows[i - 1][j], b = rows[i][j]
    const t = (z - a[2]) / (b[2] - a[2])
    return [s * (gap - lerp(a[0], b[0], t)), lerp(a[1], b[1], t), z]
  }
  const flank = (s: number, y: number, z: number): Point => {
    let a = edge(s, z, 0)
    for (let i = 1; i <= 5; i++) {
      const b = edge(s, z, i)
      if (b[1] >= y) return [lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1])), y, z]
      a = b
    }
    return a
  }
  // Sill bevels, recessed arches and lower bumper valance.
  parts.box(0, clearance + .061, 0, w * .758, .123, length - .073, dark)
  for (const s of [-1, 1]) {
    parts.box(s * w * .918, clearance + .031, 0, .049, .091, wheelbase - opening - .015, trim)
    for (const axle of [-wheelbase, wheelbase]) {
      const arch: Point[][] = []
      for (let i = 0; i <= segments; i++) {
        const angle = Math.PI * i / segments
        const z = axle - Math.cos(angle) * opening
        const y = r + Math.sin(angle) * opening
        const { width } = contour(z)
        arch.push([[s * width * .951, y, z], [s * width * .712, y, z]])
      }
      parts.grid(arch, dark)
      if(fixedWheels)parts.wheel(s, w * .993, axle, r)
    }
  }

  const head = -length - .004, tail = length + .004
  const frontY = contour(-length).y, rearY = contour(length).y
  const grilleY = pickup ? frontY - .111 : frontY - .147
  const grilleBase = clearance + (pickup ? .217 : .108)
  const grilleW = pickup ? .545 : utility ? .47 : .491
  const endPlane = (z: number, y: number, a: number, b: number): Point[] => [[a, y, z], [b, y, z]]
  parts.grid([
    endPlane(head, grilleY + .019, -grilleW, grilleW),
    endPlane(head - .011, grilleY - .041, -grilleW - .037, grilleW + .037),
    endPlane(head, grilleBase - .021, -grilleW + .041, grilleW - .041),
  ], alloy)
  parts.grid([
    endPlane(head - .014, grilleY, -.98 * grilleW, .98 * grilleW),
    endPlane(head - .021, grilleBase, -.893 * grilleW, .893 * grilleW),
  ], white, 'grille')
  parts.box(0, clearance + .023, head + .047, .755, .079, .106, dark)
  parts.box(0, clearance + .082, tail - .047, .799, .183, .081, pickup ? alloy : dark)
  parts.box(0, rearY - .374, tail, .207, .214, .016, trim)
  parts.grid([endPlane(tail + .028, rearY - .286, -.18, .18), endPlane(tail + .029, rearY - .462, -.18, .18)], white, 'plate')
  parts.box(0, rearY - .195, tail, .268, .022, .023, utility ? alloy : trim)
  for (const s of [-1, 1]) {
    const inner = pickup ? .541 : .435
    const height = pickup ? .213 : utility ? .146 : .127
    const lightTop = frontY - .061
    const front = (t: number): Point[] => {
      const y = lightTop - t * height
      return [[s * inner, y - .01, head - .021], [s * .74, y, head - .016],
        flank(s, y + .016, -length), flank(s, y + .026, -length + .112),
        flank(s, y + .023 + t * height * .373, -length + .269)]
    }
    parts.grid([front(0), front(.43), front(1)], white, 'head')
    const rear = (t: number): Point[] => {
      const y = rearY - .087 - t * height
      return [[s * (pickup ? .635 : .339), y, tail + .014], [s * .757, y - .003, tail + .016],
        flank(s, y - .018, length), flank(s, y - .021, length - .112),
        flank(s, y - .027 + t * height * .26, length - .269)]
    }
    parts.grid([rear(0), rear(.41), rear(1)], white, 'tail')
    const lower = (x: number, y: number, z: number, a: number, b: number, color: number) =>
      parts.grid([endPlane(z, y + b, x - a, x + a), endPlane(z, y - b, x - a, x + a)], color)
    lower(s * .652, clearance + .174, head - .006, .119, .063, dark)
    lower(s * .652, clearance + .175, head - .009, .091, .012, alloy)
    lower(s * .65, clearance + .094, tail + .035, .104, .029, dark)
    lower(s * .65, clearance + .094, tail + .04, .082, .019, 0x08090c)
  }

  const frontBase = pickup ? -1.214 : -1.104
  const frontTop = pickup ? -.601 : utility ? -.453 : -.284
  const backBase = pickup ? .652 : utility ? 2.082 : 1.704
  const backTop = pickup ? .535 : utility ? 1.871 : .971
  const high = roof - .049
  const low = belt + .014
  const windowW = w * .896, roofW = w * (pickup ? .799 : utility ? .771 : .738)
  const basePoint = (s: number, z: number): Point => [s * windowW, low, z]
  const topPoint = (s: number, z: number): Point => [s * roofW, high, z]
  const upper = (z: number, h: number): Point[] => [[-roofW, h, z], [0, h + .019, z], [roofW, h, z]]
  const lower = (z: number): Point[] => [[-windowW, low, z], [0, low + .017, z], [windowW, low, z]]
  parts.grid([upper(frontTop, high), lower(frontBase)], white, 'front')
  parts.grid([upper(backTop, high).reverse(), lower(backBase).reverse()], white, 'front')
  const roofRows = [
    [frontTop - .024, high], [frontTop + .131, roof - .011],
    [backTop - .176, roof], [backTop + .039, high],
  ].map(([z, y]): Point[] => [
    [-roofW - .027, high - .011, z], [-roofW + .042, y, z], [0, y + .025, z],
    [roofW - .042, y, z], [roofW + .027, high - .011, z],
  ])
  shell.grid(roofRows)
  if (pickup) {
    parts.grid([endPlane(.678, belt + .038, -.805, .805), endPlane(2.429, belt + .039, -.811, .811)], white, 'bed')
    parts.box(0, belt + .043, 2.42, .829, .035, .046, trim)
  }
  const pillar = pickup ? .017 : .229
  const rearDoor = pickup ? .496 : utility ? 1.191 : 1.135
  for (const s of [-1, 1]) {
    const pane = (a: number, b: number, c: number, d: number) =>
      parts.grid([[topPoint(s, a), topPoint(s, b)], [basePoint(s, c), basePoint(s, d)]], white, 'window')
    const pillarPanel = (p: Panels, color: number, a: number, b: number, c: number, d: number) =>
      p.grid([[topPoint(s, a), topPoint(s, b)], [basePoint(s, c), basePoint(s, d)]], color)
    pillarPanel(shell, white, frontTop, frontTop + .064, frontBase, frontBase + .091)
    pane(frontTop + .064, pillar + .026, frontBase + .091, pillar - .054)
    pillarPanel(parts, dark, pillar + .026, pillar + .142, pillar - .054, pillar + .066)
    if (utility) {
      pane(pillar + .142, 1.105, pillar + .066, rearDoor)
      pillarPanel(parts, dark, 1.105, 1.206, rearDoor, rearDoor + .108)
      pane(1.206, 1.749, rearDoor + .108, 1.906)
    } else {
      pane(pillar + .142, backTop - .069, pillar + .066, backBase - (pickup ? .103 : .278))
    }
    pillarPanel(shell, white, utility ? 1.749 : backTop - .069, backTop, utility ? 1.906 : backBase - (pickup ? .103 : .278), backBase)
    parts.box(s * windowW, low - .006, (frontBase + backBase) / 2, .012, .025, (backBase - frontBase) * .5, trim)
    if (utility) parts.box(s * (roofW - .079), roof + .03, .708, .032, .047, .954, alloy)

    // Thin cut lines follow the surface at the door edges. The rear pair
    // terminates at the wheel arch so it cannot cross the rotating tire.
    for (const a of [frontBase + .151, pillar, rearDoor]) {
      const lo = Math.min(a, wheelbase - opening - .067)
      const cut: Point[] = [edge(s, a, 4), edge(s, a, 3), edge(s, a, 2)]
      if (a > lo) {
        cut.push(edge(s, wheelbase - opening, 2), edge(s, wheelbase - opening - .016, 2))
      }
      cut.push(edge(s, lo, 1))
      parts.grid(cut.map(([x, h, z]): Point[] => [[x, h, z - .005], [x, h, z + .005]]), dark)
    }
    for (const z of [pillar - .161, rearDoor - .173]) {
      const x = s * contour(z).width
      const slot = (y: number, h: number, half: number, gap: number, color: number) => {
        const a = x + s * gap
        parts.grid([[ [a, y + h, z - half], [a, y + h, z + half] ], [ [a, y - h, z - half], [a, y - h, z + half] ]], color)
      }
      slot(belt - .137, .024, .106, .003, trim)
      slot(belt - .124, .012, .091, .008, alloy)
    }

    const mirrorZ = frontBase + .311
    const u = s * (w + .052), v = belt + .119
    parts.box(s * w * .942, v - .024, mirrorZ, .116, .054, .071, trim)
    shell.box(u, v, mirrorZ, .097, .119, .064)
    parts.grid([
      [[u - .086, v + .046, mirrorZ + .073], [u + .086, v + .046, mirrorZ + .073]],
      [[u - .086, v - .046, mirrorZ + .073], [u + .086, v - .046, mirrorZ + .073]],
    ], white, 'mirror')
    if (pickup) parts.box(s * .822, belt + .028, 1.557, .034, .057, .928, trim)
  }
  const paint = new T.MeshStandardMaterial({
    vertexColors: true, side: T.DoubleSide, roughness: .282, metalness: .418,
  })
  return [shell.build(paint), parts.build(trimMaterial())]
}
