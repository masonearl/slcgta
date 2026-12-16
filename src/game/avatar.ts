import * as T from 'three'
import { Parts, contactShadow, material, type Point } from './geometry'

const fabric = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: .81 })
const jacket = material(0x25373f)
const rib = material(0x18242a)
const jeans = material(0x344561)
const denim = material(0x2e3950)
const tee = material(0xd8d1bc)
const accent = material(0xed652e)
const skin = material(0xb77450)
const hair = material(0x2a1c1a)
const dark = material(0x121a22)
const leather = material(0xe4ddd0)

// Elliptical horizontal cuts, with optional forward/back offset in local space.
function tailor(part: Parts, mat: T.Material, cuts: number[][]) {
  part.surface(mat, cuts.map(([y, rx, rz, z = 0]) => Array.from({ length: 21 }, (_, i): Point => {
    const a = i * Math.PI / 10
    return [Math.cos(a) * rx, y, z + Math.sin(a) * rz]
  })))
}

function makeHead() {
  const p = new Parts()
  p.oval(skin, .103, .126, .105, 0, .157, -.02)
  p.box(skin, .162, .144, .158, 0, .102, -.039, .054)
  p.oval(hair, .086, .053, .085, 0, .063, -.043)
  p.oval(skin, .055, .024, .018, 0, .084, -.115)
  p.line(hair, .003, [[-.026, .08, -.131], [0, .077, -.134], [.026, .08, -.131]], 6)
  p.oval(skin, .019, .031, .024, 0, .121, -.127)
  p.oval(hair, .111, .116, .095, 0, .17, .016)
  for (const s of [-1, 1]) {
    p.oval(skin, .019, .033, .022, s * .098, .131, -.003)
    p.box(hair, .015, .056, .033, s * .092, .146, -.041, .006)
    p.box(dark, .077, .045, .019, s * .046, .148, -.12, .009)
    p.line(dark, .005, [[s * .08, .153, -.121], [s * .097, .153, -.066], [s * .105, .158, 0]], 4)
  }
  p.box(dark, .03, .009, .009, 0, .156, -.127)
  // Canvas ball cap.
  p.oval(accent, .123, .097, .137, 0, .218, -.009)
  p.oval(accent, .109, .011, .096, 0, .204, -.123)
  p.oval(rib, .011, .006, .011, 0, .312, -.009)
  p.oval(hair, .043, .027, .01, 0, .181, .113)
  p.box(rib, .089, .018, .01, 0, .169, .121, .004)
  p.line(tee, .005, [[-.03, .221, -.144], [0, .257, -.137], [.03, .221, -.144]], 5)
  return p.fabric(fabric)
}

function makeTorso() {
  const p = new Parts()
  p.oval(jeans, .176, .124, .133, 0, .024, .009)
  p.oval(skin, .076, .131, .077, 0, .647, -.015)
  tailor(p, tee, [[.047, .18, .135], [.115, .172, .131], [.522, .173, .121], [.62, .083, .087]])
  tailor(p, jacket, [
    [.081, .182, .137], [.129, .205, .158], [.184, .208, .151], [.21, .19, .14],
    [.24, .193, .147], [.31, .191, .136], [.432, .217, .153], [.531, .242, .146],
    [.561, .233, .135], [.615, .124, .098], [.632, .07, .071],
  ])
  tailor(p, rib, [[.066, .182, .14], [.112, .198, .159]])
  p.oval(rib, .174, .113, .106, 0, .542, .107)
  p.oval(jacket, .174, .09, .11, 0, .557, .113)
  p.line(rib, .021, [[-.099, .577, -.084], [-.135, .615, .013], [0, .62, .164],
    [.135, .615, .013], [.099, .577, -.084]])
  p.line(rib, .008, [[0, .093, -.151], [0, .132, -.16], [0, .315, -.138], [0, .475, -.158], [0, .613, -.107]])
  for (const s of [-1, 1]) {
    p.line(tee, .004, [[s * .103, .595, -.09], [s * .057, .528, -.144], [s * .036, .419, -.157]])
    p.line(rib, .009, [[s * .114, .18, -.131], [s * .164, .234, -.077], [s * .181, .291, -.044]])
    p.line(tee, .005, [[s * .072, .313, .138], [s * .029, .371, .149], [0, .329, .144]], 4)
  }
  return p.fabric(fabric)
}

function makeLeg(s: number) {
  const p = new Parts()
  tailor(p, jeans, [
    [.053, .085, .097], [-.012, .096, .111], [-.069, .099, .116], [-.188, .092, .095],
    [-.281, .078, .086], [-.334, .082, .092, -.009], [-.359, .074, .076], [-.403, .071, .079],
  ])
  p.oval(denim, .071, .074, .077, 0, -.403, 0)
  p.box(denim, .123, .117, .015, 0, -.03, .105, .007)
  p.line(denim, .004, [[s * .091, 0, 0], [s * .096, -.152, 0], [s * .072, -.395, 0]], 8)
  const thigh = p.fabric(fabric)
  thigh.position.x = s * .095
  tailor(p, jeans, [
    [0, .071, .073], [-.032, .079, .082], [-.056, .068, .073], [-.122, .079, .081, .016],
    [-.266, .058, .063, .005], [-.311, .065, .066], [-.346, .055, .058], [-.361, .061, .064],
  ])
  p.oval(denim, .061, .039, .063, 0, -.353, 0)
  const shin = p.fabric(fabric)
  shin.position.y = -.403
  p.box(dark, .138, .057, .281, 0, -.062, -.06, .026)
  p.box(leather, .142, .038, .286, 0, -.061, -.06, .018)
  p.box(leather, .134, .078, .259, 0, -.025, -.056, .037)
  p.oval(tee, .064, .067, .097, 0, .002, -.019)
  p.box(accent, .117, .031, .03, 0, -.008, .068, .012)
  p.line(accent, .009, [[s * .063, -.035, -.106], [s * .066, .005, -.029], [s * .057, -.006, .05]])
  const foot = p.fabric(fabric)
  foot.position.y = -.394
  foot.rotation.y = -s * .077
  thigh.add(shin)
  shin.add(foot)
  return { thigh, shin, foot }
}

