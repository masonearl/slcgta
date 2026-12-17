import * as T from 'three'
import type {Obstacle} from './collision'
import type {Range} from './breakables'
import {gap} from './breakables'
import type {World} from '../game'

type Occupants={carPosition:T.Vector3;walkerPosition:T.Vector3;mode:string}
type Hole={edge:number;left:number;right:number;top:number}
type Job={holes:Hole[];original:Float32Array;age:number;crew:T.InstancedMesh;patch:T.Mesh;piece:Range}

// The generic house batch stores one quad per footprint edge, then the roof.
// Substitute just the breached quads. Interpolate the original facade data so
// the windows and courses continue across the cuts without stretching.
function rebuild(box:Obstacle,job:Job){
  const {holes,piece,original,patch}=job
  const ring=box.footprint!,g=piece.mesh.geometry
  const position=g.getAttribute('position') as T.BufferAttribute
  const verts:number[]=[],colors:number[]=[],uv:number[]=[]
  const walls:NonNullable<Obstacle['walls']>=[]
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length]
    const cuts=holes.filter(h=>h.edge===i).sort((a,b)=>a.left-b.left)
    if(!cuts.length){walls.push([a,b]);continue}
    const first=piece.first+i*4
    for(let j=0;j<4;j++)position.setXYZ(first+j,a.x,original[12*i+1],a.y)
    const lo=original[12*i+1],hi=original[12*i+7]
    const point=(t:number)=>a.clone().lerp(b,t)
    function quad(l:number,r:number,bottom:number){
      if(r-l<.0001||bottom>=hi)return
      const f=g.getAttribute('faceData'),c=g.getAttribute('color')
      for(const k of [0,1,2,0,2,3]){
        const t=k===0||k===3?l:r,y=k<2?bottom:hi,p=point(t)
        verts.push(p.x,y,p.y)
        colors.push(c.getX(first),c.getY(first),c.getZ(first))
        uv.push(T.MathUtils.lerp(f.getX(first),f.getX(first+1),t),
          T.MathUtils.lerp(f.getY(first),f.getY(first+2),(y-lo)/(hi-lo)),f.getZ(first),f.getW(first))
      }
    }
    let t=0
    function solid(to:number){
      if(to>t){walls.push([point(t),point(to)]);quad(t,to,lo)}
    }
    for(const cut of cuts){
      solid(cut.left)
      quad(Math.max(t,cut.left),cut.right,cut.top)
      t=Math.max(t,cut.right)
    }
    solid(1)
  }
  box.walls=walls
  position.addUpdateRange(piece.first*3,original.length)
  position.needsUpdate=true
  patch.geometry.dispose()
  const geo=patch.geometry=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('faceData',new T.Float32BufferAttribute(uv,4))
  geo.computeVertexNormals()
}

