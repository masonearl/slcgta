import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createServer} from 'vite'
import {readFileSync} from 'node:fs'
import {matchSaved} from '../src/favorites.ts'

test('held steering makes a low speed U-turn, opens up at speed and reverses correctly',async t=>{
  const server=await createServer({configFile:false,server:{middlewareMode:true,watch:null,hmr:false},appType:'custom',cacheDir:'node_modules/.vite-coupe',optimizeDeps:{noDiscovery:true}})
  t.after(()=>server.close())
  const {createGame}=await server.ssrLoadModule('/src/game.ts')
  const world={heightAt:()=>0,obstacles:[]}
  const game=createGame(new T.Scene(),new T.PerspectiveCamera(),world,{x:0,z:0,yaw:0})
  for(const hz of [10,30,60,120])for(const right of [-1,1])for(const forward of [-1,1]){
    game.reset()
    let width=0,elapsed=0
    while(elapsed<3.5&&Math.abs(game.state.yaw)<Math.PI){
      game.update(1/hz,{forward,right})
      const {yaw,position}=game.state
      width=Math.max(width,Math.abs(position.x)+1.335*Math.abs(Math.sin(yaw))+1.98)
      elapsed+=1/hz
    }
    assert.ok(game.state.yaw*right*forward>=Math.PI)
    assert.ok(width>9.8&&width<10.6)
    assert.ok(elapsed<3.1)
  }
  game.reset()
  game.state.carVelocity.set(0,0,-22)
  for(let i=0;i<120;i++)game.update(1/60,{forward:1,right:1})
  assert.ok(game.state.yaw>.7&&game.state.yaw<1.2)
  assert.ok(game.state.speed>20)
})

test('the car launches over a crest, coasts under gravity, lands and resets',async t=>{
  const server=await createServer({configFile:false,server:{middlewareMode:true,watch:null,hmr:false},appType:'custom',cacheDir:'node_modules/.vite-coupe',optimizeDeps:{noDiscovery:true}})
  t.after(()=>server.close())
  const {createGame}=await server.ssrLoadModule('/src/game.ts')
  const world={heightAt:(x,z)=>Math.min(-z*.22,0),obstacles:[]}
  const g=createGame(new T.Scene(),new T.PerspectiveCamera(),world,{x:0,z:10,yaw:0})
  const s=g.state
  s.carVelocity.set(0,0,-30)
  let peak=0,seconds=0
  for(let i=0;i<420;i++){
    const before=s.airborne,vy=s.verticalSpeed
    g.update(1/120,before?{right:1,forward:-1,brake:true}:{})
    peak=Math.max(peak,s.clearance)
    if(!before||!s.airborne)continue
    seconds+=1/120
    assert.equal(s.yaw,0)
    assert.equal(s.sliding,false)
    assert.ok(Math.abs(s.verticalSpeed-vy+9.80665/120)<1e-6)
    assert.ok(s.speed>27)
    assert.equal(g.interact(),false)
  }
  assert.ok(peak>1.3&&seconds>1)
  assert.ok(!s.airborne&&s.clearance===0&&s.landings===1&&s.jumpDistance>28)
  g.reset()
  assert.equal(s.verticalSpeed,0)
  assert.equal(s.jumpDistance,0)
  const {createGrade}=await server.ssrLoadModule('/src/city/grade.ts')
  const dem=readFileSync('public/geo/terrain.bin'),map=JSON.parse(readFileSync('public/geo/slc.json'))
  const grade=createGrade(dem.buffer.slice(dem.byteOffset,dem.byteOffset+dem.byteLength),map)
  const real=createGame(new T.Scene(),new T.PerspectiveCamera(),{...world,heightAt:grade.heightAt},{x:-2,z:225,yaw:Math.PI})
  for(let i=0;i<510;i++)real.update(1/60,{forward:1})
  assert.ok(real.state.landings>0&&real.state.jumpDistance>10,'downhill State Street has a driveable crest')
})

test('import keeps only uniquely matched public venues, never private locations or notes',()=>{
  const tulie={name:'Tulie Bakery',category:'Cafés',x:1,z:2}
  const clinics={name:'Clinic',category:'Buildings',x:3,z:4}
  const chain={name:'Open Coffee',category:'Dining',x:5,z:6}
  const data=[tulie,clinics,chain,{...chain,x:8}]
  const csv='Title,Note,URL\r\nHome,"Tulie Bakery",x\r\nClinic,n,y\r\nOpen Coffee,n,u\r\n"Tulie Bakery","some, note\nmore",z'
  assert.deepEqual(matchSaved(csv,data),[tulie])
  const geo=JSON.stringify({features:[{properties:{location:{name:'Tulie Bakery'}},geometry:{coordinates:[0,0]}},{properties:{Title:'Home'}}]})
  assert.deepEqual(matchSaved(geo,data),[tulie])
})

