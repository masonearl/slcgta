import * as T from 'three'
import { layout, type Sport } from './arena/shared'
import { buildBowl } from './arena/bowl'
import { buildSurface } from './arena/surface'
import { buildMatch } from './arena/match'
import { sidelines } from './arena/bench'

export function createArena(sport: Sport) {
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(52, 1, .075, 210)
  const l = layout(sport)
  const { hockey } = l
  scene.background = new T.Color(0x090e1e)
  scene.fog = new T.FogExp2(0x0e142a, .0063)
  const key = new T.DirectionalLight(0xfff4ec, 1.83)
  key.position.set(-7, 26, 10)
  key.castShadow = true
  key.shadow.mapSize.set(1536, 1024)
  const d = l.goal + 5
  Object.assign(key.shadow.camera, { near: .1, far: 63, left: -d, right: d, top: d * .68, bottom: -d * .68 })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias = .023
  key.shadow.bias = -.00026
  key.shadow.radius = 2
  const rim = new T.DirectionalLight(0xc1dafc, 1.29)
  rim.position.set(10, 18, -19)
  scene.add(key, rim, new T.HemisphereLight(0xf5faff, 0xb6a8b1, 1.52))

  const bowl = buildBowl(scene, l)
  const countdown = buildSurface(scene, l)
  sidelines(scene, l)
  const match = buildMatch(scene, l)
  let seat = 0
  function follow(focus: T.Vector3, aspect: number) {
    const { x, y, z } = focus
    const framed = T.MathUtils.clamp(1.42 / aspect, 1, 1.69)
    let fov: number
    if (seat === 0) {
      camera.position.set(hockey ? 3.1 : 1.94, hockey ? 11.97 : 9.15, hockey ? 29.87 : 23.44)
      camera.lookAt(x * (aspect < 1 ? .84 : .443), (hockey ? 6.03 : 5.21) + y * .137, z * .164)
      fov = hockey ? 54 : 52
    } else if (seat === 1) {
      camera.position.set(hockey ? 10.9 : 6.16, hockey ? 4.31 : 2.57, hockey ? 17.3 : 10.67)
      camera.lookAt(x * .904, .675 + y * .669, z * .705)
      fov = 39
    } else if (seat === 2) {
      camera.position.set(hockey ? 36.14 : 21.49, hockey ? 7.71 : 6.43, hockey ? 11.43 : 7.73)
      camera.lookAt(x * .861, 1.11 + y * .426, z * .743)
      fov = 43
    } else {
      camera.position.set(-.92, 13.74, hockey ? -29.31 : -25.22)
      camera.lookAt(x * .83, 1.35 + y * .174, z * .356)
      fov = 36
    }
    camera.fov = Math.min(81, fov * framed)
    camera.aspect = aspect
    camera.updateProjectionMatrix()
  }

  function update(dt: number, aspect: number) {
    // Preserve pass and score transitions across long rendering frames.
    const count = Math.max(1, Math.ceil(dt * 24))
    for (let i = 1; i < count; i++) match.update(dt / count)
    const { focus, time, celebration, shotClock } = match.update(dt / count)
    countdown?.(shotClock)
    bowl(time, match.score, celebration)
    follow(focus, aspect)
  }
  function dispose() {
    const geometries = new Set<T.BufferGeometry>()
    const materials = new Set<T.Material>()
    const textures = new Set<T.Texture>()
    scene.traverse(node => {
      if (node instanceof T.InstancedMesh) node.dispose()
      if (node instanceof T.Mesh || node instanceof T.Line || node instanceof T.Points) {
        geometries.add(node.geometry)
        for (const mat of Array.isArray(node.material) ? node.material : [node.material]) materials.add(mat)
      }
    })
    for (const geo of geometries) geo.dispose()
    for (const mat of materials) {
      if ('map' in mat && mat.map instanceof T.Texture) textures.add(mat.map)
      mat.dispose()
    }
    for (const tex of textures) tex.dispose()
    key.dispose()
    scene.clear()
  }
  update(0, 16 / 9)
  return { scene, camera, update, changeSeat: () => { seat = (seat + 1) % 4 }, score: match.score, dispose }
}
