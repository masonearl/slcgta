import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Parts, type Point, material } from '../game/geometry'
import { artwork, band, clock, label, type Layout, ribbon, ring, rng, type Score } from './shared'

function displays(scene: T.Scene, l: Layout) {
  const { ctx: c, map } = artwork(1024, 512)
  const y = l.hockey ? 15.75 : 12.12
  const h = l.hockey ? 5.9 : 4.4
  const w = h * 2
  const screen = new T.MeshBasicMaterial({ map, toneMapped: false })
  const p = new Parts()
  const rim = material(0x161928)
  const led = new T.MeshBasicMaterial({ color: l.accent })
  p.box(rim, w, h + .56, w, 0, y, 0, .21)
  p.box(rim, w - 1.1, .26, w - 1.1, 0, y - h * .5 - .37, 0, .122)
  for (const s of [-1, 1]) {
    p.box(led, w - .16, .077, w - .16, 0, y + (h * .5 + .2) * s, 0)
    for (const t of [-1, 1]) p.box(rim, .153, 14, .153, s * w * .332, y + 7, t * w * .332)
  }
  for (let i = 0; i < 4; i++) {
    p.add(new T.PlaneGeometry(w - .24, h).translate(0, 0, w * .5 + .025).rotateY(i * Math.PI / 2), screen, 0, y)
  }
  const display = p.build()
  display.children.forEach(o => { o.castShadow = false })
  scene.add(display)
  let last = ''
  return (score: Score, celebration: boolean) => {
    const next = score.home + '-' + score.away + '-' + score.seconds + (celebration ? '*' : '')
    if (next === last) return
    last = next
    const gradient = c.createLinearGradient(0, 0, 1024, 512)
    gradient.addColorStop(0, '#171934')
    gradient.addColorStop(.47, l.ink)
    gradient.addColorStop(1, '#0a1124')
    c.fillStyle = gradient
    c.fillRect(0, 0, 1024, 512)
    c.fillStyle = '#fbfcff13'
    for (let i = -7; i < 37; i++) {
      c.beginPath()
      c.moveTo(i * 36, 0)
      c.lineTo(i * 36 + 7, 0)
      c.lineTo(i * 36 + 220, 512)
      c.lineTo(i * 36 + 213, 512)
      c.fill()
    }
    c.fillStyle = '#060b17'
    c.fillRect(0, 0, 1024, 77)
    c.fillRect(0, 428, 1024, 84)
    c.fillStyle = l.accent
    c.fillRect(0, 77, 1024, 7)
    c.fillRect(0, 421, 1024, 7)
    label(c, 'D E L T A    C E N T E R', '#f1f2ff', 46, 512, 45, 800)
    label(c, l.home, l.accent, 53, 190, 158, 310)
    label(c, 'VISITORS', '#ffd2b5', 53, 834, 158, 310)
    label(c, String(score.home).padStart(2, '0'), '#ffffff', 202, 190, 306, 320)
    label(c, String(score.away).padStart(2, '0'), '#ffffff', 202, 834, 306, 320)
    c.fillStyle = '#060b1b'
    c.fillRect(367, 155, 290, 192)
    label(c, clock(score.seconds), '#ffca60', 88, 512, 233, 269)
    label(c, l.hockey ? 'PERIOD  1' : 'QTR  1', '#fbfaff', 37, 512, 307, 239)
    label(c, celebration ? (l.hockey ? 'G O A L !' : 'B U C K E T !') : 'S A L T   L A K E   C I T Y', celebration ? '#ffda70' : l.accent, 51, 512, 475, 900)
    map.needsUpdate = true
  }
}

