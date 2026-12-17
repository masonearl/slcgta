// Longitudinal dynamics, in metres, kilograms and seconds. A 1.55 tonne
// road car with a power limit at the wheels, dry tires and automatic hill hold.
export const gravity = 9.80665
export const curbMass = 1550
export const gripLimit = 1.16 * gravity
// Stronger longitudinal grip for an emergency stop. Keep a little lateral
// authority under hard braking so the driver can still dodge an obstacle.
const brakeLimit = 1.30 * gravity
function lateralGrip(acceleration:number) {
  const fraction=acceleration<0 ? -acceleration/(brakeLimit+1.1) : acceleration/gripLimit
  return gripLimit*Math.sqrt(Math.max(.01,1-fraction*fraction))
}
export function drivetrain(v:number, throttle:number, handbrake:boolean, grade:number, dt:number, powerScale=1) {
  const speed = Math.abs(v)
  const braking = throttle * v < 0
  const power = throttle >= 0 ? 225000*powerScale : 70000
  const engine = Math.min(throttle >= 0 ? 7.7*powerScale : 4.8, power / (curbMass * Math.max(.1, speed)))
  const thrust = handbrake ? 0 : throttle * (braking ? brakeLimit : engine)
  const incline = gravity * grade / Math.hypot(1, grade)
  const aero = .5 * 1.2 * .69 / curbMass * speed * speed
  const rolling = .014 * gravity + (!throttle ? .52 : 0)
  const resistance = aero + (handbrake ? brakeLimit + .014 * gravity : rolling)
  const pull = v + (thrust - incline) * dt
  let next = Math.sign(pull) * Math.max(0, Math.abs(pull) - resistance * dt)
  // Do not change direction during a brake step. Reverse engages at rest.
  if (braking && next * v < 0 || !throttle && speed < .08) next = 0
  next = Math.min(63, Math.max(-13, next))
  return {next, braking, acceleration: dt > 0 ? (next - v) / dt : 0}
}

export const wheelbase = 2.77
const fullLock = 35 * Math.PI / 180

// Keep the whole rack for parking maneuvers. For faster turns, use the
// bicycle model's a = v² tan(delta) / wheelbase to scale the input range.
export function steeringLock(speed:number, handbrake:boolean) {
  return Math.min(fullLock, Math.atan2(wheelbase * gripLimit * (handbrake ? 1.35 : 1), speed * speed))
}

// A held key is a request for a tight circle. Ease off the gas as the
// front tires load up, otherwise W + D accelerates out of the U-turn.
// Preserve all braking input, and give the gas back as the wheel unwinds.
export function cornerThrottle(v:number, throttle:number, turn:number) {
  if (throttle * v <= 0) return throttle
  const load = v * v * Math.tan(fullLock) / (wheelbase * gripLimit)
  const tight = Math.min(1, Math.max(0, (Math.abs(turn) - .55) / .45))
  const ease = Math.min(1, Math.max(0, (load - .41) / .39))
  return throttle * (1 - tight * ease)
}

// Limit steering to what the contact patches can deliver. Reserve some
// lateral force to catch existing slip as the throttle or wheel changes.
export function steeringRate(angle:number,v:number,acceleration:number,handbrake:boolean,base=wheelbase){
  const desired=Math.tan(angle)*v/base
  const available=lateralGrip(acceleration)
  const limit=handbrake?1.65:Math.min(1.62,.90*available/Math.max(1,Math.abs(v)))
  return Math.min(limit,Math.max(-limit,desired))
}

// A friction ellipse limits combined cornering and braking. Loose rear grip
// under the handbrake lets the chassis rotate as it slides.
export function tireSlip(v:number, acceleration:number, loose:boolean, dt:number) {
  const available = lateralGrip(acceleration)
  const limit = (loose ? 5.7 : available) * dt
  const correction = Math.min(limit, Math.abs(v) * (1 - Math.exp(-(loose ? 4.5 : 24) * dt)))
  return v - Math.sign(v) * correction
}

// With power and steering held, feed torque through the rear wheels instead
// of applying the parking brake. Track heading and motion separately so the
// tail steps out without accelerating the car sideways on every tick.
export function driftArc(speed:number,slip:number,steer:number,throttle:number,grade:number,dt:number) {
  const load=Math.min(1,speed/6)
  // Curve the velocity vector into the turn first. The chassis rotates
  // farther to let the rear slide out. Adding slip directly to travel
  // used to swing the entire car across the opposite lane at speed.
  const turn=steer*load*Math.min(1.37,gripLimit/Math.max(1,speed))*dt
  const target=-steer*load*Math.min(.52,10/Math.max(1,speed))
  const change=Math.max(-1.48*dt,Math.min(1.48*dt,(target-slip)*(1-Math.exp(-3.9*dt))))
  const angle=slip+change
  const thrust=throttle*Math.min(7.4,145/Math.max(1,speed))
  const acceleration=thrust-.21-.018*speed**2-.11*speed*Math.abs(steer)-gravity*grade
  return {speed:Math.max(0,speed+Math.max(-6,acceleration)*dt),angle,turn,acceleration:Math.max(-6,acceleration)}
}
