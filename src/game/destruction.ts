import * as T from 'three'
import type {World} from '../game'
import type {Obstacle,Strike} from './collision'
import {type Breakable,type Range} from './breakables'
import {repairs} from './repairs'
import {gravity} from './dynamics'

// Derive collision from the instances actually rendered. Three intersecting
// planes make one tree. This also excludes synthetic trees removed on campus.
export function streetObstacles(trees:T.Group,lamps:T.Group,ground:World['heightAt']){
  const boxes:Obstacle[]=[]
  function add(mesh:T.InstancedMesh,count:number,kind:'tree'|'lamp'){
    const data=mesh.instanceMatrix.array
    for(let i=0;i<mesh.count;i+=count){
      const x=data[16*i+12],z=data[16*i+14]
      const target:Breakable={kind,pieces:[{mesh,first:i,end:i+count}]}
      if(kind==='lamp')target.lamp=i
      boxes.push({minX:x-.16,maxX:x+.16,minZ:z-.16,maxZ:z+.16,maxY:ground(x,z)+(count===1?8.5:5),target})
    }
  }
  for(const mesh of trees.children)if(mesh instanceof T.InstancedMesh)add(mesh,3,'tree')
  const poles=lamps.children[0]
  if(poles instanceof T.InstancedMesh)add(poles,1,'lamp')
  return boxes
}

function motion({mesh,first,end}:Range){
  mesh.updateWorldMatrix(true,false)
  const basis=mesh.matrixWorld.clone(),inverse=basis.clone().invert()
  const local=new T.Matrix4()
  if(mesh instanceof T.InstancedMesh){
    const rest=mesh.instanceMatrix.array.slice(first*16,end*16)
    const instance=new T.Matrix4()
    return (transform:T.Matrix4)=>{
      local.multiplyMatrices(inverse,transform).multiply(basis)
      for(let i=first;i<end;i++){
        instance.fromArray(rest,(i-first)*16).premultiply(local)
        mesh.setMatrixAt(i,instance)
      }
      mesh.instanceMatrix.addUpdateRange(first*16,(end-first)*16)
      mesh.instanceMatrix.needsUpdate=true
    }
  }
  const pos=mesh.geometry.getAttribute('position') as T.BufferAttribute
  const rest=pos.array.slice(first*3,end*3),point=new T.Vector3()
  return (transform:T.Matrix4)=>{
    local.multiplyMatrices(inverse,transform).multiply(basis)
    for(let i=first;i<end;i++){
      point.fromArray(rest,(i-first)*3).applyMatrix4(local)
      pos.setXYZ(i,point.x,point.y,point.z)
    }
    pos.addUpdateRange(first*3,(end-first)*3)
    pos.needsUpdate=true
  }
}

