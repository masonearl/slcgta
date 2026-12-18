import {styleHead} from './portrait'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { Parts, material, shoeShadows, type Point } from './geometry'
import { gaitClock, groundGaits } from './gait'
import { expression } from './expression'
import { dressPlayer } from './apparel'

function sunglasses() {
  const p = new Parts()
  const frame = material(0x18191c, .34, .19)
  const tint = new T.MeshStandardMaterial({vertexColors: true, roughness: .128, metalness: .46, envMapIntensity: 1.54})
  const hinge = material(0xf2c69a, .28, .69)
  const amber = new T.Color(0xab6742), ink = new T.Color(0x1e2029), shade = new T.Color()
  for (const s of [-1, 1]) {
    const x = s * .0355
    const lens = new T.Shape()
    lens.moveTo(-.028, .014)
    lens.quadraticCurveTo(-.005, .024, .028, .016)
    lens.bezierCurveTo(.032, .005, .027, -.02, .011, -.019)
    lens.bezierCurveTo(-.003, -.022, -.026, -.014, -.028, .014)
    for (const [mat, size, z] of [[frame, 1.059, .114], [tint, .883, .1167]] as const) {
      const geo = new T.ExtrudeGeometry(lens, { depth: .002, bevelThickness: .0006, bevelSize: .0008, bevelSegments: 2, curveSegments: 9 })
      geo.scale(size, size, 1)
      if (mat === tint) {
        const p = geo.getAttribute('position'), colors = new Float32Array(p.count * 3)
        for (let i = 0; i < p.count; i++) {
          const f = T.MathUtils.smoothstep(p.getY(i), -.022, .012)
          shade.lerpColors(amber,ink,f).toArray(colors, i * 3)
        }
        geo.setAttribute('color', new T.BufferAttribute(colors, 3))
      }
      if (s < 0) geo.rotateY(Math.PI)
      geo.rotateY(s * .286)
      p.add(geo, mat, x, .038, z + (s < 0 ? .002 : 0))
    }
    p.line(frame, .0034, [[s * .061, .053, .109], [s * .069, .051, .101],
      [s * .081, .04, .051], [s * .079, .024, .009], [s * .077, .01, -.004]])
    p.line(frame, .0027, [[s * .063,.05,.108],[s * .071,.046,.087],[s * .077,.043,.063]])
    p.line(hinge,.0012,[[s * .07,.05,.105],[s * .075,.048,.091],[s * .078,.046,.08]],4)
    p.box(hinge, .005, .002, .002, s * .061, .053, .111)
  }
  p.line(frame, .003, [[-.012, .051, .117], [0, .054, .12], [.012, .051, .117]], 5)
  return p.build()
}

// Fit a short stand collar to the upper spine. The open front tucks under
// the existing lapels. Piping, lining and panels share one draw call.
function collar() {
  const p = new Parts()
  const leather = material(0x1b2027), facing = material(0x313941)
  const lining = material(0x10131b), edge = material(0xd63514)
  function rim(f: number, s = 1) {
    return Array.from({length: 37}, (_,i): Point => {
      const a = .368 + (Math.PI - .368) * i / 18, c = Math.cos(a)
      return [.129 * s * Math.sin(a), .280 + .032 * (1 - c) + f * .062, .013 + .102 * s * c]
    })
  }
  p.surface(leather, [rim(0,1.109), rim(.69,1.048), rim(.86,1.029)])
  p.surface(edge, [rim(.86,1.029),rim(.934,1.019)])
  p.surface(facing, [rim(.934,1.019),rim(1),rim(1,.964)])
  p.surface(lining, [rim(1,.964),rim(.91,.913),rim(.17,.97)])
  for (const i of [0,36]) p.line(leather,.004,[rim(0,1.109)[i],rim(.7,1.038)[i],rim(1)[i]])
  return p.fabric(new T.MeshStandardMaterial({vertexColors: true, roughness: .658, side: T.DoubleSide}))
}

