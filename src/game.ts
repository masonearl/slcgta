import * as T from 'three'
import type {Product} from './game/inventory'
import { driftArc, drivetrain, gravity, tireSlip, steeringRate, steeringLock, cornerThrottle } from './game/dynamics'
import { crumple } from './game/damage'
import { createAvatar } from './game/avatar'
import { models, type Model } from './game/garage'
import { createCar, paintColor } from './game/car'
import { collisionGrid, type Obstacle, type Strike } from './game/collision'

export interface GameInput {
  /** Signed movement axes. Forward and right are positive. */
  forward?: number
  right?: number
  up?: number
  sprint?: boolean
  brake?: boolean
  jump?: boolean
  /** Pointer and wheel deltas in CSS pixels since the previous frame. */
  lookX?: number
  lookY?: number
  zoom?: number
}

export interface World {
  heightAt: (x: number, z: number) => number
  walkHeightAt?: (x: number, z: number, previousY: number) => number
  carry?:(x:number,z:number,y:number)=>number
  strike?: Strike
  obstacles: Obstacle[]
  bounds?: Obstacle
}

export type Interior = {
  name:string
  scene:T.Scene
  floor:World['heightAt']
  obstacles:Obstacle[]
  bounds:Obstacle
  start:Spawn
  update?:(dt:number,x:number,z:number)=>void
  products?:Product[]
  dispose?:()=>void
}
export type Spawn = { x: number; z: number; yaw: number; cameraYaw?: number; cameraTilt?: number; onFoot?: { x: number; z: number; yaw: number; upper?:boolean } }
export type Mode = 'drive' | 'walk' | 'drone'

const { clamp, damp, lerp, smoothstep } = T.MathUtils
const angleDelta = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
const dampAngle = (a: number, b: number, speed: number, dt: number) => a + damp(0, angleDelta(a, b), speed, dt)


/**
 * World units are meters and seconds. Compass bearings are radians clockwise
 * from north (-Z). A Three.js object's Y rotation therefore uses -bearing.
 */
