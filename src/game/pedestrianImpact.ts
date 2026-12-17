import * as T from 'three'
import type {createGame,World} from '../game'
import {curbMass,gravity} from './dynamics'

type Player=ReturnType<typeof createGame>['state']
type PushOut=ReturnType<typeof createGame>['pushOut']
export type PedestrianHit={type:'pedestrian',x:number,z:number,strength:number,spin:number}

const {clamp,smoothstep}=T.MathUtils
const radius=.33

// A vertical capsule against the car's oriented footprint. Its normal points
// from the car to the person. Also handle a bumper already past the center
// of the capsule on the first overlapping substep.
function overlap(p:T.Vector3,s:Player){
  const x=p.x-s.carPosition.x,z=p.z-s.carPosition.z
  if(x*x+z*z>16)return
  const dy=p.y-s.carPosition.y
  if(dy>1.4||dy< -1.65)return
  const fx=Math.sin(s.yaw),fz=-Math.cos(s.yaw)
  const along=x*fx+z*fz,across=z*fx-x*fz
  const a=Math.abs(along)-s.halfLength,b=Math.abs(across)-s.halfWidth
  if(a>=radius||b>=radius)return
  const u=Math.max(0,a),v=Math.max(0,b),d=Math.hypot(u,v)
  if(d>=radius)return
  const front=(along<0?-1:1)*(d?u/d:Number(a>=b))
  const side=(across<0?-1:1)*(d?v/d:Number(a<b))
  return {nx:front*fx-side*fz,nz:front*fz+side*fx,depth:radius-(d||Math.max(a,b)),across,along,front}
}

export function pedestrianBody(position=new T.Vector3()){
  const velocity=new T.Vector3()
  let age=Infinity, strength=0, facing=0, separated=Infinity
  const duration=()=>strength<4?.68:2.4+Math.min(strength*.055,1.6)
  function reset(){
    age=separated=Infinity
    strength=0
    velocity.set(0,0,0)
  }
  function step(dt:number,s:Player,floor:World['heightAt'],pushOut?:PushOut):PedestrianHit|undefined{
    age+=dt
    separated+=dt
    if(velocity.lengthSq()>.0001){
      position.addScaledVector(velocity,dt)
      const speed=velocity.length()
      velocity.multiplyScalar(Math.max(0,1-dt*(age<.31?1.45:2.7+4.4/speed)))
      pushOut?.(position,velocity,radius)
      position.y=floor(position.x,position.z)
    }
    if(s.mode!=='drive'||s.interior)return
    const hit=overlap(position,s)
    if(!hit)return
    const {nx,nz,depth,across,along,front}=hit
    const car=s.carVelocity
    const closing=car.x*nx+car.z*nz
    const newHit=separated>.19&&closing>.65
    if(newHit||separated<=.19)separated=0
    // Keep the two shapes separate even at a standstill. Resolve against
    // city geometry again so a hit cannot put a pedestrian through a wall.
    position.x+=nx*(depth+.008)
    position.z+=nz*(depth+.008)
    if(newHit){
      age=0
      strength=closing
      const speed=Math.min(13.5,closing*.87)
      // Off-center contacts glance toward the nearer side of the bumper.
      const deflect=(across<0?-1:1)*front*Math.min(7.6,.89+closing*.38)
      velocity.set(speed*nx-deflect*nz,0,speed*nz+deflect*nx)
      facing=Math.atan2(-velocity.x,-velocity.z)
    }
    pushOut?.(position,velocity,radius)
    position.y=floor(position.x,position.z)
    const trapped=overlap(position,s)
    if(trapped&&closing>0){
      // The pedestrian has no room to move. Stop into the obstruction
      // while allowing the player to reverse out immediately.
      s.carPosition.x-=nx*trapped.depth
      s.carPosition.z-=nz*trapped.depth
      car.x-=nx*closing
      car.z-=nz*closing
    }
    if(!newHit)return
    const delta=trapped?0:1.12*closing*78/(curbMass+78)
    car.x-=delta*nx
    car.z-=delta*nz
    const lever=across*front-along*(nx*Math.cos(s.yaw)+nz*Math.sin(s.yaw))
    return {type:'pedestrian',x:position.x,z:position.z,strength,spin:clamp(lever*delta*.12,-.31,.31)}
  }
  const pose={tilt:0,lift:0,brace:0,rest:0,clipTime:0}
  function reaction(){
    if(age>=duration())return
    const remaining=duration()-age
    const fall=strength>=4
    const peak=fall?1.594:.18+strength*.06
    const down=smoothstep(age,0,fall?.46:.16)
    const rise=smoothstep(remaining,0,fall?.96:.45)
    const launch=fall?Math.min(2.62,(strength-4)*.137):0
    pose.lift=Math.max(0,launch*age-.5*gravity*age*age)
    pose.tilt=peak*down*rise
    // Bend on contact and again to stand up. Unfold the limbs once
    // grounded, so the character rests on the street instead of hovering.
    pose.rest=fall?smoothstep(age,.28,.62)*smoothstep(remaining,.58,1.04):0
    pose.clipTime=.2-.145*pose.rest
    pose.brace=smoothstep(age,0,.13)*smoothstep(remaining,0,.43)
    return pose
  }
  return {position,step,reset,reaction,get reacting(){return age<duration()},get facing(){return facing}}
}
export type PedestrianBody=ReturnType<typeof pedestrianBody>

// Tilt the rig around its hips while the existing crouch clip bends knees
// and arms. Keep contact shadows at street level, outside the moving rig.
export function impactPose(model:T.Object3D){
  const supports: [T.Object3D,number][]=[]
  function support(name:string,clearance:number){
    const joint=model.getObjectByName(name)
    if(joint)supports.push([joint,clearance*model.scale.y])
  }
  support('Hips',.133)
  support('Head',.126)
  support('Spine2',.142)
  for(const side of ['Left','Right']){
    support(side+'Foot',.096)
    support(side+'ToeBase',.047)
    support(side+'Hand',.06)
    support(side+'ForeArm',.07)
  }
  const rigged=!!model.getObjectByName('Hips')
  return (pose:ReturnType<PedestrianBody['reaction']>)=>{
    const tilt=pose?.tilt??0,lean=Math.sin(tilt)*model.scale.y
    model.rotation.x=-tilt
    model.position.z=lean*.78
    if(!rigged){
      if(pose)model.position.y=pose.lift+lean*.17
      return
    }
    model.position.y=0
    if(!pose)return
    // The lowest support changes from shoes to hips to hands as the
    // character rolls back up. Maintain contact throughout that transfer.
    model.updateWorldMatrix(true,true)
    const base=model.matrixWorld.elements[13]
    let gap=Infinity
    for(const [joint,r] of supports)gap=Math.min(gap,joint.matrixWorld.elements[13]-base-r)
    model.position.y=pose.lift-gap*pose.brace
  }
}
