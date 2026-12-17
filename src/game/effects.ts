import * as T from 'three'
import type {createGame,World} from '../game'
import {models} from './garage'
import {gravity} from './dynamics'

// Two reusable batches for marks from the rear tires and short-lived pieces
// of trim. Both use the same ground samples as the wheels.
export function roadEffects(game:ReturnType<typeof createGame>,world:World) {
  const group=new T.Group()
  group.name='Tire marks and collision debris'
  const rubber=new T.MeshBasicMaterial({color:0x18181a,transparent:true,opacity:.54,depthWrite:false})
  const marks=new T.InstancedMesh(new T.PlaneGeometry(.235,1).rotateX(-Math.PI/2),rubber,420)
  const chips=new T.InstancedMesh(new T.BoxGeometry(1,.29,.56),new T.MeshStandardMaterial({roughness:.53,metalness:.36}),48)
  marks.frustumCulled=chips.frustumCulled=false
  marks.count=chips.count=0
  group.add(marks,chips)
  const debris:{p:T.Vector3,v:T.Vector3,age:number,size:number,spin:number,color:T.Color}[]=[]
  const last=[new T.Vector3(),new T.Vector3()]
  const model=new T.Object3D()
  let index=0,drawing=false
  const state=game.state
  function strike(strength:number,nx:number,nz:number){
    const {yaw,carPosition:p}=state
    const right=-Math.cos(yaw)*nx-Math.sin(yaw)*nz
    const forward=-Math.sin(yaw)*nx+Math.cos(yaw)*nz
    game.damage.strike(right,forward,strength)
    if(strength<7)return
    const reach=1/Math.max(Math.abs(right),Math.abs(forward)/state.halfLength,.43)
    const n=Math.min(32,Math.ceil(strength*.94))
    for(let i=0;i<n;i++){
      if(debris.length>=48)debris.shift()
      const side=(Math.random()-.5)*1.38
      const v=Math.min(1,strength/22)
      debris.push({
        p:new T.Vector3(p.x-nx*reach+nz*side,p.y+.57,p.z-nz*reach-nx*side),
        v:new T.Vector3(nx*1.7+nz*side*9,1.1+Math.random()*4,nz*1.7-nx*side*9).multiplyScalar(v),
        age:0,spin:(Math.random()-.5)*28,size:.036+Math.random()*.092,
        color:new T.Color(i%5===0?state.color:i%3===0?0x93979b:0x242428)
      })
    }
  }
  function update(dt:number) {
    if(debris.length){
      chips.count=0
      for(let i=debris.length-1;i>=0;i--){
        const d=debris[i]
        d.age+=dt
        if(d.age>3.8){debris.splice(i,1);continue}
        d.v.y-=gravity*dt;d.p.addScaledVector(d.v,dt)
        const floor=world.heightAt(d.p.x,d.p.z)+d.size*.18
        if(d.p.y<floor){
          d.p.y=floor;d.v.y*=-.32;d.v.x*=.78;d.v.z*=.78;d.spin*=.76
        }
        model.position.copy(d.p)
        model.rotation.set(d.spin*d.age*.74,i+d.age,d.spin*d.age)
        model.scale.setScalar(d.size*Math.min(1,3.8-d.age))
        model.updateMatrix()
        chips.setColorAt(chips.count,d.color)
        chips.setMatrixAt(chips.count++,model.matrix)
      }
      chips.instanceMatrix.needsUpdate=true
      if(chips.instanceColor)chips.instanceColor.needsUpdate=true
    }
    if(!state.sliding||state.mode!=='drive'){drawing=false;return}
    const c=Math.cos(state.yaw),s=Math.sin(state.yaw),p=state.carPosition
    for(let i=0;i<2;i++){
      const a=last[i], lateral=(i===0?-1:1)*(state.halfWidth-.186)
      const x=p.x+lateral*c-models[state.model].axle*s,z=p.z+lateral*s+models[state.model].axle*c
      const y=world.heightAt(x,z)+.032
      const gap=Math.hypot(x-a.x,y-a.y,z-a.z)
      if(drawing&&gap<.24)continue
      if(drawing&&gap<7){
        model.position.set((x+a.x)/2,(y+a.y)/2,(z+a.z)/2)
        model.rotation.set(-Math.asin((y-a.y)/gap),Math.atan2(x-a.x,z-a.z),0,'YXZ')
        model.scale.set(1,1,gap+.03)
        model.updateMatrix()
        marks.setMatrixAt(index,model.matrix)
        marks.count=Math.max(marks.count,index+1)
        marks.instanceMatrix.needsUpdate=true
        index=(index+1)%420
      }
      a.set(x,y,z)
    }
    drawing=true
  }
  return {group,update,strike}
}