export function createGame(scene: T.Scene, camera: T.PerspectiveCamera, world: World, spawn: Spawn, onCharacter?:(model:T.Group,clips:T.AnimationClip[])=>void) {
  let ground = world.heightAt
  let footGround = world.walkHeightAt ?? ground
  const bounds = world.bounds ?? { minX: -2120, maxX: 5200, minZ: -1620, maxZ: 4200 }
  const surface = collisionGrid(world.obstacles, bounds)
  let {pushOut,cameraDistance}=surface
  let exitPoint:(Spawn & {y:number})|undefined
  const car = createCar(), avatar = createAvatar(car.body, onCharacter)
  const damage = crumple(car.body)
  scene.add(car.root, avatar.root)
  const vehicle = car.root.position, walker = avatar.root.position, drone = new T.Vector3()
  const driveVelocity = new T.Vector3(), walkVelocity = new T.Vector3(), flyVelocity = new T.Vector3()
  const state = {
    mode: 'drive' as Mode,
    interior:undefined as Interior|undefined,
    position: new T.Vector3(),
    yaw: 0,
    speed: 0,
    reverse: false,
    nearCar: false,
    carPosition: vehicle,
    carVelocity: driveVelocity,
    walkerPosition: walker,
    walkerVelocity: walkVelocity,
    cameraYaw: 0,
    lights: false,
    color: paintColor,
    model: 'sport' as Model,
    get halfWidth(){return car.spec.width},
    get halfLength(){return car.spec.length},
    steering: 0,
    sliding: false, drifting: false,
    airborne: false, clearance: 0, verticalSpeed: 0,
    landings: 0, jumpDistance: 0,
    impact: 0, impactX: 0, impactZ: 0,
  }
  let driveYaw = 0, footYaw = 0, spin = 0
  let walkBasis = 0, walking = false, stickHeading = 0, steady = 0
  let viewYaw = 0, orbit = 0, tilt = 0, zoom = 1
  let hero = 1, steer = 0, jumpHeld = false, manualLook = 0
  let airTime = 0, flight = 0, compression = 0, suspensionSpeed = 0
  let home = spawn
  let returnMode: 'drive' | 'walk' = 'drive'
  let lastView = { viewYaw, orbit, tilt, zoom, hero }

  function syncState() {
    const flying = state.mode === 'drone', driving = state.mode === 'drive'
    state.position.copy(flying ? drone : driving ? vehicle : walker)
    state.yaw = flying ? viewYaw : driving ? driveYaw : footYaw
    state.cameraYaw = viewYaw
    state.speed = flying ? flyVelocity.length() : driving ? driveVelocity.length() : Math.hypot(walkVelocity.x, walkVelocity.z)
    state.reverse = driving && driveVelocity.x * Math.sin(driveYaw) - driveVelocity.z * Math.cos(driveYaw) < -.08
    state.nearCar = state.mode === 'walk' && car.root.parent===avatar.root.parent && walker.distanceToSquared(vehicle) <= 3.85 ** 2
    state.steering = steer
    if (!driving) state.sliding=state.drifting=false
  }

  function settleCar(dt: number, acceleration: number) {
    const sin = Math.sin(driveYaw), cos = Math.cos(driveYaw)
    const front = ground(vehicle.x + sin * car.spec.axle, vehicle.z - cos * car.spec.axle)
    const rear = ground(vehicle.x - sin * car.spec.axle, vehicle.z + cos * car.spec.axle)
    const left = ground(vehicle.x - cos * .83, vehicle.z - sin * .83)
    const right = ground(vehicle.x + cos * .83, vehicle.z + sin * .83)
    const support = Math.max((front + rear + left + right) * .25, ground(vehicle.x, vehicle.z) - .07) + .018
    const pitch = Math.atan2(front - rear, 2*car.spec.axle), roll = Math.atan2(right - left, 1.66)
    const along = driveVelocity.x * sin - driveVelocity.z * cos
    const side = driveVelocity.x * cos + driveVelocity.z * sin
    const speed = driveVelocity.length()
    const tangent = clamp(along * Math.tan(pitch) + side * Math.tan(roll), -speed * .55, speed * .55)
    // The road can push up on the tires, never pull the car down. Carry the
    // previous slope's velocity over a crest and integrate gravity exactly.
    const free = vehicle.y + (state.verticalSpeed - .5 * gravity * dt) * dt
    const detached = free > support && (state.airborne || (dt > 0 && speed > 4))
    state.clearance = detached ? free - support : 0
    vehicle.y = support + state.clearance
    state.verticalSpeed = detached ? state.verticalSpeed - gravity * dt : tangent
    // Small separations are suspension travel over the triangulated ground.
    const airborne = state.clearance > (state.airborne ? 0 : .035)
    if (airborne) {
      airTime += dt
      flight += dt * speed
      const attitude = Math.atan2(state.verticalSpeed * Math.sign(along), Math.max(5, speed))
      car.root.rotation.set(damp(car.root.rotation.x, attitude, 3.4, dt), -driveYaw, car.root.rotation.z, 'YXZ')
    } else {
      if (state.airborne) {
        suspensionSpeed = -Math.min(2.7, airTime * 5)
        if (airTime > .18) {
          state.jumpDistance = flight
          state.landings++
        }
      }
      flight = airTime = 0
      car.root.rotation.set(pitch, -driveYaw, roll, 'YXZ')
    }
    state.airborne = airborne
    if (airborne) state.sliding = false
    car.shadow.visible = !airborne
    suspensionSpeed -= (310 * compression + 20 * suspensionSpeed) * dt
    compression = clamp(compression + suspensionSpeed * dt, -.092, .04)
    car.body.position.y = compression+car.spec.lift
    car.body.rotation.x = damp(car.body.rotation.x, clamp(acceleration * .002, -.041, .024), 9, dt)
    car.body.rotation.z = damp(car.body.rotation.z, clamp(steer * driveVelocity.lengthSq() * .00064, -.041, .041), 8, dt)
  }

  function drive(dt: number, throttle: number, turn: number, handbrake: boolean) {
    const sin = Math.sin(driveYaw), cos = Math.cos(driveYaw)
    let forward = driveVelocity.x * sin - driveVelocity.z * cos
    const lateral = driveVelocity.x * cos + driveVelocity.z * sin
    const speed = Math.abs(forward)
    const lock = steeringLock(speed, handbrake)
    steer = damp(steer, turn * lock, turn ? 12 : 16, dt)
    let acceleration = 0, braking = false, slip = 0
    driveYaw += spin * dt
    state.drifting=false
    if (state.airborne) {
      // Keep horizontal inertia and yaw momentum. Spinning wheels cannot
      // accelerate, brake or redirect the chassis while in free flight.
      driveVelocity.multiplyScalar(Math.exp(-.00027 * speed * dt))
    } else {
      const front = ground(vehicle.x + sin * car.spec.axle, vehicle.z - cos * car.spec.axle)
      const rear = ground(vehicle.x - sin * car.spec.axle, vehicle.z + cos * car.spec.axle)
      const grade = clamp((front - rear) / (2*car.spec.axle), -.55, .55)
      state.drifting=handbrake&&throttle>.15&&Math.abs(turn)>.18&&forward>=-.3
      if(state.drifting){
        const total=driveVelocity.length()
        const prior=total>.35?Math.atan2(lateral,forward)-spin*dt:0
        const arc=driftArc(total,prior,turn,throttle,grade,dt)
        const course=driveYaw+prior+arc.turn
        driveYaw=course-arc.angle
        spin=damp(spin,0,4,dt)
        slip=arc.speed*Math.sin(arc.angle)
        acceleration=arc.acceleration
        driveVelocity.set(Math.sin(course)*arc.speed,0,-Math.cos(course)*arc.speed)
      }else{
        // Tiny residuals after contact must not repeatedly select the
        // service brake when the driver has requested the opposite gear.
        if(throttle*forward<0&&speed<.18)forward=0
        const power = drivetrain(forward, cornerThrottle(forward, throttle, turn), handbrake, grade, dt, car.spec.power)
        acceleration = power.acceleration
        braking = power.braking
        forward = power.next
        driveYaw += steeringRate(steer, forward, acceleration, handbrake,2*car.spec.axle) * dt
        spin = damp(spin, 0, 3.8, dt)
        const fx = Math.sin(driveYaw), fz = -Math.cos(driveYaw)
        const vx = forward * sin + lateral * cos, vz = -forward * cos + lateral * sin
        slip = tireSlip(-vx * fz + vz * fx, acceleration, handbrake || Math.abs(spin) > .31, dt)
        const along = vx * fx + vz * fz
        driveVelocity.set(fx * along - fz * slip, 0, fz * along + fx * slip)
      }
    }
    const fx = Math.sin(driveYaw), fz = -Math.cos(driveYaw)
    vehicle.addScaledVector(driveVelocity, dt)
    // A three-circle approximation of the chassis also protects both bumpers.
    const bumper=car.spec.length-car.spec.width
    for (const offset of [bumper, 0, -bumper]) {
      const vx = driveVelocity.x, vz = driveVelocity.z
      const hit = pushOut(vehicle, driveVelocity, car.spec.width, fx * offset, fz * offset, .12, dt>0&&!state.interior?world.strike:undefined)
      if (hit > 1) {
        if (hit > state.impact) {
          const x = driveVelocity.x - vx, z = driveVelocity.z - vz
          const scale = Math.hypot(x,z) || 1
          state.impact = hit
          state.impactX = x / scale
          state.impactZ = z / scale
        }
        const torque = offset * (fx * (driveVelocity.z - vz) - fz * (driveVelocity.x - vx))
        spin = clamp(spin + torque * .087, -4, 4)
      }
    }
    const actual = driveVelocity.x * fx + driveVelocity.z * fz
    state.sliding = !state.airborne && (Math.abs(slip) > 3.8 || (handbrake && speed > 3.5))
    settleCar(dt, acceleration)
    car.update(actual * dt, steer, handbrake || braking, actual < -.08)
  }

  function moveFeet(dt: number, forward: number, right: number, sprint: boolean, jump: boolean) {
    const sin = Math.sin(walkBasis), cos = Math.cos(walkBasis)
    const speed = sprint ? 6.5 : 1.57
    const startX = walker.x, startZ = walker.z
    const x = forward * sin + right * cos, z = -forward * cos + right * sin
    const floor = footGround(walker.x, walker.z, walker.y)
    const onGround = walker.y <= floor + .036
    if (onGround && jump && !jumpHeld) walkVelocity.y = 3.8
    jumpHeld = jump
    if (x || z) footYaw = dampAngle(footYaw, Math.atan2(x, -z), 16, dt)
    walkVelocity.x = damp(walkVelocity.x, speed * x, onGround ? 15 : 4, dt)
    walkVelocity.z = damp(walkVelocity.z, speed * z, onGround ? 15 : 4, dt)
    walkVelocity.y -= gravity * dt
    const carried=onGround&&!state.interior&&!jump?(world.carry?.(walker.x,walker.z,walker.y)??0)*dt:0
    walker.x+=carried
    walker.addScaledVector(walkVelocity, dt)
    const bumper=car.spec.length-car.spec.width-.07, clearance=car.spec.width+.311
    if(car.root.parent===avatar.root.parent&&Math.abs(vehicle.y-walker.y)<2.4)for (const offset of [-bumper, 0, bumper]) {
      const dx = walker.x - vehicle.x - Math.sin(driveYaw) * offset
      const dz = walker.z - vehicle.z + Math.cos(driveYaw) * offset
      const d = Math.hypot(dx, dz)
      if (d > 0 && d < clearance) {
        walker.x += dx * (clearance - d) / d
        walker.z += dz * (clearance - d) / d
      }
    }
    pushOut(walker, walkVelocity, .303)
    const level = footGround(walker.x, walker.z, walker.y)
    if (walker.y <= level || (onGround && walkVelocity.y <= 0 && walker.y - level < .23)) {
      walker.y = level
      walkVelocity.y = 0
    }
    avatar.root.rotation.y = -footYaw
    // Travel after collision drives the feet, including glancing along walls.
    const distance = Math.hypot(walker.x - startX - carried, walker.z - startZ)
    avatar.update(dt, dt ? Math.min(speed, distance / dt) : 0, walker.y - level)
  }

  function fly(dt: number, forward: number, right: number, up: number, sprint: boolean) {
    const sin = Math.sin(viewYaw), cos = Math.cos(viewYaw)
    const speed = (sprint ? 93 : 23) / Math.max(1, Math.hypot(forward, right, up))
    flyVelocity.x = damp(flyVelocity.x, (forward * sin + right * cos) * speed, 7, dt)
    flyVelocity.z = damp(flyVelocity.z, (-forward * cos + right * sin) * speed, 7, dt)
    flyVelocity.y = damp(flyVelocity.y, up * speed, 7, dt)
    drone.addScaledVector(flyVelocity, dt)
    drone.x = clamp(drone.x, bounds.minX, bounds.maxX)
    drone.z = clamp(drone.z, bounds.minZ, bounds.maxZ)
    drone.y = clamp(drone.y, ground(drone.x, drone.z) + 1, 1050)
  }

  function placeCamera() {
    const driving = state.mode === 'drive', flying = state.mode === 'drone'
    const speed = driveVelocity.length()
    let pitch = tilt
    // A changing focal length made distant ridges shrink under acceleration.
    // Let the chase boom and foreground motion convey speed instead.
    const baseFov = driving ? 58 : flying ? 68 : 63
    const fov = flying ? baseFov * zoom : baseFov
    if (camera.fov !== fov) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    if (flying) {
      camera.position.copy(drone)
    } else {
      // A low parked camera frames the Capitol. Raise the boom as the car starts moving.
      const p = driving ? vehicle : walker
      const portrait = clamp(1.37 / Math.max(.35, camera.aspect), 1, 2.05)
      const base = driving ? lerp(7.25 + speed * .032, 6.42, hero)+car.spec.lift*1.6 : 4.16
      const distance = (base * zoom - 2.22) * portrait + 2.22
      const height = driving ? lerp(2.95, 1.567, hero)+car.spec.lift*1.55 : 1.721
      const anchor = driving ? .814 : 1.174
      const angle = Math.atan2(height - anchor, distance) + tilt
      const dx = -Math.sin(viewYaw), dz = Math.cos(viewYaw)
      const arm = distance * Math.cos(angle) * 1.02
      const horizontal = cameraDistance(p, dx, dz, arm, height)
      const squeeze = 1 - smoothstep(horizontal, driving ? 1 : .28, driving ? 3.65 : .97)
      const cx = p.x + dx * horizontal, cz = p.z + dz * horizontal
      const intended = p.y + anchor + distance * Math.sin(angle)
      const cy = Math.max(ground(cx, cz) + .37, intended)
      const y = lerp(cy, p.y + (driving ? 5.8 : 3.3), squeeze)
      camera.position.set(cx, y, cz)
      if(state.interior){
        const b=state.interior.bounds
        camera.position.x=clamp(cx,b.minX+.75,b.maxX-.75)
        camera.position.y=clamp(y,p.y+(driving?.43:1.37),p.y+3.21)
        camera.position.z=clamp(cz,b.minZ+.75,b.maxZ-.75)
      }
      const focus = driving ? lerp(1.82, 2.159, hero) : 1.13
      // Continue tilting above eye level even after the boom reaches the ground.
      const lookHeight = lerp(intended, y, squeeze)
      pitch = Math.atan2(p.y + focus - lookHeight, Math.max(horizontal, .05))
    }
    camera.rotation.set(pitch, -viewYaw, 0, 'YXZ')
    camera.updateMatrixWorld()
  }

  function update(dt: number, input: GameInput = {}) {
    state.impact = 0
    dt = clamp(dt, 0, .1)
    const dx = input.lookX ?? 0, dy = input.lookY ?? 0
    if (dx || dy) manualLook = 2
    else manualLook = Math.max(0, manualLook - dt)
    const flying = state.mode === 'drone'
    const zoomDelta = Math.exp((input.zoom ?? 0) * .0008)
    zoom = flying ? clamp(zoom * zoomDelta, .34, 1.35) : clamp(zoom * zoomDelta, .72, 1.48)
    const scale = flying ? zoom * .003 : .004
    if (state.mode === 'drive') {
      orbit += dx * scale
      if (manualLook === 0 && driveVelocity.lengthSq() > 2) {
        orbit = dampAngle(orbit, 0, 3.4, dt)
        tilt = damp(tilt, 0, 3.4, dt)
      }
    } else viewYaw += dx * scale
    tilt = clamp(tilt + dy * scale * (flying ? -1 : 1), flying ? -1.53 : -.934, flying ? 1.5 : .98)
    let forward = clamp(input.forward ?? 0, -1, 1), right = clamp(input.right ?? 0, -1, 1)
    if (state.mode === 'walk') {
      const divisor = Math.max(1, Math.hypot(forward, right))
      forward /= divisor
      right /= divisor
      // A new direction is relative to what is on screen, even if the
      // stick never crosses neutral. Hold that bearing as the camera
      // catches up so a sustained strafe cannot turn into a circle.
      const heading = Math.atan2(right, forward)
      if (!walking || Math.abs(angleDelta(stickHeading, heading)) > .035) {
        walkBasis = viewYaw
        stickHeading = heading
        steady = 0
      } else {
        walkBasis += dx * scale
        steady += dt
      }
      walking = !!(forward || right)
    }
    // Avoid tunneling and preserve grip across slow frames.
    const steps = Math.max(1, Math.ceil(dt * 90))
    const step = dt / steps
    for (let i = 0; i < steps; i++) {
      if (state.mode === 'drive') drive(step, forward, right, !!input.brake)
      else if (state.mode === 'walk') moveFeet(step, forward, right, !!input.sprint, !!input.jump)
      else fly(step, forward, right, input.up ?? 0, !!input.sprint)
    }
    if (state.mode === 'drive') {
      avatar.seated(dt, steer)
      if (driveVelocity.lengthSq() > .12 || dx || dy) hero = damp(hero, 0, dx || dy ? 11 : 2.8, dt)
      // Follow the path through a slide. A camera tied only to the nose
      // would swing past the turn, making the road appear to move backward.
      const course=Math.atan2(driveVelocity.x,-driveVelocity.z)
      const offset=state.sliding&&!state.reverse?clamp(angleDelta(driveYaw,course),-.6,.6):0
      viewYaw = dampAngle(viewYaw, driveYaw + offset + orbit, dx || manualLook > 0 ? 36 : 7.3, dt)
    } else if (state.mode === 'walk' && manualLook === 0) {
      if (!walking || steady > .28) viewYaw = dampAngle(viewYaw, footYaw, 5.5, dt)
      if (walking) tilt = damp(tilt, 0, 3.4, dt)
    }
    syncState()
    placeCamera()
  }

  function recenter(initialYaw?: number, initialTilt = 0) {
    orbit = manualLook = 0
    walking = false
    zoom = 1
    if (state.mode === 'drone') tilt = -.27
    else {
      viewYaw = state.mode === 'drive' ? initialYaw ?? driveYaw : footYaw
      if (state.mode === 'drive') orbit = viewYaw - driveYaw
      tilt = initialTilt
      hero = state.mode === 'drive' && driveVelocity.lengthSq() < .2 ? 1 : 0
    }
    syncState()
    placeCamera()
  }

  // Interiors use the same car, wear, avatar and controls. Keep their
  // collision layers separate from coincident roads, buildings and trains.
  function changeInterior(room?:Interior){
    if(state.mode==='drone'||state.airborne&&room||!!room===!!state.interior)return
    const driving=state.mode==='drive'
    if(room)exitPoint={y:state.position.y,x:state.position.x,z:state.position.z,yaw:state.yaw+Math.PI}
    const destination=room?.start??exitPoint!
    const previous=state.interior
    state.interior=room
    const layer=room?collisionGrid(room.obstacles,room.bounds):surface
    pushOut=layer.pushOut
    cameraDistance=layer.cameraDistance
    ground=room?.floor??world.heightAt
    footGround=room?.floor??world.walkHeightAt??ground
    const parent=room?.scene??scene
    parent.add(avatar.root)
    if(driving)parent.add(car.root)
    previous?.dispose?.()
    const {x,z,yaw}=destination
    driveVelocity.set(0,0,0)
    walkVelocity.set(0,0,0)
    spin=steer=flight=airTime=compression=suspensionSpeed=0
    state.airborne=state.drifting=state.sliding=false
    if(driving){
      driveYaw=yaw
      vehicle.set(x,ground(x,z),z)
      drive(0,0,0,false)
    }else{
      footYaw=yaw
      walker.set(x,footGround(x,z,room?ground(x,z):exitPoint!.y),z)
      moveFeet(0,0,0,false,false)
    }
    recenter(undefined,room?.start.cameraTilt)
  }
  function reset(location?: Spawn) {
    if(state.interior){
      if(car.root.parent===state.interior.scene)state.mode='drive'
      changeInterior()
    }
    damage.repair()
    airTime = flight = compression = suspensionSpeed = 0
    state.airborne = false
    state.clearance = state.verticalSpeed = state.jumpDistance = 0
    if (location) home = location
    driveYaw = home.yaw
    spin = 0
    vehicle.set(clamp(home.x, bounds.minX + 3, bounds.maxX - 3), 0, clamp(home.z, bounds.minZ + 3, bounds.maxZ - 3))
    vehicle.y = ground(vehicle.x, vehicle.z)
    driveVelocity.set(0, 0, 0)
    flyVelocity.set(0, 0, 0)
    walkVelocity.set(0, 0, 0)
    car.body.rotation.set(0, 0, 0)
    avatar.root.visible = false
    avatar.seated(0, 0)
    jumpHeld = false
    state.mode = 'drive'
    state.sliding=state.drifting=false
    steer = 0
    drive(0, 0, 0, false)
    // Pedestrian atlas stops leave the car at a separate street position.
    // Reuse normal exit and collision handling, including after a reset.
    if (home.onFoot && interact()) {
      const {x,z,yaw} = home.onFoot
      walker.set(x,home.onFoot.upper?footGround(x,z,Infinity):ground(x,z),z)
      footYaw = yaw
      moveFeet(0, 0, 0, false, false)
    }
    recenter(home.cameraYaw, home.cameraTilt)
  }

  function interact() {
    if (state.airborne) return false
    if (state.mode === 'drive') {
      const sin = Math.sin(driveYaw), cos = Math.cos(driveYaw)
      walkVelocity.set(0, 0, 0)
      let clear = false
      for (const [side, length] of [[-1.71, 0], [1.71, 0], [0, -2.96], [0, 2.96]]) {
        const x = vehicle.x + side * cos + length * sin, z = vehicle.z + side * sin - length * cos
        walker.set(x, ground(x, z), z)
        pushOut(walker, walkVelocity, .303)
        if (Math.hypot(walker.x - x, walker.z - z) < .27) {
          clear = true
          break
        }
      }
      if (!clear) return false
      driveVelocity.set(0, 0, 0)
      spin = 0
      car.update(0, 0, false, false)
      car.body.rotation.set(0, 0, 0)
      steer = 0
      state.mode = 'walk'
      footYaw = driveYaw
      avatar.root.rotation.y = -footYaw
      avatar.root.visible = true
      avatar.update(.1, 0, 0)
      jumpHeld = false
    } else if (state.mode === 'walk' && state.nearCar) {
      avatar.root.visible = false
      avatar.seated(0, steer)
      state.mode = 'drive'
    } else return false
    recenter()
    return true
  }

  // Street traffic is instanced. Transfer the selected car to the detailed
  // drivable chassis without changing this district's reset point.
  function boardStreetCar(x:number,z:number,yaw:number,model:Model,color:number){
    if(state.mode!=='walk'||state.interior||state.airborne)return false
    damage.repair()
    driveVelocity.set(0,0,0)
    walkVelocity.set(0,0,0)
    driveYaw=yaw
    spin=steer=flight=airTime=compression=suspensionSpeed=0
    state.clearance=state.verticalSpeed=0
    vehicle.set(x,ground(x,z),z)
    car.body.rotation.set(0,0,0)
    setVehicle(model)
    setColor(color)
    toggleLights(false)
    settleCar(0,0)
    syncState()
    return interact()
  }

  // Repeat short sight rays so each segment uses the collision grid's
  // padded cell even when the other end is several streets away.
  const sight=new T.Vector3()
  function clearSight(x:number,z:number){
    const p=state.mode==='walk'?walker:vehicle
    const length=Math.hypot(x-p.x,z-p.z)
    if(!length)return true
    const dx=(x-p.x)/length,dz=(z-p.z)/length
    for(let d=0;d<length;d+=12){
      sight.set(p.x+d*dx,p.y,p.z+d*dz)
      const step=Math.min(12,length-d)
      if(surface.cameraDistance(sight,dx,dz,step,1.2)<step)return false
    }
    return true
  }

  function toggleDrone() {
    if(state.interior)return
    if (state.mode === 'drone') {
      walking = false
      state.mode = returnMode
      ;({ viewYaw, orbit, tilt, zoom, hero } = lastView)
    } else {
      returnMode = state.mode
      state.mode = 'drone'
      lastView = { viewYaw, orbit, tilt, zoom, hero }
      if (!state.airborne) driveVelocity.set(0, 0, 0)
      flyVelocity.set(0, 0, 0)
      car.update(0, steer, false, false)
      drone.copy(camera.position)
      drone.y += 4.5
      tilt = -.247
      zoom = 1
    }
    syncState()
    placeCamera()
  }

  function applyImpact(yawImpulse = 0) {
    spin = clamp(spin + yawImpulse, -7, 7)
    drive(0, 0, 0, false)
    syncState()
    placeCamera()
  }

  function flyTo(x: number, y: number, z: number, yaw: number, pitch: number) {
    if(state.interior)reset()
    if (state.mode !== 'drone') toggleDrone()
    drone.set(x, y, z)
    flyVelocity.set(0, 0, 0)
    viewYaw = yaw
    tilt = clamp(pitch, -1.53, 1.5)
    zoom = 1
    syncState()
    placeCamera()
  }

  function setVehicle(model:Model){
    if(!Object.hasOwn(models,model)||model===state.model)return
    damage.repair()
    car.select(model)
    state.model=model
    car.update(0,steer,false,state.reverse)
    placeCamera()
  }

  function setColor(color: string | number) {
    car.paint.color.set(color)
    state.color = car.paint.color.getHex()
  }

  function toggleLights(force = !state.lights) {
    state.lights = car.beam.visible = force
    car.update(0, steer, false, state.reverse)
    return force
  }

  reset()
  return { state, update, damage, pushOut:surface.pushOut, changeInterior, reset, recenter, interact, boardStreetCar, clearSight, toggleDrone, flyTo, applyImpact, setVehicle, setColor, toggleLights, driverReady: avatar.ready, avatarRoot: avatar.root, carRoot: car.root, carPaint: car.paint }
}