export function destruction(world:World,lamps:T.Group,drop:(x:number,z:number,speed:number)=>void){
  const group=new T.Group()
  group.name='Impact fragments'
  const rubble=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),384)
  rubble.frustumCulled=false
  rubble.count=0
  group.add(rubble)
  const debris:{p:T.Vector3,v:T.Vector3,age:number,size:number,color:T.Color,angle:number}[]=[]
  const animations:((dt:number)=>boolean)[]=[]
  const repair=repairs(group,world.heightAt)
  const temp=new T.Object3D()
  function burst(x:number,y:number,z:number,nx:number,nz:number,building:boolean,tree:boolean){
    const colors=tree?[0x6c5638,0x677641,0x453017]:building?[0x977863,0x857f76,0x5e5752,0xbca990]:[0x393b40,0xa6a7aa,0x717072]
    for(let i=0;i<(building?72:21);i++){
      if(debris.length>=rubble.instanceMatrix.count)debris.shift()
      const speed=1+Math.random()*5,side=Math.random()*10-5
      debris.push({age:0,p:new T.Vector3(x+nz*side*.32,y+.55+Math.random(),z-nx*side*.32),
        v:new T.Vector3(-nx*speed+nz*side,1+Math.random()*(building?8:5),-nz*speed-nx*side),
        color:new T.Color(colors[i%colors.length]),angle:i*2,size:(.08+Math.random()*.37)*(building?1.6:.62)})
    }
  }
  const strike:Strike=(box,speed,x,z,nx,nz)=>{
    const target=box.target
    if(!target||box.removed)return 0
    const building=target.kind==='building',tree=target.kind==='tree'
    const px=(box.minX+box.maxX)/2,pz=(box.minZ+box.maxZ)/2,ground=world.heightAt(px,pz)
    // A chassis can punch through a lightweight residential wall. It
    // cannot demolish a tower or accumulate damage against stone landmarks.
    if(building){
      if(repair.breach(box,x,z,speed)){
        burst(x,world.heightAt(x,z),z,nx,nz,true,false)
        drop(x,z,speed)
        return Math.sqrt(1-(16/speed)**2)*.9
      }
      if(speed>9)burst(x,world.heightAt(x,z),z,nx,nz,false,false)
      return 0
    }
    if(speed<(tree?10:target.kind==='lamp'?8:6))return 0
    box.removed=true
    if(target.members)for(const b of target.members)b.removed=true
    if(target.lamp!==undefined){
      // Remove the light and its pool even if the time of day changes later.
      for(const part of lamps.children.slice(1))if(part instanceof T.InstancedMesh){
        part.setMatrixAt(target.lamp,new T.Matrix4().makeScale(0,0,0))
        part.instanceMatrix.needsUpdate=true
      }
    }
    const ranges=target.pieces?.slice()??[]
    const move=ranges.map(motion)
    const transform=new T.Matrix4(),pivot=new T.Matrix4().makeTranslation(-px,-ground,-pz)
    const axis=new T.Vector3(-nz,0,nx)
    const duration=.63
    let age=0
    animations.push(dt=>{
      age+=dt
      const t=Math.min(1,age/duration)
      // Tip around the base, settle after a small bounce, then clear the
      // road. Large tree cards need to disappear below the full canopy.
      if(age>duration+.21&&age<6)return true
      const bounce=age>duration?.094*Math.max(0,Math.sin((age-duration)*15)):0
      transform.makeRotationAxis(axis,Math.PI*.49*t**1.65-bounce)
        .setPosition(px,ground-Math.max(0,age-6)*17,pz).multiply(pivot)
      const done=age>=7
      if(done)transform.makeScale(0,0,0).setPosition(px,ground-10,pz)
      for(const fn of move)fn(transform)
      return !done
    })
    burst(x,world.heightAt(x,z),z,nx,nz,building,tree)
    drop(x,z,speed)
    return tree?.59:.74
  }
  function update(dt:number,state?:Parameters<typeof repair.update>[1]){
    repair.update(dt,state)
    for(let i=animations.length-1;i>=0;i--)if(!animations[i](dt))animations.splice(i,1)
    if(!debris.length)return
    rubble.count=0
    for(let i=debris.length-1;i>=0;i--){
      const d=debris[i]
      d.age+=dt
      if(d.age>7){debris.splice(i,1);continue}
      d.v.y-=gravity*dt
      d.p.addScaledVector(d.v,dt)
      const y=world.heightAt(d.p.x,d.p.z)+d.size*.21
      if(d.p.y<y){
        d.p.y=y
        d.v.y*=-.28
        d.v.x*=.78;d.v.z*=.78
      }
      d.angle+=dt*d.v.length()
      temp.rotation.set(d.angle,i*.59,d.angle*.43)
      temp.position.copy(d.p)
      temp.scale.set(1,.53,.72).multiplyScalar(d.size*Math.min(1,7-d.age))
      temp.updateMatrix()
      rubble.setColorAt(rubble.count,d.color)
      rubble.setMatrixAt(rubble.count++,temp.matrix)
    }
    rubble.instanceMatrix.needsUpdate=true
    if(rubble.instanceColor)rubble.instanceColor.needsUpdate=true
  }
  return {group,update,strike}
}
