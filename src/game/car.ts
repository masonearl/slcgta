import * as T from 'three'
import { Parts, contactShadow, material, type Point } from './geometry'

const axle = 1.385
const radius = .348
export const paintColor = 0xef411a

function wheelAssembly() {
  const tire = material(0x18191d, .87)
  const black = material(0x222326, .31, .4)
  const spoke = material(0x85848a, .24, .81)
  const rotor = material(0x45464a, .47, .56)
  const rim = material(0xc6c7cd, .23, .88)
  const p = new Parts()
  const disc = (mat: T.Material, r: number, depth: number, x: number) =>
    p.add(new T.CylinderGeometry(r, r, depth, 48).rotateZ(Math.PI / 2), mat, x)
  const ring = (mat: T.Material, r: number, thickness: number, x: number) =>
    p.add(new T.TorusGeometry(r, thickness, 8, 48).rotateY(Math.PI / 2), mat, x)
  disc(tire, radius, .229, 0)
  for (const s of [-1, 1]) ring(tire, .311, .037, s * .106)
  disc(black, .282, .02, .116)
  ring(black, .267, .01, .139)
  ring(rim, .269, .003, .147)
  disc(rotor, .212, .01, .131)
  for (let i = 0; i < 10; i++) {
    const angle = Math.PI * i / 5
    p.add(new T.BoxGeometry(.027, .22, .027).rotateX(.078).translate(.149, .151, 0).rotateX(angle), spoke)
    p.add(new T.BoxGeometry(.007, .22, .007).translate(.163, .151, 0).rotateX(angle), rim)
    p.add(new T.BoxGeometry(.024, .15, .013).rotateX(-.31).translate(.148, .185, -.026).rotateX(angle), black)
    if (i % 2 === 0) p.oval(rim, .009, .009, .009, .174, .043 * Math.cos(angle), .043 * Math.sin(angle))
  }
  disc(black, .066, .03, .15)
  disc(rim, .028, .009, .167)
  return p.build()
}

function plate() {
  if (typeof document === 'undefined') return material(0xffffff)
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fcf7eb'
  ctx.fillRect(0, 0, 512, 256)
  ctx.fillStyle = '#ec8a38'
  ctx.beginPath()
  ctx.moveTo(0, 95)
  for (const [x, y] of [[60, 48], [110, 97], [140, 80], [240, 130], [380, 55], [420, 74], [473, 37], [512, 71]]) ctx.lineTo(x, y)
  ctx.lineTo(512, 168)
  ctx.lineTo(0, 168)
  ctx.fill()
  ctx.fillStyle = '#bb3021'
  ctx.textAlign = 'center'
  ctx.font = 'bold 53px Georgia,serif'
  ctx.fillText('UTAH', 256, 55)
  ctx.fillStyle = '#182744'
  ctx.font = '900 131px sans-serif'
  ctx.fillText('SLC 01', 256, 190, 466)
  ctx.font = 'bold 26px sans-serif'
  ctx.fillText('S A L T   L A K E   C I T Y', 256, 236)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return new T.MeshStandardMaterial({ map })
}