function makeArm(s: number) {
  const p = new Parts()
  p.oval(jacket, .083, .083, .09, 0, 0, 0)
  tailor(p, jacket, [
    [0, .082, .088], [-.107, .08, .085], [-.209, .066, .072], [-.24, .077, .08],
    [-.259, .066, .069], [-.303, .067, .071],
  ])
  p.oval(jacket, .068, .069, .072, 0, -.301, 0)
  if (s === -1) p.box(accent, .01, .05, .079, -.078, -.103, 0, .005)
  const arm = p.fabric(fabric)
  arm.position.set(s * .233, .521, 0)
  arm.rotation.z = s * .127
  tailor(p, jacket, [
    [0, .068, .072], [-.041, .07, .077], [-.071, .066, .07], [-.182, .058, .059],
    [-.205, .061, .065], [-.232, .053, .056],
  ])
  tailor(p, rib, [[-.226, .053, .056], [-.267, .044, .049], [-.268, .027, .031]])
  p.oval(skin, .034, .081, .047, 0, -.303, 0)
  p.oval(skin, .02, .046, .019, -s * .021, -.309, -.04)
  for (let i = 0; i < 4; i++) p.oval(skin, .015, .046, .013, -s * .014, -.361 + i * .005, -.026 + i * .019)
  const wrist = p.fabric(fabric)
  wrist.position.y = -.301
  wrist.rotation.z = -s * .095
  arm.add(wrist)
  return { arm, wrist }
}

export function createAvatar(carBody: T.Group, onLoaded?:(model:T.Group,clips:T.AnimationClip[])=>void) {
  const root = new T.Group()
  const body = makeTorso()
  const head = makeHead()
  head.position.set(0, .612, -.018)
  body.add(head)
  const limbs = [-1, 1].map(s => ({ s, ...makeArm(s), ...makeLeg(s) }))
  for (const { arm, thigh } of limbs) body.add(arm, thigh)
  const shadow = contactShadow(1.08, .914, 2, .57)
  shadow.position.y = .025
  root.add(body, shadow)
  root.visible = false
  let driver: Awaited<ReturnType<typeof import('./driver').loadDriver>> | undefined
  let requested = false
  function requestDriver() {
    if (requested || typeof document === 'undefined') return
    requested = true
    void import('./driver')
      .then(module => module.loadDriver(carBody, root, onLoaded))
      .then(model => {
        driver = model
        if (root.visible) driver.onFoot(0, 0, 0)
        else driver.seated(0, 0)
        body.visible = false
      })
      .catch(error => console.warn('Keeping the procedural character.', error))
  }
  if (typeof window !== 'undefined') {
    if (window.requestIdleCallback) window.requestIdleCallback(requestDriver, { timeout: 3500 })
    else window.setTimeout(requestDriver, 1700)
  }
  let phase = 0, time = 0, stride = 0, air = 0
  return {
    root,
    seated(dt: number, steering: number) {
      driver?.seated(dt, steering)
    },
    update(dt: number, speed: number, altitude: number) {
      requestDriver()
      shadow.position.y = .036 - altitude
      shadow.material.opacity = .57 / (1 + altitude * 3)
      if (driver) return driver.onFoot(dt, speed, altitude)
      time += dt
      stride = T.MathUtils.damp(stride, Math.min(1, speed / 2), 13, dt)
      air = T.MathUtils.damp(air, altitude > .025 ? 1 : 0, 22, dt)
      const run = T.MathUtils.smoothstep(speed, 2, 5.5)
      phase += dt * (6.07 + speed * .991) * stride
      const sway = Math.sin(phase) * stride * (1 - air)
      body.position.y = .88 + .003 * Math.sin(time * 3) + .034 * sway * sway + .018 * run
      body.position.x = .021 * Math.cos(phase) * stride
      body.rotation.set(-.032 - .144 * run - .108 * air, sway * .102, -.025 * sway)
      head.rotation.set(-body.rotation.x, -body.rotation.y + .061 * Math.sin(time * 1.134), 0)
      for (const { s, arm, wrist, thigh, shin, foot } of limbs) {
        const swing = s * sway
        const lift = Math.max(0, s * Math.cos(phase)) ** 2 * stride * (1 - air)
        thigh.rotation.x = swing * (.473 + run * .439) + .113 + .254 * run + (s > 0 ? .91 : -.231) * air
        shin.rotation.x = -.142 - lift * (.691 + 1.165 * run) - .23 * run - .682 * air
        foot.rotation.x = -thigh.rotation.x - shin.rotation.x - .306 * lift - .442 * air
        arm.rotation.x = -.154 - swing * (.467 + run * .399) - .414 * run - s * .623 * air
        arm.rotation.z = s * (.111 + .213 * air + .025 * stride)
        wrist.rotation.x = .263 + .217 * stride + .897 * run + .491 * air
      }
    },
  }
}
