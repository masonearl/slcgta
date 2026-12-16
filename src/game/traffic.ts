import * as T from 'three'
import {contact,impulse} from './impact'
import type { createGame, World } from '../game'
import { Parts, contactShadow, material, type Point } from './geometry'

type State = ReturnType<typeof createGame>['state']
type Lane = {
  name: string
  from: string
  to: string
  x: number
  z: number
  dx: number
  dz: number
  length: number
  speed: number
  offset: number
  curb: number
  exits: Lane[]
}
type Vehicle = {
  previous: Lane
  lane: Lane
  next: Lane
  progress: number
  speed: number
  cruise: number
  x: number
  z: number
  dx: number
  dz: number
  nextInCell: number
  drift?: {vx:number; vz:number; spin:number; wait:number; resting:boolean}
  color: T.Color
  style: number
}

const { clamp, smoothstep } = T.MathUtils
const palette = [
  0xe1dfd9, 0x242b33, 0x404953, 0xb9b7ac, 0x617280, 0xfffcf2,
  0x263853, 0x964445, 0x89939d, 0x877563, 0x414747, 0x223034,
  0xc3c8cb, 0x355871, 0x9b2b2b, 0x4d655a, 0xc9c4be, 0xdddeda,
].map(hex => new T.Color(hex))

// A signed road radius encodes one-way travel in digitized order. Keep only
// connected roads with an onward route. A car never has to jump a dead end.
function network(roads: number[][][], names: string[], radii: number[]) {
  const lanes: Lane[] = []
  const junctions = new Map<string, Lane[]>()
  roads.forEach((points, i) => {
    const radius = radii[i] ?? 4.6
    const oneWay = radius < 0
    const width = Math.abs(radius)
    const name = names[i] ?? ''
    if (!name && (!oneWay || width !== 4.1)) return
    if (/highway|freeway|interstate/i.test(name)) return
    for (let j = 1; j < points.length; j++) {
      for (let direction = 0; direction < (oneWay ? 1 : 2); direction++) {
        const [x, z] = points[j - 1 + direction]
        const [ex, ez] = points[j - direction]
        const length = Math.hypot(ex - x, ez - z)
        if (length < .08) continue
        const from = x + ',' + z, to = ex + ',' + ez
        const lane: Lane = {
          name, from, to, x, z, length, dx: (ex - x) / length, dz: (ez - z) / length,
          speed: !name ? 6 : width < 5 ? 9.3 : width < 7 ? 12.5 : 15.2,
          offset: oneWay ? Math.max(0, Math.min(1.75, width - 4.1)) : Math.min(2.14, width * .34),
          curb: width >= 5.26 && name ? width - 1.19 : 0,
          exits: [],
        }
        if (!junctions.has(from)) junctions.set(from, [])
        junctions.get(from)!.push(lane)
        lanes.push(lane)
      }
    }
  })
  for (const lane of lanes) {
    lane.exits = (junctions.get(lane.to) ?? []).filter(b =>
      lane.from !== b.to && lane.dx * b.dx + lane.dz * b.dz > -.65)
  }
  let changed = true
  while (changed) {
    changed = false
    for (const lane of lanes) {
      if (!lane.exits.length) continue
      const n = lane.exits.length
      lane.exits = lane.exits.filter(exit => exit.exits.length)
      changed ||= lane.exits.length < n
    }
  }
  return lanes.filter(lane => lane.exits.length)
}

