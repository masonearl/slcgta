// Longitudinal dynamics, in metres, kilograms and seconds. A 1.55 tonne
// road car with a power limit at the wheels, dry tires and automatic hill hold.
export const gravity = 9.80665
export const curbMass = 1550
export const gripLimit = 1.16 * gravity
const brakeLimit = 1.04 * gravity
export function drivetrain(v:number, throttle:number, handbrake:boolean, grade:number, dt:number) {
  const speed = Math.abs(v)
  const braking = throttle * v < 0
  const power = throttle >= 0 ? 225000 : 70000
  const engine = Math.min(throttle >= 0 ? 7.7 : 4.8, power / (curbMass * Math.max(.1, speed)))
  const thrust = handbrake ? 0 : throttle * (braking ? brakeLimit : engine)
  const incline = gravity * grade / Math.hypot(1, grade)
  const aero = .5 * 1.2 * .69 / curbMass * speed * speed
  const rolling = .014 * gravity + (!throttle ? .52 : 0)
  const resistance = aero + rolling + (handbrake ? 7.4 : 0)
  const pull = v + (thrust - incline) * dt
  let next = Math.sign(pull) * Math.max(0, Math.abs(pull) - resistance * dt)
  // Do not change direction during a brake step. Reverse engages at rest.
  if (braking && next * v < 0 || !throttle && speed < .08) next = 0
  next = Math.min(63, Math.max(-13, next))
  return {next, braking, acceleration: dt > 0 ? (next - v) / dt : 0}
}

// Limit steering to what the contact patches can deliver. Reserve some
// lateral force to catch existing slip as the throttle or wheel changes.
export function steeringRate(angle:number,v:number,acceleration:number,handbrake:boolean){
  const desired=Math.tan(angle)*v/2.77
  const available=Math.sqrt(Math.max(1,gripLimit**2-acceleration**2))
  const limit=handbrake?1.65:Math.min(1.62,.90*available/Math.max(1,Math.abs(v)))
  return Math.min(limit,Math.max(-limit,desired))
}

// A friction circle limits combined cornering and braking. Loose rear grip
// under the handbrake lets the chassis rotate as it slides.
export function tireSlip(v:number, acceleration:number, loose:boolean, dt:number) {
  const available = Math.sqrt(Math.max(1, gripLimit ** 2 - acceleration ** 2))
  const limit = (loose ? 5.7 : available) * dt
  const correction = Math.min(limit, Math.abs(v) * (1 - Math.exp(-(loose ? 4.5 : 24) * dt)))
  return v - Math.sign(v) * correction
}
