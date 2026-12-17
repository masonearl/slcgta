import * as T from 'three'

const { lerp, smoothstep, damp } = T.MathUtils
const tau = Math.PI * 2
export const walkingStride = 1.51
const runningStride = 3.54

// Distances are metres. Phase zero is left heel strike. Walking has double
// support around both strikes; in a sprint both feet leave the ground.
export function posture(phase: number, running: number) {
  const walk = .967 - .025 * Math.cos(tau * 2 * (phase - .045))
  const run = .948 - .045 * Math.cos(tau * 2 * (phase - .107))
  return {
    height: lerp(walk, run, running),
    shift: Math.sin(tau * (phase - .009)) * lerp(.033, .014, running),
  }
}

type Key = [phase: number, forward: number, height: number, pitch: number]
const walkSwing: Key[] = [
  [.59, -.41, .206, .803], [.662, -.409, .266, .766], [.75, -.147, .208, .362],
  [.841, .162, .137, -.041], [.931, .364, .148, -.19], [1, .335, .112, -.21],
]
const runSwing: Key[] = [
  [.249, -.41, .211, .963], [.323, -.488, .321, 1.073], [.476, -.415, .524, 1.19],
  [.617, -.115, .462, .883], [.748, .179, .351, .306], [.854, .387, .259, -.05],
  [.921, .409, .19, -.123], [1, .32, .106, -.119],
]

function step(phase: number, sprint: boolean) {
  const keys = sprint ? runSwing : walkSwing
  const stride = sprint ? runningStride : walkingStride
  const release = keys[0][0]
  // Rotate about the heel first, then the ball of the foot. Travel at the
  // same speed as the world beneath the shoe throughout the support phase.
  function stance(p: number) {
    const down = smoothstep(p, 0, sprint ? .058 : .112)
    const push = smoothstep(p, sprint ? .103 : .396, release)
    const angle = (sprint ? -.119 : -.21) * (1 - down) + (sprint ? .963 : .803) * push
    const pivot = angle < 0 ? -.067 : .19
    const x = (sprint ? .329 : .356) - stride * p
    return [
      x + pivot * (1 - Math.cos(angle)) + .097 * Math.sin(angle),
      .097 * Math.cos(angle) + pivot * Math.sin(angle),
      angle,
    ]
  }
  if (phase <= release) return stance(phase)

  // Hermite interpolation through the swing arc preserves ankle velocity
  // as the foot leaves the floor and as it returns for the next footfall.
  const j = keys.findIndex(k => k[0] >= phase)
  const a = keys[j - 1], b = keys[j], prev = keys[j - 2], next = keys[j + 1]
  const span = b[0] - a[0], u = (phase - a[0]) / span
  const liftOff = stance(release), strike = stance(0)
  return [1, 2, 3].map(i => {
    const va = prev ? a[i] : liftOff[i - 1]
    const vb = next ? b[i] : strike[i - 1]
    const m0 = prev ? (vb - prev[i]) / (b[0] - prev[0]) : i === 1 ? -stride : 0
    const m1 = next ? (next[i] - va) / (next[0] - a[0]) : i === 1 ? -stride : 0
    return lerp(va, vb, u * u * (3 - 2 * u)) + span * u * (1 - u) * ((1 - u) * m0 - u * m1)
  })
}

export function limb(phase: number, running: number) {
  const p = phase % 1
  const walk = step(p, false)
  const run = step(p, true)
  const opposite = -Math.cos(tau * (p - .011))
  return {
    forward: lerp(walk[0], run[0], running),
    height: lerp(walk[1], run[1], running),
    pitch: lerp(walk[2], run[2], running),
    arm: lerp(-.19 + .382 * opposite, -.534 + .782 * opposite, running),
    elbow: lerp(.46 + .165 * opposite + .086 * Math.sin(tau * p), 1.385 + .133 * opposite, running),
  }
}

