import * as T from 'three'
import { contactShadow, material, Parts } from '../game/geometry'
import { buildPlayers, type Athlete } from './players'
import { circle, type Layout } from './shared'

const { clamp, smoothstep, lerp } = T.MathUtils
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z)

// Each play is continuous through a change of possession. Waypoints are in
// attack-relative coordinates so both squads can run a set in either direction.
type Path = [number, number, number][]
const routes: Path[] = [
  [[0, -.863, -.16], [2, -.624, -.08], [4.2, -.08, .17], [6.8, .246, .09], [9.4, .36, -.166], [11.5, .452, .122]],
  [[0, -.707, -.51], [2, -.352, -.596], [4.4, .208, -.572], [6.9, .52, -.592], [8.6, .62, -.717], [11, .809, -.568]],
  [[0, -.584, .56], [2.9, -.16, .63], [5.3, .254, .66], [8.45, .488, .633], [9.7, .552, .577], [11.68, .685, .528]],
  [[0, -.422, -.282], [2.1, -.131, -.292], [4.68, .404, -.217], [6.83, .78, -.036], [8.9, .873, -.25], [11.3, .733, -.133]],
  [[0, -.458, .224], [2.76, .093, .361], [4.4, .42, .219], [6.65, .805, .376], [9.37, .75, .175], [11.46, .866, .261]],
]
const period = 13.55
const release = 10.06
const pass1 = [4.16, 4.86]
const pass2 = [7.01, 7.88]
const gravity = 9.81
const flight = (height: number, target: number, t: number, duration: number) =>
  lerp(height, target, t) + .5 * gravity * duration ** 2 * t * (1 - t)
const fraction = (t: number, a: number, b: number) => clamp((t - a) / (b - a), 0, 1)

function matchBall(scene: T.Scene, hockey: boolean) {
  const p = new Parts()
  if (hockey) {
    p.add(new T.CylinderGeometry(.068, .068, .044, 24), material(0x080912))
  } else {
    const dark = material(0x27130e)
    p.oval(material(0xe85c24, .761), .121, .121, .121, 0, 0, 0)
    for (let i = 0; i < 2; i++) {
      p.add(new T.TorusGeometry(.121, .0037, 4, 36).rotateY(i * Math.PI / 2), dark)
      p.add(new T.TorusGeometry(.108, .0037, 4, 36).rotateX(Math.PI / 2), dark, 0, i ? -.055 : .055)
    }
  }
  const ball = p.build()
  const shade = contactShadow(.66, .60, 2, .52)
  scene.add(ball, shade)
  return { ball, shade }
}

function play(sequence: number, l: Layout) {
  const direction = sequence % 2 === 0 ? 1 : -1
  const side = Math.sin(sequence * 2.131 + 1) < 0 ? -1 : 1
  const fromDeep = sequence % 3 !== 1
  const made = sequence % (l.hockey ? 3 : 5) !== 2
  const hit = release + (l.hockey ? .451 : fromDeep ? 1.237 : 1.042)
  const outcome = v(direction * (l.goal - (made ? 0 : l.hockey ? 1.26 : .202)), l.hockey ? .641 : 3.05, side * (l.hockey ? (made ? .684 : .202) : 0))
  const points = l.hockey ? 1 : fromDeep ? 3 : 2
  return { direction, side, fromDeep, made, hit, outcome, points }
}
type Play = ReturnType<typeof play>

