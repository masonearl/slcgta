import {coachwork,models,type Model} from './garage'
import * as T from 'three'
import { Parts, contactShadow, material, type Point } from './geometry'

import { axle, cabin, radius, wheelHubs } from './chassis'
export const paintColor = 0xef411a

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
  for (const z of zs.sort((a, b) => a - b)) {
    if (rows.length && z - rows[rows.length - 1][0][2] < .004) continue
    const [w, y, top] = profile(z)
    const { smoothstep } = T.MathUtils
    const cockpit = smoothstep(z, -1.131, -.89) * (1 - smoothstep(z, 1.52, 1.866))
    const deck = T.MathUtils.lerp(top, .583, cockpit)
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
    // Follow the loft at each crease so the cut line stays flush against the door.
    const seam: Point[] = []
    function crease(z: number, fraction: number, width: number) {
      const [w, y] = profile(z)
      seam.push([side * (w * width + .001), .168 + (y - .168) * fraction, z])
    }
    for (let i = 0; i <= 12; i++) crease(.768 - i * .128, .95, .984)
    crease(-.779, .78, 1)
    crease(-.782, .7, .998)
    crease(-.756, .33, .974)
    crease(-.716, .17, .9675)
    for (let i = 0; i <= 12; i++) crease(-.631 + i * .102, .095, .964)
    crease(.681, .17, .9675)
    crease(.738, .33, .974)
    crease(.772, .7, .998)
    crease(.774, .78, 1)
    seam.push(seam[0])
    p.line(trim, .004, seam, 120)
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
  const canopy = roof.map(([z, w, base, top]): Point[] => {
    const height = top - base
    const inner = w - .041 - height * .268
    left.push([-inner, top - .028, z])
    right.push([inner, top - .028, z])
    return [[-inner, top - .025, z], [-inner * .68, top - .005, z],
      [0, top + .008, z], [inner * .68, top - .005, z], [inner, top - .025, z]]
  })
  const panel = material(0x12161c, .137, .56)
  panel.name = 'Window'
  panel.side = T.DoubleSide
  p.surface(glass, canopy.slice(0, 4))
  p.surface(panel, canopy.slice(3, 7))
  p.surface(glass, canopy.slice(6))
  p.line(trim, .014, canopy[3])
  p.line(trim, .016, canopy[6])
  p.line(trim, .013, canopy[9])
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
    p.oval(panel, .104, .041, .014, s * 1.028, .95, -.52)
  }
}

function fascias(p: Parts, paint: T.Material, trim: T.Material, lamp: T.Material, tails: T.Material, reverse: T.Material,tag:T.Material) {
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
  p.box(tag, .389, .193, .016, 0, .504, 2.292, .008)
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
  const glass = new T.MeshPhysicalMaterial({
    color: 0x14212c, metalness: .34, roughness: .078, transparent: true,
    opacity: .619, depthWrite: false, clearcoat: .75, clearcoatRoughness: .064,
  })
  glass.name = 'Window'
  glass.envMapIntensity = .58
  const trim = material(0x191a20, .47, .24)
  glass.side = trim.side = T.DoubleSide
  const lamp = new T.MeshStandardMaterial({ color: 0xbfd0de, emissive: 0xfff2dc, emissiveIntensity: 0 })
  const tails = new T.MeshStandardMaterial({ color: 0x600602, emissive: 0xff0701, emissiveIntensity: .98 })
  const reverse = new T.MeshStandardMaterial({ color: 0x67666b, emissive: 0xfff6e1, emissiveIntensity: 0 })
  const body=new T.Group()
  const interior=new Parts()
  const steering=cabin(interior,trim)
  interior.build(body)
  body.add(steering)
  const tag=plate()
  const shells=new Map<Model,T.Object3D[]>()
  function build(model:Model){
    const p=new Parts()
    if(model==='sport'){
      bodyShell(p, paint, glass, trim)
      fascias(p, paint, trim, lamp, tails, reverse,tag)
    }else coachwork(p,model,paint,glass,trim,lamp,tails,reverse,tag)
    const shell=[...p.build().children]
    for(const mesh of shell)if(mesh instanceof T.Mesh&&mesh.material===glass)mesh.castShadow=false
    shells.set(model,shell)
    return shell
  }
  const wheels = wheelHubs()
  root.add(wheels.hubs)
  const shadow = contactShadow(2.92, 5.882, 5, .81)
  root.add(body, shadow)
  const beam = new T.SpotLight(0xffefd4, 850, 43, .52, .65, 1.65)
  beam.position.set(0, .584, -2.33)
  beam.target.position.set(0, -.46, -14.3)
  beam.visible = false
  root.add(beam, beam.target)
  let current:Model='sport'
  let panels:T.Object3D[]=[]
  function select(model:Model){
    if(panels.length)body.remove(...panels)
    panels=shells.get(model)??build(model)
    body.add(...panels)
    current=model
    const spec=models[current]
    body.position.y=spec.lift
    wheels.fit(spec.tire,spec.axle,spec.width-.163)
    shadow.scale.set(spec.width/.99,1,spec.length/2.325)
    beam.position.set(0,.584+spec.lift,-spec.length-.035)
  }
  select('sport')
  return {
    root, body, wheels, paint, beam, shadow, select,
    get spec(){return models[current]},
    update(distance: number, steer: number, braking: boolean, reversing: boolean) {
      wheels.update(distance, steer)
      steering.rotation.z = -steer * 2.7
      tails.emissiveIntensity = braking ? 6 : beam.visible ? 2.2 : .98
      reverse.emissiveIntensity = reversing ? 3 : 0
      lamp.emissiveIntensity = beam.visible ? 5 : .15
    },
  }
}
