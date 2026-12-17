import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { Parts, material, type Point } from './geometry'

export const axle = 1.385
export const radius = .348

// Revolve a radial profile around a wheel's local X axis. Rounded shoulders,
// deep water channels and side-wall beads stay readable at ground level.
function rubber(p: Parts, mat: T.Material) {
  const tread = [
    [-.143, .264], [-.145, .304], [-.139, .327], [-.124, .342], [-.109, .345],
    [-.081, .347], [-.078, .34], [-.069, .34], [-.067, .347], [-.032, radius],
    [-.03, .341], [-.021, .341], [-.02, radius], [.02, radius], [.021, .341],
    [.03, .341], [.032, radius], [.067, .347], [.069, .34], [.078, .34],
    [.081, .347], [.109, .345], [.124, .342], [.139, .327], [.145, .304],
    [.145, .286], [.147, .284], [.147, .279], [.143, .274], [.135, .263],
  ]
  p.add(new T.LatheGeometry(tread.map(([x, r]) => new T.Vector2(r, x)), 44).rotateZ(-Math.PI / 2), mat)
}

export function wheelAssembly() {
  const tire = material(0x18191d, .822)
  const black = material(0x191a1d, .352, .38)
  const spoke = material(0xc7c9ce, .32, .53)
  const rotor = material(0x656368, .47, .56)
  const rim = material(0xe4e6e7, .23, .64)
  const p = new Parts()
  const disc = (mat: T.Material, r: number, depth: number, x: number) =>
    p.add(new T.CylinderGeometry(r, r, depth, 40).rotateZ(Math.PI / 2), mat, x)
  const ring = (mat: T.Material, r: number, thickness: number, x: number) =>
    p.add(new T.TorusGeometry(r, thickness, 6, 40).rotateY(Math.PI / 2), mat, x)
  rubber(p, tire)
  disc(black, .269, .134, .008)
  ring(black, .26, .014, .135)
  ring(rim, .266, .0036, .149)
  ring(rim, .252, .0018, .148)
  ring(tire, .308, .0021, .144)
  disc(rotor, .211, .014, .091)
  disc(black, .124, .02, .101)
  for (let i = 0; i < 32; i++) {
    const a = i * Math.PI / 16
    const r = i % 2 ? .192 : .175
    p.add(new T.CircleGeometry(.0063, 5).rotateY(Math.PI / 2), black, .099, r * Math.cos(a), r * Math.sin(a))
  }
  for (let i = 0; i < 10; i++) {
    // Pair spokes into five split arms. A single polished rim marker,
    // sidewall lettering bars and tread give the eye a full-turn reference.
    const angle = Math.floor(i/2)*Math.PI*2/5 + (i%2 ? .187 : -.187)
    p.add(new T.BoxGeometry(.029, .22, .031).rotateZ(-.05).rotateX(.078).translate(.149, .151, 0).rotateX(angle), spoke)
    p.add(new T.BoxGeometry(.007, .22, .007).rotateZ(-.05).translate(.163, .151, 0).rotateX(angle), rim)
    p.add(new T.BoxGeometry(.024, .15, .015).rotateX(-.31).translate(.148, .185, -.026).rotateX(angle), black)
    if (i % 2 === 0) {
      p.add(new T.CylinderGeometry(.009, .009, .014, 6).rotateZ(Math.PI / 2), rim,
        .172, .043 * Math.cos(angle), .043 * Math.sin(angle))
    }
  }
  p.box(rim,.012,.016,.085,.154,.261,0)
  for(let i=0;i<7;i++){
    const a=(i-3)*.066
    p.add(new T.BoxGeometry(.005,.019,i===3?.007:.014).translate(.146,.294,0).rotateX(a),spoke)
  }
  for(let i=0;i<36;i++){
    const a=i*Math.PI/18
    for(const side of [-1,1])
      p.add(new T.BoxGeometry(.117,.003,.011).rotateY(side*.32).translate(.056*side,.347,0).rotateX(a),black)
  }
  disc(black, .066, .03, .15)
  disc(rim, .028, .009, .167)
  disc(black, .022, .008, .17)
  return p.build()
}

