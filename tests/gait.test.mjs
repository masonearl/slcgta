import {readFile} from 'node:fs/promises'
import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {groundGaits, gaitClock, walkingStride} from '../src/game/gait.ts'

test('the shipped character alternates planted feet, knee flexion and arm swing', async () => {
  const bytes = await readFile(new URL('../public/game/driver.glb', import.meta.url))
  // Decode the real skin and rig, skipping only browser texture dependencies.
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  loader.register(() => ({name: 'test-material', loadMaterial: async () => new T.MeshStandardMaterial()}))
  const {scene, animations} = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')
  groundGaits(scene, animations)
  const mixer = new T.AnimationMixer(scene)
  const position = name => scene.getObjectByName(name).getWorldPosition(new T.Vector3())
  const shoes = scene.getObjectByName('Driver_5')
  for (const name of ['Walk', 'Run']) {
    const clip = T.AnimationClip.findByName(animations, name)
    const action = mixer.clipAction(clip).play()
    action.paused = true
    let flexion = 0, extension = 180
    let flight = false
    const plants = []
    for (let i = 0; i < 48; i++) {
      action.time = clip.duration * i / 48
      mixer.update(0)
      scene.updateMatrixWorld(true)
      const knee = position('LeftLeg'), ankle = position('LeftFoot')
      const degrees = T.MathUtils.radToDeg(knee.clone().sub(position('LeftUpLeg')).angleTo(ankle.clone().sub(knee)))
      flexion = Math.max(flexion, degrees)
      extension = Math.min(extension, degrees)
      if (i === 0 || i === 24) {
        const fore = ankle.z - position('RightFoot').z
        const arms = position('LeftHand').z - position('RightHand').z
        assert.ok(fore * arms < -.1, name + ' arms swing opposite to legs')
        if(name==='Walk'){
          const hips=position('LeftUpLeg').z-position('RightUpLeg').z
          const shoulders=position('LeftArm').z-position('RightArm').z
          assert.ok(hips*fore>.008 && shoulders*hips<-.00045,'leading hip and opposite shoulder advance')
        }
      }
      if (name === 'Walk' && i >= 6 && i <= 18) plants.push(ankle.z + walkingStride * i / 48)
      // Measure both shoe soles on the deformed mesh, not just the ankle joints.
      let sole = Infinity
      const point = new T.Vector3()
      for (let j = 0; j < shoes.geometry.attributes.position.count; j += 2) {
        shoes.getVertexPosition(j, point).applyMatrix4(shoes.matrixWorld)
        sole = Math.min(sole, point.y)
      }
      assert.ok(sole >= -.012, name + ' shoe below ground at frame ' + i)
      if (name === 'Walk') assert.ok(sole < .021, 'at least one foot must support the walking body')
      if (sole > .09) flight = true
    }
    assert.ok(extension < 18 && flexion > (name === 'Walk' ? 55 : 100))
    if (name === 'Walk') assert.ok(Math.max(...plants) - Math.min(...plants) < .005, 'stance must not slide')
    else assert.ok(flight, 'sprint must have a flight phase')
    action.stop()
  }
})

test('start, sprint, jump and stop preserve a continuous stride', () => {
  for (const fps of [30, 60, 120]) {
    const update = gaitClock()
    let previous = update(0, 0, 0)
    for (const [speed, altitude] of [[1.68,0],[6.5,0],[6.5,.4],[1.68,0],[0,0]]) {
      for (let i = 0; i < fps; i++) {
        const next = update(1 / fps, speed, altitude)
        if (next.moving > .01) assert.ok((next.phase - previous.phase + 1) % 1 < 2.17 / fps)
        previous = next
      }
      assert.equal(Math.round(previous.running), speed > 3 ? 1 : 0)
      assert.equal(Math.round(previous.air), altitude ? 1 : 0)
      assert.equal(Math.round(previous.moving), speed ? 1 : 0)
    }
  }
})
