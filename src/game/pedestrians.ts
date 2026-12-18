import {styleHead} from './portrait'
import * as T from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {streetwear} from './apparel'
import {expression} from './expression'
import type {createGame, World} from '../game'
import {contactShadow,shoeShadows} from './geometry'
import {walkingStride} from './gait'
import {pedestrianBody,impactPose,type PedestrianHit} from './pedestrianImpact'

type Point=[number,number]
type Route={points:Point[], lengths:number[], length:number, offset:number, pace:number}
type Game=ReturnType<typeof createGame>

// Short, walkable segments around busy public places. At the mall the path
// follows the pedestrian deck, including the slope at each end of the span.
function footways(){
  const routes:Route[]=[]
  function line(points:Point[],count:number){
    let length=0
    const lengths=points.map(([x,z],i)=>{
      if(i)length+=Math.hypot(x-points[i-1][0],z-points[i-1][1])
      return length
    })
    for(let i=0;i<count;i++)routes.push({points,lengths,length,
      offset:length*((i+.44)/count+(i%2)),pace:1.18+((routes.length*7)%17)*.025})
  }
  for(const side of [-1,1]){
    line([[side*10,143],[side*10,70],[side*12,58]],2)
    line([[side*19,54],[side*49,55],[side*65,60],[side*77,61],[side*89,57],[side*98,49]],2)
    line([[side*6.6,223],[side*6.8,305],[side*6.8,405]],3)
    line([[side===1?11:-17,668],[side===1?11:-17,840]],3)
    line([[side===1?11:-17,916],[side===1?11:-17,1111]],5)
    // Delta Center pedestrian approaches, alongside the central aisle.
    line([[-992+side*2.6,921+side*2.6],[-1025+side*2.6,954+side*2.6]],3)
    line([[-228,side>0?914:878],[-27,side>0?914:878]],4)
    line([[-462,side>0?914:878],[-261,side>0?914:878]],4)
  }
  line([[-18,1038],[-50,1038],[-79,1044],[-99,1046],[-106,1049],[-118,1048],[-147,1043.5],[-173,1040.8],[-194,1038],[-196,1030.96],
    [-214,1030.96],[-214,1033.9],[-242,1033.9],[-272,1033.9],[-272,1031.3],[-289,1031.3],[-296,1033.9],[-327,1026],[-365,1014],[-365,915]],15)
  line([[-18,980],[-79,980],[-113,980],[-114,1038]],5)
  return routes
}

type Source={scene:T.Group, animations:T.AnimationClip[]}
const cast=['Rowan','Miles','June','Reed','Avery','Nico','Piper']
const dyes=[0xd9c8a8,0x4280ae,0xd64937,0x40746a,0xdd9c4a,0x464a56,0x9f5e79,0xbac6c1,0x496098]

function rigFor(source:Source,index:number){
  const actor=clone(source.scene)
  const fitted=!!source.scene.userData.stride
  const scale=fitted?1:.915+(index%5)*.027
  actor.scale.setScalar(scale)
  actor.name=fitted?cast[index]:'Commuter'
  const materials:T.Material[]=[]
  actor.traverse(obj=>{
    if(!(obj instanceof T.SkinnedMesh))return
    obj.castShadow=obj.receiveShadow=true
    obj.frustumCulled=false
    const mat=obj.material=obj.material.clone() as T.MeshStandardMaterial
    materials.push(mat)
    if(!fitted) {
      if(mat.name==='Skin')mat.color.set([0xf1c2a6,0xc88f69,0x8e5b41,0xf9d7c2,0xb76d49][index%5])
      if(mat.name==='Hair')mat.color.set([0x48322e,0x926e49,0x282222,0x998b7b,0x422f24][index%5])
      if(mat.name==='Outfit')mat.color.set(dyes[index]).multiplyScalar(2.3)
    }
    if(fitted)streetwear(mat,actor.name)
    if(fitted&&mat.name==='Skin'&&(index===1||index===4))mat.color.multiplyScalar(index===1?2.82:2.52)
  })
  const mixer=new T.AnimationMixer(actor)
  const clip=(name:string)=>mixer.clipAction(T.AnimationClip.findByName(source.animations,name)!).play()
  const walk=clip('Walk'),idle=clip('Idle'),brace=clip('Jump')
  walk.paused=brace.paused=true
  idle.time=index*.31
  const stride=(source.scene.userData.stride??walkingStride)*scale
  const face=expression(actor,index+1)
  styleHead(actor,face.response,face.motion)
  function dispose(){
    const skeletons=new Set<T.Skeleton>()
    actor.traverse(o=>{if(o instanceof T.SkinnedMesh)skeletons.add(o.skeleton)})
    for(const skeleton of skeletons)skeleton.dispose()
    for(const mat of materials)mat.dispose()
  }
  return {actor,mixer,walk,idle,brace,stride,face,dispose,poseImpact:impactPose(actor)}
}

