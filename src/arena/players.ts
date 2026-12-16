import * as T from 'three'
import { contactShadow } from '../game/geometry'
import { artwork, label, type Layout } from './shared'

type Vec = T.Vector3
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
const up = v(0, 1, 0)
const { lerp, clamp } = T.MathUtils

export type Athlete = {
  x: number, z: number, yaw: number, speed: number, gait: number, jump: number,
  guard: number, shooting: number, catching: number, carry: number, celebrate: number,
}

// A small dynamic bone palette shared by every athlete. All limbs can be drawn
// in three batches irrespective of which team is on the attack.
function bodies(scene: T.Scene) {
  const fabric = new T.MeshStandardMaterial({ roughness: .74 })
  const rounded = new T.InstancedMesh(new T.SphereGeometry(1, 10, 7), fabric, 560)
  const limb = new T.InstancedMesh(new T.CylinderGeometry(.87, 1, 1, 10), fabric, 520)
  const solid = new T.InstancedMesh(new T.BoxGeometry(), fabric, 270)
  const batches = [rounded, limb, solid]
  const root = new T.Object3D(), part = new T.Object3D()
  const color = new T.Color()
  const delta = v(0, 0, 0)
  for (const mesh of batches) {
    mesh.castShadow = true
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(mesh)
  }
  function submit(mesh: T.InstancedMesh, tint: number) {
    const i = mesh.count++
    part.updateMatrix()
    part.matrix.premultiply(root.matrix)
    mesh.setMatrixAt(i, part.matrix)
    mesh.setColorAt(i, color.setHex(tint))
  }
  function ellipsoid(tint: number, center: Vec, x: number, y: number, z: number, rotation = 0) {
    part.position.copy(center)
    part.rotation.set(rotation, 0, 0)
    part.scale.set(x, y, z)
    submit(rounded, tint)
  }
  function cuboid(tint: number, center: Vec, x: number, y: number, z: number, rotation = 0) {
    part.position.copy(center)
    part.rotation.set(rotation, 0, 0)
    part.scale.set(x, y, z)
    submit(solid, tint)
  }
  function line(tint: number, start: Vec, end: Vec, r: number, depth = r) {
    delta.subVectors(end, start)
    part.scale.set(r, delta.length(), depth)
    part.position.lerpVectors(start, end, .5)
    part.quaternion.setFromUnitVectors(up, delta.normalize())
    submit(limb, tint)
  }
  function begin() {
    for (const mesh of batches) mesh.count = 0
  }
  function finish() {
    for (const mesh of batches) {
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  }
  return { root, line, cuboid, ellipsoid, begin, finish }
}

function uniformNumbers(scene: T.Scene, l: Layout) {
  const { ctx, map } = artwork(1536, 512)
  const numbers = [4, 11, 24, 6, 17, 31, 32, 8, 15, 21, 7, 39]
  const mat = new T.MeshBasicMaterial({ map, alphaTest: .35 })
  const badges: T.Mesh[] = []
  for (let i = 0; i < 12; i++) {
    const u = i % 6, t = Math.floor(i / 6)
    const x = u * 256 + 128, y = t * 256
    const color = t === 0 ? '#ffffff' : '#b12422'
    label(ctx, t === 0 ? 'UTAH' : 'CITY', color, 58, x, y + 51, 201)
    label(ctx, String(numbers[i]), color, 157, x, y + 164, 218)
    const geometry = new T.PlaneGeometry(.245, .264)
    const uv = geometry.getAttribute('uv')
    for (let j = 0; j < uv.count; j++) uv.setXY(j, (u + uv.getX(j)) / 6, (1 - t + uv.getY(j)) / 2)
    const front = new T.Mesh(geometry, mat)
    const rear = new T.Mesh(geometry, mat)
    badges.push(front, rear)
    scene.add(front, rear)
  }
  const local = new T.Object3D()
  return (index: number, parent: T.Matrix4, center: Vec, tilt: number) => {
    for (const s of [1, -1]) {
      const badge = badges[index * 2 + (s === 1 ? 0 : 1)]
      local.position.copy(center).add(v(0, 0, (l.hockey ? .201 : .155) * s).applyAxisAngle(v(1, 0, 0), tilt))
      local.rotation.set(tilt, s === 1 ? 0 : Math.PI, 0)
      local.updateMatrix()
      badge.matrix.multiplyMatrices(parent, local.matrix)
      badge.matrixAutoUpdate = false
      badge.matrixWorldNeedsUpdate = true
    }
  }
}

export function buildPlayers(scene: T.Scene, l: Layout) {
  const { hockey } = l
  const { root, ellipsoid: oval, line, cuboid: box, begin, finish } = bodies(scene)
  const badge = uniformNumbers(scene, l)
  const shadow = contactShadow(hockey ? 2.28 : 1.74, hockey ? 2 : 1.5, 2, hockey ? .38 : .46)
  const shadows = Array.from({ length: 12 }, () => {
    const item = shadow.clone()
    item.visible = false
    scene.add(item)
    return item
  })

  function pose(i: number, a: Athlete, time: number) {
    const home = i < 6, goalie = hockey && i % 6 === 5
    const skin = [0x885238, 0xcc885c, 0x683c29, 0x9a6545, 0xe4b08a, 0xb48163][(i * 5 + (home ? 0 : 3)) % 6]
    const hair = [0x18151c, 0x321d1d, 0x251917, 0x483026, 0x1f1515, 0x201b20][i % 6]
    const ink = 0x14141f, white = 0xf4f4fb, accent = home ? (hockey ? 0x83d3ff : 0xc4b3ff) : 0xd32c26
    const jersey = home ? (hockey ? 0x1a2d43 : 0x5023bc) : white
    const shorts = hockey ? (home ? 0x101927 : 0xbc1e27) : jersey
    const q = a.gait, cycle = Math.sin(q)
    const pace = clamp(a.speed / (hockey ? 5.7 : 4.4), 0, 1)
    const step = pace * (1 - a.jump)
    const dribble = .5 - .5 * Math.cos(2 * Math.PI * time * 1.88)
    const crouch = hockey ? (goalie ? .28 + .17 * a.guard : .176) : .11 * a.guard
    const tilt = (hockey ? .478 : .053) + .17 * pace - .091 * a.shooting
    const h = .942 - crouch + (.017 - .033 * Math.cos(q * 2)) * step
    const lift = a.jump * .466
    root.position.set(a.x, lift, a.z)
    root.rotation.set(0, a.yaw, 0)
    root.scale.setScalar([1, .976, 1.036, 1.054, 1.083, 1.012][i % 6])
    root.updateMatrix()
    shadows[i].visible = true
    shadows[i].position.set(a.x, .022, a.z)
    const body = (x: number, y: number, z = 0) => v(x, y * Math.cos(tilt) - z * Math.sin(tilt) + h, y * Math.sin(tilt) + z * Math.cos(tilt))
    const r = hockey ? .284 : .225
    // Garment layers and a forward lean calculated from the running stride.
    line(jersey, body(0, .563), body(0, .05), r, hockey ? .198 : .151)
    oval(jersey, body(0, .539), r + .019, .107, hockey ? .159 : .122, tilt)
    line(accent, body(0, .113), body(0, .076), r * 1.02, hockey ? .202 : .156)
    oval(shorts, body(0, .032), hockey ? .235 : .202, .144, .164, tilt)
    line(skin, body(0, .563), body(0, .707), .081)
    line(accent, body(0, .611), body(0, .638), .109)
    const face = body(0, .743, .033)
    oval(skin, face, .112, .149, .123)
    oval(skin, face.clone().add(v(0, -.051, .029)), .093, .099, .107)
    if (hockey) {
      oval(home ? ink : white, face.clone().add(v(0, .067, -.013)), .149, .134, .168)
      box(home ? ink : white, face.clone().add(v(0, .058, .128)), .211, .046, .077)
      box(0x375172, face.clone().add(v(0, .007, .123)), .193, .046, .034)
    } else {
      oval(hair, face.clone().add(v(0, .077, -.021)), .119, .082 + (i % 3) * .023, .137)
      if (i % 3 === 2) oval(hair, face.clone().add(v(0, -.109, .05)), .086, .058, .085)
      for (const s of [-1, 1]) oval(hair, face.clone().add(v(.044 * s, .008, .117)), .016, .009, .011)
      oval(skin, face.clone().add(v(0, -.021, .134)), .018, .022, .021)
    }
    badge(i, root.matrix, body(0, .404, 0), tilt)
    let anchor = v(.294, 1.15, .522)
    const stickTop = v(-.193, h + .306, .715)
    const blade = v(.571 + .174 * Math.sin(q), .048, 1.113 + .283 * a.shooting)
    for (const s of [-1, 1]) {
      const stride = cycle * step * s
      const legLift = Math.max(0, Math.cos(q) * s) * step
      const hip = body(s * .115, .048)
      const spread = (hockey ? .233 + .234 * Math.max(0, -stride) : .129) + a.guard * .144
      const ankle = v(s * spread, .105 + .168 * legLift + .196 * a.jump, stride * .468 - .199 * a.jump)
      // Two-bone leg IK. Ground contact stays at the sole during the planted part of a step.
      const knee = hip.clone().lerp(ankle, .524)
      const reach = hip.distanceTo(ankle) * .5
      const bend = Math.sqrt(Math.max(.0005, .456 ** 2 - reach ** 2))
      knee.add(v(.06 * s, (ankle.z - hip.z) * bend, bend * .89))
      line(skin, hip, knee, .104)
      const hem = hip.clone().lerp(knee, hockey ? .953 : .731)
      line(shorts, hip, hem, hockey ? .155 : .128)
      line(accent, hem, hem.clone().lerp(knee, .281), hockey ? .14 : .115)
      const sock = hockey ? knee : knee.clone().lerp(ankle, .613)
      if (!hockey) {
        line(skin, knee, ankle, .073)
        oval(skin, knee, .078, .086, .08)
      }
      line(white, sock, ankle, hockey ? .09 : .066)
      line(accent, sock, sock.clone().lerp(ankle, hockey ? .292 : .21), hockey ? .094 : .071)
      const foot = ankle.clone().add(v(0, -.031, .053))
      oval(hockey ? ink : i % 2 ? ink : white, foot, .083, .072, .167)
      if (hockey) {
        box(0x849aad, foot.clone().add(v(0, -.059, 0)), .023, .053, .314)
        if (goalie) box(white, knee.clone().lerp(ankle, .52).add(v(0, 0, .099)), .28, .61, .153, -.069)
      } else {
        oval(accent, foot.clone().add(v(0, -.046, .025)), .086, .023, .156)
      }
      const shoulder = body(s * (r - .019), .531)
      const reachBall = Math.max(a.carry, a.shooting, a.catching)
      const wrist = body(s * .297, -.016, .231 - stride * .43)
      wrist.y += .144 * pace
      wrist.lerp(body(.806 * s, .432 + .085 * Math.sin(q), .197), a.guard)
      const elbow = body(s * (.301 + .139 * a.guard), .238, .049 - stride * .19)
      if (hockey) {
        wrist.copy(s < 0 ? stickTop : stickTop.clone().lerp(blade, .452))
        elbow.copy(shoulder).lerp(wrist, .51).add(v(s * .128, -.109, -.13))
        anchor = blade
      } else {
        const palmY = lerp(.785 + .47 * dribble, 1.335, a.catching)
        const carry = v(s * .275, palmY, .52)
        if (s > 0) wrist.lerp(carry, reachBall)
        else wrist.lerp(carry, Math.max(a.shooting, a.catching))
        wrist.lerp(v(.108 * s, 2.094, .519), a.shooting)
        wrist.lerp(v(.586 * s, 2.059, .175), a.celebrate)
        elbow.lerp(body(.313 * s, .844, .405), Math.max(a.shooting, a.celebrate))
        if (s > 0) {
          anchor = wrist.clone().add(v(0, 0, .051))
          anchor.y = lerp(.121 + .978 * (1 - (1 - dribble) ** 2), 1.316, a.catching)
          anchor.x *= 1 - .94 * a.catching
          anchor.lerp(v(.012, 2.165, .611), a.shooting)
        }
      }
      const armFabric = hockey ? jersey : skin
      const radius = hockey ? .104 : .075
      oval(armFabric, shoulder, radius + .014, radius + .019, radius)
      line(armFabric, shoulder, elbow, radius)
      oval(armFabric, elbow, radius * .914, radius * .937, radius * .938)
      line(armFabric, elbow, wrist, radius * .878)
      if (hockey || (s === 1 && i % 2)) line(accent, elbow.clone().lerp(wrist, .58), elbow.clone().lerp(wrist, .73), radius * .913)
      oval(hockey ? ink : skin, wrist, hockey ? .104 : .058, hockey ? .103 : .077, hockey ? .107 : .062)
    }
    if (hockey) {
      line(ink, stickTop.clone().lerp(blade, -.184), blade, .023)
      line(ink, blade, blade.clone().add(v(-.302, .009, .184)), .048, .026)
      anchor = blade.clone().add(v(-.157, -.017, .122))
    }
    return anchor.applyMatrix4(root.matrix)
  }
  return { begin, pose, finish }
}
