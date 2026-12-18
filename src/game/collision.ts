import * as T from 'three'

import type {Breakable} from './breakables'

export type Strike=(box:Obstacle,speed:number,x:number,z:number,nx:number,nz:number)=>number
export type Obstacle = {
  removed?:boolean
  target?:Breakable
  minX: number
  minZ: number
  maxX: number
  maxZ: number
  minY?: number
  maxY?: number
  vehiclesOnly?: boolean
  footprint?: T.Vector2[]
  residential?: boolean
  // A breached house is a set of surviving wall segments, with an open interior.
  walls?: [T.Vector2,T.Vector2][]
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

  function pushOut(p: T.Vector3, velocity: T.Vector3, r: number, dx = 0, dz = 0, restitution = 0, strike?:Strike) {
    // Keep the accumulator local. Creating a pickup inside a contact can
    // re-enter pushOut to check for a clear spot on the sidewalk.
    let impact = 0
    let current:Obstacle|undefined
    function contact(nx:number,nz:number,depth:number) {
      const inward = Math.min(0, velocity.x * nx + velocity.z * nz)
      impact = Math.max(impact, -inward)
      const keep = current && strike && inward < -4 ?
        strike(current,-inward,p.x+dx-nx*(r-depth),p.z+dz-nz*(r-depth),nx,nz) : 0
      if (!keep) {
        p.x += nx * depth
        p.z += nz * depth
      }
      const impulse = inward * (keep ? 1-keep : inward < -2 ? 1 + restitution : 1)
      velocity.x -= nx * impulse
      velocity.z -= nz * impulse
    }
    for (const b of nearby(p)) {
      if (b.removed || (b.vehiclesOnly && r < .8)) continue
      if (b.maxY !== undefined && b.maxY < p.y) continue
      if (b.minY !== undefined && b.minY > p.y+1.2) continue
      const x = p.x + dx, z = p.z + dz
      const rx = x - clamp(x, b.minX, b.maxX)
      const rz = z - clamp(z, b.minZ, b.maxZ)
      const d2 = rx * rx + rz * rz
      if (d2 >= r * r) continue
      current=b
      if (b.walls) {
        for(const [a,c] of b.walls){
          const u=c.x-a.x,v=c.y-a.y
          const t=clamp(((x-a.x)*u+(z-a.y)*v)/(u*u+v*v||1),0,1)
          const qx=x-a.x-u*t,qz=z-a.y-v*t,d=Math.hypot(qx,qz)
          if(d>=r)continue
          if(d>1e-6)contact(qx/d,qz/d,r-d)
          else{
            const sign=velocity.x*v-velocity.z*u>=0?1:-1
            const scale=sign/(Math.hypot(u,v)||1)
            contact(-v*scale,u*scale,r)
          }
          // Striking this section may replace the entire segment list.
          break
        }
        continue
      }
      if (b.footprint) {
        // The box above is only the broad phase. Resolve against the closest
        // point on the actual wall, including angled lots and recessed doors.
        const ring = b.footprint
        let inside = false, nearest = Infinity, ax = 0, az = 0
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const a = ring[j], c = ring[i]
          const ux = c.x - a.x, uz = c.y - a.y
          if ((a.y > z) !== (c.y > z) && x < a.x + (z - a.y) * ux / uz) inside = !inside
          const t = clamp(((x - a.x) * ux + (z - a.y) * uz) / (ux * ux + uz * uz || 1), 0, 1)
          const qx = x - a.x - t * ux, qz = z - a.y - t * uz
          const d = qx * qx + qz * qz
          if (d < nearest) {nearest = d; ax = qx; az = qz}
        }
        if (!inside && nearest >= r * r) continue
        const dist = Math.sqrt(nearest) * (inside ? -1 : 1)
        if (Math.abs(dist) > 1e-7) {
          contact(ax / dist, az / dist, r - dist)
          continue
        }
      }
      if (d2 > 1e-9) {
        const d = Math.sqrt(d2)
        contact(rx / d, rz / d, r - d)
      } else {
        // A teleport or a very thin wall can put the center inside the box.
        const d = Math.min(x - b.minX, b.maxX - x, z - b.minZ, b.maxZ - z)
        if (d === x - b.minX) contact(-1, 0, r + d)
        else if (d === b.maxX - x) contact(1, 0, r + d)
        else if (d === z - b.minZ) contact(0, -1, r + d)
        else contact(0, 1, r + d)
      }
    }
    current=undefined
    const x = p.x + dx, z = p.z + dz
    if (x < bounds.minX + r) contact(1, 0, bounds.minX + r - x)
    if (x > bounds.maxX - r) contact(-1, 0, x - bounds.maxX + r)
    if (z < bounds.minZ + r) contact(0, 1, bounds.minZ + r - z)
    if (z > bounds.maxZ - r) contact(0, -1, z - bounds.maxZ + r)
    return impact
  }

  // Clip the camera boom at the first actual wall.
  function cameraDistance(p: T.Vector3, dx: number, dz: number, desired: number, height: number) {
    let length = desired
    for (const b of nearby(p)) {
      if (b.removed || b.vehiclesOnly || (b.maxY !== undefined && b.maxY < p.y + height - .2)) continue
      if (b.minY !== undefined && b.minY > p.y + height) continue
      const ix = 1 / (dx || 1e-9), iz = 1 / (dz || 1e-9)
      const x1 = (b.minX - .14 - p.x) * ix, x2 = (b.maxX + .14 - p.x) * ix
      const z1 = (b.minZ - .14 - p.z) * iz, z2 = (b.maxZ + .14 - p.z) * iz
      const near = Math.max(Math.min(x1, x2), Math.min(z1, z2))
      const far = Math.min(Math.max(x1, x2), Math.max(z1, z2))
      if (far < 0 || near > length || near > far) continue
      if (!b.footprint) {
        if (near >= 0) length = Math.min(length, near)
        continue
      }
      const ring = b.footprint, n=b.walls?.length??ring.length
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const a = b.walls?b.walls[i][0]:ring[j], c = b.walls?b.walls[i][1]:ring[i]
        const u = c.x - a.x, v = c.y - a.y
        const cross = dx * v - dz * u
        if (Math.abs(cross) < 1e-8) continue
        const x = a.x - p.x, z = a.y - p.z
        const t = (x * v - z * u) / cross, f = (x * dz - z * dx) / cross
        if (t > 0 && f >= 0 && f <= 1) length = Math.min(length, Math.max(0, t - .16))
      }
    }
    return length
  }

  return { pushOut, cameraDistance }
}
