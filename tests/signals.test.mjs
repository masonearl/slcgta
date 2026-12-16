import test from 'node:test'
import assert from 'node:assert/strict'
import { createSignals, signalPhase, signalSpeed, startingProgress } from '../src/city/streetscape/signals.ts'

const north = signalPhase(1138, true)
const east = signalPhase(1138, false)
const lane = (length, lights, exits = []) => ({ length, dx: 0, dz: -1, lights, exits })

function intersection(stopAt) {
  const signals = createSignals([{ road: 0, end: 1, direction: 0, stopAt, phase: north }])
  return { signals, approach: lane(110, signals.lights(0, 1, 0)) }
}

test('the visible lights and lane controls share a paused game clock and an all-red interval', () => {
  const { signals, approach } = intersection(90)
  assert.equal(signals.lights(0, 1, 1), undefined)
  assert.equal(approach.lights[0].aspects, signals.aspects)
  const aspects = () => [signals.aspects[north], signals.aspects[east]]
  assert.deepEqual(aspects(), [2, 0])
  signals.update(15)
  assert.deepEqual(aspects(), [1, 0])
  signals.update(0)
  assert.deepEqual(aspects(), [1, 0])
  signals.update(3)
  assert.deepEqual(aspects(), [0, 0])
  signals.update(2)
  assert.deepEqual(aspects(), [0, 2])
  signals.update(20)
  assert.deepEqual(aspects(), [2, 0])
})

test('northbound green progresses a downtown block while cross traffic stays separated', () => {
  const signals = createSignals([])
  const temple = signalPhase(897, true)
  assert.equal(signals.aspects[temple], 0)
  signals.update(15)
  assert.equal(signals.aspects[temple], 2)
  for (let step = 0; step < 400; step++) {
    signals.update(0.1)
    for (let i = 1; i < signals.aspects.length; i += 2) {
      assert.ok(signals.aspects[i] === 0 || signals.aspects[i + 1] === 0)
    }
  }
})

test('phase boundaries agree after several cycles regardless of the simulation rate', () => {
  const initial = createSignals([]).aspects
  for (const rate of [10, 20, 60]) {
    const signals = createSignals([])
    for (let i = 0; i < 120 * rate; i++) signals.update(1 / rate)
    assert.deepEqual(signals.aspects, initial)
  }
})

test('a car spawned at a red stop bar waits behind the line while one already inside clears', () => {
  const { signals, approach } = intersection(35)
  assert.equal(startingProgress(approach, 34), 34)
  signals.update(22)
  assert.equal(startingProgress(approach, 34), 31.95)
  assert.equal(startingProgress(approach, 26), 26)
  assert.equal(startingProgress(approach, 40), 40)
})

test('approaching cars decelerate, hold before the stop bar and resume when green', () => {
  for (const dt of [1 / 120, 1 / 30, 0.1]) {
    const { signals, approach } = intersection(75)
    const exit = lane(80)
    signals.update(20)
    let progress = 0, speed = 15
    for (let i = 0; i < 12 / dt; i++) {
      const limit = signalSpeed(approach, exit, progress, speed, dt)
      speed = Math.min(limit, 15, speed + 3.26 * dt)
      progress += dt * speed
      assert.ok(progress <= 75 - 3.05 + 1e-6)
      signals.update(dt)
    }
    assert.equal(speed, 0)
    assert.ok(Math.abs(progress - 71.95) < 1e-5)
    signals.update(8.1)
    assert.equal(signalSpeed(approach, exit, progress, speed, dt), Infinity)
  }
})

test('cars clear late amber but brake early, even before a short lane split', () => {
  const { signals, approach } = intersection(14)
  const exit = lane(80)
  signals.update(16)
  assert.equal(signalSpeed(approach, exit, 2, 14, 0.05), Infinity)
  assert.ok(signalSpeed(approach, exit, 2, 7, 0.05) < Infinity)
  signals.update(4)
  const previous = lane(6, undefined, [approach])
  assert.ok(signalSpeed(lane(21), previous, 16, 13, 0.05) < 13)
  assert.equal(signalSpeed(approach, exit, 20, 10, 0.05), Infinity)
  assert.equal(signalSpeed(lane(21), exit, 16, 13, 0.05), Infinity)
})

test('drivers finishing an amber stop do not accelerate again in the last few centimeters', () => {
  for (const dt of [1 / 60, 0.05, 0.1]) {
    for (let gap = 3; gap < 7; gap += 0.12) {
      const { signals, approach } = intersection(24)
      signals.update(15)
      const exit = lane(80)
      let progress = 24 - 3.05 - gap, speed = 4
      for (let t = 0; t < 4; t += dt) {
        const limit = signalSpeed(approach, exit, progress, speed, dt)
        speed = Math.min(speed + 3.26 * dt, limit)
        progress += speed * dt
        signals.update(dt)
      }
      assert.equal(speed, 0)
      assert.ok(Math.abs(progress - 20.95) < 1e-5)
    }
  }
})