function person(source:Source,index:number) {
  const wrapper=new T.Group()
  const body=pedestrianBody(wrapper.position)
  const shadow=contactShadow(1.05,1.25,2,.18)
  let rig=rigFor(source,index),pending:Source|undefined
  wrapper.add(rig.actor,shadow)
  const contacts=shoeShadows(wrapper,rig.actor)
  let phase=(index*.618)%1, weight=1
  function prepare(fresh:boolean,rangeSq:number){
    // A nearby person keeps the same face, including throughout a collision.
    if(pending&&(fresh||rangeSq>15**2)){
      const next=rigFor(pending,index)
      wrapper.remove(rig.actor)
      rig.dispose()
      rig=next
      pending=undefined
      wrapper.add(rig.actor)
      contacts.retarget(rig.actor)
    }
    if(fresh)rig.face.reset()
  }
  function step(distance:number,pace:number,dt:number,eye:T.Vector3,driving:boolean,turn=0){
    const {walk,idle,brace,mixer,stride,face,poseImpact}=rig
    const pose=body.reaction()
    brace.weight=pose?.brace??0
    brace.time=pose?.clipTime??0
    const speed=dt?distance/dt:0
    weight=T.MathUtils.damp(weight,T.MathUtils.smoothstep(speed,.03,.82*pace),15,dt)
    phase=(phase+distance/stride)%1
    walk.weight=weight*(1-brace.weight)
    idle.weight=(1-weight)*(1-brace.weight)
    walk.time=phase*walk.getClip().duration
    face.restore()
    mixer.update(dt)
    face.passing(dt,wrapper,eye,driving,turn,brace.weight,phase,weight)
    poseImpact(pose)
    shadow.scale.z=1+Math.sin(pose?.tilt??0)
    shadow.material.opacity=.18+.26*(pose?.rest??0)
    contacts()
  }
  return {wrapper,body,step,prepare,queue(s:Source){pending=s}}
}

// Stream one character at a time, after the base crowd is playable.
// Each slot has an independent fallback if its optional asset fails.
async function streamCast(people:ReturnType<typeof person>[]){
  const connection=(navigator as Navigator & {connection?:{saveData?:boolean}}).connection
  if(connection?.saveData)return
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  for(let i=0;i<Math.min(cast.length,people.length);i++){
    await new Promise<void>(resolve=>{
      if(window.requestIdleCallback)window.requestIdleCallback(()=>resolve(),{timeout:650})
      else setTimeout(resolve,110)
    })
    try{
      const source=await loader.loadAsync('/game/people/'+cast[i]+'.glb')
      people[i].queue(source)
    }catch(error){console.warn('Using default pedestrian for '+cast[i],error)}
  }
}