test('walk camera follows without feeding a held direction back into the next frame',async t=>{
  const server=await createServer({configFile:false,server:{middlewareMode:true,watch:null,hmr:false},appType:'custom',cacheDir:'node_modules/.vite-follow',optimizeDeps:{noDiscovery:true}})
  t.after(()=>server.close())
  const {createGame}=await server.ssrLoadModule('/src/game.ts')
  const cam=new T.PerspectiveCamera()
  const game=createGame(new T.Scene(),cam,{heightAt:()=>0,obstacles:[]},{x:0,z:0,yaw:0})
  const {state:s}=game
  const angle=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))
  for(const [right,forward] of [[1,0],[-1,0],[0,-1],[1,1]]){
    game.reset()
    assert.ok(game.interact())
    // Clear the parked car before the turn.
    for(let i=0;i<180;i++) game.update(1/60,{forward:1})
    for(let i=0;i<150;i++) game.update(1/60,{right,forward})
    assert.ok(angle(s.yaw,Math.atan2(right,forward))<.005)
    assert.ok(angle(s.cameraYaw,s.yaw)<.005)
  }
  game.update(1/60,{lookX:260})
  const look=s.cameraYaw
  for(let i=0;i<30;i++)game.update(1/60)
  assert.ok(angle(s.cameraYaw,look)<.001)
  game.recenter()
  assert.ok(angle(s.cameraYaw,s.yaw)<.001)
  game.reset()
  const lens=cam.fov
  s.carVelocity.set(0,0,-48)
  game.update(1/60,{forward:1})
  assert.equal(cam.fov,lens,'acceleration must not zoom out the mountains')
})

test('throttle plus handbrake holds a powered slide, then the tires hook up again',async t=>{
  const server=await createServer({configFile:false,server:{middlewareMode:true,watch:null,hmr:false},appType:'custom',cacheDir:'node_modules/.vite-slide',optimizeDeps:{noDiscovery:true}})
  t.after(()=>server.close())
  const {createGame}=await server.ssrLoadModule('/src/game.ts')
  const g=createGame(new T.Scene(),new T.PerspectiveCamera(),{heightAt:()=>0,obstacles:[]},{x:0,z:0,yaw:0})
  const s=g.state
  const slip=()=>Math.cos(s.yaw)*s.carVelocity.x+Math.sin(s.yaw)*s.carVelocity.z
  for(const hz of [10,30,60,120])for(const right of [-1,1])for(const initial of [0,22]){
    g.reset()
    s.carVelocity.z=-initial
    for(let i=0;i<3*hz;i++)g.update(1/hz,{forward:1,brake:true,right})
    assert.ok(s.drifting&&s.sliding&&s.speed>11&&s.yaw*right>1.6)
    assert.ok(slip()*right< -5)
    for(let i=0;i<2*hz;i++)g.update(1/hz,{forward:1})
    assert.ok(!s.drifting&&!s.sliding&&Math.abs(slip())<.2)
    for(let i=0;i<5*hz;i++)g.update(1/hz,{brake:true})
    assert.ok(s.speed<.05)
  }
})

test('reverse clears a pinned bumper at walls, corners and posts',async t=>{
  const server=await createServer({configFile:false,server:{middlewareMode:true,watch:null,hmr:false},appType:'custom',cacheDir:'node_modules/.vite-reverse',optimizeDeps:{noDiscovery:true}})
  t.after(()=>server.close())
  const {createGame}=await server.ssrLoadModule('/src/game.ts')
  const obstacles=[{minX:-50,maxX:50,minZ:-1,maxZ:0},{minX:-.15,maxX:.15,minZ:19.7,maxZ:20},{minX:33,maxX:36,minZ:0,maxZ:12}]
  const g=createGame(new T.Scene(),new T.PerspectiveCamera(),{heightAt:()=>0,obstacles},{x:0,z:4,yaw:0})
  for(const hz of [10,30,60,120])for(const [x,z,yaw] of [[0,4,0],[0,24,0],[12,4,.14],[32,4,.09]]){
    g.reset({x,z,yaw})
    for(let i=0;i<2*hz;i++)g.update(1/hz,{forward:1})
    const contact=g.state.position.clone()
    for(let i=0;i<hz;i++)g.update(1/hz,{forward:-1})
    assert.ok(g.state.reverse&&g.state.position.z-contact.z>1.7,'stuck at '+[x,z,hz])
  }
})