function position(i: number, t: number, plan: Play, l: Layout) {
  const defending = (i < 6) !== (plan.direction > 0)
  const role = i % 6
  const { side, direction } = plan
  if (role === 5) {
    const sign = i === 5 ? -1 : 1
    return v(sign * (l.goal - (defending ? 1.48 : 1.14)), 0, defending ? side * .351 * Math.cos(t * 1.389) : 0)
  }
  const route = routes[role]
  const j = route.findIndex(([end]) => end >= t)
  const [t1, x1, z1] = route[j < 0 ? route.length - 1 : j]
  const [t0, x0, z0] = route[j < 0 ? route.length - 1 : Math.max(0, j - 1)]
  const k = t0 === t1 ? 1 : fraction(t, t0, t1)
  const e = k * .34 + smoothstep(k, 0, 1) * .66
  let x = lerp(x0, x1, e), z = lerp(z0, z1, e)
  if (role === 2) {
    const cut = l.hockey ? .111 : plan.fromDeep ? -.047 : .166
    x += cut * smoothstep(t, 7.1, 9.6)
    z -= (l.hockey ? .15 : plan.fromDeep ? 0 : .21) * smoothstep(t, 7.5, 9.7)
  }
  if (defending) {
    x += (l.hockey ? .093 : .131) + (1 - smoothstep(t, 2.42, 7.16)) * (role === 0 ? .156 : .108)
    z = .836 * z + .024 * Math.sin(i + 1.79 * t)
    x = Math.min(x, l.hockey ? .862 : .977)
    if (role === 0) {
      x = lerp(x, l.hockey ? .81 : .942, smoothstep(t, 9.26, 12.47))
      z = lerp(z, -.073, smoothstep(t, 9.26, 12.47))
    }
  }
  return v(direction * x * l.goal, 0, side * z * l.z)
}

