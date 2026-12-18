import {expression} from './expression'
import {styleHead} from './portrait'
import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { contactShadow, material, Parts, shoeShadows } from './geometry'
import {impactPose, type PedestrianBody} from './pedestrianImpact'
import { walkingStride } from './gait'

export type DriverSource = { model: T.Group, clips: T.AnimationClip[] }
export type WitnessPose = {
  x: number, y: number, z: number, facing: number, time: number,
  step: number, walk: number, rise: number, open: number, side: number,
  car: { x: number, z: number, dx: number, dz: number, style: number, color: T.Color },
  ground: number,
  reaction?: ReturnType<PedestrianBody['reaction']>,
}

const { lerp, smoothstep } = T.MathUtils
const clothes = [0xaf5739, 0x539399, 0x6e80b9]
const black = material(0x171921, .58)
const rubber = material(0x303337)
const chrome = material(0xa0a8b4, .34, .65)

// The moving door is an overlay at the hinge of an instanced vehicle. It is
// only drawn for the two brief transitions, leaving the road batches intact.
function door() {
  const paint = material(0xffffff, .34, .39)
  const pane = material(0x354451, .21, .34)
  const p = new Parts()
  p.box(paint, .058, .736, 1.137, 0, .589, .556, .029)
  for (const s of [-1, 1]) {
    p.box(rubber, .013, .501, .939, s * .031, .598, .58)
    p.box(chrome, .029, .044, .172, s * .044, .777, .906, .009)
    p.box(black, .049, .069, .513, s * .042, .608, .617, .017)
  }
  pane.side = T.DoubleSide
  p.surface(pane, [[[0, .952, .034], [0, .952, 1.123]], [[0, 1.413, .576], [0, 1.413, 1.123]]])
  p.line(black, .029, [[0, .939, .021], [0, 1.409, .574]], 1)
  p.box(black, .052, .057, .611, 0, 1.412, .845)
  p.box(black, .056, .496, .077, 0, 1.186, 1.122)
  return { root: p.build(), paint }
}

// No requests or secondary asset loads. A simple articulated figure is used
// if the shared character has not arrived or is unavailable.
function substitute(index: number) {
  const model = new T.Group()
  const jacket = material(clothes[index]), skin = material(0xbb7d59)
  const p = new Parts()
  p.box(jacket, .411, .573, .282, 0, 1.22, 0, .107)
  p.oval(skin, .076, .115, .072, 0, 1.535, .009)
  p.box(rubber, .358, .189, .222, 0, .957, 0, .069)
  model.add(p.build())
  const head = new T.Group()
  head.name = 'Head'
  head.position.set(0, 1.621, .014)
  p.oval(skin, .105, .147, .112, 0, .041, .026)
  p.oval(black, .113, .096, .119, 0, .114, .006)
  p.oval(skin, .021, .024, .026, 0, .031, .135)
  for (const s of [-1, 1]) p.oval(black, .011, .007, .009, .044 * s, .057, .132)
  head.add(p.build())
  model.add(head)
  for (const side of [1, -1]) {
    const name = side > 0 ? 'Left' : 'Right'
    const arm = new T.Group(), fore = new T.Group(), hand = new T.Group(), leg = new T.Group()
    arm.name = name + 'Arm'
    fore.name = name + 'ForeArm'
    hand.name = name + 'Hand'
    leg.name = name + 'UpLeg'
    arm.position.set(side * .211, 1.43, 0)
    fore.position.y = -.283
    hand.position.y = -.275
    leg.position.set(side * .097, .919, 0)
    p.oval(jacket, .078, .181, .076, 0, -.108, 0)
    arm.add(p.build(), fore)
    p.oval(jacket, .065, .173, .069, 0, -.121, 0)
    fore.add(p.build(), hand)
    p.oval(skin, .047, .077, .042, 0, -.038, 0)
    hand.add(p.build())
    p.box(rubber, .154, .812, .184, 0, -.397, 0, .061)
    p.box(black, .151, .115, .264, 0, -.85, .043, .038)
    leg.add(p.build())
    model.add(arm, leg)
  }
  return model
}

