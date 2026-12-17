import * as T from 'three'
import type { createGame } from '../game'
import type { collisionGrid } from './collision'
import type { Hull } from './impact'
import { pedestrianBody, type PedestrianBody, type PedestrianHit } from './pedestrianImpact'
import { createWitness, type DriverSource } from './witness'

export type TrafficIncident = PedestrianHit | {
  type: 'horn' | 'exit' | 'call' | 'dispatch'
  x: number
  z: number
}
type Listener = (event: TrafficIncident) => void
type State = ReturnType<typeof createGame>['state']
type Solver = ReturnType<typeof collisionGrid>['pushOut']
type Car = {
  x: number, z: number, dx: number, dz: number, style: number, color: T.Color,
  speed: number, cruise: number, drift?: { vx: number, vz: number, spin: number },
  blocked?: number, alerted?: boolean,
}
type Case = {
  car: Car, slot: number, elapsed: number, settled: number, boxed: number, side: number,
  time: number, x: number, z: number, facing: number,
  body: PedestrianBody, displaced: boolean,
  exited: boolean, called: boolean, dispatched: boolean, seated: boolean,
}
const { smoothstep } = T.MathUtils
const limit = 3
const endTime = 14.432
const square = (v: number) => v * v

function overlaps(x: number, z: number, r: number, cx: number, cz: number,
  fx: number, fz: number, length: number, width: number) {
  const a = x - cx, b = z - cz
  if (Math.abs(a) > length + width + r || Math.abs(b) > length + width + r) return false
  const dx = Math.max(0, Math.abs(a * fx + b * fz) - length)
  const dz = Math.max(0, Math.abs(a * fz - b * fx) - width)
  return dx * dx + dz * dz < r * r
}

