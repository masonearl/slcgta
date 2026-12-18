import {fascias} from './fascias'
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

function bodyShell(p: Parts, paint: T.Material, glass: T.Material, trim: T.Material, panelGap:T.Material) {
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
    const cockpit = smoothstep(z, -1.051, -.875) * (1 - smoothstep(z, 1.52, 1.866))
    const deck = T.MathUtils.lerp(top, .583, cockpit)
    const d = Math.abs(Math.abs(z) - axle)
    // Return into the diffuser without a pointed flap behind the rear wheel.
    const lower = z > axle+arch ? .324-.047*smoothstep(z,1.77,1.86)+.078*smoothstep(z,1.86,2.11) : d <= arch + .0001 ? radius + Math.sqrt(Math.max(0, arch * arch - d * d)) :
      d < arch + .044 ? T.MathUtils.lerp(radius, .168, (d - arch) / .044) : .168
    const span = y - lower
    const door=1-smoothstep(Math.abs(z),.7,1)
    const hood=smoothstep(z,-2.22,-1.81)*(1-smoothstep(z,-1.29,-1.09))
    const half = [
      [w * .935, lower], [w * .962, lower + .024],
      [w * .97+.019*door, lower + span*.18], [w * .966, lower + span*.225],
      [w * .974-.035*door, lower + span * .33], [w * .99-.024*door,lower+span*.54],
      [w * .998, lower + span * .7], [w, lower + span * .78],
      [w * .998, lower + span*.8], [w * .984, lower + span * .95],
      [w * .951, y], [w * .899, y + .014], [w * .796, T.MathUtils.lerp(y, deck, .52) + .015],
      [w * .667, deck], [w * .623, deck - .011], [w * .512, deck - .002],
      [w * .43,deck+.004+.031*hood],[w * .388,deck+.006+.034*hood],[w*.31,deck+.009+.021*hood],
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
      // Folded lips over recessed black wheel liners.
      p.surface(paint,archPoints.map(([x,y,z])=>{
        const out=x+side*.019
        return [[x-side*.016,y-.015,z],[out,y-.005,z],[out,y+.005,z],[x-side*.011,y+.022,z]]
      }))
      p.add(new T.CircleGeometry(arch,24,0,Math.PI).rotateY(Math.PI/2),trim,side*.578,radius,center)
      p.surface(trim, [archPoints, archPoints.map(([, y, z]): Point => [side * .572, y-.044, z])])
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
    crease(-.772,.54,.969)
    crease(-.756,.33,.942)
    crease(-.732,.225,.966)
    crease(-.716,.18,.989)
    for (let i = 0; i <= 12; i++) crease(-.631 + i * .102, .095, .974)
    crease(.681,.18,.989)
    crease(.705,.225,.966)
    crease(.738,.33,.94)
    crease(.762,.54,.968)
    crease(.772, .7, .998)
    crease(.774, .78, 1)
    seam.push(seam[0])
    p.line(panelGap, .0084, seam, 112)
    p.box(trim,.028,.034,.184,side*.949,.694,.535,.012)
    p.box(paint,.013,.019,.135,side*.961,.69,.548,.006)
    // Sill sweeps upward to meet the rear air inlet.
    const skirt=[[-.97,.933,.2],[-.72,.942,.189],[-.1,.94,.179],[.59,.962,.2],[.78,.979,.263],[.94,.987,.315]]
    p.surface(trim,skirt.map(([z,w])=>[[side*(w-.095),.147,z],[side*w,.14,z],
      [side*w,.158,z],[side*(w-.04),.166,z]]))
    p.surface(paint,skirt.map(([z,w,h])=>[[side*w,.158,z],[side*(w-.009),.173,z],
      [side*(w-.028),h+.018,z],[side*(w-.095),h,z]]))
    // Build the inlet on the door's curved vertical profile. Keep the
    // ribs attached to the same section at every viewing angle.
    function scoop(z:number,offset=0):Point[]{
      const [width,y]=profile(z)
      const t=T.MathUtils.smoothstep(z,.7,1)
      const local=(a:number,b:number):Point=>[side*(width*a+offset+.005),.168+(y-.168)*b,z]
      const f=(z-.76)/.173
      return [local(.976-.035*(1-t),.326),local(.98-.027*(1-t),.355+.088*f),
        local(.991-.024*(1-t),.37+.17*f),local(.999-.034*(1-f),.39+.28*f)]
    }
    p.surface(trim,[.76,.804,.844,.89,.933].map(z=>scoop(z)))
    for(const z of [.822,.864,.906]){
      const rib=scoop(z,.004)
      p.surface(paint,[rib,scoop(z+.009,.006)])
    }

    // The bonnet shut line and cooling louvres sample the same splines
    // as the sheet metal so the seam stays flush through the fender rise.
    const line:Point[]=[]
    for(let j=0;j<=23;j++){
      const z=-2.235+j*.047
      const [w,y,top]=profile(z)
      line.push([side*w*.796,T.MathUtils.lerp(y,top,.52)+.016,z])
    }
    p.line(panelGap,.0084,line,26)
    p.line(panelGap,.007,[[0,.653,-2.255],[side*.415,.641,-2.255],[side*.54,.644,-2.255],[side*.63,.629,-2.24]],10)
    const slot:Point[][]=[]
    for(let i=0;i<=12;i++){
      const z=-1.815+i*.038
      const [w,,top]=profile(z)
      const t=.875+.125*Math.sin(Math.PI*i/12)
      slot.push([[side*w*(.564-.058*t),top+.004,z],[side*w*(.564+.058*t),top-.006,z]])
    }
    p.surface(trim,slot)
    for(let i=1;i<12;i+=2){
      const [a,b]=slot[i]
      p.surface(paint,[[a,b], [a,b].map(([x,y,z])=>[x,y+.012,z+.014])])
    }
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
    p.line(paint, .031, edge, 36)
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
    p.oval(trim, .14, .054, .083, s * 1.028, .94, -.592)
    p.oval(paint, .137, .049, .086, s * 1.028, .96, -.592)
    p.line(panel,.006,[[s*1.008,.945,-.673],[s*1.092,.946,-.668],[s*1.16,.948,-.621]],6)
    p.oval(trim, .121, .055, .028, s * 1.028, .946, -.539)
    p.oval(panel, .104, .041, .014, s * 1.028, .95, -.52)
  }
}

export function createCar() {
  const root = new T.Group()
  const paint = new T.MeshPhysicalMaterial({
    color: paintColor, roughness: .251, metalness: .39, clearcoat: .98, clearcoatRoughness: .083,
    side: T.DoubleSide,
  })
  const glass = new T.MeshPhysicalMaterial({
    color: 0x14212c, metalness: .34, roughness: .078, transparent: true,
    opacity: .553, depthWrite: false, clearcoat: .75, clearcoatRoughness: .064,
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
      // Keep panel gaps continuous on the lower-resolution phone canvas
      // without enabling multisampling for the whole city.
      const panelGap=new T.MeshBasicMaterial({color:0x161217,transparent:true,opacity:.55,depthWrite:false})
      bodyShell(p, paint, glass, trim, panelGap)
      fascias(p, paint, trim, lamp, tails, reverse,tag)
    }else coachwork(p,model,paint,glass,trim,lamp,tails,reverse,tag)
    const shell=[...p.build().children]
    for(const mesh of shell)if(mesh instanceof T.Mesh&&mesh.material.transparent)mesh.castShadow=false
    shells.set(model,shell)
    return shell
  }
  const wheels = wheelHubs()
  root.add(wheels.hubs)
  const shadow = contactShadow(2.92, 5.882, 5, .86, true)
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
