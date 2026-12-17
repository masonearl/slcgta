import * as T from 'three'
import type {Obstacle} from './collision'

// Ownership survives batching. The city still draws one mesh per material
// and tile. Only a struck object needs to copy its local rest positions.
export type Range={mesh:T.Mesh,first:number,end:number}
export type Breakable={
  kind:'tree'|'lamp'|'fixture'|'building'
  pieces?:Range[]
  object?:T.Object3D
  members?:Obstacle[]
  lamp?:number
  detailed?:boolean
}

export function landmark(obstacles:Obstacle[],build:()=>T.Group) {
  const first=obstacles.length
  const object=build()
  const members=obstacles.slice(first)
  const target:Breakable={kind:'building',object,members}
  for(const b of members)b.target=target
  return object
}

// Distance to a footprint's boundary, including concave edges. A point
// inside a building has distance zero even in a recessed store entrance.
export function gap(box:Obstacle,x:number,z:number,limit=2){
  const dx=Math.max(0,box.minX-x,x-box.maxX)
  const dz=Math.max(0,box.minZ-z,z-box.maxZ)
  if(!box.footprint||dx>limit||dz>limit)return Math.hypot(dx,dz)
  let inside=false,shortest=Infinity
  const ring=box.footprint
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[j],b=ring[i],u=b.x-a.x,v=b.y-a.y
    if((a.y>z)!==(b.y>z)&&x<a.x+(z-a.y)*u/v)inside=!inside
    const t=T.MathUtils.clamp(((x-a.x)*u+(z-a.y)*v)/(u*u+v*v||1),0,1)
    shortest=Math.min(shortest,(x-a.x-u*t)**2+(z-a.y-v*t)**2)
  }
  return inside?0:Math.sqrt(shortest)
}