// Share geometry, texture maps, clips and a limited pool of animated skeletons.
// Keep allocation independent of the number of paths across the city.
export function pedestrians(game:Game,world:World,template:T.Group,clips:T.AnimationClip[],onHit:(hit:PedestrianHit)=>void) {
  const group=new T.Group()
  group.name='Pedestrians'
  const people=Array.from({length:innerWidth<760?4:9},(_,i)=>person({scene:template,animations:clips},i))
  if(typeof window!=='undefined')void streamCast(people)
  for(const p of people){p.wrapper.visible=false;group.add(p.wrapper)}
  const paths=footways().map(route=>({
    ...route, x:0,z:0,angle:0,distance:Infinity,velocity:1,track:route.offset,
    actor:undefined as typeof people[number]|undefined
  }))
  const point=new T.Vector3(),zero=new T.Vector3()
  const used=new Set<typeof people[number]>()
  // In the east galleria this route stays at grade under the transverse
  // bridges until the escalator. Only the westbound approach climbs to Main.
  const floor=(x:number,z:number)=>{
    const below=(x> -198&&x< -134||x< -288.35&&x> -399)&&z>1012&&z<1052
    return world.walkHeightAt?.(x,z,below?world.heightAt(x,z):Infinity)??world.heightAt(x,z)
  }
  function follow(dt:number){
    const {position:eye,carPosition:car,mode}=game.state
    used.clear()
    for(const path of paths){
      const {points,lengths,length}=path
      if(!path.actor?.body.reacting)path.track+=dt*path.pace*path.velocity
      const cycle=path.track%(length*2)
      const direction=cycle<length?1:-1
      const t=direction===1?cycle:2*length-cycle
      const i=Math.max(1,lengths.findIndex(d=>d>=t))
      const [ax,az]=points[i-1], [bx,bz]=points[i]
      const scale=1/(lengths[i]-lengths[i-1])
      const dx=(bx-ax)*scale,dz=(bz-az)*scale
      const x=ax+(t-lengths[i-1])*dx,z=az+(t-lengths[i-1])*dz
      // Stand aside near vehicles and the walker while maintaining a clear
      // lane for people approaching from the other end of a path.
      const carGap=Math.hypot(x-car.x,z-car.z)
      const playerGap=mode==='walk'?Math.hypot(x-eye.x,z-eye.z):Infinity
      // Taper the lane offset before reversing, avoiding an instantaneous
      // jump from one side of a sidewalk to the other.
      const end=Math.min(t,length-t)
      const avoid=Math.max(.55,2.65-carGap*.43,1.05-playerGap*.33)*T.MathUtils.smoothstep(end,0,2.2)
      path.x=x-direction*dz*avoid
      path.z=z+direction*dx*avoid
      path.angle=Math.atan2(dx*direction,dz*direction)
      // Keep the skeleton assigned to this path until the person recovers.
      // Reusing it for a different route must never transfer the impact.
      path.distance=(eye.x-x)**2+(eye.z-z)**2
      if(path.actor?.body.reacting){
        path.distance=path.actor.wrapper.position.distanceToSquared(eye)
        if(path.distance<106**2)path.distance=-1
      }
      path.velocity=.22+.78*T.MathUtils.smoothstep(end,0,1.55)
    }
    const nearby=paths.filter(p=>p.distance<106**2).sort((a,b)=>a.distance-b.distance).slice(0,people.length)
    for(const path of paths){
      if(path.actor&&nearby.includes(path))used.add(path.actor)
      else path.actor=undefined
    }
    for(const path of nearby){
      const person=path.actor??people.find(p=>!used.has(p))!
      const fresh=!path.actor
      person.prepare(fresh,path.distance)
      if(fresh){
        person.body.reset()
        person.wrapper.rotation.y=path.angle
      }
      path.actor=person
      used.add(person)
      const last=person.wrapper.position
      if(person.body.reacting){
        const a=person.body.facing-person.wrapper.rotation.y
        person.wrapper.rotation.y+=Math.atan2(Math.sin(a),Math.cos(a))*(1-Math.exp(-17*dt))
        person.step(0,path.pace,dt,eye,mode==='drive')
        continue
      }
      const dx=path.x-last.x,dz=path.z-last.z
      const f=fresh?1:Math.min(1,dt*path.pace*1.34/Math.max(.0001,Math.hypot(dx,dz)))
      const x=last.x+dx*f,z=last.z+dz*f
      point.set(x,floor(x,z),z)
      game.pushOut(point,zero,.29)
      const visible=point.distanceToSquared(eye)>1.02||mode!=='drone'
      person.wrapper.visible=visible
      const travel=fresh?path.pace*dt:Math.hypot(point.x-last.x,point.z-last.z)
      const bearing=!fresh && travel>dt*.25 ? Math.atan2(point.x-last.x,point.z-last.z) : path.angle
      if(x!==point.x||z!==point.z)point.y=floor(point.x,point.z)
      last.copy(point)
      const a=bearing-person.wrapper.rotation.y
      person.wrapper.rotation.y+=Math.atan2(Math.sin(a),Math.cos(a))*(1-Math.exp(-10*dt))
      person.step(travel,path.pace,dt,eye,mode==='drive',Math.sin(a))
    }
    for(const p of people)if(!used.has(p))p.wrapper.visible=false
  }
  // Integrate contact in the same short substeps as traffic. Only sort
  // paths and evaluate the animated skeletons once per displayed frame.
  let elapsed=0
  function update(dt:number,render=true){
    if(!group.visible)return
    elapsed+=dt
    for(const person of people){
      if(!person.wrapper.visible)continue
      const hit=person.body.step(dt,game.state,floor,game.pushOut)
      if(hit)onHit(hit)
    }
    if(render){
      follow(elapsed)
      elapsed=0
    }
  }
  return {group,update}
}