function bodyShell(p: Parts, paint: T.Material, glass: T.Material, trim: T.Material) {
  // Cross sections along the wheelbase. Width, shoulder height and deck height
  // vary independently to keep the fenders proud of the hood.
  const sections = [
    [-2.255, .806, .573, .643], [-2.19, .9, .624, .682], [-1.97, .943, .743, .704],
    [-1.67, .967, .819, .73], [-1.38, .972, .849, .747], [-1.1, .945, .831, .779],
    [-.78, .921, .807, .809], [0, .923, .788, .822], [.58, .949, .829, .848],
    [1.04, .993, .902, .868], [1.45, 1.005, .954, .884], [1.94, .981, .931, .913],
    [2.14, .954, .908, .945], [2.26, .889, .876, .937],
  ]
  const curves = [1, 2, 3].map(index =>
    new T.SplineCurve(sections.map(s => new T.Vector2(s[0], s[index]))).getPoints(240))
  function profile(z: number) {
    return curves.map(curve => {
      const i = curve.findIndex(p => p.x >= z)
      if (i <= 0) return curve[i === 0 ? 0 : curve.length - 1].y
      const a = curve[i - 1], b = curve[i]
      return T.MathUtils.lerp(a.y, b.y, (z - a.x) / (b.x - a.x))
    })
  }
  const zs = sections.map(s => s[0])
  for (let i = -55; i < 56; i++) zs.push(i * .04)
  const arch = .385
  for (const s of [-1, 1]) for (let i = 0; i <= 24; i++) zs.push(s * axle + arch * Math.cos(Math.PI * i / 24))
  const rows: Point[][] = []
  for (const z of [...new Set(zs)].sort((a, b) => a - b)) {
    const [w, y, deck] = profile(z)
    const d = Math.abs(Math.abs(z) - axle)
    const lower = z > 1.8 ? .168 + .187 * T.MathUtils.smoothstep(z, 1.8, 2.09) : d <= arch + .0001 ? radius + Math.sqrt(Math.max(0, arch * arch - d * d)) :
      d < arch + .044 ? T.MathUtils.lerp(radius, .168, (d - arch) / .044) : .168
    const span = y - lower
    const half = [
      [w * .935, lower], [w * .962, lower + .024], [w * .974, lower + span * .33],
      [w * .998, lower + span * .7], [w, lower + span * .78], [w * .984, lower + span * .95],
      [w * .951, y], [w * .899, y + .014], [w * .796, T.MathUtils.lerp(y, deck, .52) + .015],
      [w * .667, deck], [w * .623, deck - .011], [w * .512, deck - .002],
    ]
    rows.push([...half.map(([x, h]): Point => [-x, h, z]), [0, deck + .01, z],
      ...half.reverse().map(([x, h]): Point => [x, h, z])])
  }
  p.surface(paint, rows)
  for (const row of [rows[0], rows[rows.length - 1]]) {
    const outline = new T.Shape(row.map(([x, y]) => new T.Vector2(x, y)))
    p.add(new T.ShapeGeometry(outline), paint, 0, 0, row[0][2])
  }
  p.box(trim, 1.36, .18, 3.72, 0, .232, -.303, .051)
  for (const side of [-1, 1]) {
    for (const center of [-axle, axle]) {
      const archPoints: Point[] = []
      for (let i = 0; i <= 18; i++) {
        const angle = Math.PI * i / 18
        const z = center + Math.cos(angle) * arch
        archPoints.push([side * profile(z)[0] * .967, radius + Math.sin(angle) * arch + .014, z])
      }
      p.line(paint, .018, archPoints, 24)
      p.surface(trim, [archPoints, archPoints.map(([, y, z]): Point => [side * .572, y, z])])
    }
    p.line(trim, .0055, [-.81, -.48, -.03, .42, .86].map((z): Point => {
      const [w, y] = profile(z)
      return [side * w * .986, y - .044, z]
    }))
    p.line(trim, .004, [[side * .897, .801, -.77], [side * .919, .674, -.787], [side * .904, .444, -.782],
      [side * .88, .218, -.681], [side * .91, .216, .611], [side * .946, .442, .742],
      [side * .967, .721, .77], [side * .946, .86, .768]])
    p.box(trim, .023, .03, .184, side * .949, .694, .535, .012)
    p.box(trim, .118, .064, 1.889, side * .868, .162, 0, .021)
  }

  const roof = [
    [-1.145, .763, .782, .81], [-.996, .797, .783, .871], [-.582, .804, .797, 1.098],
    [-.159, .809, .814, 1.286], [.045, .813, .819, 1.327], [.422, .818, .852, 1.345],
    [.674, .824, .883, 1.318], [1.009, .828, .871, 1.218], [1.519, .807, .856, 1.046],
    [1.877, .779, .88, .932], [1.975, .722, .877, .901],
  ]
  const left: Point[] = []
  const right: Point[] = []
  p.surface(glass, roof.map(([z, w, base, top]): Point[] => {
    const height = top - base
    const inner = w - .041 - height * .268
    left.push([-inner, top - .028, z])
    right.push([inner, top - .028, z])
    return [[-inner, top - .025, z], [-inner * .68, top - .005, z],
      [0, top + .008, z], [inner * .68, top - .005, z], [inner, top - .025, z]]
  }))
  for (const s of [-1, 1]) {
    const edge = s === -1 ? left : right
    p.line(paint, .039, edge, 32)
    const sill = roof.map(([z, w, base]): Point => [s * w, base - .004, z])
    const side = edge.map(([x, y, z], i): Point[] => [
      [x, y, z], [s * Math.min(Math.abs(x) + .039, roof[i][1]), y - .045, z], sill[i],
    ])
    p.surface(glass, side.slice(0, 8))
    p.surface(paint, side.slice(7))
    p.line(trim, .011, sill.slice(1, 8))
    p.line(trim, .033, [[s * .818, .852, .448], [s * .736, 1.091, .456], [s * .646, 1.299, .471]])
    p.line(paint, .029, [edge[7], [s * .755, 1.04, 1.014], sill[7]])
    p.line(trim, .022, [[s * .803, .818, -.579], [s * .951, .908, -.563], [s * 1.002, .936, -.549]])
    p.oval(paint, .131, .062, .083, s * 1.028, .95, -.592)
    p.oval(trim, .121, .055, .028, s * 1.028, .946, -.539)
    p.oval(glass, .104, .041, .014, s * 1.028, .95, -.52)
  }
}

