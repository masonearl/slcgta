import {createServer} from 'vite'
import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {readFile} from 'node:fs/promises'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'

const modules=await createServer({configFile:false,server:{middlewareMode:true,watch:null,hmr:false,ws:false},
  appType:'custom',cacheDir:'node_modules/.vite-pedestrians',optimizeDeps:{noDiscovery:true}})
after(()=>modules.close())
const {createGame}=await modules.ssrLoadModule('/src/game.ts')
const {pedestrianBody}=await modules.ssrLoadModule('/src/game/pedestrianImpact.ts')
const {pedestrians}=await modules.ssrLoadModule('/src/game/pedestrians.ts')
const floor=()=>0
const world={heightAt:floor,obstacles:[]}
const player=()=>createGame(new T.Scene(),new T.PerspectiveCamera(),world,{x:0,z:0,yaw:0})

test('all player bodies hit front, rear and side, including during a 10 fps frame',()=>{
  const game=player(),s=game.state
  for(const model of ['sport','electric','trail','pickup']){
    game.setVehicle(model)
    for(const yaw of [-.82,0,Math.PI/2])for(const [forward,right] of [[63,0],[-12,0],[0,28],[0,-28]]){
      game.reset({x:0,z:0,yaw})
      const fx=Math.sin(yaw),fz=-Math.cos(yaw)
      s.carVelocity.set(fx*forward-fz*right,0,fz*forward+fx*right)
      const speed=s.carVelocity.length(),origin=s.carVelocity.clone().normalize().multiplyScalar((forward?s.halfLength:s.halfWidth)+.72)
      const body=pedestrianBody(origin.clone())
      const hits=[]
      for(let frame=0;frame<6;frame++){
        const count=Math.ceil(.1*(s.carVelocity.length()+35)/1.14)
        for(let j=0;j<count;j++){
          game.update(.1/count)
          const hit=body.step(.1/count,s,floor,game.pushOut)
          if(hit){hits.push(hit);game.applyImpact(hit.spin)}
        }
      }
      assert.equal(hits.length,1,'one event per contact')
      assert.ok(hits[0].strength>speed*.7&&s.speed<speed*.96)
      assert.ok(body.position.distanceTo(origin)>1)
      assert.ok(body.reaction().tilt>1.4)
      for(let i=0;i<350;i++)body.step(1/60,s,floor,game.pushOut)
      assert.equal(body.reacting,false)
    }
  }
})

test('low-speed bumps stagger, a stopped car separates, backing away never strikes again',()=>{
  const g=player(),s=g.state
  const body=pedestrianBody(new T.Vector3(0,0,-s.halfLength-.16))
  assert.equal(body.step(.01,s,floor),undefined)
  assert.ok(body.position.z< -s.halfLength-.32)
  s.carPosition.z-=.1
  s.carVelocity.z=-1.9
  assert.equal(body.step(.01,s,floor).strength,1.9)
  s.carVelocity.z=2
  for(let i=0;i<20;i++)assert.equal(body.step(.01,s,floor),undefined)
  assert.ok(body.reaction().tilt>0&&body.reaction().tilt<.5)
  for(let i=0;i<55;i++)body.step(.01,s,floor)
  assert.equal(body.reacting,false)
})

test('a miss, skybridge crossing, airborne pass, on-foot mode and separate interior do not trigger hits',()=>{
  const g=player(),s=g.state
  s.carVelocity.z=-30
  for(const [x,y] of [[s.halfWidth+.36,0],[.2,6.4],[0,-2.4]]){
    const p=new T.Vector3(x,y,-2.44),original=p.clone()
    assert.equal(pedestrianBody(p).step(.016,s,floor),undefined)
    assert.deepEqual(p,original)
  }
  const body=pedestrianBody(new T.Vector3(.2,0,-2.45))
  for(const mode of ['walk','drone','drive']){
    s.mode=mode
    if(mode==='drive')s.interior={}
    assert.equal(body.step(.016,s,floor),undefined)
  }
  assert.equal(s.carVelocity.z,-30)
})

test('the visible animated street actor falls, rests, then gets back on its route',async t=>{
  const data=await readFile(new URL('../public/game/driver.glb',import.meta.url))
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  loader.register(()=>({name:'untextured',loadMaterial:async()=>new T.MeshStandardMaterial()}))
  const {scene,animations}=await loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'')
  globalThis.innerWidth=1200
  t.after(()=>{delete globalThis.innerWidth})
  const g=player(),hits=[]
  g.reset({x:0,z:167,yaw:0})
  const crowd=pedestrians(g,world,scene,animations,h=>{hits.push(h);g.applyImpact(h.spin)})
  crowd.update(.016)
  const person=crowd.group.children.find(p=>p.visible&&p.position.x>0&&p.position.z>102&&p.position.z<140)
  const {x,z}=person.position
  g.reset({x:x-.37,z:z+6.7,yaw:0})
  g.state.carVelocity.z=-14
  function advance(n){
    for(let i=0;i<n;i++){
      g.update(1/60)
      crowd.update(1/60,i%2===1)
    }
  }
  const head=person.getObjectByName('Head')
  const height=()=>head.getWorldPosition(new T.Vector3()).y
  assert.ok(height()>1.4)
  advance(66)
  assert.ok(hits.length>0&&person.visible)
  assert.ok(height()>.05&&height()<.36,'head settles near the pavement')
  const rest=person.position.clone()
  advance(196)
  assert.ok(person.visible&&height()>1.4)
  assert.ok(person.position.distanceTo(rest)>.24)
})

test('a person pinned against a wall stays outside it and the car can reverse',()=>{
  const wall={minX:-12,maxX:12,minZ:-4,maxZ:-2.9}
  const g=createGame(new T.Scene(),new T.PerspectiveCamera(),{heightAt:floor,obstacles:[wall]},{x:0,z:0,yaw:0})
  const s=g.state,body=pedestrianBody(new T.Vector3(.1,0,-2.54))
  s.carVelocity.z=-5
  const hit=body.step(.01,s,floor,g.pushOut)
  assert.equal(hit.strength,5)
  assert.ok(body.position.z>=wall.maxZ+.329)
  assert.ok(s.carVelocity.z>=0)
  const start=s.carPosition.z
  for(let i=0;i<60;i++){
    g.update(1/60,{forward:-1})
    assert.equal(body.step(1/60,s,floor,g.pushOut),undefined)
  }
  assert.ok(s.reverse&&s.carPosition.z>start+1.7)
  assert.ok(body.position.z>=wall.maxZ+.329)
})