function locate(car: Vehicle) {
  const { lane, previous, next, progress } = car
  const start = Math.min(7, .49 * previous.length, .49 * lane.length)
  const end = Math.min(7, .49 * next.length, .49 * lane.length)
  if (!car.cruise || (progress >= start && progress <= lane.length - end)) {
    const offset = car.cruise ? lane.offset : lane.curb
    car.x = lane.x + lane.dx * progress - lane.dz * offset
    car.z = lane.z + lane.dz * progress + lane.dx * offset
    car.dx = lane.dx
    car.dz = lane.dz
    return
  }
  // Interpolate across the corner, meeting both offset lane tangents. Straight
  // roads whose width changes at a node also get a gentle lane transition.
  const entering = progress < start
  const a = entering ? previous : lane
  const b = entering ? lane : next
  const r = entering ? start : end
  const t = .5 + (entering ? progress : progress - lane.length) / (2 * r)
  const s = 1 - t
  const ax = b.x - a.dz * a.offset, az = b.z + a.dx * a.offset
  const bx = b.x - b.dz * b.offset, bz = b.z + b.dx * b.offset
  const w = t * t * (3 - 2 * t)
  car.x = ax + (bx - ax) * w + r * (t * t * b.dx - s * s * a.dx)
  car.z = az + (bz - az) * w + r * (t * t * b.dz - s * s * a.dz)
  const dx = s * a.dx + t * b.dx, dz = s * a.dz + t * b.dz
  const length = Math.hypot(dx, dz)
  car.dx = dx / length
  car.dz = dz / length
}

function bodywork(style: number) {
  const utility = style === 1, pickup = style === 2
  const width = pickup ? .998 : .919, length = pickup ? 2.56 : utility ? 2.286 : 2.207
  const belt = pickup ? 1.173 : utility ? 1.061 : .922
  const roof = pickup ? 1.837 : utility ? 1.729 : 1.441
  const back = pickup ? .54 : utility ? 2.111 : 1.672
  const paint = material(0xffffff, .334, .39)
  paint.side = T.DoubleSide
  const trim = new T.MeshStandardMaterial({ vertexColors: true, roughness: .414, metalness: .22, side: T.DoubleSide })
  const black = material(0x15191f), glass = material(0x2d3a46), rim = material(0xa2a7ab)
  const headlights = material(0xfffbe8), tails = material(0xd52a1d)
  const shell = new Parts(), details = new Parts()
  function profile(z: number, w: number, y: number): Point[] {
    return [[-w * .947, .23, z], [-w, y * .82, z], [-w * .963, y, z],
      [w * .963, y, z], [w, y * .82, z], [w * .947, .23, z]]
  }
  const panels = [
    profile(-length, width * .889, belt - .166),
    profile(-length + .27, width, belt - .067),
    profile(-.99, width, belt),
    profile(length - .312, width, belt),
    profile(length, width * .949, belt - .062),
  ]
  shell.surface(paint, panels)
  for (const side of [panels[0], panels[4]]) {
    const outline = new T.Shape(side.map(([x, y]) => new T.Vector2(x, y)))
    shell.add(new T.ShapeGeometry(outline), paint, 0, 0, side[0][2])
  }
  const topBack = back - (utility || pickup ? .132 : .663)
  const cabin = [[-1.163, width * .915, belt - .04], [-.459, width * .777, roof],
    [topBack, width * .777, roof], [back, width * .919, belt - .022]]
  details.surface(glass, cabin.map(([z, w, h]) => [[-w, h, z], [w, h, z]]))
  shell.box(paint, width * 1.57, .054, topBack + .488, 0, roof, (topBack - .46) * .5)
  if (pickup) details.box(black, width * 1.664, .061, 1.72, 0, belt - .011, 1.436)
  details.box(black, 1.353, .319, .059, 0, belt - .391, -length)
  details.box(rim, .368, .157, .043, 0, belt - .319, length)
  details.box(black, 1.625, .101, .157, 0, .261, length - .049)
  for (const s of [-1, 1]) {
    const edge = cabin.map(([z, w, h]): Point => [s * w, h, z])
    details.surface(glass, [edge, cabin.map(([z]): Point => [s * width * .927, belt - .011, z])])
    shell.line(paint, .052, [edge[0], edge[1]], 1)
    shell.line(paint, .069, [edge[2], edge[3]], 1)
    if (!pickup) details.line(black, .042, [[s * width * .928, belt, .291], [s * width * .776, roof, .326]], 1)
    details.box(black, .19, .116, .157, s * (width + .047), belt + .106, -.794)
    details.box(rim, .047, .049, .196, s * width, belt - .132, .135)
    details.box(headlights, .363, .119, .064, s * width * .689, belt - .266, -length)
    details.box(tails, .354, .172, .06, s * width * .703, belt - .206, length)
    for (const z of [-length + .761, length - .739]) {
      const radius = pickup ? .398 : utility ? .36 : .325
      details.add(new T.CylinderGeometry(radius, radius, .281, 12).rotateZ(Math.PI / 2),
        black, s * (width - .117), radius, z)
      details.add(new T.CylinderGeometry(radius * .624, radius * .624, .024, 10).rotateZ(Math.PI / 2),
        rim, s * (width + .026), radius, z)
    }
  }
  return [shell.build().children[0] as T.Mesh, details.fabric(trim).children[0] as T.Mesh]
}

