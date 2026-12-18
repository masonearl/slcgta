import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
import {expression} from '../src/game/expression.ts'

const cast=JSON.parse(await readFile(new URL('../scripts/people/cast.json',import.meta.url),'utf8'))
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
loader.register(parser=>({name:'untextured',loadMaterial:async i=>{
  const mat=new T.MeshStandardMaterial()
  mat.name=parser.json.materials[i].name
  return mat
}}))

test('shipped street characters have independent hair, grounded strides and working face rigs',async()=>{
  assert.equal(new Set(cast.map(c=>c.hair)).size,cast.length)
  for(const {name} of cast){
    const data=await readFile(new URL('../public/game/people/'+name+'.glb',import.meta.url))
    const {scene,animations}=await loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'')
    const bone=n=>scene.getObjectByName(n)
    for(const n of ['LeftEye','RightEye','LeftUpperLid','RightUpperLid','LeftLowerLid','RightLowerLid','Head','Spine2'])
      assert.ok(bone(n)?.isBone,name+' '+n)
    for(const clip of ['Walk','Idle','Jump'])assert.ok(T.AnimationClip.findByName(animations,clip))
    const gait=new T.AnimationMixer(scene)
    const walk=gait.clipAction(T.AnimationClip.findByName(animations,'Walk')).play()
    walk.paused=true
    const stride=scene.userData.stride
    assert.ok(stride>1&&stride<1.6)
    const plants=[],pt=new T.Vector3()
    let shoes
    scene.traverse(o=>{if(o.material?.name==='Shoes')shoes=o})
    for(let i=0;i<48;i+=3){
      walk.time=walk.getClip().duration*i/48
      gait.update(0)
      scene.updateMatrixWorld()
      if(i>=6&&i<=18)plants.push(bone('LeftFoot').getWorldPosition(pt).z+stride*i/48)
      let sole=Infinity
      for(let j=0;j<shoes.geometry.attributes.position.count;j+=5){
        shoes.getVertexPosition(j,pt).applyMatrix4(shoes.matrixWorld)
        sole=Math.min(sole,pt.y)
      }
      assert.ok(Math.abs(sole)<.018,name+' support foot at '+i+' is '+sole+' m from ground')
    }
    assert.ok(Math.max(...plants)-Math.min(...plants)<.003,name+' planted foot should not slide')
  }
})

test('a passing glance relaxes, blinks and restores the unmodified mixer pose',()=>{
  const rig=new T.Group()
  for(const name of ['Head','LeftEye','LeftUpperLid','RightUpperLid']){
    const bone=new T.Bone()
    bone.name=name
    rig.add(bone)
  }
  const face=expression(rig,1),person=new T.Group(),target=new T.Vector3(2,0,2)
  let glance=0,blink=0,greeting=0
  for(let i=0;i<280;i++){
    face.restore()
    for(const b of rig.children)assert.equal(b.quaternion.w,1)
    face.passing(1/60,person,target,false,0,0)
    greeting=Math.max(greeting,face.response.x)
    glance=Math.max(glance,rig.children[0].rotation.y)
    blink=Math.max(blink,rig.children[2].rotation.x)
    assert.equal(rig.children[2].rotation.x,rig.children[3].rotation.x)
  }
  assert.ok(glance>.34&&blink>.49)
  assert.ok(Math.abs(rig.children[0].rotation.y)<.12)
  assert.ok(greeting>.6&&face.response.x<.25,'brief smile during an encounter')
  face.passing(1/60,person,target,false,-1,1)
  assert.equal(face.response.y,1)
  face.reset()
  assert.equal(face.response.length(),0,'no previous reaction or hair motion on reuse')
})

test('hair follows animated heads, shares a bounded mesh and costs no draw at distance',async t=>{
  const modules=await createServer({configFile:false,server:{middlewareMode:true,watch:null,hmr:false,ws:false},
    appType:'custom',cacheDir:'node_modules/.vite-portraits',optimizeDeps:{noDiscovery:true}})
  t.after(()=>modules.close())
  const {styleHead}=await modules.ssrLoadModule('/src/game/portrait.ts')
  const camera=new T.PerspectiveCamera()
  const distinct=new Set()
  for(const name of [...cast.map(p=>p.name),'Driver']){
    const url=name==='Driver'?'driver.glb':'people/'+name+'.glb'
    const data=await readFile(new URL('../public/game/'+url,import.meta.url))
    const load=()=>loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'')
    const {scene,animations}=await load()
    scene.name=name
    for(const key of ['LeftEye','RightEye','LeftUpperLid','RightUpperLid','LeftLowerLid','RightLowerLid','LeftBrow','RightBrow','Jaw'])
      assert.ok(scene.getObjectByName(key)?.isBone,name+' '+key)
    styleHead(scene,new T.Vector3())
    const head=scene.getObjectByName('Head'),lod=scene.getObjectByName('Hair detail')
    assert.equal(lod.parent,head)
    const mesh=lod.levels[0].object
    const g=mesh.geometry
    distinct.add(g)
    assert.ok(g.index.count>0&&g.index.count<=18000*3,name+' triangle budget')
    for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite))
    g.computeBoundingBox()
    assert.ok(g.boundingBox.min.y>-.19&&g.boundingBox.max.y<.23,name+' head-local bounds')
    const mixer=new T.AnimationMixer(scene)
    mixer.clipAction(T.AnimationClip.findByName(animations,'Walk')).play()
    mixer.update(.34)
    scene.updateMatrixWorld(true)
    assert.ok(mesh.matrixWorld.equals(head.matrixWorld))
    for(const [distance,visible] of [[1,true],[13,false],[8.7,false],[4,true]]){
      head.getWorldPosition(camera.position)
      camera.position.z+=distance
      camera.updateMatrixWorld()
      lod.update(camera)
      assert.equal(mesh.visible,visible,name+' at '+distance+' m')
    }
    const other=(await load()).scene
    other.name=name
    styleHead(other,new T.Vector3())
    assert.equal(other.getObjectByName('Hair detail').levels[0].object.geometry,g)
  }
  assert.equal(distinct.size,cast.length+1)
})

test('close focus converges then releases, hair springs settle and rig reuse clears motion',()=>{
  const root=new T.Group(),target=new T.Vector3(0,0,1)
  const eyes=['LeftEye','RightEye'].map(name=>{const o=new T.Bone();o.name=name;root.add(o);return o})
  const face=expression(root,2)
  const focus=()=>Math.abs(eyes[0].rotation.y-eyes[1].rotation.y)
  const step=(phase,speed)=>{face.restore();face.passing(1/60,root,target,false,0,0,phase,speed)}
  for(let i=0;i<35;i++)step(.25,1)
  assert.ok(focus()>.043&&face.response.z>.3)
  for(let i=0;i<30;i++)step(.75,1)
  assert.ok(face.response.z<-.3)
  target.z=12
  for(let i=0;i<120;i++)step(0,0)
  assert.ok(focus()<.002&&Math.abs(face.response.z)<.003&&Math.abs(face.motion.z)<.003)
  face.animate(.1,0,0,0,0,0,0,0,1)
  assert.ok(face.motion.w>.5)
  face.reset()
  assert.equal(face.motion.length(),0)
})
