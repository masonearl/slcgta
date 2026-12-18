import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export type Point = [number, number, number]
export const material = (color: number, roughness = .72, metalness = 0) =>
  new T.MeshStandardMaterial({ color, roughness, metalness })

// Collect a rigid part by material. Hundreds of small trim pieces can share a draw call.
export class Parts {
  private batches = new Map<T.Material, T.BufferGeometry[]>()

  add(geometry: T.BufferGeometry, mat: T.Material, x = 0, y = 0, z = 0) {
    geometry.translate(x, y, z)
    if (!this.batches.has(mat)) this.batches.set(mat, [])
    this.batches.get(mat)!.push(geometry.index ? geometry.toNonIndexed() : geometry)
  }

  box(mat: T.Material, w: number, h: number, d: number, x: number, y: number, z: number, r = 0, tilt = 0) {
    const geometry = r > 0 ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d)
    this.add(geometry.rotateZ(tilt), mat, x, y, z)
  }

  oval(mat: T.Material, w: number, h: number, d: number, x: number, y: number, z: number) {
    this.add(new T.SphereGeometry(1, 16, 12).scale(w, h, d), mat, x, y, z)
  }

  line(mat: T.Material, radius: number, points: Point[], segments = 12) {
    const curve = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)))
    this.add(new T.TubeGeometry(curve, segments, radius, 6, false), mat)
  }

  surface(mat: T.Material, rows: Point[][]) {
    const geometry = new T.BufferGeometry()
    const count = rows[0].length
    const indices: number[] = []
    const uv: number[] = []
    for (let i = 0; i < rows.length; i++) {
      for (let j = 0; j < count; j++) {
        uv.push(j / (count - 1), i / (rows.length - 1))
        if (i && j) {
          const k = i * count + j
          indices.push(k - count - 1, k - count, k, k - count - 1, k, k - 1)
        }
      }
    }
    geometry.setAttribute('position', new T.Float32BufferAttribute(rows.flat(2), 3))
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    this.add(geometry, mat)
  }

  // Fabrics and skin share a roughness model, with colors baked per vertex.
  fabric(shared: T.Material) {
    const fabrics: T.BufferGeometry[] = []
    for (const [mat, geometries] of this.batches) {
      const { r, g, b } = (mat as T.MeshStandardMaterial).color
      for (const geometry of geometries) {
        const color = new Float32Array(geometry.getAttribute('position').count * 3)
        for (let i = 0; i < color.length; i += 3) {
          color[i] = r
          color[i + 1] = g
          color[i + 2] = b
        }
        geometry.setAttribute('color', new T.BufferAttribute(color, 3))
        fabrics.push(geometry)
      }
    }
    this.batches.clear()
    if(fabrics.length)this.batches.set(shared, fabrics)
    return this.build()
  }

  build(group = new T.Group()) {
    for (const [mat, geometries] of this.batches) {
      const mesh = new T.Mesh(mergeGeometries(geometries), mat)
      mesh.castShadow = mesh.receiveShadow = true
      group.add(mesh)
    }
    this.batches.clear()
    return group
  }
}

// Soft contact occlusion remains under moving objects even when dynamic shadows are disabled.
export function contactShadow(width: number, length: number, power: number, alpha: number, wheels=false) {
  const n = 64
  const values = new Uint8Array(n * n * 4)
  for (let i = 0; i < n * n; i++) {
    const x = (i % n + .5) * 2 / n - 1
    const y = (Math.floor(i / n) + .5) * 2 / n - 1
    const body=Math.max(0,1-Math.abs(x)**power-Math.abs(y)**power)**2
    // Bake four denser contact patches into the existing projected shadow.
    // Coordinates are relative to the rectangle, so scaling the car scales
    // the occlusion too. The game hides the whole layer during jumps.
    const tire=wheels?Math.exp(-(((Math.abs(x)-.572)/.118)**2+((Math.abs(y)-.47)/.066)**2)):0
    values[i*4+3]=255*Math.min(1,body+.47*tire)
  }
  const map = new T.DataTexture(values, n, n)
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  const mesh = new T.Mesh(new T.PlaneGeometry(width, length).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ map, transparent: true, opacity: alpha, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }))
  mesh.position.y = .032
  return mesh
}

// Localize ground contact under each shoe instead of sliding one dark disc
// between the heels. Read the final blended pose, including idle and jumps.
export function shoeShadows(parent:T.Group,model:T.Object3D) {
  const forward=Math.cos(model.rotation.y)
  const feet=['LeftFoot','RightFoot'].map(name=>{
    const joint=model.getObjectByName(name)!
    const shade=contactShadow(.32,.49,2,.53)
    parent.add(shade)
    return {joint,shade}
  })
  const point=new T.Vector3()
  function update(lift=0){
    for(const {joint,shade} of feet){
      joint.getWorldPosition(point)
      parent.worldToLocal(point)
      const gap=Math.max(0,point.y+lift-.103)
      shade.visible=gap<.28
      if(!shade.visible)continue
      shade.position.set(point.x,.026-lift,point.z+.052*forward)
      shade.scale.setScalar(1+2.24*gap)
      shade.material.opacity=.55*(1-T.MathUtils.smoothstep(gap,0,.28))
    }
  }
  update.retarget=(actor:T.Object3D)=>{
    for(const foot of feet)foot.joint=actor.getObjectByName(foot.joint.name)!
  }
  return update
}
