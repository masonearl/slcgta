import {createServer} from 'vite'
import * as T from 'three'
import assert from 'node:assert/strict'
import test from 'node:test'

// Run the actual traffic and coupe controllers, including the slow-frame
// substeps, in a deterministic closed road loop without a WebGL context.
test('a struck car transfers momentum to a second car, which stops at the wall',async()=>{
  const server=await createServer({configFile:false,server:{middlewareMode:true,watch:null,hmr:false},appType:'custom',cacheDir:'node_modules/.vite-physics',optimizeDeps:{noDiscovery:true}})
  try{
    const {createTraffic}=await server.ssrLoadModule('/src/game/traffic.ts')
    const {createGame}=await server.ssrLoadModule('/src/game.ts')
    const scene=new T.Scene(),world={heightAt:()=>0,obstacles:[{minX:89,maxX:90,minZ:-10,maxZ:-4}]}
    const g=createGame(scene,new T.PerspectiveCamera(),world,{x:160,z:225,yaw:0})
    const traffic=createTraffic(scene,world,[[[0,0],[0,450],[380,450],[380,0],[0,0]]],['Main Street'],[7])
    traffic.setBarrierSolver(g.pushOut)
    function positions(){
      const cars=[]
      for(let j=0;j<6;j+=2){
        const mesh=traffic.group.children[j]
        for(let i=0;i<mesh.count;i++){
          const d=mesh.instanceMatrix.array.slice(16*i)
          cars.push({x:d[12],z:d[14],dx:-d[8],dz:-d[10]})
        }
      }
      return cars
    }
    traffic.update(0,g.state)
    function simulate(frames, dt, brake){
      let impact=0
      for(let i=0;i<frames;i++){
        const count=Math.max(1,Math.ceil(dt*Math.max(30,(g.state.speed+35)/1.14)))
        for(let j=0;j<count;j++){
          g.update(dt/count,{brake})
          const hit=traffic.update(dt/count,g.state)
          if(hit){
            impact=Math.max(impact,hit.strength)
            g.applyImpact(hit.spin)
          }
        }
      }
      return impact
    }
    // Starting on the same seeded lane must leave the player's spot
    // clear. This includes a parked player during a pedestrian start.
    const initial=positions()
    for(const p of [initial.find(p=>Math.abs(p.z+5.81)<1),initial.find(p=>Math.abs(p.x-382.14)<.01)]){
      assert.ok(p)
      const scene2=new T.Scene()
      const player=createGame(scene2,new T.PerspectiveCamera(),world,{x:p.x,z:p.z,yaw:0,onFoot:{x:p.x-12,z:p.z,yaw:0}})
      const other=createTraffic(scene2,world,[[[0,0],[0,450],[380,450],[380,0],[0,0]]],['Main Street'],[7])
      assert.equal(other.update(0,player.state),undefined)
      for(let j=0;j<6;j+=2){
        const mesh=other.group.children[j]
        for(let i=0;i<mesh.count;i++){
          const a=mesh.instanceMatrix.array
          assert.ok(Math.hypot(a[16*i+12]-p.x,a[16*i+14]-p.z)>=6)
        }
      }
    }
    const curb=()=>positions().filter(p=>Math.abs(p.z+5.81)<1).map(p=>p.x)
    assert.ok(curb().some(x=>Math.abs(x-143.55)<.05))
    assert.ok(curb().some(x=>Math.abs(x-101.36)<.05))
    g.reset({x:150,z:-5.81,yaw:-Math.PI/2})
    g.state.carVelocity.set(-62,0,0)
    assert.ok(simulate(35,.1,true)>60)
    assert.ok(g.state.carPosition.x>104,'the player braked before reaching the second car')
    const pair=curb().filter(x=>x>=89&&x<104).sort((a,b)=>a-b)
    assert.equal(pair.length,2)
    assert.ok(pair[0]>=92.2&&pair[0]<92.6,'the second chassis rests against the barrier')
    assert.ok(pair[1]-pair[0]>4.4,'bumpers remain separated')

    const moving=positions().find(p=>Math.abs(p.x-382.14)<.01&&p.z>55&&p.z<380)
    assert.ok(moving)
    g.reset({x:moving.x,z:moving.z+8,yaw:0})
    g.state.carVelocity.set(0,0,-49)
    assert.ok(simulate(3,.1,false)>25,'moving traffic registers impacts at 10fps')
    assert.ok(g.state.speed<38)
  }finally{await server.close()}
})

