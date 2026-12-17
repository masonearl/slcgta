import * as T from 'three'
import { Parts, contactShadow, material, type Point } from './geometry'
import { gaitClock, limb, posture } from './gait'

const fabric = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: .81 })
const jacket = material(0x202531)
const rib = material(0x10151d)
const jeans = material(0x263041)
const denim = material(0x1e2836)
const tee = material(0xd8d1bc)
const accent = material(0xe43817)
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
  tailor(p, accent, [[.081, .192, .152], [.091, .197, .157]])
  tailor(p, accent, [[.501,.24,.153], [.54,.249,.149], [.567,.231,.137], [.616,.126,.099]])
  tailor(p, tee, [[.469,.235,.154], [.483,.238,.153]])
  p.oval(rib, .174, .113, .106, 0, .542, .107)
  p.oval(jacket, .174, .09, .11, 0, .557, .113)
  p.line(rib, .021, [[-.099, .577, -.084], [-.135, .615, .013], [0, .62, .164],
    [.135, .615, .013], [.099, .577, -.084]])
  p.line(rib, .008, [[0, .093, -.151], [0, .132, -.16], [0, .315, -.138], [0, .475, -.158], [0, .613, -.107]])
  for (const s of [-1, 1]) {
    p.line(tee, .004, [[s * .103, .595, -.09], [s * .057, .528, -.144], [s * .036, .419, -.157]])
    p.line(rib, .009, [[s * .114, .18, -.131], [s * .164, .234, -.077], [s * .181, .291, -.044]])
    p.line(tee, .008, [[s * .136, .306, .106], [s * .074, .385, .149], [0, .317, .145]], 4)
    p.line(accent, .007, [[s * .118,.246,.121],[0,.216,.154]])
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
  p.oval(accent, .083, .083, .09, 0, 0, 0)
  tailor(p, accent, [[0,.083,.09],[-.125,.081,.085]])
  tailor(p, tee, [[-.125,.081,.085],[-.162,.079,.083]])
  tailor(p, accent, [[-.162,.079,.083],[-.177,.076,.081]])
  tailor(p, jacket, [
    [0, .082, .088], [-.107, .08, .085], [-.209, .066, .072], [-.24, .077, .08],
    [-.259, .066, .069], [-.303, .067, .071],
  ])
  p.oval(jacket, .068, .069, .072, 0, -.301, 0)
  p.box(rib, .01, .038, .089, s*.079, -.076, 0, .005)
  for(const z of [-.025,0,.025]) p.box(tee,.009,.022,.012,s*.081,-.076,z)
  const arm = p.fabric(fabric)
  arm.position.set(s * .233, .521, 0)
  arm.rotation.z = s * .127
  tailor(p, jacket, [
    [0, .068, .072], [-.041, .07, .077], [-.071, .066, .07], [-.182, .058, .059],
    [-.205, .061, .065], [-.232, .053, .056],
  ])
  tailor(p, rib, [[-.226, .053, .056], [-.267, .044, .049], [-.268, .027, .031]])
  p.line(accent,.017,[[s*.059, 0, 0], [s*.057,-.08,0], [s*.042,-.217,0]])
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
  const shadow = contactShadow(1.26, 1.4, 2, .19)
  shadow.position.y = .025
  root.add(body, shadow)
  root.visible = false
  let driver: Awaited<ReturnType<typeof import('./driver').loadDriver>> | undefined
  function requestDriver(): Promise<void> {
    if (typeof document === 'undefined') return Promise.resolve()
    return import('./driver')
      .then(module => module.loadDriver(carBody, root, onLoaded))
      .then(model => {
        driver = model
        if (root.visible) driver.onFoot(0, 0, 0)
        else driver.seated(0, 0)
        body.visible = false
      })
      .catch(error => console.warn('Keeping the procedural character.', error))
  }
  const ready = requestDriver()
  const gait = gaitClock()
  let time = 0
  return {
    root,
    ready,
    seated(dt: number, steering: number) {
      driver?.seated(dt, steering)
    },
    update(dt: number, speed: number, altitude: number) {
      shadow.position.y = .036 - altitude
      shadow.material.opacity = .19 / (1 + altitude * 3)
      if (driver) return driver.onFoot(dt, speed, altitude)
      time += dt
      const { phase, moving, running, air } = gait(dt, speed, altitude)
      const { lerp, clamp } = T.MathUtils
      const { shift, height } = posture(phase, running)
      const twist = Math.cos(phase * Math.PI * 2) * moving
      const idle = .878 + Math.sin(time * 3) * .002
      body.position.y = lerp(lerp(idle, height * .888, moving), .858, air)
      body.position.x = shift * moving * (1 - air)
      body.rotation.set(-.042 - .166 * running - .093 * air, twist * .096, -.014 * twist)
      head.rotation.set(-body.rotation.x * .815, -body.rotation.y + .053 * Math.sin(time * 1.134), 0)
      for (const { s, arm, wrist, thigh, shin, foot } of limbs) {
        const cycle = limb(phase + (s > 0 ? .5 : 0), running)
        // Solve the shorter procedural legs in the sagittal plane. The root
        // leans forward, so cancel its rotation before applying the joint angles.
        const forward = lerp(0, cycle.forward * .887, moving) - s * .095 * Math.sin(body.rotation.y)
        const down = body.position.y - lerp(.092, .092 + (cycle.height - .097) * .895, moving)
        const upper = .403, lower = .394
        const distanceSquared = forward * forward + down * down
        const knee = Math.acos(clamp((distanceSquared - upper ** 2 - lower ** 2) / (2 * upper * lower), -.99, .995))
        const angle = Math.atan2(forward, down) + Math.atan2(lower * Math.sin(knee), upper + lower * Math.cos(knee))
        thigh.rotation.x = lerp(angle, .847 + .186 * s, air) - body.rotation.x
        shin.rotation.x = -lerp(knee, 1.028, air)
        foot.rotation.x = -thigh.rotation.x - shin.rotation.x - body.rotation.x - lerp(cycle.pitch * moving, .315, air)
        arm.rotation.x = lerp(lerp(-.151, cycle.arm, moving), .834 - .23 * s, air) - body.rotation.x
        arm.rotation.z = s * (.121 + .193 * air + .024 * moving)
        wrist.rotation.x = lerp(lerp(.267, cycle.elbow, moving), .527, air)
      }
    },
  }
}