// Build a compact audience from a handful of shared meshes. The lower sections
// have individual faces and hair, the distant upper deck uses simpler geometry.
type Guest = { x: number, y: number, z: number, yaw: number, size: number, value: number }
function audienceTint(geo: T.BufferGeometry) {
  // Bake directional shading into the audience rather than lighting thousands
  // of little faces and clothing panels every frame.
  const normal = geo.getAttribute('normal')
  const colors: number[] = []
  for (let i = 0; i < normal.count; i++) {
    const f = .22 + .86 * Math.max(0, .58 * normal.getY(i) + .63 * normal.getZ(i) + .19)
    colors.push(f, f, f + .05)
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
}
function crowd(scene: T.Scene, l: Layout, people: Guest[], upper: boolean) {
  const random = rng(upper ? 458 : 35)
  const colors = [0x1f2d4b, 0x687386, 0x30254a, 0xd9e2ea, 0xb53826, 0x354461, 0x181826,
    0x131429, 0x475069, 0x3d3263, 0xda985a, l.accent, l.accent, l.ink, l.ink, 0xf8f8f9, l.ink]
  const skin = [0x9b6052, 0xf5ba84, 0xe8b997, 0x865042, 0xcc845d, 0xf1bd9c, 0xb57b66]
  const hair = [0x19111e, 0x443131, 0x9c7862, 0x241a24, 0x30313b, 0x2d222b]
  const pick = (choices: (string | number)[]) => choices[Math.floor(random() * choices.length)]
  const simple = new T.MeshBasicMaterial({ vertexColors: true })
  const torso = new T.CylinderGeometry(.202, .176, .403, 6, 1, true).scale(1.07, 1, .8).translate(0, .581, 0)
  const shoulders = new T.CylinderGeometry(.096, .208, .11, 6, 1, true).scale(1.07, 1, .8).translate(0, .832, 0)
  const heads = new T.IcosahedronGeometry(.121).scale(.92, 1.174, .996).translate(0, .995, .043)
  const wig = new T.SphereGeometry(.121, 6, 3, 0, Math.PI * 2, 0, 1.38).translate(0, 1.016, .029)
  const shirt = [torso, shoulders]
  const legs: T.BufferGeometry[] = []
  for (const s of [-1, 1]) {
    if (!upper) shirt.push(new T.CylinderGeometry(.067, .057, .394, 5, 1, true)
      .rotateX(-.569).translate(.182 * s, .634, .117))
    legs.push(new T.CylinderGeometry(.084, .099, .377, 5, 1, true).rotateX(Math.PI / 2).translate(.102 * s, .392, .137))
    legs.push(new T.CylinderGeometry(.076, .056, .409, 5, 1, true).translate(.102 * s, .2, .291))
  }
  const jerseys = new T.InstancedMesh(mergeGeometries(shirt), simple, people.length)
  const trousers = new T.InstancedMesh(mergeGeometries(legs), simple, people.length)
  const faces = new T.InstancedMesh(upper ? new T.OctahedronGeometry(.144).translate(0, .986, 0) : heads, simple, people.length)
  const hairstyles = new T.InstancedMesh(wig, simple, people.length)
  const arms = new T.InstancedMesh(new T.CylinderGeometry(.041, .062, .6, 5, 1, true).translate(0, .29, 0), simple, people.length)
  for (const mesh of [jerseys, trousers, faces, hairstyles, arms]) audienceTint(mesh.geometry)
  const phones: number[] = []
  const object = new T.Object3D(), sleeve = new T.Object3D()
  const color = new T.Color()
  let hands = 0
  for (let i = 0; i < people.length; i++) {
    const { x, y, z, yaw, size, value } = people[i]
    object.position.set(x, y, z)
    object.rotation.set(0, yaw, (random() - .5) * .185)
    object.scale.set(size, size, size)
    object.updateMatrix()
    const shirt = pick(colors), face = pick(skin)
    jerseys.setMatrixAt(i, object.matrix)
    jerseys.setColorAt(i, color.set(shirt).multiplyScalar(value))
    faces.setMatrixAt(i, object.matrix)
    faces.setColorAt(i, color.set(face).multiplyScalar(value * .86))
    if (!upper) {
      trousers.setMatrixAt(i, object.matrix)
      trousers.setColorAt(i, color.set(i % 2 ? 0x28354a : 0x181821).multiplyScalar(value))
      hairstyles.setMatrixAt(i, object.matrix)
      hairstyles.setColorAt(i, color.set(pick(hair)).multiplyScalar(value * .83))
    }
    if (random() < .069) {
      for (const s of [-1, 1]) {
        sleeve.position.set(.161 * s, .756, .04)
        sleeve.rotation.set(.08 + random() * .7, 0, -.38 * s)
        sleeve.updateMatrix()
        sleeve.matrix.premultiply(object.matrix)
        arms.setMatrixAt(hands, sleeve.matrix)
        arms.setColorAt(hands++, color.set(random() < .5 ? face : shirt).multiplyScalar(value))
      }
    } else if (random() < .026) phones.push(x, y + size * 1.15, z)
  }
  arms.count = hands
  const sparks = new T.BufferGeometry()
  sparks.setAttribute('position', new T.Float32BufferAttribute(phones, 3))
  const audience = new T.Group()
  audience.add(faces, jerseys, arms, new T.Points(sparks, new T.PointsMaterial({ color: 0x96d6ff, size: .082 })))
  if (!upper) audience.add(hairstyles, trousers)
  scene.add(audience)
  return audience
}

function tiers(scene: T.Scene, l: Layout) {
  const random = rng(1928)
  const x0 = l.x + (l.hockey ? 2.36 : 4.87)
  const z0 = l.z + (l.hockey ? 1.48 : 2.84)
  const r0 = l.hockey ? 10.32 : 3.96
  const section = (d: number) => ring(x0 + d, z0 + d, r0 + d)
  const p = new Parts()
  const base = material(0x222839)
  base.side = T.DoubleSide
  const steps = material(0x55535e)
  const rail = material(0x888794)
  const lower: Guest[] = [], upper: Guest[] = []
  const aisleCount = l.hockey ? 17 : 13
  const warm = new T.MeshBasicMaterial({ color: 0xffdcb9 })
  for (let tier = 0; tier < 2; tier++) {
    const rise = tier ? .563 : .443
    const rows = tier ? 16 : 19
    for (let row = 0; row < rows; row++) {
      const d = row * .826 + (tier ? 16.17 : 0)
      const height = (tier ? 13.22 : .06) + row * rise
      const path = section(d)
      const next = section(d + .826)
      const contour = (edge: ReturnType<typeof section>, h: number) =>
        Array.from({ length: 161 }, (_, i): Point => {
          const [x, z] = edge.point(i * edge.length / 160)
          return [x, h, z]
        })
      p.surface(base, [contour(path, height - rise), contour(path, height), contour(next, height)])
      const seats = Math.round((path.length / aisleCount - 1.18) / .552)
      for (let j = 0; j < aisleCount; j++) {
        const mid = section(d + .381)
        const start = j * mid.length / aisleCount
        const [a, b] = mid.point(start)
        const [dx, dz] = mid.point(start + .18)
        const rot = Math.atan2(dz - b, dx - a)
        p.add(new T.BoxGeometry(1, .19, .86).rotateY(-rot), steps, a, height - .081, b)
        p.add(new T.BoxGeometry(.286, .024, .027).rotateY(-rot), warm, a, height + .017, b)
        if (row > 0 && row % 4 === 0) {
          p.box(rail, .036, .901, .036, a, height + .46, b)
          const outward = section(d + 3.72)
          const [u, v] = outward.point(outward.length * j / aisleCount)
          p.line(rail, .027, [[a, height + .91, b], [u, height + .91 + rise * 4, v]], 1)
        }
        for (let i = 0; i < seats; i++) {
          const empty = random() < (tier ? .174 : .082)
          if (empty || (row < 4 && j % 3 === 1 && i < 3)) continue
          const offset = start + .61 + (i + .5) * (mid.length / aisleCount - 1.22) / seats
          const [x, z] = mid.point(offset)
          const yaw = Math.atan2(-x, -z) + (random() - .5) * .47
          const value = (tier ? .14 : .49) * (1 - .53 * row / rows) * (.61 + random() * .63)
          const size = .86 + random() * .31
          ;(tier ? upper : lower).push({ x, y: height + random() * .1, z, yaw, size, value })
        }
      }
    }
  }
  const decks = [crowd(scene, l, lower, false), crowd(scene, l, upper, true)]
  const architecture = p.build()
  architecture.children.forEach(o => { o.castShadow = false })
  scene.add(architecture)

  // Concourse, suites and the two circular LED fascias.
  const suite = artwork(2048, 256)
  const c = suite.ctx
  c.fillStyle = '#111626'
  c.fillRect(0, 0, 2048, 256)
  for (let i = 0; i < 32; i++) {
    c.fillStyle = random() < .77 ? '#414159' : '#22273e'
    c.fillRect(i * 64 + 3, 45, 58, 146)
    c.fillStyle = '#d9c0a5'
    c.fillRect(i * 64 + 11, 60, 42, 4)
    c.fillStyle = '#1c1e2d'
    c.fillRect(i * 64 + 3, 122, 58, 9)
    for (let j = 0; j < 3; j++) {
      const a = i * 64 + j * 18 + 16
      const b = random() * 22 + 143
      c.beginPath()
      c.arc(a, b, 6, 0, Math.PI * 2)
      c.fillStyle = '#a48677'
      c.fill()
      c.fillStyle = '#19182a'
      c.fillRect(a - 7, b + 6, 14, 24)
    }
  }
  ribbon(scene, section(16.512), 9.377, 3.05, suite.map, 25)
  band(scene, section(16.71), 8.04, 5.33, new T.MeshBasicMaterial({ color: 0x131424 }))
  band(scene, section(29.72), 21.1, 8.71, new T.MeshBasicMaterial({ color: 0x0b0b15 }))
  const stripe = (top: boolean) => {
    const { ctx, map } = artwork(2048, 96)
    const fill = ctx.createLinearGradient(0, 0, 2048, 0)
    fill.addColorStop(0, l.ink)
    fill.addColorStop(.5, top ? '#070a25' : '#251e60')
    fill.addColorStop(1, l.ink)
    ctx.fillStyle = fill
    ctx.fillRect(0, 0, 2048, 96)
    ctx.fillStyle = l.accent
    ctx.fillRect(0, 0, 2048, 4)
    ctx.fillRect(0, 92, 2048, 4)
    for (let i = 0; i < 2; i++) {
      label(ctx, i ? (top ? 'S A L T   L A K E   C I T Y' : 'DELTA CENTER') : l.home, i ? l.accent : '#ffffff', 67, i * 1024 + 405, 54, 762)
      for (let j = 0; j < 4; j++) {
        const x = 835 + i * 1024 + 37 * j
        ctx.beginPath()
        ctx.moveTo(x, 82)
        ctx.lineTo(x + 28, 13)
        ctx.lineTo(x + 52, 13)
        ctx.lineTo(x + 24, 82)
        ctx.fillStyle = j < 2 ? '#ffffff' : l.accent
        ctx.fill()
      }
    }
    ribbon(scene, section(top ? 15.898 : 15.713), top ? 12.22 : 8.217, top ? .997 : 1.221, map, top ? 22 : 28)
  }
  stripe(true)
  stripe(false)
  const apron = new T.Mesh(new T.PlaneGeometry(124, 100).rotateX(-Math.PI / 2), material(0x111320))
  apron.position.y = -.059
  scene.add(apron)
  return decks
}

function roof(scene: T.Scene, l: Layout) {
  const p = new Parts()
  const frame = material(0x2b3340, .72, .39)
  const lamp = new T.MeshBasicMaterial({ color: new T.Color(2.8, 3.1, 4) })
  const dim = new T.MeshBasicMaterial({ color: 0x5581b0 })
  const x = l.x + 31, z = l.z + 31
  p.box(material(0x0b0e1c), 2.5 * x, 1, z * 2.5, 0, 29, 0)
  for (let i = -6; i <= 6; i++) {
    const a = i * x / 6.5
    p.box(frame, .242, .28, 2 * z, a, 27.95, 0)
    p.box(frame, .214, .24, 2 * z, a, 25.79, 0)
    for (let j = -9; j < 9; j++) {
      const b = (j + .5) * z / 9
      p.add(new T.BoxGeometry(.128, .145, Math.hypot(2.16, z / 9)).rotateX((j % 2 === 0 ? 1 : -1) * Math.atan(2.16 * 9 / z)), frame, a, 26.88, b)
    }
    if (Math.abs(i) > 4) continue
    for (const s of [-1, 1]) {
      p.box(frame, 1.03, 1.94, .11, a, 24.76, s * z * .48)
      p.box(frame, 3.46, .84, .852, a, 23.71, s * z * .48)
      for (let j = -3; j <= 3; j++) {
        p.box(lamp, .33, .272, .41, a + j * .443, 23.633, s * (z * .48 - .431))
        p.box(lamp, .32, .051, .35, a + j * .443, 23.28, s * z * .48)
      }
    }
  }
  for (const s of [-1, 1]) {
    p.box(frame, 1.88 * x, .49, .424, 0, 25.33, s * z * .48)
    p.box(dim, 1.88 * x, .06, .061, 0, 25.05, s * z * .48)
  }
  const fixtures = p.build()
  fixtures.children.forEach(o => { o.castShadow = false })
  scene.add(fixtures)
}

export function buildBowl(scene: T.Scene, l: Layout) {
  const decks = tiers(scene, l)
  roof(scene, l)
  const screen = displays(scene, l)
  return (time: number, score: Score, celebration: boolean) => {
    screen(score, celebration)
    for (const [i, deck] of decks.entries()) {
      const h = celebration ? .151 + .072 * Math.cos(13 * time - i) : .009 * Math.sin(3 * time - i)
      deck.position.y = h
    }
  }
}