// Simulation time only. These events are local feedback for the HUD/audio.
// The director never opens a network connection, a dialer or a browser tab.
export function incidentDirector(parent: T.Group, height: (x: number, z: number) => number) {
  const listeners = new Set<Listener>()
  const cases = new Map<Car, Case>()
  const actors: ReturnType<typeof createWitness>[] = []
  const recent = new WeakMap<Car, number>()
  const trial = new T.Vector3(), velocity = new T.Vector3()
  let source: DriverSource | undefined
  let clock = 0, lastHorn = -10, lastCall = -20
  let lastX = 0, lastZ = 0

  function setDriver(model: T.Group, clips: T.AnimationClip[]) {
    // Reuse the same meshes and clips as the other citizens. Clones are
    // created lazily, and only when a stopped driver can actually be seen.
    source = { model, clips }
  }
  function onIncident(listener: Listener) {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  }
  function emit(type: Exclude<TrafficIncident['type'],'pedestrian'>, p: { x: number, z: number }) {
    for (const send of listeners) send({ type, x: p.x, z: p.z })
  }
  function horn(car: Car) {
    if (clock - lastHorn < .634) return
    lastHorn = clock
    emit('horn', car)
  }
  function blocked(car: Car, dt: number, playerOnly: boolean) {
    if (!playerOnly || car.speed > 1.07) {
      car.blocked = 0
      car.alerted = false
      return
    }
    const t = car.blocked = (car.blocked || 0) + dt
    const impatience = 2.49 + .36 * car.style
    if (t >= impatience && !car.alerted) {
      car.alerted = true
      horn(car)
    } else if (t >= impatience + 7.2 && t - dt < impatience + 7.2) horn(car)
  }
  function bump(car: Car, closing: number) {
    // An unoccupied car parked at a curb cannot produce a witness.
    if (!car.cruise || closing < 1.55 || cases.has(car)) return
    const prior = recent.get(car) ?? -Infinity
    if (clock - prior > 1.67) horn(car)
    if (clock - prior > .39) recent.set(car, clock)
    const repeated = clock - prior > .39 && clock - prior < 7.3 && closing >= 3.9
    if (closing < 7.5 && !repeated) return
    // One caller speaks for a pile-up, including secondary contacts.
    if (cases.size >= limit || (clock - lastCall < 11 && square(car.x - lastX) + square(car.z - lastZ) < 28 ** 2)) return
    for (const other of cases.values()) {
      if (square(car.x - other.car.x) + square(car.z - other.car.z) < 16 ** 2) return
    }
    lastCall = clock
    lastX = car.x
    lastZ = car.z
    const slots = new Set(Array.from(cases.values(), c => c.slot))
    let slot = 0
    while (slots.has(slot)) slot++
    cases.set(car, {
      car, slot, elapsed: 0, settled: 0, boxed: 0, side: 0, time: 0,
      x: car.x, z: car.z, facing: 0, body: pedestrianBody(), displaced: false,
      exited: false, called: false, dispatched: false, seated: false,
    })
  }

  // Traffic should allow room for an open door and a driver standing beside
  // the car. Reserve the space as soon as a side has been chosen.
  function safePace(car: Car, target: number) {
    for (const other of cases.values()) {
      if (!other.side || other.seated) continue
      const a = other.x - car.x, b = other.z - car.z
      const gap = a * car.dx + b * car.dz
      if (gap < 0 || gap > 29 || Math.abs(a * car.dz - b * car.dx) > 2.27) continue
      target = Math.min(target, Math.max(0, (gap - 5.85) * .738))
    }
    return target
  }

  function clear(x: number, z: number, self: Car, state: State, visible: Car[], trains: Hull[], pushOut?: Solver) {
    const y = height(x, z)
    if (Math.abs(y - height(self.x, self.z)) > .53) return false
    if (pushOut) {
      trial.set(x, y, z)
      pushOut(trial, velocity.set(0, 0, 0), .374)
      if (square(trial.x - x) + square(trial.z - z) > .0004) return false
    }
    const p = state.carPosition
    if (Math.abs(p.y - y) < 1.84) {
      if (state.mode === 'drive') {
        if (overlaps(x, z, .438, p.x, p.z, Math.sin(state.yaw), -Math.cos(state.yaw), state.halfLength ?? 2.32, state.halfWidth ?? 1)) return false
      } else if (square(p.x - x) + square(p.z - z) < 2.78 ** 2) return false
    }
    if (state.mode === 'walk' && state.walkerPosition.distanceToSquared(trial.set(x, y, z)) < .749 ** 2) return false
    for (const b of visible) {
      if (b !== self && overlaps(x, z, .45, b.x, b.z, b.dx, b.dz, b.style === 2 ? 2.57 : 2.32, 1)) return false
    }
    for (const b of trains) {
      if (overlaps(x, z, .5, b.x, b.z, b.fx, b.fz, b.halfLength, b.halfWidth)) return false
    }
    return true
  }
  function exitSide(car: Car, state: State, visible: Car[], trains: Hull[], pushOut?: Solver) {
    for (const side of [-1, 1]) {
      const free = (offset: number, ahead: number) => clear(
        car.x - side * car.dz * offset + car.dx * ahead,
        car.z + side * car.dx * offset + car.dz * ahead, car, state, visible, trains, pushOut)
      if (free(1.36, -.409) && free(1.779, .433) && free(1.926, -.379) &&
        free(2.376, -.52) && free(1.28, .64) && free(1.57, .12)) return side
    }
    return 0
  }

  function avoidPlayer(c: Case, state: State) {
    if (state.mode !== 'walk') return
    const p = state.walkerPosition
    if (Math.abs(p.y - height(c.x, c.z)) > 1.72) return
    const x = p.x - c.x, z = p.z - c.z
    const d = Math.hypot(x, z)
    if (d >= .601) return
    const nx = d > .0001 ? x / d : c.car.dx, nz = d > .0001 ? z / d : c.car.dz
    p.x += nx * (.601 - d)
    p.z += nz * (.601 - d)
    const v = state.walkerVelocity
    const inward = Math.min(0, v.x * nx + v.z * nz)
    v.x -= inward * nx
    v.z -= inward * nz
  }

  function advance(c: Case, dt: number, state: State, visible: Car[], trains: Hull[], pushOut: Solver | undefined, render: boolean) {
    const { car, slot } = c
    const motion = car.drift
    c.elapsed += dt
    // Never allow an open door to travel with a second impact. If a car
    // cannot settle or there is no space, make the call from inside.
    if (motion && (Math.hypot(motion.vx, motion.vz) > .14 || Math.abs(motion.spin) > .12)) {
      c.settled = 0
      if (c.side) c.seated = true
      if (!c.seated && c.elapsed < 8.5) return
      c.seated = true
    }
    c.settled += dt
    if (c.settled < .541 && !c.seated) return
    if (!c.side && !c.seated) {
      c.boxed += dt
      c.side = exitSide(car, state, visible, trains, pushOut)
      if (!c.side && c.boxed < 2.16) return
      c.seated = !c.side
    }
    // Pause the door/phone sequence while a displaced driver recovers.
    const t = c.time += c.body.reacting ? 0 : dt
    const rise = smoothstep(t, .326, 1.114) * (1 - smoothstep(t, 13.253, 13.937))
    const open = smoothstep(t, 0, .446) * (1 - smoothstep(t, 1.254, 1.91)) +
      smoothstep(t, 12.391, 13.191) * (1 - smoothstep(t, 13.738, 14.417))
    const leave = smoothstep(t, .449, 2.018), back = smoothstep(t, 11.719, 13.534)
    const offset = 1.023 + (leave - back) * 1.353
    const forward = -.499 + .111 * Math.sin((leave - back) * Math.PI)
    c.x = car.x + car.dx * forward - car.dz * c.side * offset
    c.z = car.z + car.dz * forward + car.dx * c.side * offset
    if (!c.seated && rise > .8) {
      const p=c.body.position
      if (!c.displaced) p.set(c.x,height(c.x,c.z),c.z)
      else if (!c.body.reacting) {
        const dx=c.x-p.x,dz=c.z-p.z
        const fraction=Math.min(1,dt*1.6/Math.max(.001,Math.hypot(dx,dz)))
        p.x+=dx*fraction
        p.z+=dz*fraction
        p.y=height(p.x,p.z)
      }
      const hit=c.body.step(dt,state,height,pushOut)
      if (hit) for (const send of listeners) send(hit)
      c.displaced=c.body.reacting||Math.hypot(p.x-c.x,p.z-c.z)>.05
      c.x=p.x
      c.z=p.z
      avoidPlayer(c,state)
    }
    if (!c.seated && !c.exited && t >= .477) {
      c.exited = true
      emit('exit', c)
    }
    if (!c.called && t >= 4.909) {
      c.called = true
      emit('call', c.seated ? car : c)
    }
    if (!c.dispatched && t >= 8.115) {
      c.dispatched = true
      emit('dispatch', c.seated ? car : c)
    }
    const driver = actors[slot]
    const active = !c.seated && t < endTime && square(c.x - state.position.x) + square(c.z - state.position.z) < 103 ** 2
    if (!active && driver) driver.group.visible = false
    if (t >= (c.seated ? 10.72 : endTime)) {
      cases.delete(car)
      return
    }
    if (!active) return
    const target = state.mode === 'walk' ? state.walkerPosition : state.carPosition
    const direction = c.body.reacting ? c.body.facing : t < 1.48 ? Math.atan2(-car.dz * c.side, car.dx * c.side)
      : t < 11.281 ? Math.atan2(target.x - c.x, target.z - c.z)
      : Math.atan2(car.dz * c.side, -car.dx * c.side)
    const angle = direction - c.facing
    c.facing += Math.atan2(Math.sin(angle), Math.cos(angle)) * (1 - Math.exp(-dt * 8.24))
    if (!render) return
    if (!driver) {
      actors[slot] = createWitness(source, slot)
      parent.add(actors[slot].group)
    }
    actors[slot].draw({
      car, x: c.x, y: height(c.x, c.z) + .011, z: c.z, ground: height(car.x, car.z),
      reaction: c.body.reaction(), time: t, step: 1.353 * (leave + back), facing: c.facing, side: c.side, open, rise,
      walk: Math.min(1, 4.75 * (leave * (1 - leave) + back * (1 - back))),
    })
  }
  function update(dt: number, state: State, visible: Car[], trains: Hull[], pushOut: Solver | undefined, render: boolean) {
    clock += dt
    if (!cases.size) return
    for (const c of cases.values()) advance(c, dt, state, visible, trains, pushOut, render)
  }
  return { onIncident, setDriver, bump, blocked, safePace, update,
    occupied: (car: Car) => cases.has(car), active: () => cases.size !== 0 }
}
