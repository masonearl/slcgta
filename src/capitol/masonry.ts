import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export type Profile = Array<[radius: number, y: number]>

// Repeating granite laid in alternating courses. All texture data is generated here.
function ashlar(round = false, rough = false) {
  const size = 512
  const data = new Uint8Array(size * size * 4)
  let seed = 1916
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const blocks = Array.from({ length: 8 * 4 }, () => 242 + random() * 9)
  for (let y = 0; y < size; y++) {
    const row = Math.floor(y / 64)
    for (let x = 0; x < size; x++) {
      const col = (x + (row % 2) * 64) % size
      const joint = (!round && col % 128 === 0) || y % 64 === 0
      const bevel = (!round && col % 128 === 1) || y % 64 === 1
      const shade = blocks[row * 4 + Math.floor(col / 128)]
      let level = joint ? 165 : bevel ? 255 : shade + (random() - 0.5) * 42
      if (rough) {
        // Rusticated basement blocks have broad irregular chisel marks along
        // the lower edge. The same relief drives the bump map.
        const u = col % 128
        const v = y % 64
        const edge = Math.min(u, 128 - u, 64 - v, v - 5 + Math.cos(x * 0.29) * 3)
        level += Math.min(0, edge + random() * 5 - 7) * 5 + (random() - 0.5) * 42
      }
      const start = (y * size + x) * 4
      data[start] = data[start + 1] = data[start + 2] = Math.min(255, level)
      data[start + 3] = 255
    }
  }
  const map = new THREE.DataTexture(data, size, size, THREE.RGBAFormat)
  map.colorSpace = THREE.SRGBColorSpace
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.magFilter = THREE.LinearFilter
  map.anisotropy = 4
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

// Thin horizontal venetian blinds behind the reflective glazing.
function blinds() {
  const values = new Uint8Array(256 * 4)
  for (let i = 0; i < 256; i++) {
    const t = i / 255
    const level = (i % 4 ? 244 : 154) * (1 - 0.36 * t * t)
    values.set([level, level, level, 255], i * 4)
  }
  const map = new THREE.DataTexture(values, 1, 256)
  map.magFilter = THREE.LinearFilter
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

const scale = new THREE.Vector3()
export const stone = 0xd7d3c9
export const trim = 0xe3dfd6
export const shade = 0xb8b5ae
export const recess = 0x888880
export const bronze = 0x39393a
export const copper = 0x514d4c
export const gold = 0xdeb86b

type Batch = {
  material: THREE.Material
  items: Array<{ matrix: THREE.Matrix4, tint: number }>
}

// Each repeated prototype has one instanced draw, including its local transforms.
// The same facade code can build all four elevations and both circular galleries.
export class Masonry {
  readonly group = new THREE.Group()
  private readonly batches = new Map<THREE.BufferGeometry, Batch>()
  private readonly granite = new THREE.MeshStandardMaterial({ roughness: 0.89 })
  readonly masonry = new THREE.MeshStandardMaterial({ roughness: 0.92, map: ashlar() })
  readonly shaft = new THREE.MeshStandardMaterial({ roughness: 0.78, map: ashlar(true) })
  private readonly rock = ashlar(false, true)
  private readonly basement = new THREE.MeshStandardMaterial({
    roughness: 0.91, map: this.rock, bumpMap: this.rock, bumpScale: 0.25,
  })
  private readonly glass = new THREE.MeshStandardMaterial({
    roughness: 0.18, metalness: 0.16, emissive: 0x1a2430, map: blinds(),
  })
  private readonly boxShape = new THREE.BoxGeometry()
  private readonly detailShape = new THREE.BoxGeometry()
  private readonly paneShape = new THREE.BoxGeometry()
  private readonly orbShape = new THREE.IcosahedronGeometry(1, 0)
  private readonly laurel = new THREE.TorusGeometry(0.36, 0.12, 5, 16)
  private readonly shapes = new Map<string, THREE.BufferGeometry>()
  private readonly distant = new Map<THREE.BufferGeometry, THREE.BufferGeometry>()
  private transform = new THREE.Matrix4()

  turn(angle: number, build: () => void, x = 0, z = 0) {
    const parent = this.transform
    const local = new THREE.Matrix4().makeRotationY(angle).setPosition(x, 0, z)
    this.transform = new THREE.Matrix4().multiplyMatrices(parent, local)
    build()
    this.transform = parent
  }

  mesh(geometry: THREE.BufferGeometry, tint: number, x: number, y: number, z: number,
    w = 1, h = 1, d = 1, roll = 0, material: THREE.Material = this.granite) {
    let batch = this.batches.get(geometry)
    if (!batch) {
      batch = { material, items: [] }
      this.batches.set(geometry, batch)
    }
    const matrix = new THREE.Matrix4().makeRotationZ(roll)
      .scale(scale.set(w, h, d)).setPosition(x, y, z).premultiply(this.transform)
    batch.items.push({ matrix, tint })
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number, tint = stone, roll = 0) {
    const detail = Math.max(w, h, d) < 1.44 || Math.min(w, h, d) < 0.12
    this.mesh(detail ? this.detailShape : this.boxShape, tint, x, y, z, w, h, d, roll)
  }

  orb(x: number, y: number, z: number, w: number, h: number, d: number, tint = trim, roll = 0) {
    this.mesh(this.orbShape, tint, x, y, z, w, h, d, roll)
  }

  pane(x: number, y: number, z: number, w: number, h: number, tint: number) {
    this.mesh(this.paneShape, tint, x, y, z, w, h, 0.09, 0, this.glass)
  }

  // Reduced relief of the granite wreath in sheet 146, Utah Archives 1135/65.
  wreath(x: number, y: number, z: number, size: number) {
    this.mesh(this.laurel, 0xc2bfb5, x, y, z, size, size, size)
    this.box(x, y + 0.36 * size, z + 0.05, 0.17, 0.19, 0.17, trim, 0.6)
  }

  wall(x: number, y: number, z: number, w: number, h: number, d: number, tint: number, rough = false) {
    const key = [w, h, d, rough].join('/')
    let shape = this.shapes.get(key)
    if (!shape) {
      shape = new THREE.BoxGeometry(w, h, d)
      const { uv, normal } = shape.attributes
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, uv.getX(i) * (normal.getX(i) ? d : w) / 5,
          uv.getY(i) * (normal.getY(i) ? d : h) / 5)
      }
      this.shapes.set(key, shape)
    }
    this.mesh(shape, tint, x, y, z, 1, 1, 1, 0, rough ? this.basement : this.masonry)
  }

  lathe(profile: Profile, segments = 24, distant?: Profile) {
    const shape = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments)
    if (distant) this.distant.set(shape, this.lathe(distant, 8))
    return shape
  }

  finish() {
    this.group.name = 'Utah State Capitol'
    const detail = new THREE.Group()
    const simplified = new THREE.Group()
    const lod = new THREE.LOD()
    lod.addLevel(detail, 0)
    lod.addLevel(simplified, 300, 0.07)
    this.group.add(lod)
    const color = new THREE.Color()
    const singles = new Map<THREE.Material, THREE.BufferGeometry[]>()
    for (const [geometry, { material, items }] of this.batches) {
      // Bake the unique architectural pieces together, including the stepped drum.
      if (items.length <= 2) {
        const list = singles.get(material) ?? []
        singles.set(material, list)
        for (const { matrix, tint } of items) {
          const part = geometry.index ? geometry.toNonIndexed() : geometry.clone()
          part.applyMatrix4(matrix)
          const colors = new Float32Array(part.attributes.position.count * 3)
          color.setHex(tint)
          for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i)
          part.setAttribute('color', new THREE.BufferAttribute(colors, 3))
          list.push(part)
        }
        continue
      }
      const mesh = new THREE.InstancedMesh(geometry, material, items.length)
      items.forEach(({ matrix, tint }, i) => {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, color.setHex(tint))
      })
      mesh.castShadow = material !== this.glass
      mesh.receiveShadow = true
      mesh.computeBoundingSphere()
      // From downtown retain the individual columns, omit capitals, railings
      // and mouldings, and keep the same roofline and windows at either distance.
      const distant = this.distant.get(geometry)
      if (distant) {
        detail.add(mesh)
        const simple = new THREE.InstancedMesh(distant, this.granite, items.length)
        simple.instanceMatrix = mesh.instanceMatrix
        simple.instanceColor = mesh.instanceColor
        simple.receiveShadow = simple.castShadow = true
        simplified.add(simple)
      } else if (geometry === this.detailShape || geometry === this.orbShape || !geometry.attributes.uv ||
          geometry instanceof THREE.TorusGeometry || geometry instanceof THREE.TubeGeometry) {
        detail.add(mesh)
      } else this.group.add(mesh)
    }
    for (const [material, parts] of singles) {
      const surface = material.clone()
      surface.vertexColors = true
      const mesh = new THREE.Mesh(mergeGeometries(parts), surface)
      mesh.castShadow = mesh.receiveShadow = true
      mesh.geometry.computeBoundingSphere()
      this.group.add(mesh)
    }
    return this.group
  }
}