function fascias(p: Parts, paint: T.Material, trim: T.Material, lamp: T.Material, tails: T.Material, reverse: T.Material) {
  const chrome = material(0xc2c8ce, .21, .92)
  const voids = material(0x08090b, .93)
  // Rear diffuser, exhausts, spoiler and wraparound LED strips.
  p.box(trim, 1.18, .2, .351, 0, .296, 2.121, .052)
  p.box(trim, 1.109, .057, .276, 0, .18, 2.165, .026)
  for (const s of [-1, 1]) {
    p.surface(trim, [[.551, .18, 2.296], [.6, .302, 2.293], [.724, .328, 2.263], [.875, .35, 2.221]].map(
      ([x, y, z]): Point[] => [[s * x, y, z], [s * x, y + .057, z], [s * x, y + .065, z - .36], [s * x, y, z - .38]]))
    p.surface(paint, [[.179, .361, 2.27], [.298, .338, 2.301], [.709, .365, 2.314], [.85, .391, 2.281], [.917, .428, 2.154], [.949, .453, 1.999]].map(
      ([x, y, z]): Point[] => [[s * x, y, z], [s * x, y + .031, z + .013],
        [s * x, y + .12, z - .011], [s * x, y + .19, z - .092]]))
    p.line(trim, .016, [[s * .286, .342, 2.312], [s * .687, .36, 2.317], [s * .865, .386, 2.285], [s * .914, .424, 2.149]])
  }
  for (let i = -2; i <= 2; i++) p.box(trim, .026, .139, .22, i * .119, .154, 2.238, .01)
  p.box(trim, 1.783, .188, .113, 0, .748, 2.232, .041)
  p.box(trim, 1.773, .051, .176, 0, .941, 2.216, .024)
  p.box(paint, 1.821, .026, .178, 0, .962, 2.225, .012)
  p.box(trim, .553, .243, .09, 0, .511, 2.244, .035)
  p.box(plate(), .389, .193, .016, 0, .504, 2.292, .008)
  p.box(trim, 1.746, .095, .329, 0, .142, -2.156, .028)
  p.box(trim, 1.081, .267, .11, 0, .311, -2.221, .056)
  for (let i = 0; i < 4; i++) p.box(voids, .984, .022, .04, 0, .245 + i * .046, -2.266, .007)
  for (const s of [-1, 1]) {
    p.line(chrome, .009, [[0, .719, 2.298], [s * .033, .75, 2.298], [s * .069, .774, 2.298]], 3)
    p.box(tails, .785, .022, .015, s * .477, .782, 2.291, .007)
    p.box(tails, .314, .017, .015, s * .695, .697, 2.291, .006)
    for (let i = 0; i < 6; i++) {
      p.box(tails, .026, .058, .012, s * (.565 + .052 * i), .74, 2.296, .004, s * -.474)
    }
    p.box(reverse, .221, .012, .014, s * .358, .709, 2.287)
    p.line(trim, .04, [[s * .838, .752, 2.246], [s * .925, .76, 2.156], [s * .965, .803, 1.976]])
    p.line(tails, .011, [[s * .86, .782, 2.287], [s * .95, .794, 2.154], [s * .991, .82, 1.978]])
    p.box(trim, .219, .052, .063, s * .67, .44, 2.294, .022)
    p.box(tails, .178, .015, .016, s * .67, .441, 2.323, .006)
    for (const x of [.366, .509]) {
      p.add(new T.CylinderGeometry(.069, .069, .149, 24).rotateX(Math.PI / 2), chrome, s * x, .261, 2.268)
      p.add(new T.CylinderGeometry(.059, .059, .01, 24).rotateX(Math.PI / 2), voids, s * x, .261, 2.341)
    }
    p.box(trim, .218, .222, .156, s * .692, .314, -2.205, .047)
    p.box(trim, .351, .1, .104, s * .625, .54, -2.234, .035, s * .141)
    p.box(lamp, .312, .019, .022, s * .625, .562, -2.286, .009, s * .141)
    for (const x of [.585, .704]) p.oval(lamp, .035, .024, .012, s * x, .53 + (x - .585) * .14, -2.288)
    p.line(lamp, .012, [[s * .781, .582, -2.29], [s * .859, .61, -2.226], [s * .921, .696, -2.028]])
  }
}