function actor(source: DriverSource | undefined, index: number) {
  const model = source ? clone(source.model) : substitute(index)
  if (source) model.traverse(o => {
    if (!(o instanceof T.SkinnedMesh)) return
    o.castShadow = o.receiveShadow = true
    o.frustumCulled = false
    const mat = o.material = o.material.clone() as T.MeshStandardMaterial
    if (mat.name === 'Outfit') mat.color.setHex(clothes[index]).multiplyScalar(2.7)
    if (mat.name === 'Skin') mat.color.setHex(index % 2 ? 0xc58b77 : 0xf5d4be)
    if (mat.name === 'Hair') mat.color.setHex(index % 2 ? 0x282329 : 0x864b32)
  })
  const face=source?expression(model,index+10):undefined
  if(face)styleHead(model,face.response,face.motion)
  let lastTime=0
  const poseImpact=impactPose(model)
  const mixer = new T.AnimationMixer(model)
  const action = (name: string) => {
    const clip = source?.clips.find(clip => clip.name === name)
    return clip ? mixer.clipAction(clip).play() : undefined
  }
  const idle = action('Idle'), walk = action('Walk'), crouch = action('Jump')
  if (walk) walk.paused = true
  if (crouch) {
    crouch.paused = true
    crouch.time = .21
  }

  const bone = (name: string) => model.getObjectByName(name)!
  const head = bone('Head')
  const arms = ['Left', 'Right'].map(side => ({
    upper: bone(side + 'Arm'), lower: bone(side + 'ForeArm'),
    hand: bone(side + 'Hand'), finger: model.getObjectByName(side + 'HandMiddle1'),
  }))
  // A paused track may preserve its last transform. Restore the underlying
  // animation before applying the next gesture so IK never accumulates.
  const base = [head, ...arms.flatMap(a => [a.upper, a.lower, a.hand])]
    .map(joint => ({joint, q: joint.quaternion.clone()}))
  const origin = new T.Vector3(), elbow = new T.Vector3(), delta = new T.Vector3()
  const axis = new T.Vector3(), pole = new T.Vector3(), target = new T.Vector3()
  const basis = new T.Quaternion(), turn = new T.Quaternion()

  // In the model's parent space, rotate a bone to aim its child at a point.
  // This works for both the imported skeleton and the simpler fallback.
  function aim(joint: T.Object3D, child: T.Object3D, direction: T.Vector3, weight: number) {
    const parent = joint.parent!
    parent.getWorldQuaternion(basis).invert()
    const before = axis.copy(child.position).normalize().applyQuaternion(joint.quaternion)
    direction.normalize().applyQuaternion(basis)
    turn.setFromUnitVectors(before, direction).multiply(joint.quaternion)
    joint.quaternion.slerp(turn, weight)
  }
  const world = new T.Quaternion(), worldPos = new T.Vector3()
  const jointWorld = (p: T.Vector3) => p.applyQuaternion(world).add(worldPos)
  function reach(i: number, x: number, y: number, z: number, weight: number, lift: number) {
    if (weight < .001) return
    const { upper, lower, hand, finger } = arms[i]
    upper.getWorldPosition(origin)
    jointWorld(target.set(x, y, z))
    delta.subVectors(target, origin)
    const a = lower.position.length(), b = hand.position.length()
    const d = T.MathUtils.clamp(delta.length(), .064, a + b - .002)
    const along = (a * a + d * d - b * b) / (2 * d)
    delta.normalize()
    pole.set(i ? -.417 : .349, -1, -.221).applyQuaternion(world)
    pole.addScaledVector(delta, -delta.dot(pole)).normalize()
    elbow.copy(delta).multiplyScalar(along).addScaledVector(pole, Math.sqrt(Math.max(0, a * a - along * along)))
    aim(upper, lower, elbow, weight)
    lower.getWorldPosition(origin)
    aim(lower, hand, delta.subVectors(target, origin), weight)
    if (finger) aim(hand, finger, delta.set(i ? .14 : -.116, lift, 1 - .72 * lift).applyQuaternion(world), weight)
  }

  const phone = new T.Group()
  phone.name = 'Phone'
  const shell = new Parts()
  shell.box(black, .078, .156, .015, 0, 0, 0, .007)
  shell.box(chrome, .081, .145, .009, 0, 0, -.001)
  shell.box(new T.MeshBasicMaterial({ color: 0x8cddfa }), .066, .137, .005, 0, 0, -.007)
  shell.oval(rubber, .011, .011, .004, .021, .056, .009)
  shell.build(phone)
  const root = new T.Group()
  root.add(model, phone)
  const shade = contactShadow(1.01, 1.147, 2, .318)
  root.add(shade)
  const contacts = source ? shoeShadows(root, model) : undefined

  function animate(p: WitnessPose) {
    const t = p.time
    const dt=T.MathUtils.clamp(t-lastTime,0,.1)
    face?.restore()
    if(t<lastTime||t-lastTime>.5)face?.reset()
    lastTime=t
    root.position.set(p.x, p.y, p.z)
    root.rotation.y = p.facing
    for (const { joint, q } of base) joint.quaternion.copy(q)
    if (idle && walk && crouch) {
      crouch.time=p.reaction?.clipTime??.21
      const standing=p.rise*(1-(p.reaction?.brace??0))
      crouch.weight = 1 - standing
      idle.weight = standing * (1 - p.walk)
      walk.weight = standing * p.walk
      idle.paused = true
      idle.time = t % idle.getClip().duration
      walk.time = (p.step / walkingStride % 1) * walk.getClip().duration
      mixer.update(0)
    } else {
      model.position.y = -.211 * (1 - p.rise)
      const swing = Math.cos(p.step * 2 * Math.PI / walkingStride) * .339 * p.walk
      bone('LeftUpLeg').rotation.x = -swing
      bone('RightUpLeg').rotation.x = swing
      arms[0].upper.rotation.x = swing
      arms[1].upper.rotation.x = -swing
    }
    for (const { joint, q } of base) q.copy(joint.quaternion)
    root.getWorldQuaternion(world)
    root.getWorldPosition(worldPos)

    // Look down to dial, then alternate short phrases and listening.
    const take = smoothstep(t, 3.31, 3.96) * (1 - smoothstep(t, 10.07, 10.624))
    const lift = smoothstep(t, 4.295, 4.978) * (1 - smoothstep(t, 9.684, 10.18))
    const protest = smoothstep(t, 1.961, 2.438) * (1 - smoothstep(t, 3.079, 3.554))
    const speaking = lift * (.56 + .316 * Math.sin(t * 4.614))
    const gesture = protest + speaking
    const syllable=.5+.31*Math.sin(25*t)+.19*Math.sin(39*t)
    const phrase=protest+lift*smoothstep(Math.sin(3*t+1),-.65,.31)
    face?.animate(dt,0,0,p.walk,0,.12*take*(1-lift),p.reaction?.brace??0,p.step/walkingStride,phrase*syllable)
    poseImpact(p.reaction)
    shade.scale.z=1+Math.sin(p.reaction?.tilt??0)
    if (p.reaction) {
      phone.visible=false
      contacts?.()
      return
    }
    head.rotateX(.426 * take * (1 - lift) + .054 * gesture * Math.cos(t * 7.72))
    head.rotateY(.152 * Math.sin(t * 3.784) * gesture)
    head.rotateZ(.109 * lift)
    head.getWorldPosition(origin)
    root.worldToLocal(origin)
    const wristX = lerp(-.268 + .133 * take, origin.x - .158, lift)
    const wristY = lerp(1.008 + .317 * take, origin.y - .064, lift)
    const wristZ = lerp(.097 + .261 * take, origin.z + .071, lift)
    const phoneWeight = smoothstep(t, 3.07, 3.377) * (1 - smoothstep(t, 10.589, 10.893))
    reach(1, wristX, wristY, wristZ, phoneWeight, .45 + .55 * lift)
    phone.visible = t > 3.354 && t < 10.586
    phone.position.set(wristX + .038 * lift, wristY + .083, wristZ + .041 * (1 - lift))
    phone.rotation.set(.631 * (1 - lift), -1.49 * lift, .082 + .17 * lift)
    // An open-handed "what happened?" gesture, then indicate the cars.
    reach(0, .405 + .068 * Math.cos(t * 4.29), 1.137 + .275 * gesture,
      .287 + .163 * gesture, Math.min(1, gesture), .246)
    contacts?.()
  }
  return { root, animate }
}

export function createWitness(source: DriverSource | undefined, index: number) {
  const group = new T.Group()
  group.name = 'Roadside driver'
  const hinge = door(), driver = actor(source, index)
  group.add(hinge.root, driver.root)
  group.visible = false
  function draw(p: WitnessPose) {
    group.visible = true
    const { car, side, open } = p
    const width = [ .917, .949, .994 ][car.style]
    const top = [ 1.438, 1.744, 1.868 ][car.style]
    hinge.root.visible = open > .021
    hinge.paint.color.copy(car.color)
    hinge.root.position.set(car.x + car.dx * .946 - car.dz * side * width, p.ground, car.z + car.dz * .946 + car.dx * side * width)
    hinge.root.rotation.y = Math.atan2(-car.dx, -car.dz) + side * open * 1.07
    hinge.root.scale.y = top / 1.438
    driver.root.visible = p.rise > .023
    if (driver.root.visible) driver.animate(p)
  }
  return { group, draw }
}
