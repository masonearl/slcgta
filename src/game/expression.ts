import * as T from 'three'

const {clamp, damp, smoothstep} = T.MathUtils

// All turns are in the character's frame (+Z forward). Keep the additive
// layer separate from the mixer, which can skip writing unchanged tracks.
export function expression(rig: T.Object3D, seed: number) {
  // Per-actor shader channels: smile, alarm, hair lag / smile bias, brow
  // lift, bounce, lip articulation. All are reset when a route is reassigned.
  const response=new T.Vector3(), motion=new T.Vector4(0,0,0,0)
  const joints: {bone:T.Object3D, base:T.Quaternion}[] = []
  const rotation = new T.Quaternion(), angles = new T.Euler()
  function joint(name: string) {
    const bone = rig.getObjectByName(name)
    if (!bone) return
    const base = bone.quaternion.clone()
    joints.push({bone,base})
    return (pitch:number, yaw:number, roll=0) => {
      base.copy(bone.quaternion)
      rotation.setFromEuler(angles.set(pitch, yaw, roll, 'YXZ'))
      bone.quaternion.premultiply(rotation)
    }
  }
  const chest = joint('Spine2'), neck = joint('Neck'), head = joint('Head'), jaw=joint('Jaw')
  const eyes = ['Left','Right'].map(side => ({
    eye:joint(side+'Eye'), upper:joint(side+'UpperLid'), lower:joint(side+'LowerLid'), brow:joint(side+'Brow')
  }))
  const bias=seed%2?1:-1
  const period = 6.7 + seed % 4 * .47
  const blinkDelay=1.1+seed*.37
  let time=seed*3.731, blinkTime=blinkDelay
  let yaw=0, pitch=0, gaze=0, lean=0, interest=0, encounter=0
  let focusTime=0, focusX=0, focusY=0, vergence=0, vertical=0
  let swaySpeed=0,bounceSpeed=0
  const restore = () => {
    for (const {bone,base} of joints) bone.quaternion.copy(base)
  }
  function reset() {
    yaw=pitch=gaze=lean=interest=encounter=0
    focusTime=focusX=focusY=vergence=vertical=swaySpeed=bounceSpeed=0
    blinkTime=blinkDelay
    response.set(0,0,0)
    motion.set(0,0,0,0)
  }

  // Follow the actual stride phase. A turn first leaves the ends behind
  // the head, then the damped springs let them overshoot and settle.
  function hair(dt:number,phase:number,moving:number,lag:number) {
    const step=phase*Math.PI*2
    const sway=clamp(.41*moving*Math.sin(step)+1.92*lag,-1,1)
    const bounce=moving*(.46-.41*Math.cos(2*step))+.25*Math.abs(lag)
    let left=Math.min(.18,dt)
    while(left>0){
      const h=Math.min(left,1/90)
      swaySpeed+=h*(122*(sway-response.z)-13*swaySpeed)
      bounceSpeed+=h*(224*(bounce-motion.z)-17*bounceSpeed)
      response.z+=swaySpeed*h
      motion.z+=bounceSpeed*h
      left-=h
    }
  }

  function animate(dt:number,turn:number,bend:number,moving:number,attention=0,lookingDown=0,reaction=0,phase=0,speech=0) {
    time+=dt
    const cycle=time%period
    const side=Math.floor(time/period)%2 ? 1 : -1
    const scan=smoothstep(cycle,0,.36)*(1-smoothstep(cycle,1,1.54))*side
    const breath=Math.sin(time*(1.37+seed*.02))
    const target=clamp(turn + scan*(.32-.19*moving)*(1-interest) + attention,-.96,.96)
    // Brief saccades between held points of focus. Eyes lead the head
    // and converge a little when attending to a close passer-by.
    focusTime-=dt
    if(focusTime<=0){
      focusTime=.62+.38*Math.sin(11.7*time+seed)
      focusX=.031*Math.sin(4.62*time+seed)
      focusY=.022*Math.cos(7.17*time-seed)
    }
    gaze=damp(gaze,target+focusX,41,dt)
    vertical=damp(vertical,lookingDown+focusY,36,dt)
    yaw=damp(yaw,target,7.6,dt)
    pitch=damp(pitch,lookingDown+.022*scan+.013*breath,6,dt)
    lean=damp(lean,bend,6.5,dt)
    const live=1-reaction
    const delay=.055+.044*(seed%4)
    const greet=interest*smoothstep(encounter,delay,delay+.34)
    const flash=greet*(1-smoothstep(encounter,delay+.26,delay+.68))
    response.x=damp(response.x,(.085+.065*breath+(.69+.12*Math.sin(seed*2))*greet)*live*(1-speech),6,dt)
    response.y=reaction
    motion.x=damp(motion.x,bias*(flash*.69+greet*.21+.09*breath)*live,9,dt)
    motion.y=damp(motion.y,(flash+.28*speech)*live-.51*reaction,13,dt)
    motion.w=damp(motion.w,speech*live,24,dt)
    hair(dt,phase,moving*live,yaw-target)
    const angle=yaw*live
    const nod=.056*flash*live
    chest?.(.009*breath*live,.11*angle,-lean*.67*live)
    neck?.(pitch*.38*live,angle*.32,lean*.19*live)
    head?.(pitch*.62*live+.19*reaction+nod,angle*.57,(lean*.24+.025*scan+.022*motion.x)*live)
    jaw?.(.004*(1+breath)*live+.045*reaction+.084*motion.w,0)
    blinkTime-=dt
    if(blinkTime<0)blinkTime=2.65+1.26*(1+Math.sin(time*2.43+seed))
    // A fast closure, short seal and slower reopening. Narrow lower
    // lids during a smile, and take the upper lid along with downward gaze.
    const blink=Math.max(reaction*.9,(1-smoothstep(blinkTime,.133,.204))*smoothstep(blinkTime,0,.113))
    const down=clamp(vertical-pitch-nod,-.16,.18)*live
    for (const [i,{eye,upper,lower,brow}] of eyes.entries()) {
      const sign=i===0?1:-1
      eye?.(down,clamp(gaze-yaw,-.29,.29)*live-sign*vergence)
      upper?.(.025+.553*blink+(.046*response.x+.48*down)*(1-blink),0)
      lower?.(-.016-.13*blink+(.21*down-.054*response.x)*(1-blink),0)
      brow?.(-.08*motion.y-.043*sign*motion.x+.089*reaction,0)
    }
  }

  function passing(dt:number,root:T.Group,target:T.Vector3,driving:boolean,turn:number,reaction:number,phase=0,moving=1) {
    const dx=target.x-root.position.x, dz=target.z-root.position.z
    const dist=Math.hypot(dx,dz), range=driving?12:6
    const a=Math.atan2(dx,dz)-root.rotation.y
    const angle=Math.atan2(Math.sin(a),Math.cos(a))
    const height=target.y-root.position.y
    const near=dist<range && Math.abs(height)<2 && Math.abs(angle)<1.8
    if(near)encounter+=dt
    else if(dist>range+1)encounter=0
    interest=damp(interest,near&&encounter<1.32+seed%3*.23?1:0,near?8:11,dt)
    vergence=damp(vergence,interest*Math.atan2(.03,Math.max(.62,dist)),18,dt)
    const down=clamp(Math.atan2((driving?.44:.012)-height,Math.max(.8,dist)),-.24,.32)
    animate(dt,turn*.38,turn*.13,moving,clamp(angle,-.89,.89)*interest,interest*down,reaction,phase)
  }
  return {response,motion,restore,reset,animate,passing}
}
