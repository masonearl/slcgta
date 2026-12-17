import * as T from 'three'

const {clamp, damp, smoothstep} = T.MathUtils

// All turns are in the character's frame (+Z forward). Keep the additive
// layer separate from the mixer, which can skip writing unchanged tracks.
export function expression(rig: T.Object3D, seed: number) {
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
  const chest = joint('Spine2'), neck = joint('Neck'), head = joint('Head')
  const eyes = ['Left','Right'].map(side => ({
    eye:joint(side+'Eye'), upper:joint(side+'UpperLid'), lower:joint(side+'LowerLid'), brow:joint(side+'Brow')
  }))
  let yaw=0, pitch=0, gaze=0, lean=0, interest=0, encounter=0
  let time = seed * 3.731, blinkTime = 1.1 + seed * .37
  const period = 6.7 + seed % 4 * .47
  const restore = () => {
    for (const {bone,base} of joints) bone.quaternion.copy(base)
  }
  function reset() {
    yaw=pitch=gaze=lean=interest=encounter=0
  }
  function animate(dt:number, turn:number, bend:number, moving:number, attention=0, lookingDown=0, reaction=0) {
    time+=dt
    const cycle=time%period
    const side=Math.floor(time/period)%2 ? 1 : -1
    const scan=smoothstep(cycle,0,.36)*(1-smoothstep(cycle,1,1.54))*side
    const breath=Math.sin(time*(1.37+seed*.02))
    const target=clamp(turn + scan*(.32-.19*moving)*(1-interest) + attention,-.96,.96)
    // Eyes acquire a point before the chin catches up. Small changes of
    // focus break up fixed stares, even when the underlying pose is paused.
    gaze=damp(gaze,target+.035*Math.sin(time*2.8),28,dt)
    yaw=damp(yaw,target,7.6,dt)
    pitch=damp(pitch,lookingDown+.022*scan+.013*breath,6,dt)
    lean=damp(lean,bend,6.5,dt)
    const live=1-reaction
    const angle=yaw*live
    chest?.(.009*breath*live,.11*angle,-lean*.67*live)
    neck?.(pitch*.38*live,angle*.32,lean*.19*live)
    head?.(pitch*.62*live+.19*reaction,angle*.57,(lean*.24+.025*scan)*live)
    blinkTime-=dt
    if(blinkTime<0) blinkTime=2.9+1.1*(1+Math.sin(time*2.43+seed))
    const blink=Math.max(reaction*.87,(1-smoothstep(blinkTime,.12,.19))*smoothstep(blinkTime,0,.105))
    for (const {eye,upper,lower,brow} of eyes) {
      eye?.(.015*breath,clamp(gaze-yaw*.83,-.26,.26)*live)
      upper?.(.044+.536*blink,0)
      lower?.(-.012-.128*blink,0)
      brow?.(-.07*interest+.14*reaction,0)
    }
  }
  function passing(dt:number, root:T.Group, target:T.Vector3, driving:boolean, turn:number, reaction:number) {
    const dx=target.x-root.position.x, dz=target.z-root.position.z
    const dist=Math.hypot(dx,dz), range=driving?12:6
    const a=Math.atan2(dx,dz)-root.rotation.y
    const angle=Math.atan2(Math.sin(a),Math.cos(a))
    const near=dist<range && Math.abs(target.y-root.position.y)<2 && Math.abs(angle)<1.8
    if (near) encounter+=dt
    else if(dist>range+1) encounter=0
    // One passing glance per encounter. Never track someone behind the head.
    interest=damp(interest,near&&encounter<1.32+seed%3*.23?1:0,near?6:11,dt)
    animate(dt,turn*.38,turn*.13,1,clamp(angle,-.89,.89)*interest,interest*(driving?.15:.025),reaction)
  }
  return {restore,reset,animate,passing}
}

// MakeHuman's UV atlas places each iris on the opposite diagonal. Shade
// beneath the upper lid, soften the whites and give the cornea a tiny glint.
export function faceMaterial(mat:T.MeshStandardMaterial) {
  if(mat.name==='Eyes'){
    mat.roughness=.31
    mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec2 iris=vMapUv-(vMapUv.x>vMapUv.y ? vec2(.705,.296) : vec2(.293,.701));
        float r=length(iris);
        float shade=mix(.33,.72,smoothstep(-.075,.065,iris.y));
        vec3 tint=diffuseColor.rgb;
        float light=dot(tint,vec3(.25,.6,.15));
        tint=mix(vec3(light),tint,.70)*shade;
        tint*=mix(.52,1.,smoothstep(.112,.136,r));
        tint=mix(vec3(.004,.003,.003),tint,smoothstep(.041,.048,r));
        float glint=1.-smoothstep(.006,.016,distance(iris,vec2(-.035,-.035)));
        diffuseColor.rgb=tint+vec3(.66,.73,.81)*glint;
      `)
    }
  }
  if(mat.name==='Eyebrows'||mat.name==='Eyelashes'){
    mat.transparent=true
    mat.depthWrite=false
    mat.alphaTest=.045
    mat.opacity=mat.name==='Eyebrows'?.69:.47
  }
  if(mat.name==='Skin')mat.roughness=.69
}