export function buildMatch(scene: T.Scene, l: Layout) {
  const players = buildPlayers(scene, l)
  const { ball, shade } = matchBall(scene, l.hockey)
  const score = { home: 0, away: 0, seconds: l.period }
  const roster: Athlete[] = Array.from({ length: 12 }, () => ({
    x: 0, z: 0, yaw: 0, speed: 0, gait: 0, jump: 0, guard: 0, shooting: 0,
    catching: 0, carry: 0, celebrate: 0,
  }))
  const focus = new T.Vector3()
  const anchors = roster.map(() => new T.Vector3())
  const launch = new T.Vector3(), loose = new T.Vector3()
  let time = 0, possession = 0, plan = play(0, l), previous = play(-1, l)
  let stage = -1, first = true, celebration = false
  const activePoint = (i: number, t: number) => {
    const point = position(i, t, plan, l)
    if (t >= 1.74) return point
    return position(i, period, previous, l).lerp(point, smoothstep(t, 0, 1.74))
  }
  function update(dt: number) {
    time += dt
    const elapsed = time + 3.68 // open already in motion near centre court
    const seq = Math.floor(elapsed / period)
    const t = elapsed % period
    if (seq !== possession) {
      possession = seq
      previous = plan
      plan = play(seq, l)
      loose.copy(ball.position)
    }
    const { direction, made, hit, outcome } = plan
    const onAttack = direction > 0 ? 0 : 6
    const phase = t < pass1[0] ? 0 : t < pass1[1] ? 1 : t < pass2[0] ? 2 : t < pass2[1] ? 3 : t < release ? 4 : t < hit ? 5 : 6
    const carrier = onAttack + Math.floor(phase / 2)
    const scoring = made && phase === 6
    celebration = scoring && t < hit + 1.65
    if (phase !== stage) {
      if (phase % 2 === 1) launch.copy(ball.position)
      if (scoring) {
        if (onAttack === 0) score.home += plan.points
        else score.away += plan.points
      }
      stage = phase
    }
    score.seconds = l.period - Math.floor(time) % l.period
    if (score.seconds === l.period && time > 1 && score.seconds !== l.period - Math.floor(time - dt) % l.period) {
      score.home = score.away = 0
    }
    players.begin()
    for (let i = 0; i < roster.length; i++) {
      const a = roster[i], role = i % 6, goalie = role === 5
      if (goalie && !l.hockey) continue
      const defending = (i < 6) !== (direction > 0)
      const current = activePoint(i, t)
      const velocity = activePoint(i, t + .036).sub(current).multiplyScalar(1 / .036)
      const target = role === 2 && !defending && phase >= 4 ? outcome :
        first ? position(onAttack, t, plan, l) : ball.position
      const attackingRun = !defending && t < 8.81 && phase < 5
      let yaw = Math.atan2(target.x - current.x, target.z - current.z)
      if (goalie) yaw = i === 5 ? Math.PI / 2 : -Math.PI / 2
      else if (i === carrier && phase < 4) {
        const next = activePoint(i + 1, t + .45)
        yaw = Math.atan2(next.x - current.x, next.z - current.z)
      } else if (attackingRun && velocity.length() > 1.66 && role !== (phase + 1) / 2) {
        yaw = Math.atan2(velocity.x, velocity.z)
      }
      const change = yaw - a.yaw
      a.yaw += Math.atan2(Math.sin(change), Math.cos(change)) * (first ? 1 : 1 - Math.exp(-dt * 10))
      a.x = current.x
      a.z = current.z
      a.speed = velocity.length()
      a.gait += (1.84 + 2.18 * a.speed) * dt * (l.hockey ? .468 : 1)
      a.carry = i === carrier && phase < 5 ? 1 : 0
      a.catching = 0
      for (const [j, pass] of [pass1, pass2].entries()) {
        if (i === onAttack + j) a.catching = Math.max(a.catching, smoothstep(t, pass[0] - .267, pass[0]) * (1 - smoothstep(t, pass[0] + .071, pass[0] + .308)))
        if (i === onAttack + j + 1) a.catching = Math.max(a.catching, smoothstep(t, pass[0], pass[1]) * (1 - smoothstep(t, pass[1], pass[1] + .36)))
      }
      const shoot = smoothstep(t, release - .45, release) * (1 - smoothstep(t, release + .102, release + .554))
      a.shooting = !defending && role === 2 ? shoot : 0
      a.jump = !l.hockey && role === 2 ? Math.max(0, 1 - ((t - release - (defending ? .083 : 0)) / .341) ** 2) : 0
      a.guard = defending ? (goalie ? smoothstep(t, 9.9, hit) : smoothstep(t, 3.31, 7.68) * (1 - smoothstep(t, 10.8, 11.82))) : 0
      a.celebrate = !defending && made ? smoothstep(t, hit, hit + .418) * (1 - smoothstep(t, 12.16, 13.47)) : 0
      anchors[i].copy(players.pose(i, a, time))
    }
    players.finish()

    const p = ball.position
    if (phase === 0 || phase === 2 || phase === 4) {
      p.copy(anchors[carrier])
      if (phase === 0 && t < .91) {
        const u = fraction(t, 0, .91)
        p.lerpVectors(loose, anchors[carrier], u)
        if (!l.hockey) p.y = flight(loose.y, anchors[carrier].y, u, .72)
      }
    } else if (phase === 1 || phase === 3) {
      const [start, end] = phase === 1 ? pass1 : pass2
      const u = fraction(t, start, end)
      const receive = anchors[carrier + 1]
      p.lerpVectors(launch, receive, u)
      if (!l.hockey) p.y = flight(launch.y, receive.y, u, end - start)
    } else if (phase === 5) {
      const u = fraction(t, release, hit)
      p.lerpVectors(launch, outcome, u)
      p.y = flight(launch.y, outcome.y, u, hit - release)
    } else if (l.hockey) {
      const u = fraction(t, hit, hit + .47)
      p.copy(outcome)
      p.x += direction * (made ? .568 * (1 - (1 - u) ** 3) : -3.83 * u)
      p.y = Math.max(.032, outcome.y - 2.37 * u * u)
      p.z += plan.side * (made ? -.23 : 2.37) * u
    } else {
      // Impact with the floor loses energy at each bounce under constant gravity.
      const u = t - hit
      const speed = made ? (outcome.y - launch.y) / (hit - release) - gravity * (hit - release) / 2 : 1.26
      let y = outcome.y, vy = speed, remain = u
      for (let i = 0; i < 5; i++) {
        const next = (vy + Math.sqrt(vy * vy + 2 * gravity * (y - .122))) / gravity
        if (next >= remain) {
          y += vy * remain - gravity * remain ** 2 / 2
          break
        }
        remain -= next
        y = .122
        vy = -(vy - gravity * next) * .567
      }
      p.copy(outcome)
      p.y = Math.max(.122, y)
      p.x -= direction * (made ? .391 : 1.135) * u
      p.z -= plan.side * .26 * u
    }
    if (!l.hockey) ball.rotation.z -= dt * direction * 7.36
    shade.position.set(p.x, .016, p.z)
    shade.material.opacity = .54 / (1 + p.y * .64)
    const desired = p.clone()
    desired.y = clamp(desired.y, 1, 3.15)
    if (first) focus.copy(desired)
    focus.lerp(desired, 1 - Math.exp(-dt * 5.23))
    first = false
    return { focus, time, celebration, shotClock: Math.ceil(24 - Math.min(t, hit)) }
  }
  return { update, score }
}
