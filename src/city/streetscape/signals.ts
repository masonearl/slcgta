// The three numbers are columns in the sign texture: red, amber and green.
const red = 0, amber = 1, green = 2
const cycle = 40
const groups = 8
const standOff = 3.05

// Model a northbound green wave on the downtown grid. One roughly 240 m
// block takes 15 seconds at cruising speed. Both approaches to a crossing
// use the same row, with the cross street half a cycle behind.
export function signalPhase(z: number, northSouth: boolean) {
  const block = Math.round((z - 1138) / 241)
  const row = ((block * 3) % groups + groups) % groups
  return 1 + 2 * row + (northSouth ? 0 : 1)
}

export type Approach = {
  road: number, end: number, direction: number, stopAt: number, phase: number,
}
type Light = { stopAt: number, phase: number, aspects: Float32Array }
export type Signals = ReturnType<typeof createSignals>

export function createSignals(approaches: Approach[]) {
  // Phase zero is reserved for static signs. The GPU and cars read the
  // exact same array, advanced only during active game simulation steps.
  const aspects = new Float32Array(1 + 2 * groups)
  let elapsed = 0
  function update(dt: number) {
    elapsed = (elapsed + dt) % cycle
    for (let i = 1; i < aspects.length; i++) {
      const wave = Math.floor((i - 1) / 2) * (cycle / groups)
      // Absorb floating point error at phase boundaries across frame rates.
      const t = (elapsed + wave + (i % 2 === 0 ? cycle / 2 : 0) + 1e-8) % cycle
      // Three seconds of amber followed by two seconds of all-red.
      aspects[i] = t < 15 ? green : t < 18 ? amber : red
    }
  }
  update(0)
  const lanes = new Map<string, Light[]>()
  for (const { road, end, direction, stopAt, phase } of approaches) {
    const key = road + '/' + end + '/' + direction
    if (!lanes.has(key)) lanes.set(key, [])
    lanes.get(key)!.push({ stopAt, phase, aspects })
  }
  function lights(road: number, end: number, direction: number) {
    return lanes.get(road + '/' + end + '/' + direction)
  }
  return { update, aspects, lights }
}

export type SignalLane = {
  length: number, dx: number, dz: number, lights?: Light[], exits: SignalLane[],
}

// Randomly seeded traffic can begin with a bumper straddling the stop
// line. Position that car in the queue before its first simulation step.
export function startingProgress(lane: SignalLane, progress: number) {
  if (lane.lights) {
    for (const light of lane.lights) {
      if (light.aspects[light.phase] === red && progress <= light.stopAt) {
        progress = Math.min(progress, Math.max(0, light.stopAt - standOff))
      }
    }
  }
  return progress
}

// Stop the front bumper before the painted line. Look beyond the current
// segment as OSM often splits a road several times shortly before a light.
export function signalSpeed(lane: SignalLane, next: SignalLane, progress: number,
  speed: number, dt: number) {
  let offset = -progress
  let limit = Infinity
  for (let i = 0; i < 16 && offset < 60; i++) {
    if (lane.lights) {
      for (const light of lane.lights) {
        const aspect = light.aspects[light.phase]
        if (aspect === green) continue
        const gap = offset + light.stopAt - standOff
        // A car already in the crossing must clear it, even after a change.
        if (gap < -0.001) continue
        // Continue through amber only when braking would require a hard
        // stop. Traffic further back begins reducing speed before red.
        // Include the preceding frame's travel in this test. Otherwise a
        // driver almost at rest can change decision in the last few cm.
        if (aspect === amber && speed > 2.5 && gap + speed * 0.1 < speed * speed / 8) continue
        // Comfortable braking at 3.2 m/s², with a discrete step bound for
        // newly spawned cars or vehicles returning to their route.
        const distance = gap < 1e-6 ? 0 : gap
        const braking = Math.max(speed - 5.2 * dt, Math.sqrt(6.4 * distance))
        limit = Math.min(limit, braking, distance / Math.max(dt, 1e-6))
      }
    }
    offset += lane.length
    if (offset >= 60) break
    if (i === 0) {
      lane = next
    } else {
      // The driver's next turn is known. Beyond it only anticipate clear
      // straight continuations, never a red light on a parallel street.
      let ahead: SignalLane | undefined, best = 0.92
      for (const exit of lane.exits) {
        const dot = exit.dx * lane.dx + exit.dz * lane.dz
        if (dot > best) { best = dot; ahead = exit }
      }
      if (!ahead) break
      lane = ahead
    }
  }
  return limit
}