// The real character, and the procedural fallback while its GLB loads, share
// cadence and crossfades. One cycle consumes one full left + right stride.
export function gaitClock() {
  let phase = 0, running = 0, moving = 0, air = 0
  return (dt: number, speed: number, altitude: number) => {
    const airborne = altitude > .027
    air = damp(air, airborne ? 1 : 0, airborne ? 24 : 14, dt)
    moving = damp(moving, smoothstep(speed, .04, 1.4), speed < .2 ? 19 : 22, dt)
    running = damp(running, smoothstep(speed, 1.96, 4.79), 15, dt)
    const stride = lerp(walkingStride, runningStride, running)
    phase = (phase + dt * Math.min(2.16, speed / stride) * (1 - air)) % 1
    if (moving < .002 && !airborne) phase = .217
    return { phase, moving, running, air }
  }
}

// Bake the custom walk/run once, before sharing the clips with street
// pedestrians. Layer weight transfer and counter-rotation on the source pose.
// The skinned asset faces +Z before its gameplay wrapper turns it north.
export function groundGaits(model: T.Group, clips: T.AnimationClip[],
  style?: { step: number, swing: number, lean: number, width: number }) {
  const mixer = new T.AnimationMixer(model)
  const idle = mixer.clipAction(T.AnimationClip.findByName(clips, 'Idle')!).play()
  mixer.update(0)
  const bone = (name: string) => model.getObjectByName(name)!
  const pos = (b: T.Object3D) => b.getWorldPosition(new T.Vector3())
  const rotation = (b: T.Object3D) => b.getWorldQuaternion(new T.Quaternion())
  const hips = bone('Hips')
  const chains = ['Left', 'Right'].map((name, i) => {
    const thigh = bone(name + 'UpLeg'), shin = bone(name + 'Leg')
    const foot = bone(name + 'Foot'), toe = bone(name + 'ToeBase')
    const arm = bone(name + 'Arm'), forearm = bone(name + 'ForeArm'), hand = bone(name + 'Hand')
    return {
      thigh, shin, foot, toe, arm, forearm, hand,
      footRest: rotation(foot), toeRest: toe.quaternion.clone(), sign: i ? -1 : 1,
      femur: shin.position.length(), tibia: foot.position.length(),
    }
  })
  // The street cast is baked offline. Scale the foot trajectory by the
  // leg length and keep the ankle above the sole of this particular shoe.
  const leg = style ? (chains[0].femur + chains[0].tibia) / .9042 : 1
  const stride = leg * (style?.step ?? 1)
  const ankle = style ? pos(chains[0].foot).y + .002 : .097
  const drop = style ? hips.position.y - pos(chains[0].thigh).y - .009 * leg : 0
  idle.stop()
  const right = new T.Vector3(1, 0, 0)
  const spine = bone('Spine'), chest = bone('Spine2'), neck = bone('Neck')
  const trunk = [hips, spine, chest, neck]
  const restore = trunk.concat(chains.flatMap(({ thigh, shin, foot, toe, arm, forearm }) =>
    [thigh, shin, foot, toe, arm, forearm])).map(b => ({ bone: b, q: new T.Quaternion() }))
  function rotateWorld(b: T.Object3D, pitch: number, yaw: number, roll: number) {
    const turn = new T.Quaternion().setFromEuler(new T.Euler(pitch, yaw, roll, 'YXZ'))
    setRotation(b, turn.multiply(rotation(b)))
  }
  function setRotation(b: T.Object3D, q: T.Quaternion) {
    b.quaternion.copy(rotation(b.parent!).invert().multiply(q))
  }
  function aim(b: T.Object3D, child: T.Object3D, direction: T.Vector3) {
    const before = pos(child).sub(pos(b)).normalize()
    const q = new T.Quaternion().setFromUnitVectors(before, direction.normalize())
    setRotation(b, q.multiply(rotation(b)))
  }

  for (const name of ['Walk', 'Run']) {
    const run = name === 'Run' ? 1 : 0
    const clip = T.AnimationClip.findByName(clips, name)
    if (!clip) continue
    const action = mixer.clipAction(clip).play()
    action.paused = true
    const frames = 48
    const values = new Map<T.Object3D, number[]>()
    const pelvis: number[] = []
    const times: number[] = []
    const makeKey = (b: T.Object3D) => {
      if (!values.has(b)) values.set(b, [])
      const array = values.get(b)!
      const q = b.quaternion
      const sign = array.length && new T.Quaternion().fromArray(array, array.length - 4).dot(q) < 0 ? -1 : 1
      array.push(q.x * sign, q.y * sign, q.z * sign, q.w * sign)
    }
    for (let i = 0; i <= frames; i++) {
      const p = i / frames
      times.push(p * clip.duration)
      // Sample the original action, including its natural shoulder twist.
      action.time = (p % 1) * clip.duration
      mixer.update(0)
      for (const r of restore) r.q.copy(r.bone.quaternion)
      const pose = posture(p, run)
      hips.position.set(pose.shift * leg, (pose.height - .097) * leg + ankle + drop, .004)
      pelvis.push(...hips.position.toArray())
      // Roll over the weight-bearing leg. The leading hip moves forward as
      // the opposite shoulder comes through, with a slight delay at the ribs.
      // Cancel most of this motion at the neck to keep the gaze steady.
      const turn = Math.cos(tau * (p - .022)) * (run ? .131 : .09)
      const roll = Math.sin(tau * (p + .051)) * (run ? .028 : .049)
      const shoulder = Math.cos(tau * (p - .054)) * (run ? .158 : .104)
      const lean = (run ? .079 : style?.lean ?? .034) + .014 * Math.sin(tau * 2 * p)
      rotateWorld(hips, 0, -turn, roll)
      rotateWorld(spine, lean, turn + .45 * shoulder, -1.41 * roll)
      rotateWorld(chest, 0, .55 * shoulder, -.25 * roll)
      rotateWorld(neck, -.86 * lean, -.88 * shoulder, .55 * roll)
      trunk.forEach(makeKey)
      for (const chain of chains) {
        const { sign, thigh, shin, foot, toe, arm, forearm, hand, femur, tibia } = chain
        const cycle = limb(p + (sign < 0 ? .5 : 0), run)
        const hip = pos(thigh)
        const end = new T.Vector3(sign * (style?.width ?? .098 - run * .016),
          (cycle.height - .097) * leg + ankle, cycle.forward * stride)
        const axis = end.clone().sub(hip)
        const distance = Math.min(axis.length(), femur + tibia - .002)
        axis.normalize()
        const along = (femur ** 2 + distance ** 2 - tibia ** 2) / (2 * distance)
        const pole = new T.Vector3(.058 * sign, 0, 1)
        pole.addScaledVector(axis, -pole.dot(axis)).normalize()
        const knee = axis.clone().multiplyScalar(along).addScaledVector(pole, Math.sqrt(Math.max(0, femur ** 2 - along ** 2)))
        aim(thigh, shin, knee)
        aim(shin, foot, end.clone().sub(pos(shin)))
        setRotation(foot, new T.Quaternion().setFromAxisAngle(right, cycle.pitch).multiply(chain.footRest))
        toe.quaternion.copy(chain.toeRest)
        const swing = (angle: number, lateral: number) =>
          new T.Vector3(lateral * sign, -Math.cos(angle), Math.sin(angle))
        const angle = (cycle.arm + .19) * (style?.swing ?? 1) - .19
        aim(arm, forearm, swing(angle, .167 + .046 * Math.cos(tau * p) * sign))
        aim(forearm, hand, swing(angle + cycle.elbow, .024 - .14 * run - .065 * Math.sin(cycle.arm)))
        for (const b of [thigh, shin, foot, toe, arm, forearm]) makeKey(b)
      }
      // The mixer skips writing unchanged tracks. Restore its sampled pose
      // between frames so it never reads the IK changes as an input rotation.
      for (const r of restore) r.bone.quaternion.copy(r.q)
    }
    action.stop()
    const tracks = new Map<string, T.KeyframeTrack>()
    tracks.set('Hips.position', new T.VectorKeyframeTrack('Hips.position', times, pelvis))
    for (const [b, data] of values) {
      const name = b.name + '.quaternion'
      tracks.set(name, new T.QuaternionKeyframeTrack(name, times, data))
    }
    clip.tracks = clip.tracks.map(track => tracks.get(track.name) ?? track)
  }
  mixer.uncacheRoot(model)
  return walkingStride * stride
}
