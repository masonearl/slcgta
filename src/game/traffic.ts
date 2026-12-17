import * as T from 'three'
import { signalSpeed, startingProgress, type SignalLane, type Signals } from '../city/streetscape/signals'
import type {collisionGrid} from './collision'
import {contact,impulse,type Hull} from './impact'
import type { createGame, World } from '../game'
import { contactShadow } from './geometry'
import { bodywork, trafficAxle, trafficSizes } from './bodywork'
import { patrol } from './patrol'
import { policeTrim } from './policeTrim'
import type { Model } from './garage'
import { incidentDirector } from './incidents'

type State = ReturnType<typeof createGame>['state']
export type Lane = {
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
  lights?: SignalLane['lights']
}
export type Vehicle = {
  patrol?: number
  claimed?: Model
  drawn?: boolean
  previous: Lane
  lane: Lane
  next: Lane
  progress: number
  travel: number
  speed: number
  cruise: number
  x: number
  z: number
  dx: number
  dz: number
  nextInCell: number
  brakingForLight?: boolean
  blocked?: number
  alerted?: boolean
  drift?: {vx:number; vz:number; spin:number; wait:number; resting:boolean; returning?:boolean}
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
function network(roads: number[][][], names: string[], radii: number[], signals?: Signals) {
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
          lights: signals?.lights(i, j, direction),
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

const cellId = (x: number, z: number) => (x + 256) * 512 + z
const capacity = 168

/**
 * Moving cars follow OSM lanes until a collision takes them off course.
 * Struck cars coast to a stop, then ease back onto the network when clear.
 */
export function createTraffic(scene: T.Scene, world: World, roads: number[][][], names: string[], radii: number[] = [],
  signals?: Signals, parking: {x:number,z:number,yaw:number}[] = []) {
  let seed = 38137
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  const lanes = network(roads, names, radii, signals)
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
          lane, previous: lane, next: onward(lane), progress, travel: progress, cruise, speed: lane.speed * cruise,
          x: 0, z: 0, dx: 0, dz: 0, nextInCell: -1, style: roll < .49 ? 0 : roll < .831 ? 1 : 2,
          color: palette[Math.floor(random() * palette.length)],
        }
        locate(car)
        if (Math.hypot(car.x, car.z - 167) > 64) cars.push(car)
      }
    }
  }

  // Off-street stalls have a fixed pose and no connection to moving lanes.
  // Keep them in the traffic pool so their bodywork and collision agree.
  for(const [i,{x,z,yaw}] of parking.entries()){
    const dx=Math.sin(yaw),dz=-Math.cos(yaw)
    const lane:Lane={x,z,dx,dz,name:'',from:'',to:'',length:0,speed:0,offset:0,curb:0,exits:[]}
    cars.push({lane,previous:lane,next:lane,progress:0,travel:0,cruise:0,speed:0,
      x,z,dx,dz,nextInCell:-1,style:i%3,color:palette[(7*i+1)%palette.length]})
  }

  const group = new T.Group()
  group.name = 'Ambient road traffic'
  scene.add(group)
  const batches: T.InstancedMesh[] = []
  const incidents = incidentDirector(group, world.heightAt)
  function batch(mesh: T.Mesh, size: number) {
    const instances = new T.InstancedMesh(mesh.geometry, mesh.material, size)
    instances.castShadow = instances.receiveShadow = true
    instances.frustumCulled = false
    instances.instanceMatrix.setUsage(T.DynamicDrawUsage)
    instances.count = 0
    batches.push(instances)
    group.add(instances)
    return instances
  }
  const styles = [0, 1, 2].map(style => bodywork(style,false).map(mesh => batch(mesh, capacity)))
  // Two axle instances per car share one extra draw across the city.
  const wheels=batch(trafficAxle(),capacity*styles.length*2)
  wheels.name='Rolling traffic axles'
  const axleTransform=new T.Matrix4()
  const axleScale=new T.Vector3()
  const shadow = batch(contactShadow(2.85, 5.91, 5, .68), capacity * styles.length)
  shadow.castShadow = shadow.receiveShadow = false
  const transform = new T.Object3D()
  const bins = new Map<number, number>()
  const cellSize = 36
  const height = world.heightAt
  let trains:Hull[]=[]
  let pedestrians:T.Group|undefined

  const patrolTrim:ReturnType<typeof policeTrim>[]=[]
  const patrolPaint=new T.Color(0x152339)
  const police=patrol(lanes,cars,(lane,progress,index)=>{
    const unit:Vehicle={lane,previous:lane,next:onward(lane),progress,travel:0,cruise:1.18,
      speed:lane.speed,x:0,z:0,dx:lane.dx,dz:lane.dz,nextInCell:-1,style:0,color:patrolPaint,patrol:index}
    locate(unit)
    return unit
  })

  function nearby(game:ReturnType<typeof createGame>){
    const s=game.state
    if(!group.visible||s.mode!=='walk'||s.interior||s.airborne)return
    const p=s.walkerPosition
    let best=s.nearCar?p.distanceToSquared(s.carPosition):3.45**2
    let choice:Vehicle|undefined
    for(const car of visible){
      const dx=p.x-car.x,dz=p.z-car.z,d=dx*dx+dz*dz
      if(d>=best||d>3.45**2||!car.drawn||car.patrol!==undefined||incidents.occupied(car))continue
      const speed=car.drift?Math.hypot(car.drift.vx,car.drift.vz):car.speed
      if(speed>1.9||Math.abs(p.y-height(car.x,car.z))>1.1||!game.clearSight(car.x,car.z))continue
      best=d
      choice=car
    }
    return choice
  }
  // The former vehicle remains parked and can be reclaimed without a new
  // report. A swap neither duplicates traffic nor changes the saved garage.
  function board(game:ReturnType<typeof createGame>){
    const car=nearby(game)
    if(!car)return false
    const s=game.state
    const {x,z}=s.carPosition, yaw=-game.carRoot.rotation.y
    const old={x,z,dx:Math.sin(yaw),dz:-Math.cos(yaw),color:new T.Color(s.color),claimed:s.model,
      style:s.model==='pickup'?2:s.model==='trail'?1:0}
    const model=car.claimed??(['electric','trail','pickup'] as const)[car.style]
    const stolen=!car.claimed
    if(!game.boardStreetCar(car.x,car.z,Math.atan2(car.dx,-car.dz),model,car.color.getHex()))return false
    if(stolen)police.report(car,game.clearSight)
    Object.assign(car,old,{speed:0,cruise:0,travel:0,progress:0,blocked:0,alerted:false,
      brakingForLight:false,drift:{vx:0,vz:0,spin:0,wait:0,resting:true}})
    return true
  }

  function display(car: Vehicle) {
    car.drawn=false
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
    car.drawn=true
    if(car.patrol!==undefined){
      const slot=car.patrol
      if(!patrolTrim[slot]){
        patrolTrim[slot]=policeTrim()
        group.add(patrolTrim[slot].group)
      }
      const detail=patrolTrim[slot]
      detail.group.visible=true
      detail.group.position.copy(transform.position)
      detail.group.quaternion.copy(transform.quaternion)
      detail.update((police.area?.elapsed??0)+slot*.31)
    }
    shell.setColorAt(shell.count, car.color)
    shell.setMatrixAt(shell.count++, transform.matrix)
    trim.setMatrixAt(trim.count++, transform.matrix)
    const {r,w,wheelbase}=trafficSizes[car.style]
    axleScale.set(w*.993,r,r)
    for(const z of [-wheelbase,wheelbase]){
      axleTransform.makeRotationX(-car.travel/r).scale(axleScale).setPosition(0,r,z)
      wheels.setMatrixAt(wheels.count++,axleTransform.premultiply(transform.matrix))
    }
    transform.position.y += .028
    transform.updateMatrix()
    shadow.setMatrixAt(shadow.count++, transform.matrix)
  }

  function advance(car: Vehicle, dt: number, state: State, protectView: boolean) {
    const { x, z, dx, dz, lane, next } = car
    const remaining = lane.length - car.progress
    const corner = clamp(1 - dx * next.dx - dz * next.dz, 0, 1)
    let target = lane.speed * car.cruise * (1 - .66 * corner * (1 - smoothstep(remaining, 4, 26)))
    let playerGap = Infinity, queueGap = Infinity
    for(const tram of trains){
      const ahead=(tram.x-x)*dx+(tram.z-z)*dz
      if(ahead<0||ahead>45)continue
      const side=Math.abs((tram.x-x)*dz-(tram.z-z)*dx)
      const across=Math.abs(tram.fx*dz-tram.fz*dx)
      if(side<2.43+across*4.45){
        queueGap=Math.min(queueGap,ahead)
        target=Math.min(target,Math.max(0,(ahead-9)*.95))
      }
    }
    // Yield to people in this lane, including anyone knocked off a
    // sidewalk. Do not stop Main Street for walkers on the upper deck.
    if(pedestrians?.visible&&(state.position.x-x)**2+(state.position.z-z)**2<145**2){
      for(const person of pedestrians.children){
        if(!person.visible)continue
        const p=person.position,rx=p.x-x,rz=p.z-z
        const ahead=rx*dx+rz*dz
        if(ahead<=0||ahead>27||Math.abs(rx*dz-rz*dx)>1.62)continue
        if(Math.abs(p.y-height(p.x,p.z))>1.65)continue
        queueGap=Math.min(queueGap,ahead)
        target=Math.min(target,Math.max(0,(ahead-5.5)*.94))
      }
    }
    // A clear line of sight to the Capitol when waiting at the roundabout.
    if (protectView) target *= smoothstep(Math.hypot(x, z - 167), 54, 75)
    for (const p of state.mode === 'walk' ? [state.carPosition, state.walkerPosition] : [state.carPosition]) {
      const ahead = (p.x - x) * dx + (p.z - z) * dz
      const side = Math.abs((p.x - x) * dz - (p.z - z) * dx)
      if (ahead > 0 && side < 2.96) {
        target = Math.min(target, Math.max(0, (ahead - 9.5) * .71))
        if (side < 2.33 && ahead < 11.4 && state.mode !== 'drone') playerGap = Math.min(playerGap, ahead)
      }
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
        if (other.drift) {
          // A wreck can be sideways across a lane, or facing oncoming traffic.
          // Reserve its projected width even if it was originally curbside.
          const across = Math.abs(dx * other.dz - dz * other.dx)
          if (Math.abs(lateral) < 2.07 + across * 1.79) {
            queueGap = Math.min(queueGap, gap)
            target = Math.min(target, Math.max(0, (gap - 7.18) * .79))
          }
        } else if (parallel > .5 && Math.abs(lateral) < 2) {
          queueGap = Math.min(queueGap, gap)
          target = Math.min(target, Math.max(0, (gap - 6.42) * .78))
        } else if (Math.abs(parallel) < .5 && gap > 4.5 && !other.brakingForLight) {
          // At crossings yield to vehicles already in the junction or
          // arriving from the right at approximately the same time.
          const crossing = -rx * other.dx - rz * other.dz
          if (crossing > -3 && crossing < gap + (lateral < 0 ? 6 : -6)) {
            queueGap = Math.min(queueGap, gap)
            target = Math.min(target, Math.max(0, (gap - 7) * .64))
          }
        }
      }
    }
    const limit = signals ? signalSpeed(lane, next, car.progress, car.speed, dt) : Infinity
    car.brakingForLight = limit < lane.speed * car.cruise
    if (incidents.active()) target = incidents.safePace(car, target)
    // Normal braking handles the approach. Also bound this step so a newly
    // revealed stationary vehicle cannot be crossed on a slow frame.
    const queueLimit = queueGap < 6 && dt > 0 ? Math.max(0, (queueGap - 5.22) / dt) : Infinity
    car.speed = Math.min(limit, queueLimit, clamp(target, car.speed - 8.9 * dt, car.speed + 3.26 * dt))
    if (car.blocked || playerGap < Infinity) {
      incidents.blocked(car, dt, playerGap < queueGap && !car.brakingForLight && !protectView)
    }
    car.travel += dt * car.speed
    car.progress += dt * car.speed
    while (car.progress >= car.lane.length) {
      car.progress -= car.lane.length
      car.previous = car.lane
      car.lane = car.next
      car.next = (car.patrol!==undefined?police.turn(car.lane):undefined)??onward(car.lane)
    }
    locate(car)
  }

  // A displaced car moves independently of its lane. Keep parked cars at
  // their new positions. Moving cars steer back only after the player clears.
  let pushOut:ReturnType<typeof collisionGrid>['pushOut'] | undefined
  const trial=new T.Vector3(), velocity=new T.Vector3()
  function confine(car:Vehicle) {
    if(!pushOut || !car.drift)return
    const m=car.drift
    trial.set(car.x,height(car.x,car.z),car.z)
    velocity.set(m.vx,0,m.vz)
    const offset=car.style===2?1.57:1.33
    for(const side of [-offset,0,offset]){
      if(pushOut(trial,velocity,.943,car.dx*side,car.dz*side,.08)>1)m.spin*=.5
    }
    car.x=trial.x;car.z=trial.z
    m.vx=velocity.x;m.vz=velocity.z
  }
  function hull(car:Vehicle) {
    return {x:car.x,z:car.z,fx:car.dx,fz:car.dz,halfWidth:car.style===2?1:.938,halfLength:[2.22,2.31,2.57][car.style]}
  }
  // A displaced car can push another vehicle into a further collision.
  // Work only in the small neighbourhood of the active impact.
  function chain(a:Vehicle,b:Vehicle) {
    const m=a.drift!
    if(Math.abs(a.x-b.x)>5.7||Math.abs(a.z-b.z)>5.7)return
    const hit=contact(hull(a),hull(b))
    if(!hit)return
    const vx=b.drift?.vx??b.speed*b.dx,vz=b.drift?.vz??b.speed*b.dz
    const mass=(v:Vehicle)=>v.style===2?2270:v.style===1?1920:1610
    const ratio=mass(a)/mass(b)
    const dv=impulse(hit,m.vx-vx,m.vz-vz,ratio)
    const shift=(hit.depth+.003)/(1+ratio)
    a.x+=hit.nx*shift;a.z+=hit.nz*shift
    b.x-=hit.nx*shift*ratio;b.z-=hit.nz*shift*ratio
    m.vx+=dv.x;m.vz+=dv.z
    const offset=(b.x-a.x)*hit.nz-(b.z-a.z)*hit.nx
    const turn=clamp(offset*dv.closing*.032,-2.6,2.6)
    m.spin+=turn
    b.drift={vx:vx-dv.x*ratio,vz:vz-dv.z*ratio,spin:(b.drift?.spin??0)+turn*ratio,wait:2.8,resting:false}
    b.speed=0
    incidents.bump(b,dv.closing)
    confine(a);confine(b)
  }

  function coast(car:Vehicle,dt:number,state:State) {
    const motion=car.drift!
    if(motion.resting)return
    motion.wait-=dt
    const angle=Math.atan2(car.dx,-car.dz)+motion.spin*dt
    car.dx=Math.sin(angle);car.dz=-Math.cos(angle)
    car.travel+=(motion.vx*car.dx+motion.vz*car.dz)*dt
    car.x+=motion.vx*dt;car.z+=motion.vz*dt
    // Braked wheels dissipate momentum faster on a parked vehicle.
    const speed=Math.hypot(motion.vx,motion.vz)
    const friction=Math.max(0,1-(car.cruise?5.8:8.5)*dt/Math.max(.01,speed))
    motion.vx*=friction;motion.vz*=friction;motion.spin*=Math.exp(-2.45*dt)
    if(speed>.15)return
    motion.vx=motion.vz=0
    if(motion.wait>0||incidents.occupied(car))return
    if(!car.cruise){motion.resting=true;return}
    if(Math.hypot(car.x-state.carPosition.x,car.z-state.carPosition.z)<6.4)return
    if(state.mode==='walk'&&Math.hypot(car.x-state.walkerPosition.x,car.z-state.walkerPosition.z)<3.5)return
    const {x,z,dx,dz}=car
    if(!motion.returning){
      // Rejoin at the nearest point on this segment. Pulling a car all the
      // way back to the original collision point makes a long crash rewind.
      const lane=car.lane
      car.progress=clamp((x-lane.x)*lane.dx+(z-lane.z)*lane.dz,0,lane.length-.001)
      motion.returning=true
    }
    locate(car)
    const distance=Math.hypot(x-car.x,z-car.z)
    const f=Math.min(1-Math.exp(-1.35*dt),2.78*dt/Math.max(.001,distance))
    const turn=Math.atan2(dx*car.dz-dz*car.dx,dx*car.dx+dz*car.dz)
    if(distance<.06&&Math.abs(turn)<.025){
      car.drift=undefined
      return
    }
    car.x=x+f*(car.x-x);car.z=z+f*(car.z-z)
    const heading=angle+clamp(turn*(1-Math.exp(-1.83*dt)),-1.36*dt,1.36*dt)
    car.dx=Math.sin(heading);car.dz=-Math.cos(heading)
  }

  function collide(car:Vehicle,state:State) {
    const walking=state.mode==='walk'
    const p=walking?state.walkerPosition:state.carPosition
    const v=walking?state.walkerVelocity:state.carVelocity
    if(Math.abs(p.x-car.x)>5.7||Math.abs(p.z-car.z)>5.7||p.y-height(car.x,car.z)>1.85)return
    const fx=Math.sin(state.yaw),fz=-Math.cos(state.yaw)
    const hit=contact(
      {x:p.x,z:p.z,fx,fz,halfWidth:walking?.27:state.halfWidth??.999,halfLength:walking?.27:state.halfLength??2.32},
      hull(car)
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
    const ratio=1550/(car.style===2?2270:car.style===1?1920:1610)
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
    incidents.bump(car,change.closing)
    return {strength:change.closing,spin:turn,nx,nz}
  }

  let firstFrame = true, opening = true
  const visible:Vehicle[]=[]
  let distantTime=0
  function update(dt: number, state: State, render=true) {
    let strength=0,spin=0,nx=0,nz=0,contacted=false
    if (!group.visible) return
    police.update(dt,state)
    const camera = state.position
    distantTime+=dt
    const distantStep=firstFrame||distantTime>=.095?distantTime:0
    if(distantStep)distantTime=0
    if(state.mode!=='drive'||state.speed>.5||Math.abs(camera.x)>12||camera.z>204)opening=false
    const protectView = opening &&
      Math.abs(camera.x) < 12 && camera.z > 145 && camera.z < 204
    bins.clear()
    for (let i = 0; i < cars.length; i++) {
      const car = cars[i]
      if (firstFrame) {
        if (car.cruise && car.lane.lights) {
          car.progress = startingProgress(car.lane, car.progress)
          locate(car)
        }
        // Street links can start in any lane, including beside a queued
        // vehicle. Leave room for both bumpers and one braking distance.
        // Do this once after signal placement, even when starting on foot.
        const p = state.carPosition
        const clearance = 6 + car.speed ** 2 / (2 * 8.9)
        if ((car.x - p.x) ** 2 + (car.z - p.z) ** 2 < clearance ** 2) {
          cars.splice(i--, 1)
          continue
        }
      }
      if (car.cruise === 0 && !car.drift) continue
      if(!distantStep&&!firstFrame&&(car.x-camera.x)**2+(car.z-camera.z)**2>600**2)continue
      const id = cellId(Math.floor(car.x / cellSize), Math.floor(car.z / cellSize))
      car.nextInCell = bins.get(id) ?? -1
      bins.set(id, i)
    }
    firstFrame = false
    for (const batch of batches) batch.count = 0
    visible.length=0
    for (const car of cars) {
      const distance = (car.x - camera.x) ** 2 + (car.z - camera.z) ** 2
      if(distance>545**2&&!car.drift){
        if(distantStep&&car.cruise)advance(car,Math.min(distantStep,.14),state,false)
        continue
      }
      if(car.drift){
        if(!car.drift.resting){coast(car,dt,state);confine(car)}
      }
      else if (car.cruise) advance(car, clamp(dt, 0, .1), state, protectView)
      if (distance > 395 ** 2) continue
      if (protectView && !car.drift && (car.x ** 2 + (car.z - 167) ** 2 < 52 ** 2)) continue
      if(state.mode!=='drone'){
        const impact=collide(car,state)
        if(impact){
          contacted=true
          if(impact.strength>strength){strength=impact.strength;spin=impact.spin;nx=impact.nx;nz=impact.nz}
        }
      }
      visible.push(car)
    }
    for(let i=0;i<visible.length;i++) {
      const a=visible[i]
      if(!a.drift||a.drift.resting)continue
      confine(a)
      for(let j=0;j<visible.length;j++){
        const b=visible[j]
        if(a===b||j<i&&b.drift&&!b.drift.resting)continue
        chain(a,b)
      }
    }
    incidents.update(dt,state,visible,trains,pushOut,render)
    if(!render)return contacted?{strength,spin,nx,nz}:undefined
    for(const detail of patrolTrim)if(detail)detail.group.visible=false
    for(const car of visible)display(car)
    for (const batch of batches) {
      batch.instanceMatrix.needsUpdate = true
      if (batch.instanceColor) batch.instanceColor.needsUpdate = true
    }
    if(contacted)return {strength,spin,nx,nz}
  }
  return { group, update, board,
    vehicleAction(game:ReturnType<typeof createGame>){
      const car=nearby(game)
      return car?(car.claimed?'Reclaim car':'Steal car'):undefined
    },
    get search(){return police.area},
    onIncident:incidents.onIncident, setDriver:incidents.setDriver,
    setPedestrians(group:T.Group){pedestrians=group},
    setTrains(hulls:Hull[]){trains=hulls}, setBarrierSolver(solver:typeof pushOut){pushOut=solver} }
}