test('directional rail services call at each mapped stop and resolve a side impact below the skybridge',async()=>{
  const server=await createServer({configFile:false,server:{middlewareMode:true,watch:null,hmr:false},appType:'custom',cacheDir:'node_modules/.vite-physics',optimizeDeps:{noDiscovery:true}})
  try{
    const {createRail,services,timetable}=await server.ssrLoadModule('/src/city/trax.ts')
    const rail=createRail({heightAt:()=>0})
    const center=rail.occupied[1]
    const state={mode:'drive',yaw:-Math.PI/2,carPosition:new T.Vector3(center.x+3.5,0,center.z),carVelocity:new T.Vector3(-16,0,0)}
    const hit=rail.update(.01,state)
    assert.ok(hit.strength>15&&state.carVelocity.x>0)
    state.carPosition.set(center.x,6.45,center.z)
    assert.equal(rail.update(.01,state),undefined)
    assert.equal(services.length,6)
    for(const [index,service] of services.entries()){
      const route=timetable(index)
      assert.ok(route.duration<route.period)
      assert.ok(route.platforms.every((d,j)=>!j||d>route.platforms[j-1]))
      const visited=new Set()
      for(let sec=0;sec<route.period;sec++){
        const train=route.position(sec)
        if(train.station)visited.add(train.station)
      }
      assert.deepEqual([...visited].sort(),[...service.stops].sort())
    }
  }finally{await server.close()}
})

test('traffic axle transforms roll by the distance traveled and stay still at the curb',async t=>{
  const server=await createServer({configFile:false,server:{middlewareMode:true,watch:null,hmr:false},appType:'custom',cacheDir:'node_modules/.vite-axles',optimizeDeps:{noDiscovery:true}})
  t.after(()=>server.close())
  const {createTraffic}=await server.ssrLoadModule('/src/game/traffic.ts')
  const {createGame}=await server.ssrLoadModule('/src/game.ts')
  const scene=new T.Scene(),world={heightAt:()=>0,obstacles:[]}
  const game=createGame(scene,new T.PerspectiveCamera(),world,{x:160,z:225,yaw:0})
  const traffic=createTraffic(scene,world,[[[0,0],[0,450],[380,450],[380,0],[0,0]]],['Main Street'],[7])
  const wheels=traffic.group.getObjectByName('Rolling traffic axles')
  function snapshot(dt){
    traffic.update(dt,game.state)
    assert.equal(wheels.count,2*[0,2,4].reduce((n,k)=>n+traffic.group.children[k].count,0))
    return Array.from({length:wheels.count},(_,i)=>{
      const matrix=new T.Matrix4()
      wheels.getMatrixAt(i,matrix)
      return {p:new T.Vector3().setFromMatrixPosition(matrix),
        up:new T.Vector3().setFromMatrixColumn(matrix,1),axis:new T.Vector3().setFromMatrixColumn(matrix,0)}
    })
  }
  const a=snapshot(0),b=snapshot(.02)
  let moving=0,stopped=0
  for(const [i,tire] of a.entries()){
    const next=b[i],distance=tire.p.distanceTo(next.p)
    if(distance<.00001){
      stopped++
      assert.deepEqual(next.up,tire.up)
    }else if(next.axis.equals(tire.axis)&&distance>.1){
      moving++
      const arc=tire.up.angleTo(next.up)*tire.up.length()
      assert.ok(Math.abs(arc-distance)<.001)
    }
  }
  assert.ok(moving>2&&stopped>2)
})