const cellId = (x: number, z: number) => (x + 256) * 512 + z
const capacity = 168

/**
 * Moving cars follow OSM lanes until a collision takes them off course.
 * Struck cars coast to a stop, then ease back onto the network when clear.
 */
export function createTraffic(scene: T.Scene, world: World, roads: number[][][], names: string[], radii: number[] = []) {
  let seed = 38137
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  const lanes = network(roads, names, radii)
  function onward(lane: Lane) {
    if (lane.exits.length === 1) return lane.exits[0]
    if (random() < .24) return lane.exits[Math.floor(random() * lane.exits.length)]
    let best = -Infinity, choice = lane.exits[0]
    for (const b of lane.exits) {
      const score = lane.dx * b.dx + lane.dz * b.dz + (lane.name === b.name ? .436 : 0)
      if (score > best) {
        best = score
        choice = b
      }
    }
    return choice
  }

  const cars: Vehicle[] = []
  for (const lane of lanes) {
    for (const parked of [false, true]) {
      if (lane.length < 15 || (parked && (!lane.curb || lane.length < 44))) continue
      const padding = parked ? 17 : 7
      const spacing = parked ? 92 : 194
      for (let progress = padding + random() * spacing; progress < lane.length - padding;
        progress += spacing * (.456 + random() * .968)) {
        const cruise = parked ? 0 : .817 + random() * .254
        const roll = random()
        const car: Vehicle = {
          lane, previous: lane, next: onward(lane), progress, cruise, speed: lane.speed * cruise,
          x: 0, z: 0, dx: 0, dz: 0, nextInCell: -1, style: roll < .49 ? 0 : roll < .831 ? 1 : 2,
          color: palette[Math.floor(random() * palette.length)],
        }
        locate(car)
        if (Math.hypot(car.x, car.z - 167) > 64) cars.push(car)
      }
    }
  }

  const group = new T.Group()
  group.name = 'Ambient road traffic'
  scene.add(group)
  function batch(mesh: T.Mesh, size: number) {
    const instances = new T.InstancedMesh(mesh.geometry, mesh.material, size)
    instances.castShadow = instances.receiveShadow = true
    instances.frustumCulled = false
    instances.instanceMatrix.setUsage(T.DynamicDrawUsage)
    instances.count = 0
    group.add(instances)
    return instances
  }
  const styles = [0, 1, 2].map(style => bodywork(style).map(mesh => batch(mesh, capacity)))
  const shadow = batch(contactShadow(2.85, 5.91, 5, .68), capacity * styles.length)
  shadow.castShadow = shadow.receiveShadow = false
  const transform = new T.Object3D()
  const bins = new Map<number, number>()
  const cellSize = 36
  const height = world.heightAt

  function display(car: Vehicle) {
    const { x, z, dx, dz } = car
    const [shell, trim] = styles[car.style]
    if (shell.count >= capacity) return
    const front = height(x + 1.38 * dx, z + 1.38 * dz)
    const rear = height(x - 1.38 * dx, z - 1.38 * dz)
    const right = height(x - .87 * dz, z + .87 * dx)
    const left = height(x + .87 * dz, z - .87 * dx)
    transform.position.set(x, (front + rear + left + right) * .25 + .025, z)
    transform.rotation.set(Math.atan2(front - rear, 2.76), Math.atan2(-dx, -dz), Math.atan2(right - left, 1.74), 'YXZ')
    transform.updateMatrix()
    shell.setColorAt(shell.count, car.color)
    shell.setMatrixAt(shell.count++, transform.matrix)
    trim.setMatrixAt(trim.count++, transform.matrix)
    transform.position.y += .028
    transform.updateMatrix()
    shadow.setMatrixAt(shadow.count++, transform.matrix)
  }

  function advance(car: Vehicle, dt: number, state: State, protectView: boolean) {
    const { x, z, dx, dz, lane, next } = car
    const remaining = lane.length - car.progress
    const corner = clamp(1 - dx * next.dx - dz * next.dz, 0, 1)
    let target = lane.speed * car.cruise * (1 - .66 * corner * (1 - smoothstep(remaining, 4, 26)))
    // A clear line of sight to the Capitol when waiting at the roundabout.
    if (protectView) target *= smoothstep(Math.hypot(x, z - 167), 54, 75)
    for (const p of [state.carPosition, state.position]) {
      const ahead = (p.x - x) * dx + (p.z - z) * dz
      const side = Math.abs((p.x - x) * dz - (p.z - z) * dx)
      if (ahead > 0 && side < 2.96) target = Math.min(target, Math.max(0, (ahead - 9.5) * .71))
    }

    const ix = Math.floor(x / cellSize), iz = Math.floor(z / cellSize)
    for (let i = ix - 1; i <= ix + 1; i++) for (let j = iz - 1; j <= iz + 1; j++) {
      let k = bins.get(cellId(i, j)) ?? -1
      while (k >= 0) {
        const other = cars[k]
        k = other.nextInCell
        const rx = other.x - x, rz = other.z - z
        const gap = rx * dx + rz * dz
        if (gap <= 0 || gap > 34) continue
        const parallel = dx * other.dx + dz * other.dz
        const lateral = rx * dz - rz * dx
        if (parallel > .5 && Math.abs(lateral) < 2) {
          target = Math.min(target, Math.max(0, (gap - 6.42) * .78))
        } else if (Math.abs(parallel) < .5 && gap > 4.5) {
          // At crossings yield to vehicles already in the junction or
          // arriving from the right at approximately the same time.
          const crossing = -rx * other.dx - rz * other.dz
          if (crossing > -3 && crossing < gap + (lateral < 0 ? 6 : -6)) {
            target = Math.min(target, Math.max(0, (gap - 7) * .64))
          }
        }
      }
    }
    car.speed = clamp(target, car.speed - 8.9 * dt, car.speed + 3.26 * dt)
    car.progress += dt * car.speed
    while (car.progress >= car.lane.length) {
      car.progress -= car.lane.length
      car.previous = car.lane
      car.lane = car.next
      car.next = onward(car.lane)
    }
    locate(car)
  }

  // A displaced car moves independently of its lane. Keep parked cars at
  // their new positions. Moving cars steer back only after the player clears.
  function coast(car:Vehicle,dt:number,state:State) {
    const motion=car.drift!
    if(motion.resting)return
    motion.wait-=dt
    const angle=Math.atan2(car.dx,-car.dz)+motion.spin*dt
    car.dx=Math.sin(angle);car.dz=-Math.cos(angle)
    car.x+=motion.vx*dt;car.z+=motion.vz*dt
    const friction=Math.exp(-1.72*dt)
    motion.vx*=friction;motion.vz*=friction;motion.spin*=friction
    if(motion.wait>0)return
    if(!car.cruise){motion.resting=true;return}
    if(Math.hypot(car.x-state.carPosition.x,car.z-state.carPosition.z)<11)return
    const {x,z,dx,dz}=car
    locate(car)
    const f=1-Math.exp(-1.35*dt)
    const turn=Math.atan2(dx*car.dz-dz*car.dx,dx*car.dx+dz*car.dz)
    if(Math.hypot(x-car.x,z-car.z)<.06&&Math.abs(turn)<.025){
      car.drift=undefined
      return
    }
    car.x=x+f*(car.x-x);car.z=z+f*(car.z-z)
    car.dx=Math.sin(angle+turn*f);car.dz=-Math.cos(angle+turn*f)
  }

  function collide(car:Vehicle,state:State) {
    const walking=state.mode==='walk'
    const p=walking?state.walkerPosition:state.carPosition
    const v=walking?state.walkerVelocity:state.carVelocity
    if(Math.abs(p.x-car.x)>5.7||Math.abs(p.z-car.z)>5.7||p.y-height(car.x,car.z)>1.85)return
    const fx=Math.sin(state.yaw),fz=-Math.cos(state.yaw)
    const hit=contact(
      {x:p.x,z:p.z,fx,fz,halfWidth:walking?.27:.999,halfLength:walking?.27:2.32},
      {x:car.x,z:car.z,fx:car.dx,fz:car.dz,halfWidth:car.style===2?1:.938,halfLength:[2.22,2.31,2.57][car.style]}
    )
    if(!hit)return
    const {nx,nz,depth}=hit
    if(walking){
      p.x+=nx*depth;p.z+=nz*depth
      const inward=Math.min(0,v.x*nx+v.z*nz)
      v.x-=inward*nx;v.z-=inward*nz
      car.speed=0
      return
    }
    const vx=car.drift?.vx??car.speed*car.dx,vz=car.drift?.vz??car.speed*car.dz
    const ratio=car.cruise?(car.style===2?.61:.85):.31
    const change=impulse(hit,v.x-vx,v.z-vz,ratio)
    const shift=(depth+.005)/(1+ratio)
    p.x+=nx*shift;p.z+=nz*shift
    car.x-=nx*shift*ratio;car.z-=nz*shift*ratio
    v.x+=change.x;v.z+=change.z
    const lever=(car.x-p.x)*nz-(car.z-p.z)*nx
    const turn=clamp(lever*change.closing*.038,-3.1,3.1)
    car.drift={
      vx:vx-change.x*ratio,vz:vz-change.z*ratio,
      spin:turn*.8,wait:2.8,resting:false
    }
    car.speed=0
    return {strength:change.closing,spin:turn}
  }

  function update(dt: number, state: State) {
    let strength=0,spin=0,contacted=false
    if (!group.visible) return
    const camera = state.position
    const protectView = state.mode === 'drive' && state.speed < .5 &&
      Math.abs(camera.x) < 12 && camera.z > 145 && camera.z < 204
    bins.clear()
    for (let i = 0; i < cars.length; i++) {
      const car = cars[i]
      if (car.cruise === 0) continue
      const id = cellId(Math.floor(car.x / cellSize), Math.floor(car.z / cellSize))
      car.nextInCell = bins.get(id) ?? -1
      bins.set(id, i)
    }
    for (const child of group.children) (child as T.InstancedMesh).count = 0
    for (const car of cars) {
      if(car.drift)coast(car,dt,state)
      else if (car.cruise) advance(car, clamp(dt, 0, .1), state, protectView)
      const distance = (car.x - camera.x) ** 2 + (car.z - camera.z) ** 2
      if (distance > 487 ** 2) continue
      if (protectView && (car.x ** 2 + (car.z - 167) ** 2 < 52 ** 2)) continue
      if(state.mode!=='drone'){
        const impact=collide(car,state)
        if(impact){
          contacted=true
          if(impact.strength>strength){strength=impact.strength;spin=impact.spin}
        }
      }
      display(car)
    }
    for (const child of group.children) {
      const batch = child as T.InstancedMesh
      batch.instanceMatrix.needsUpdate = true
      if (batch.instanceColor) batch.instanceColor.needsUpdate = true
    }
    if(contacted)return {strength,spin}
  }
  return { group, update }
}