export function createCar() {
  const root = new T.Group()
  const paint = new T.MeshPhysicalMaterial({
    color: paintColor, roughness: .29, metalness: .31, clearcoat: .91, clearcoatRoughness: .12,
    side: T.DoubleSide,
  })
  const glass = material(0x111c28, .16, .48)
  glass.envMapIntensity = .58
  const trim = material(0x191a20, .47, .24)
  glass.side = trim.side = T.DoubleSide
  const lamp = new T.MeshStandardMaterial({ color: 0xbfd0de, emissive: 0xfff2dc, emissiveIntensity: 0 })
  const tails = new T.MeshStandardMaterial({ color: 0x600602, emissive: 0xff0701, emissiveIntensity: .98 })
  const reverse = new T.MeshStandardMaterial({ color: 0x67666b, emissive: 0xfff6e1, emissiveIntensity: 0 })
  const p = new Parts()
  bodyShell(p, paint, glass, trim)
  fascias(p, paint, trim, lamp, tails, reverse)
  const body = p.build()
  const wheels: T.Group[] = []
  const wheel = wheelAssembly()
  for (const z of [-axle, axle]) for (const s of [-1, 1]) {
    const w = wheel.clone()
    w.scale.x = s
    w.position.set(s * .827, radius, z)
    wheels.push(w)
    root.add(w)
  }
  root.add(body, contactShadow(2.92, 5.882, 5, .81))
  const beam = new T.SpotLight(0xffefd4, 850, 43, .52, .65, 1.65)
  beam.position.set(0, .584, -2.33)
  beam.target.position.set(0, -.46, -14.3)
  beam.visible = false
  root.add(beam, beam.target)
  return {
    root, body, wheels, paint, beam,
    update(distance: number, steer: number, braking: boolean, reversing: boolean) {
      for (const wheel of wheels) {
        wheel.rotation.order = 'YXZ'
        wheel.rotation.x -= distance / radius
        wheel.rotation.y = wheel.position.z < 0 ? -steer : 0
      }
      tails.emissiveIntensity = braking ? 6 : beam.visible ? 2.2 : .98
      reverse.emissiveIntensity = reversing ? 3 : 0
      lamp.emissiveIntensity = beam.visible ? 5 : .15
    },
  }
}
