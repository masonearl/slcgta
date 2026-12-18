import { createServer } from 'vite'
import * as T from 'three'
import assert from 'node:assert/strict'
import { test, after } from 'node:test'
import { readFile } from 'node:fs/promises'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

const modules = await createServer({
  configFile: false, server: {middlewareMode: true, watch: null, hmr: false, ws: false},
  appType: 'custom', cacheDir: 'node_modules/.vite-incidents', optimizeDeps: {noDiscovery: true},
})
after(() => modules.close())
const { createTraffic } = await modules.ssrLoadModule('/src/game/traffic.ts')
const { createGame } = await modules.ssrLoadModule('/src/game.ts')

function loop(obstacles = [], signals) {
  const scene = new T.Scene(), world = {heightAt: () => 0, obstacles}
  const game = createGame(scene, new T.PerspectiveCamera(), world, {x: 164, z: 225, yaw: 0})
  const traffic = createTraffic(scene, world, [[[0,0],[0,450],[380,450],[380,0],[0,0]]], ['Main St'], [7], signals)
  traffic.setBarrierSolver(game.pushOut)
  const { state } = game, events = []
  const unsubscribe = traffic.onIncident(event => events.push(event))
  const types = () => events.map(e => e.type)
  traffic.update(0, state)
  const tick = (seconds, drive) => {
    for (let i = 0; i < Math.round(seconds * 60); ++i) {
      if (drive) game.update(1/60, drive)
      const hit = traffic.update(1/60, state, i % 3 === 2)
      if (hit && drive) game.applyImpact(hit.spin)
    }
  }
  function collide() {
    // The first northbound sedan on the seeded loop is at 382.14, 355.28.
    game.reset({x: 382.14, z: 359.42, yaw: 0})
    state.carVelocity.z = -32
    assert.ok(traffic.update(1/60, state).strength > 15)
    game.reset({x: 372, z: 329, yaw: 0})
  }
  function sedans() {
    const mesh = traffic.group.children[0], cars = []
    for (let n = 0; n < mesh.count; ++n) {
      const car = new T.Matrix4()
      mesh.getMatrixAt(n, car)
      const p = new T.Vector3().setFromMatrixPosition(car)
      if (Math.abs(p.x - 382.14) < .08) cars.push(p.z)
    }
    return cars
  }
  return { traffic, state, tick, game, collide, events, sedans, types, unsubscribe }
}

test('after impact, a driver steps out, uses a phone, then gets back in before traffic resumes', async () => {
  const { traffic, tick, collide, types, sedans, unsubscribe } = loop()
  const bytes = await readFile(new URL('../public/game/driver.glb', import.meta.url))
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  loader.register(() => ({name: 'test-material', loadMaterial: async () => new T.MeshStandardMaterial()}))
  const {scene, animations} = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')
  traffic.setDriver(scene, animations)
  collide()
  tick(2)
  assert.deepEqual(types(), ['horn'], 'stay seated until the car stops')
  tick(4)
  const driver = traffic.group.getObjectByName('Roadside driver')
  assert.ok(driver.visible)
  assert.deepEqual(types(), ['horn', 'exit'])
  const stopped = sedans()[0]
  const jaw=driver.getObjectByName('Jaw'),rest=jaw.quaternion.clone()
  let range=0
  for(let i=0;i<80;i++){tick(.05);range=Math.max(range,jaw.quaternion.angleTo(rest))}
  assert.ok(range>.018,'jaw moves during the call')
  assert.deepEqual(types(), ['horn', 'exit', 'call'])
  const phone = driver.getObjectByName('Phone')
  const head = driver.getObjectByName('Head')
  assert.ok(phone.visible)
  const position = o => o.getWorldPosition(new T.Vector3())
  assert.ok(position(phone).distanceTo(position(head)) < .19)
  tick(6)
  assert.deepEqual(types(), ['horn', 'exit', 'call', 'dispatch'])
  assert.equal(phone.visible, false)
  assert.equal(sedans()[0], stopped)
  tick(6)
  assert.equal(driver.visible, false)
  assert.ok(sedans().some(z => z < stopped - 8 && z > stopped - 18))
  unsubscribe()
})

test('a blocked driver honks twice, but waits quietly at a red light', () => {
  const red = {lights: (r, j, d) => !r && j === 3 && !d ? [{stopAt: 122.29, phase: 1, aspects: new Float32Array(2)}] : undefined}
  for (const signals of [undefined, red]) {
    const {game, tick, types, sedans} = loop([], signals)
    game.reset({x: 382.14, z: 327.71, yaw: 0})
    tick(17)
    assert.deepEqual(types(), signals ? [] : ['horn', 'horn'])
    assert.ok(sedans().some(z => z > 337 && z < 338))
  }
})

test('obstructed doors prompt a passenger-side exit or a call from inside', () => {
  const left = {minX:378, maxX:381, minZ:300, maxZ:310}
  const right = {minX:383.35, maxX:384.5, minZ:300, maxZ:310}
  for (const walls of [[left], [left, right]]) {
    const {collide, tick, types, events} = loop(walls)
    collide()
    tick(16)
    if (walls.length === 1) {
      assert.deepEqual(types(), ['horn', 'exit', 'call', 'dispatch'])
      assert.ok(events[1].x > 383.1)
    } else assert.deepEqual(types(), ['horn', 'call', 'dispatch'])
  }
})

test('the coupe can reverse clear of a struck parked vehicle, with no phantom caller', () => {
  const {game, state, tick, traffic, types} = loop()
  game.reset({x:147.5,z:-5.81,yaw:-Math.PI/2})
  state.carVelocity.set(-4, 0, 0)
  assert.ok(traffic.update(1/60,state).strength > 3)
  tick(2, {forward:-1})
  assert.ok(state.reverse && state.carPosition.x > 152 && state.carVelocity.x > 3)
  tick(14)
  assert.deepEqual(types(), [])
})

test('a roadside driver reacts to a second vehicle and resumes the incident after recovery',()=>{
  const {traffic,game,state,collide,tick,types}=loop()
  collide()
  tick(5.7)
  const driver=traffic.group.getObjectByName('Roadside driver')
  assert.ok(driver.visible)
  const standing=driver.children[1].position.clone()
  game.reset({x:standing.x,z:standing.z+2.52,yaw:0})
  state.carVelocity.z=-9
  traffic.update(1/60,state)
  assert.equal(types().filter(t=>t==='pedestrian').length,1)
  assert.ok(state.carVelocity.z> -9)
  game.reset({x:372,z:329,yaw:0})
  tick(1)
  assert.ok(driver.children[1].position.distanceTo(standing)>1)
  assert.ok(!driver.getObjectByName('Phone').visible)
  tick(20)
  assert.equal(driver.visible,false)
  assert.deepEqual(types().filter(t=>t==='dispatch'),['dispatch'])
})

test('traffic yields to a street-level pedestrian, then resumes under the skybridge',()=>{
  const {traffic,game,tick,sedans}=loop()
  game.reset({x:365,z:330,yaw:0})
  const people=new T.Group(),walker=new T.Group()
  walker.position.set(382.14,0,330)
  people.add(walker)
  traffic.setPedestrians(people)
  tick(4)
  assert.ok(sedans().some(z=>z>335&&z<337),'driver should stop before the pedestrian')
  walker.position.y=6.5
  tick(2.6)
  assert.ok(sedans().some(z=>z>320&&z<329),'traffic must pass below the deck')
})