function wristwatch() {
  const p = new Parts()
  const black = material(0x15191d), steel = material(0xb6b7b1)
  const orange = material(0xfe4a1e), dial = material(0x293349)
  function drum(m: T.Material, x: number, r: number, depth: number) {
    const ring = new T.CylinderGeometry(r,r,depth,32)
    ring.rotateZ(Math.PI/2)
    p.add(ring,m,x,0,0)
  }
  p.add(new T.CylinderGeometry(.051,.054,.031,26).scale(1,1,1.173),black,0,0,0)
  drum(black,-.051,.027,.013)
  drum(steel,-.058,.025,.004)
  drum(dial,-.061,.021,.003)
  for (let j=0;j<12;j++) {
    const a = Math.PI * j / 6
    p.box(j ? steel : orange,.001,.003,.003,-.0627,.018*Math.cos(a),.018*Math.sin(a))
  }
  p.line(steel,.0013,[[-.063,.009,-.006],[-.063,0,0],[-.063,.007,.013]],5)
  p.line(orange,.0008,[[-.064,.004,-.003],[-.064,-.015,.009]],1)
  p.box(steel,.007,.008,.006,-.055,0,.026)
  const watch = p.fabric(new T.MeshStandardMaterial({vertexColors:true, roughness:.35, metalness:.46}))
  watch.position.set(0,-.004,-.007)
  return watch
}

// One skeleton on foot and in the car. See public/game/CREDITS.md for the
// character export settings and the upstream CC0 asset license.
export async function loadDriver(body: T.Group, walker: T.Group, onLoaded?:(model:T.Group,clips:T.AnimationClip[])=>void) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene, animations } = await loader.loadAsync('/game/driver.glb')
  groundGaits(scene, animations)
  onLoaded?.(clone(scene) as T.Group,animations)
  dressPlayer(scene)
  scene.name = 'Driver'
  scene.rotation.y = Math.PI
  scene.getObjectByName('Head')?.add(sunglasses())
  scene.getObjectByName('Spine2')?.add(collar())
  scene.getObjectByName('LeftHand')?.add(wristwatch())
  scene.traverse(object => {
    if (!(object instanceof T.Mesh)) return
    object.castShadow = object.receiveShadow = true
    // A cached standing bounding sphere can omit the seated hair or shoes.
    if (object instanceof T.SkinnedMesh) object.frustumCulled = false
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
  const contacts = shoeShadows(walker,scene)
  let gait = gaitClock(), jumping = false
  const face = expression(scene, 0)
  styleHead(scene,face.response,face.motion)
  let steering = 0, lastYaw = 0

  function seated(dt: number, steer: number) {
    face.restore()
    if (scene.parent !== body) {
      face.reset()
      steering = 0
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
    face.animate(dt, -.65 * steering, -.067 * steering, 0)
  }

  function onFoot(dt: number, speed: number, altitude: number) {
    face.restore()
    if (scene.parent !== walker) {
      face.reset()
      lastYaw = walker.rotation.y
      mixer.stopAllAction()
      walker.add(scene)
      scene.position.set(0, .004, 0)
      scene.scale.setScalar(1)
      idle.play()
      walk.play().paused = run.play().paused = jump.play().paused = true
      gait = gaitClock()
      jumping = false
    }
    const { phase, moving: stride, running, air: jumpWeight } = gait(dt, speed, altitude)
    const inAir = altitude > .027
    if (inAir && !jumping) jump.time = .315
    jumping = inAir
    if (inAir) jump.time = Math.min(.995, jump.time + .8 * dt)
    else if (jumpWeight > .01) jump.time = Math.min(1.3, Math.max(jump.time, 1.03) + dt)
    walk.time = phase * walk.getClip().duration
    run.time = phase * run.getClip().duration
    idle.setEffectiveWeight((1 - stride) * (1 - jumpWeight))
    walk.setEffectiveWeight(stride * (1 - running) * (1 - jumpWeight))
    run.setEffectiveWeight(stride * running * (1 - jumpWeight))
    jump.setEffectiveWeight(jumpWeight)
    mixer.update(dt)
    const delta = walker.rotation.y - lastYaw
    lastYaw = walker.rotation.y
    const turn = dt ? T.MathUtils.clamp(Math.atan2(Math.sin(delta), Math.cos(delta)) / (dt * 4), -1, 1) : 0
    face.animate(dt, turn * .49, turn * (.085 + .14 * running), stride,0,0,0,phase)
    contacts(altitude)
  }

  return { seated, onFoot }
}
