import * as T from 'three'
import {Panels} from './blocks/panels'
import type {GroundHeight} from './terrain'
import type {BuildingBounds} from './buildings'

// OSM way 1279087980, looking up from the trailhead. The rock outline
// is mapped. Individual crags, plants, kiosk and timbers are illustrative.
const face=[[6968,13861.5],[6963.4,13852.7],[6961.3,13841.6],[6953.7,13826.1],
  [6943,13826.6],[6932,13833.3],[6936.9,13848.7],[6953,13869.3],[6962,13870.9]]
const path=[[6920,13868],[6922.9,13870.4],[6923.9,13872.7],[6925.9,13880.4],[6927.4,13888],
  [6929.4,13897.9],[6931.3,13912.6],[6932.8,13917.3],[6935.5,13926.3],[6939.5,13938]]

export function trailhead(ground:GroundHeight,obstacles:BuildingBounds[],dusk:{value:number}){
  const group=new T.Group()
  group.name="Mount Olympus Trailhead · Pete’s Rock"
  const rock=new T.DodecahedronGeometry(1,0)
  const stone=new T.MeshLambertMaterial({flatShading:true})
  const pose=new T.Object3D()
  let seed=11482
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  function batch(geometry:T.BufferGeometry){
    const poses:T.Matrix4[]=[],colors:T.Color[]=[]
    return {
      add(color:number,x:number,y:number,z:number,w:number,h:number,d:number,yaw=0,roll=0){
        pose.position.set(x,y,z)
        pose.rotation.set(0,yaw,roll)
        pose.scale.set(w,h,d)
        pose.updateMatrix()
        poses.push(pose.matrix.clone());colors.push(new T.Color(color))
      },
      build(){
        const mesh=new T.InstancedMesh(geometry,stone,poses.length)
        poses.forEach((m,i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,colors[i])})
        mesh.castShadow=mesh.receiveShadow=true
        group.add(mesh)
      }
    }
  }
  // Fracture the rock along inclined strata. Evaluate displacement on
  // position so vertices shared by neighbouring faces never pull apart.
  const outcrop=new T.IcosahedronGeometry(1,3)
  const positions=outcrop.attributes.position
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i)
    const ridge=.084*Math.sin(16*y-6*x+2*z)+.069*Math.sin(9*x+8*z)
    positions.setXYZ(i,x*(1+ridge),y+.075*Math.cos(14*z+x),z*(1+.77*ridge))
  }
  outcrop.computeVertexNormals()
  const boulders=batch(outcrop),scrub=batch(rock),timbers=batch(new T.BoxGeometry())
  const ring=face.map(([x,z])=>new T.Vector2(x,z))
  obstacles.push({minX:6932,maxX:6968,minZ:13826.1,maxZ:13870.9,maxY:ground(6968,13862)+15,footprint:ring})
  for(const [a,b,c] of T.ShapeUtils.triangulateShape(ring,[])){
    const u=ring[a],v=ring[b],w=ring[c]
    const n=Math.ceil(Math.abs((v.x-u.x)*(w.y-u.y)-(v.y-u.y)*(w.x-u.x))*.082)
    for(let j=0;j<n;j++){
      const p=random(),q=random()*(1-p)
      const x=u.x*p+v.x*q+w.x*(1-p-q),z=u.y*p+v.y*q+w.y*(1-p-q)
      const scale=1+random()*3.3
      boulders.add([0xb99e83,0x998372,0x796960,0xd0ba9c,0xa9937b][j%5],
        x,ground(x,z)+1.4,z,.77*scale,scale*(1.37+random()),1.12*scale,.37*random(),-.47-random()*.33)
    }
  }
  // Great Basin scrub gives the driver close, fast-moving depth cues.
  for(let i=0;i<1740;i++){
    const z=i<1650?13689+random()*358:13817+64*random()
    const x=i<1650?6928+random()*143:6922+23*random()
    if(x<6942 && (z<13776||z>13865&&z<13945)&&x<6924+(z-13867)*.28)continue
    const r=.18+random()**2*1.15
    const green=[0x6c703e,0x464c32,0x776335,0x514831,0x66704b,0x909058][i%6]
    scrub.add(green,x,ground(x,z)+r*.3,z,r,r*.89,r*1.36,random()*5,.35)
  }
  // First flight of the mapped spur (1139097484). Lay each step on the DEM.
  for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],[u,v]=path[i],dx=u-x,dz=v-z
    const length=Math.hypot(dx,dz),steps=Math.ceil(length/.48)
    for(let j=0;j<steps;j++){
      const a=x+dx*(j+.5)/steps,b=z+dz*(j+.5)/steps
      timbers.add(j%3===0?0x785637:0xb2926d,a,ground(a,b)-.16,b,1.53,.43,length/steps+.085,Math.atan2(dx,dz))
    }
  }
  const x=6918.6,z=13862,y=ground(x,z)
  const sign=new Panels()
  const board=sign.wall(new T.Vector2(x,z-2.12),new T.Vector2(x,z+2.12),y)
  board.sign('MOUNT OLYMPUS',2.12,1.86,4.1,.68,.15,'#482f20')
  board.sign('T R A I L H E A D     •     1 4 5 5',2.12,1.34,4.1,.4,.15,'#482f20')
  timbers.add(0x543722,x,y+1.64,z,.24,1.29,4.28)
  timbers.add(0x291f19,x,y+2.32,z,.54,.15,4.52)
  for(const s of [-1,1])timbers.add(0x593d26,x,y+.72,z+s*1.68,.25,1.91,.25)
  obstacles.push({minX:x-.15,maxX:x+.15,minZ:z-2.1,maxZ:z+2.1,maxY:y+2.4})
  boulders.build();scrub.build();timbers.build()
  group.add(sign.build(dusk))
  return group
}
