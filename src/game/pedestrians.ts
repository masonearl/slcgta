import * as T from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import type {createGame, World} from '../game'
import {contactShadow,shoeShadows} from './geometry'
import {walkingStride} from './gait'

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
  line([[-18,1038],[-50,1038],[-79,1044],[-99,1046],[-106,1049],[-118,1048],[-147,1040],[-174,1035],
    [-190,1033.9],[-242,1033.9],[-296,1033.9],[-327,1026],[-365,1014],[-365,915]],15)
  line([[-18,980],[-79,980],[-113,980],[-114,1038]],5)
  return routes
}

function person(template:T.Group,animations:T.AnimationClip[],index:number) {
  const actor=clone(template)
  const wrapper=new T.Group()
  const colors=[0xd9c8a8,0x4280ae,0xd64937,0x40746a,0xdd9c4a,0x464a56,0x9f5e79,0xbac6c1]
  const hair=[0x48322e,0x926e49,0x282222,0x998b7b,0x422f24]
  const skin=[0xf1c2a6,0xc88f69,0x8e5b41,0xf9d7c2,0xb76d49]
  actor.traverse(obj=>{
    if(!(obj instanceof T.SkinnedMesh))return
    obj.castShadow=obj.receiveShadow=true
    obj.frustumCulled=false
    const mat=obj.material=obj.material.clone() as T.MeshStandardMaterial
    if(mat.name==='Skin')mat.color.set(skin[index%skin.length])
    if(mat.name==='Hair')mat.color.set(hair[(index*3)%hair.length])
    if(mat.name==='Outfit') {
      // Preserve the fabric pattern under a different dye per jacket.
      mat.color.set(colors[index%colors.length]).multiplyScalar(2.3)
    }
    if(mat.name==='Eyebrows'||mat.name==='Eyelashes')mat.alphaTest=.1
  })
  const head=actor.getObjectByName('Head')
  if(head&&index%3===1){
    const hat=new T.Group()
    const wool=new T.MeshStandardMaterial({color:index%2?0xa24830:0x2c384a,roughness:.92})
    const crown=new T.Mesh(new T.SphereGeometry(.114,14,9,0,Math.PI*2,0,Math.PI*.55),wool)
    crown.position.set(0,.094,.012)
    crown.scale.set(1,1.12,1.14)
    crown.castShadow=true
    hat.add(crown)
    head.add(hat)
  }
  const mixer=new T.AnimationMixer(actor)
  const walk=mixer.clipAction(T.AnimationClip.findByName(animations,'Walk')!).play()
  const idle=mixer.clipAction(T.AnimationClip.findByName(animations,'Idle')!).play()
  const shadow=contactShadow(1.05,1.25,2,.18)
  const contacts=shoeShadows(wrapper,actor)
  wrapper.add(actor,shadow)
  const scale=.915+(index%5)*.027
  actor.scale.set(scale*(.89+(index%4)*.063),scale,scale)
  // Track real ground travel, even while stepping around a vehicle. Different
  // heights and initial phases keep the crowd from marching in lockstep.
  let phase=(index*.618)%1, weight=1
  return {wrapper,step(distance:number,pace:number,dt:number){
    const speed=dt?distance/dt:0
    weight=T.MathUtils.damp(weight,T.MathUtils.smoothstep(speed,.03,.82*pace),15,dt)
    phase=(phase+distance/(walkingStride*scale))%1
    walk.weight=weight
    idle.weight=1-weight
    walk.paused=true
    walk.time=phase*walk.getClip().duration
    mixer.update(dt)
    contacts()
  }}
}

// Share geometry, texture maps, clips and a limited pool of animated skeletons.
// Keep allocation independent of the number of paths across the city.
export function pedestrians(game:Game,world:World,template:T.Group,clips:T.AnimationClip[]) {
  const group=new T.Group()
  group.name='Pedestrians'
  const people=Array.from({length:innerWidth<760?4:9},(_,i)=>person(template,clips,i))
  for(const p of people){p.wrapper.visible=false;group.add(p.wrapper)}
  const paths=footways().map(route=>({
    ...route, x:0,z:0,angle:0,distance:Infinity,velocity:1,track:route.offset,
    actor:undefined as typeof people[number]|undefined
  }))
  const point=new T.Vector3(),zero=new T.Vector3()
  const used=new Set<typeof people[number]>()
  function update(dt:number){
    if(!group.visible)return
    const {position:eye,carPosition:car,mode}=game.state
    used.clear()
    for(const path of paths){
      const {points,lengths,length}=path
      path.track+=dt*path.pace*path.velocity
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
      path.distance=(eye.x-x)**2+(eye.z-z)**2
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
      if(fresh)person.wrapper.rotation.y=path.angle
      path.actor=person
      used.add(person)
      const last=person.wrapper.position
      const dx=path.x-last.x,dz=path.z-last.z
      const f=fresh?1:Math.min(1,dt*path.pace*1.34/Math.max(.0001,Math.hypot(dx,dz)))
      const x=last.x+dx*f,z=last.z+dz*f
      const floor=(x:number,z:number)=>world.walkHeightAt?.(x,z,Infinity)??world.heightAt(x,z)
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
      person.step(travel,path.pace,dt)
    }
    for(const p of people)if(!used.has(p))p.wrapper.visible=false
  }
  return {group,update}
}
