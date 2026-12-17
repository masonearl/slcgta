import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {readFile} from 'node:fs/promises'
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
  let glance=0,blink=0
  for(let i=0;i<280;i++){
    face.restore()
    for(const b of rig.children)assert.equal(b.quaternion.w,1)
    face.passing(1/60,person,target,false,0,0)
    glance=Math.max(glance,rig.children[0].rotation.y)
    blink=Math.max(blink,rig.children[2].rotation.x)
    assert.equal(rig.children[2].rotation.x,rig.children[3].rotation.x)
  }
  assert.ok(glance>.34&&blink>.49)
  assert.ok(Math.abs(rig.children[0].rotation.y)<.12)
})