// Two workers in high-visibility vests walk up, set out a barrier and hammer
// the repair. All crew geometry for a house shares one instance buffer.
function workers(crew:T.InstancedMesh,job:Job,ring:T.Vector2[],ground:World['heightAt']){
  const age=job.age-3
  crew.visible=age>0
  if(age<=0)return
  const o=new T.Object3D()
  crew.count=0
  for(const side of [-1,1]){
    const cut=job.holes[side>0?job.holes.length-1:0]
    const a=ring[cut.edge],b=ring[(cut.edge+1)%ring.length]
    const p=a.clone().lerp(b,(cut.left+cut.right)*.5)
    const u=b.clone().sub(a).normalize(),n=new T.Vector2(-u.y,u.x)
    const distance=Math.max(0,4.6-age*1.48),step=distance>0?Math.sin(age*8.6):0
    p.addScaledVector(u,side*(.98+distance)).addScaledVector(n,1.24)
    const y=ground(p.x,p.y),yaw=Math.atan2(-n.x,-n.y)
    function part(x:number,v:number,z:number,w:number,h:number,d:number,color:number,pitch=0){
      o.position.set(p.x+u.x*x-n.x*z,y+v,p.y+u.y*x-n.y*z)
      o.scale.set(w,h,d)
      o.rotation.set(pitch,yaw,0,'YXZ')
      o.updateMatrix()
      crew.setMatrixAt(crew.count,o.matrix)
      crew.setColorAt(crew.count++,new T.Color(color))
    }
    const dark=0x2c3946,orange=0xff6517,lime=0xf9f785
    part(0,1.11,0,.45,.63,.29,orange)
    part(0,1.03,0,.46,.075,.302,lime)
    part(0,1.54,.01,.265,.295,.254,0xa27050)
    part(0,1.74,0,.337,.151,.34,0xf8b512)
    part(0,1.68,.044,.36,.044,.41,0xffca27)
    for(const s of [-1,1]){
      part(.12*s,1.29,0,.062,.32,.304,lime)
      part(.115*s,.47+s*step*.055,0,.175,.77,.215,dark,s*step*.44)
      part(s*.13,.079,.029-s*step*.168,.19,.15,.35,0x37291d)
      const strike=distance?0:.5+.5*Math.sin(age*10+side)
      part(s*.285,1.24,.13+.12*strike,.113,.53,.135,dark,-.54-strike)
      if(s===1){
        part(.29,1.42+.21*strike,.409,.06,.49,.059,0xb78d59)
        part(.29,1.69+.21*strike,.409,.104,.11,.25,0x43484d)
      }
    }
    if(distance===0){
      part(0,.55,-.65,1.76,.25,.09,orange)
      for(let i=-2;i<=2;i++)part(i*.33,.55,-.65,.16,.25,.099,0xfff9dc)
      for(const s of [-1,1])part(s*.69,.27,-.65,.062,.54,.09,dark)
    }
  }
  crew.instanceMatrix.needsUpdate=true
  crew.instanceColor!.needsUpdate=true
}

export function repairs(group:T.Group,ground:World['heightAt']){
  const jobs=new Map<Obstacle,Job>()
  const tools=new T.BoxGeometry(),cloth=new T.MeshLambertMaterial()
  function breach(box:Obstacle,x:number,z:number,speed:number){
    const ring=box.footprint,piece=box.target?.pieces?.[0]
    if(!ring||!piece||!box.residential||speed<19)return false
    let edge=-1,best=Infinity,center=0
    const point=new T.Vector2(x,z)
    for(let i=0;i<ring.length;i++){
      const a=ring[i],u=ring[(i+1)%ring.length].clone().sub(a)
      const t=T.MathUtils.clamp(point.clone().sub(a).dot(u)/(u.lengthSq()||1),0,1)
      const d=u.multiplyScalar(t).add(a).distanceToSquared(point)
      if(d<best){edge=i;best=d;center=t}
    }
    const length=ring[edge].distanceTo(ring[(edge+1)%ring.length])
    if(length<2.9)return false
    const radius=Math.min(.49,(1.63+Math.min(.66,(speed-19)*.032))/length)
    center=T.MathUtils.clamp(center,radius,1-radius)
    let job=jobs.get(box)
    if(!job){
      const start=piece.first*3
      const original=new Float32Array(piece.mesh.geometry.attributes.position.array.slice(start,start+ring.length*12))
      const patch=new T.Mesh(new T.BufferGeometry(),piece.mesh.material)
      patch.name='Surviving house walls'
      const crew=new T.InstancedMesh(tools,cloth,64)
      crew.name='Repair crew'
      crew.visible=false
      crew.frustumCulled=false
      group.add(patch,crew)
      job={piece,original,patch,crew,age:0,holes:[]}
      jobs.set(box,job)
    }
    job.age=0
    job.holes.push({edge,left:center-radius,right:center+radius,top:ground(x,z)+2.67})
    rebuild(box,job)
    return true
  }
  function update(dt:number,state?:Occupants){
    for(const [box,job] of jobs){
      job.age+=dt
      workers(job.crew,job,box.footprint!,ground)
      if(job.age<22)continue
      const close=(p:T.Vector3)=>gap(box,p.x,p.z,4)<4
      if(state&&(close(state.carPosition)||(state.mode!=='drive'&&close(state.walkerPosition))))continue
      const pos=job.piece.mesh.geometry.attributes.position as T.BufferAttribute
      pos.array.set(job.original,job.piece.first*3)
      pos.addUpdateRange(job.piece.first*3,job.original.length)
      pos.needsUpdate=true
      delete box.walls
      group.remove(job.patch,job.crew)
      job.patch.geometry.dispose()
      job.crew.dispose()
      jobs.delete(box)
    }
  }
  return {breach,update}
}
