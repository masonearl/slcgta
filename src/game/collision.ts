import * as T from 'three'

export type Obstacle = {
  minX: number
  minZ: number
  maxX: number
  maxZ: number
  maxY?: number
}

const cell = 48
const empty: Obstacle[] = []
const key = (x: number, z: number) => x * 4096 + z

/**
 * Pad each obstacle by more than the maximum camera boom. Foot, car and camera
 * queries can then share a single cell without allocation or duplicate contacts.
 */
export function collisionGrid(obstacles: Obstacle[], bounds: Obstacle) {
  const grid = new Map<number, Obstacle[]>()
  for (const box of obstacles) {
    for (let i = Math.floor((box.minX - 16) / cell); i <= Math.floor((box.maxX + 16) / cell); i++) {
      for (let j = Math.floor((box.minZ - 16) / cell); j <= Math.floor((box.maxZ + 16) / cell); j++) {
        const k = key(i, j)
        if (!grid.has(k)) grid.set(k, [])
        grid.get(k)!.push(box)
      }
    }
  }

  const nearby = (p: T.Vector3) => grid.get(key(Math.floor(p.x / cell), Math.floor(p.z / cell))) ?? empty
  const clamp = T.MathUtils.clamp

  function contact(p: T.Vector3, velocity: T.Vector3, nx: number, nz: number, depth: number) {
    p.x += nx * depth
    p.z += nz * depth
    const inward = Math.min(0, velocity.x * nx + velocity.z * nz)
    velocity.x -= nx * inward
    velocity.z -= nz * inward
  }

  function pushOut(p: T.Vector3, velocity: T.Vector3, r: number, dx = 0, dz = 0) {
    for (const b of nearby(p)) {
      if (b.maxY !== undefined && b.maxY < p.y) continue
      const x = p.x + dx, z = p.z + dz
      const rx = x - clamp(x, b.minX, b.maxX)
      const rz = z - clamp(z, b.minZ, b.maxZ)
      const d2 = rx * rx + rz * rz
      if (d2 >= r * r) continue
      if (d2 > 1e-9) {
        const d = Math.sqrt(d2)
        contact(p, velocity, rx / d, rz / d, r - d)
      } else {
        // A teleport or a very thin wall can put the center inside the box.
        const d = Math.min(x - b.minX, b.maxX - x, z - b.minZ, b.maxZ - z)
        if (d === x - b.minX) contact(p, velocity, -1, 0, r + d)
        else if (d === b.maxX - x) contact(p, velocity, 1, 0, r + d)
        else if (d === z - b.minZ) contact(p, velocity, 0, -1, r + d)
        else contact(p, velocity, 0, 1, r + d)
      }
    }
    const x = p.x + dx, z = p.z + dz
    if (x < bounds.minX + r) contact(p, velocity, 1, 0, bounds.minX + r - x)
    if (x > bounds.maxX - r) contact(p, velocity, -1, 0, x - bounds.maxX + r)
    if (z < bounds.minZ + r) contact(p, velocity, 0, 1, bounds.minZ + r - z)
    if (z > bounds.maxZ - r) contact(p, velocity, 0, -1, z - bounds.maxZ + r)
  }

  // Test a horizontal boom against axis-aligned building footprints.
  function cameraDistance(p: T.Vector3, dx: number, dz: number, desired: number, height: number) {
    let length = desired
    for (const b of nearby(p)) {
      if (b.maxY !== undefined && b.maxY < p.y + height - .2) continue
      const ix = 1 / (dx || 1e-9), iz = 1 / (dz || 1e-9)
      const x1 = (b.minX - .14 - p.x) * ix, x2 = (b.maxX + .14 - p.x) * ix
      const z1 = (b.minZ - .14 - p.z) * iz, z2 = (b.maxZ + .14 - p.z) * iz
      const near = Math.max(Math.min(x1, x2), Math.min(z1, z2))
      const far = Math.min(Math.max(x1, x2), Math.max(z1, z2))
      if (near >= 0 && near <= far) length = Math.min(length, near)
    }
    return length
  }

  return { pushOut, cameraDistance }
}
