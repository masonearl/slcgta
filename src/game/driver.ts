import {clone} from 'three/addons/utils/SkeletonUtils.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { Parts, material } from './geometry'

function sunglasses() {
  const p = new Parts()
  const frame = material(0x18191c, .38, .39)
  const tint = material(0x324656, .12, .38)
  const hinge = material(0xc4b89e, .3, .78)
  for (const s of [-1, 1]) {
    const x = s * .0355
    const lens = new T.Shape()
    lens.moveTo(-.028, .014)
    lens.quadraticCurveTo(-.005, .024, .028, .016)
    lens.bezierCurveTo(.032, .005, .027, -.02, .011, -.019)
    lens.bezierCurveTo(-.003, -.022, -.026, -.014, -.028, .014)
    for (const [mat, size, z] of [[frame, 1, .115], [tint, .883, .1177]] as const) {
      const geo = new T.ExtrudeGeometry(lens, { depth: .002, bevelThickness: .0006, bevelSize: .0008, bevelSegments: 2, curveSegments: 9 })
      geo.scale(size, size, 1)
      if (s < 0) geo.rotateY(Math.PI)
      geo.rotateY(s * .213)
      p.add(geo, mat, x, .038, z + (s < 0 ? .002 : 0))
    }
    p.line(frame, .003, [[s * .061, .054, .118], [s * .069, .051, .101],
      [s * .081, .04, .051], [s * .077, .023, .002], [s * .076, .009, -.008]])
    p.box(hinge, .006, .002, .002, s * .06, .054, .114)
  }
  p.line(frame, .003, [[-.012, .051, .117], [0, .054, .12], [.012, .051, .117]], 5)
  return p.build()
}

// One skeleton on foot and in the car. See public/game/CREDITS.md for the
// character export settings and the upstream CC0 asset license.
export async function loadDriver(body: T.Group, walker: T.Group, onLoaded?:(model:T.Group,clips:T.AnimationClip[])=>void) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene, animations } = await loader.loadAsync('/game/driver.glb')
  onLoaded?.(clone(scene) as T.Group,animations)
  scene.name = 'Driver'
  scene.rotation.y = Math.PI
  scene.getObjectByName('Head')?.add(sunglasses())
  scene.traverse(object => {
    if (!(object instanceof T.Mesh)) return
    object.castShadow = object.receiveShadow = true
    // A cached standing bounding sphere can omit the seated hair or shoes.
    if (object instanceof T.SkinnedMesh) object.frustumCulled = false
    const mat = object.material as T.MeshStandardMaterial
    if (mat.map) mat.map.anisotropy = 4
    if (mat.name === 'Eyebrows' || mat.name === 'Eyelashes') mat.alphaTest = .1
    if (mat.name === 'Outfit') mat.color.multiplyScalar(.77)
  })
  const mixer = new T.AnimationMixer(scene)
  function action(name: string) {
    const clip = T.AnimationClip.findByName(animations, name)
    if (!clip) throw new Error('Missing movement clip ' + name)
    return mixer.clipAction(clip)
  }
  const drive = action('Drive car'), idle = action('Idle'), walk = action('Walk')
  const run = action('Run'), jump = action('Jump')
  // Elevation is simulated by the controller. Keep the crouch, remove baked lift.
  const hips = jump.getClip().tracks.find(track => track.name === 'Hips.position')
  if (hips) for (let i = 1; i < hips.values.length; i += 3) hips.values[i] = Math.min(1.006, hips.values[i])
  // The exported driving pose targets an upright chair. Swing the lower legs
  // toward the pedals to keep shoes above the low coupe's floor pan.
  drive.play()
  mixer.update(0)
  for (const name of ['LeftLeg', 'RightLeg']) {
    const leg = scene.getObjectByName(name)!
    const basis = leg.parent!.getWorldQuaternion(new T.Quaternion()).invert()
    const axis = new T.Vector3(-1, 0, 0).applyQuaternion(basis)
    const pedal = new T.Quaternion().setFromAxisAngle(axis, name === 'LeftLeg' ? -1.12 : -.85)
    const turns = drive.getClip().tracks.find(track => track.name === name + '.quaternion')
    if (!turns) continue
    const q = new T.Quaternion()
    for (let i = 0; i < turns.values.length; i += 4) q.fromArray(turns.values, i).premultiply(pedal).toArray(turns.values, i)
  }
  drive.stop()
  let stride = 0, running = 0, jumpWeight = 0, jumping = false, phase = 0
  let steering = 0

  function seated(dt: number, steer: number) {
    if (scene.parent !== body) {
      mixer.stopAllAction()
      body.add(scene)
      scene.position.set(-.372, .002, .192)
      scene.scale.setScalar(.878)
      drive.play()
      drive.paused = true
    }
    steering = T.MathUtils.damp(steering, steer, 14, dt)
    drive.time = 2.04 + steering * 1.45
    mixer.update(dt)
  }

  function onFoot(dt: number, speed: number, altitude: number) {
    if (scene.parent !== walker) {
      mixer.stopAllAction()
      walker.add(scene)
      scene.position.set(0, .022, 0)
      scene.scale.setScalar(1)
      idle.play()
      walk.play().paused = run.play().paused = jump.play().paused = true
      stride = running = jumpWeight = phase = 0
      jumping = false
    }
    const { damp, smoothstep, lerp } = T.MathUtils
    const inAir = altitude > .042
    if (inAir && !jumping) jump.time = .315
    jumping = inAir
    if (inAir) jump.time = Math.min(.995, jump.time + .8 * dt)
    else if (jumpWeight > .01) jump.time = Math.min(1.3, Math.max(jump.time, 1.03) + dt)
    jumpWeight = damp(jumpWeight, inAir ? 1 : 0, inAir ? 24 : 12, dt)
    stride = damp(stride, smoothstep(speed, .04, 1.6), 17, dt)
    running = damp(running, smoothstep(speed, 2.4, 4.6), 12, dt)
    // Both gait clips start on the same heel strike. Share one normalized
    // phase for cross-fades, with cadence linked to the actual ground speed.
    phase = (phase + dt * speed / lerp(1.51, 3.36, running)) % 1
    walk.time = phase * walk.getClip().duration
    run.time = phase * run.getClip().duration
    idle.setEffectiveWeight((1 - stride) * (1 - jumpWeight))
    walk.setEffectiveWeight(stride * (1 - running) * (1 - jumpWeight))
    run.setEffectiveWeight(stride * running * (1 - jumpWeight))
    jump.setEffectiveWeight(jumpWeight)
    mixer.update(dt)
  }

  return { seated, onFoot }
}