test('walk anywhere on a full circle and switch directions without releasing movement', async t=>{
  const server=await createServer({configFile:false,server:{middlewareMode:true,watch:null,hmr:false},appType:'custom',cacheDir:'node_modules/.vite-walk-turn',optimizeDeps:{noDiscovery:true}})
  t.after(()=>server.close())
  const {createGame}=await server.ssrLoadModule('/src/game.ts')
  const game=createGame(new T.Scene(),new T.PerspectiveCamera(),{heightAt:()=>0,obstacles:[]},
    {x:20,z:20,yaw:0,onFoot:{x:0,z:0,yaw:0}})
  const s=game.state
  const turn=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))
  for(const hz of [15,60]){
    for(let i=0;i<32;i++){
      game.reset()
      const a=i*Math.PI/16
      for(let j=0;j<hz*2;j++)game.update(1/hz,{right:Math.sin(a),forward:Math.cos(a)})
      assert.ok(turn(Math.atan2(s.position.x,-s.position.z),a)<.0001)
      assert.ok(Math.abs(s.position.length()-3.05)<.09)
    }
    game.reset()
    for(let j=0;j<hz*2;j++)game.update(1/hz,{right:1})
    const start=s.position.clone()
    for(let j=0;j<hz;j++)game.update(1/hz,{forward:1})
    assert.ok(s.position.x>start.x+1.5 && Math.abs(s.position.z-start.z)<.01)
    for(let j=0;j<hz;j++)game.update(1/hz,{forward:1,lookX:155/hz})
    assert.ok(turn(s.yaw,Math.PI/2+.62)<.06,'fine steering between key directions')
  }
})

test('all four player vehicles roll by tire circumference, reverse and stop', async t=>{
  const server=await createServer({configFile:false,server:{middlewareMode:true,watch:null,hmr:false},appType:'custom',cacheDir:'node_modules/.vite-tires',optimizeDeps:{noDiscovery:true}})
  t.after(()=>server.close())
  const {createGame}=await server.ssrLoadModule('/src/game.ts')
  const g=createGame(new T.Scene(),new T.PerspectiveCamera(),{heightAt:()=>0,obstacles:[]},{x:0,z:0,yaw:0})
  const tires=g.carRoot.getObjectsByProperty('name','Rolling tire')
  assert.equal(tires.length,4)
  const brakes=g.carRoot.getObjectsByProperty('name','Fixed brake caliper')
  assert.equal(brakes.length,4)
  const resting=brakes.map(brake=>brake.quaternion.clone())
  const treads=tires.map(tire=>tire.children.find(mesh=>mesh.material.name==='Tread'))
  const {map}=treads[0].material
  assert.ok(map.generateMipmaps)
  treads.forEach((tread,i)=>{
    assert.equal(tread.geometry,treads[0].geometry)
    assert.equal(tread.material.map,map)
    assert.equal(tread.material.bumpMap,map)
    assert.equal(brakes[i].parent,tires[i].parent,'caliper steers with the hub')
  })
  for(const model of ['sport','trail','pickup','electric']){
    g.reset()
    g.setVehicle(model)
    for(const forward of [1,-1]){
      const start=g.state.position.z
      const rolls=tires.map(tire=>tire.rotation.x)
      for(let i=0;i<55;i++)g.update(1/60,{forward})
      const dz=g.state.position.z-start
      assert.ok(dz*forward<-1)
      tires.forEach((tire,i)=>{
        const r=tire.parent.position.y
        assert.ok(Math.abs((tire.rotation.x-rolls[i])*r-dz)<.0001)
        assert.ok(brakes[i].quaternion.equals(resting[i]),'calipers stay fixed as the rotor turns')
      })
      for(let i=0;i<60;i++)g.update(1/60,{brake:true})
      const stopped=tires[0].rotation.x
      g.update(.1,{brake:true})
      assert.equal(tires[0].rotation.x,stopped)
    }
  }
})

test('a fast drift bends travel into the steering input from the first step, even on a direction change',async t=>{
  const server=await createServer({configFile:false,server:{middlewareMode:true,watch:null,hmr:false,ws:false},appType:'custom',cacheDir:'node_modules/.vite-drift-course',optimizeDeps:{noDiscovery:true}})
  t.after(()=>server.close())
  const {createGame}=await server.ssrLoadModule('/src/game.ts')
  const g=createGame(new T.Scene(),new T.PerspectiveCamera(),{heightAt:()=>0,obstacles:[]},{x:0,z:0,yaw:0})
  const s=g.state
  const heading=()=>Math.atan2(s.carVelocity.x,-s.carVelocity.z)
  for(const hz of [10,30,60,120])for(const speed of [15,30,45,60])for(const right of [-1,-.4,.4,1]){
    g.reset()
    s.carVelocity.z=-speed
    for(let i=0;i<hz;i++){
      const previous=heading()
      g.update(1/hz,{forward:1,brake:true,right})
      assert.ok(s.position.x*right>0 && (heading()-previous)*right>0,'moved against steering')
      assert.ok((s.yaw-heading())*right>0,'rear must swing outside the arc')
      assert.ok((heading()-s.cameraYaw)*right>=-1e-5,'camera passed the direction of travel')
    }
    for(let i=0;i<hz/2;i++){
      const previous=heading()
      g.update(1/hz,{forward:1,brake:true,right:-right})
      assert.ok((heading()-previous)*right<0,'direction reversal should change curvature immediately')
    }
  }
})