export function wheelHubs() {
  const wheel = wheelAssembly()
  const caliper = material(0xae2715, .333, .43)
  const pad = new RoundedBoxGeometry(.034, .156, .079, 2, .013)
  const hubs = new T.Group()
  const wheels: T.Group[] = []
  for (const z of [-axle, axle]) for (const s of [-1, 1]) {
    const hub = new T.Group()
    const rolling = wheel.clone()
    rolling.name = 'Rolling tire'
    const brake = new T.Mesh(pad, caliper)
    brake.position.set(.113, .021, .178)
    hub.scale.x = s
    hub.position.set(s * .827, radius, z)
    hub.add(rolling, brake)
    hubs.add(hub)
    wheels.push(rolling)
  }
  return {
    hubs,
    fit(tire:number,spacing:number,track:number){
      for(const hub of hubs.children){
        const s=Math.sign(hub.position.x)
        hub.scale.set(s*tire,tire,tire)
        hub.position.set(s*track,radius*tire,Math.sign(hub.position.z)*spacing)
      }
    },
    update(distance: number, steer: number) {
      const spacing=Math.abs(hubs.children[0].position.z)
      const curvature = Math.tan(steer) / (2 * spacing)
      for (const wheel of wheels) {
        const hub = wheel.parent!
        // Ackermann geometry. The inner front wheel follows a tighter arc.
        const track = 1 - hub.position.x * curvature
        const lead = hub.position.z < 0 ? 2 * spacing * curvature : 0
        hub.rotation.y = -Math.atan2(lead, track)
        wheel.rotation.x -= distance * Math.hypot(track, lead) / (radius*hub.scale.y)
      }
    },
  }
}

export function cabin(p: Parts, trim: T.Material) {
  const leather = material(0x282429, .634, .035)
  const welt = material(0x9f4525, .6)
  const aluminum = material(0x9d9ea5, .27, .72)
  const screen = new T.MeshStandardMaterial({ color: 0x19232b, emissive: 0x143651, roughness: .21 })
  // Dashboard, center console and rear parcel shelf cover the body tub.
  p.box(trim, 1.52, .188, 1.944, 0, .594, -.041, .052)
  p.box(leather, 1.438, .195, .604, 0, .752, -.682, .082)
  p.box(trim, 1.452, .095, .984, 0, .812, 1.225, .04)
  p.box(trim, .248, .21, 1.235, 0, .692, -.032, .044)
  p.box(trim, .31, .184, .044, 0, .877, -.469, .014)
  p.box(screen, .279, .155, .02, 0, .88, -.45, .008)
  p.oval(trim, .23, .1, .172, -.372, .847, -.496)
  p.box(trim, .192, .052, .045, 0, 1.166, -.348, .019)
  p.line(trim, .009, [[0, 1.169, -.358], [0, 1.242, -.269]], 1)
  for (const s of [-1, 1]) {
    const x = .372 * s
    // Bucket seats with piping, bolsters and head restraints.
    p.add(new RoundedBoxGeometry(.474, .578, .156, 2, .073).rotateX(.192), leather, x, .756, .364)
    p.box(trim, .259, .208, .158, x, 1.105, .445, .063)
    for (const side of [-1, 1]) {
      p.box(aluminum, .021, .164, .021, x + .069 * side, 1, .433)
      p.oval(leather, .064, .242, .118, x + .206 * side, .838, .317)
      p.line(welt, .003, [[x + .207 * side, .714, .211], [x + .216 * side, .931, .212],
        [x + .163 * side, 1.018, .276], [x + .109 * side, 1.025, .355]], 9)
    }
    p.box(leather, .1, .252, 1.573, s * .735, .681, .071, .04)
    const belt: Point[] = [[s * .642, 1.032, .352], [s * .648, .793, .241], [s * .624, .632, .207]]
    p.line(trim, .021, belt)
  }
  // Position matches the driver's grip in the seated clip.
  const wheel = new Parts()
  wheel.add(new T.TorusGeometry(.163, .016, 8, 32), leather)
  wheel.oval(trim, .059, .054, .025, 0, 0, 0)
  wheel.box(aluminum, .309, .023, .015, 0, -.008, 0, .007)
  wheel.box(aluminum, .027, .136, .013, 0, -.09, 0, .006)
  const steering = wheel.fabric(new T.MeshStandardMaterial({ vertexColors: true, metalness: .24, roughness: .49 }))
  steering.position.set(-.372, .82, -.231)
  steering.rotation.x = -.31
  return steering
}
