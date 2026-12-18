import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
import {belts} from '../src/city/gallery.ts'
import {balance,restore,buy,refund,take,transfer,items} from '../src/game/inventory.ts'
import {nearestDoor,stock} from '../src/city/retail.ts'

const modules=await createServer({configFile:false,server:{middlewareMode:true,watch:null,hmr:false,ws:false},
  appType:'custom',cacheDir:'node_modules/.vite-gallery',optimizeDeps:{noDiscovery:true}})
const {mallLayer}=await modules.ssrLoadModule('/src/city/creek.ts')
const {createGrade}=await modules.ssrLoadModule('/src/city/grade.ts')
const {createGame}=await modules.ssrLoadModule('/src/game.ts')
const {boutique}=await modules.ssrLoadModule('/src/city/boutique.ts')
const city=JSON.parse(readFileSync('public/geo/slc.json'))
const dem=readFileSync('public/geo/terrain.bin')
const {heightAt}=createGrade(dem.buffer.slice(dem.byteOffset,dem.byteOffset+dem.byteLength),city)
const proxy=new Proxy({},{get:(obj,key)=>obj[key]??(()=>proxy)})
const canvasStub={createElement:()=>({getContext:()=>proxy})}
globalThis.document=canvasStub
after(()=>{delete globalThis.document;return modules.close()})
const obstacles=[],scene=new T.Scene()
const {walkHeightAt,group,carry,signs}=mallLayer(heightAt,city.shops,obstacles)
scene.add(group)
const spawn={x:-9,z:1040,yaw:0}
delete globalThis.document
const game=createGame(scene,new T.PerspectiveCamera(),{heightAt,walkHeightAt,obstacles,carry},spawn)
globalThis.document=canvasStub
const {state}=game
const deck=heightAt(-243,1033.9)+6.45
const pt=new T.Vector3(),zero=new T.Vector3()

test('both banks stop a car at the foot of each escalator and allow reversing out',()=>{
  for(const {a:[x,z],b:[end]} of belts){
    const s=Math.sign(end-x)
    game.reset({x:x-7*s,z,yaw:s*Math.PI/2})
    state.carVelocity.x=s*35
    let hit=0
    for(let j=0;j<50;j++){
      game.update(1/60,{forward:1})
      hit=Math.max(hit,state.impact)
      assert.ok(s*(x-state.position.x)>2)
    }
    assert.ok(hit>20)
    const before=state.position.x
    for(let j=0;j<70;j++)game.update(1/60,{forward:-1})
    assert.ok(s*(before-state.position.x)>1.5)
  }
})

test('stand on an up escalator, cross Main on foot, descend, and stay at grade underneath',()=>{
  game.reset({...spawn,onFoot:{x:-197.8,z:1030.96,yaw:-Math.PI/2}})
  for(let i=0;i<1350;i++)game.update(1/60,{forward:i<30?1:0})
  assert.ok(Math.abs(state.position.y-deck)<.01)
  assert.ok(state.position.x< -212.7)
  const route=[[-197,1030.96],[-214,1030.96],[-214,1033.9],[-272,1033.9],[-272,1031.3],[-290,1031.3]]
  let y=heightAt(...route[0])
  for(let i=1;i<route.length;i++)for(let j=0;j<=400;j++){
    const [x,z]=route[i].map((v,k)=>T.MathUtils.lerp(route[i-1][k],v,j/400))
    const prev=y
    y=walkHeightAt(x,z,prev)
    assert.ok(Math.abs(y-prev)<.22,'step at '+[x,z])
    pt.set(x,y,z)
    game.pushOut(pt,zero,.303)
    assert.ok(Math.hypot(pt.x-x,pt.z-z)<.01,'blocked at '+[x,z])
  }
  assert.ok(Math.abs(y-heightAt(-290,1031.3))<.1)
  for(const {a,b,up} of belts){
    const x=(a[0]+b[0])/2,z=a[1]
    assert.equal(Math.sign(carry(x,z,walkHeightAt(x,z,deck))),Math.sign(b[0]-a[0])*(up?1:-1))
    assert.equal(carry(x,z,heightAt(x,z)),0)
  }
  game.reset({...spawn,onFoot:{x:-214,z:1033.9,yaw:-Math.PI/2,upper:true}})
  for(let i=0;i<240;i++)game.update(1/60,{forward:1,sprint:true})
  assert.ok(state.position.x< -235&&state.position.y===deck)
  for(const x of [-269,-241,-216,-190,-168]){
    const y=heightAt(x,1034)
    assert.ok(walkHeightAt(x,1034,y)-y<.5)
    assert.equal(walkHeightAt(x,1034,deck),deck)
  }
})

test('retail doors match the walked floor, stay clear, and open a furnished room with the right goods',()=>{
  const doors=signs.filter(s=>s.retail)
  for(const name of ["claire's",'Cotton On Body','Rocket Fizz','Vans','Morgan Jewellers',"Macy's"])
    assert.ok(doors.some(d=>d.name===name))
  for(const door of doors){
    const {x,y,z,name}=door
    pt.set(x,walkHeightAt(x,z,y),z)
    game.pushOut(pt,zero,.303)
    assert.equal(nearestDoor(doors,pt),door,name+' level '+door.level)
    const room=boutique(door)
    assert.deepEqual(room.products,stock(name).goods)
    assert.ok(room.obstacles.length>5)
    room.dispose()
  }
  const here=doors.find(s=>s.name==="claire's")
  game.reset({...spawn,onFoot:{x:here.x,z:here.z,yaw:0}})
  const old=state.position.clone()
  game.changeInterior(boutique(here))
  assert.equal(state.interior.name,here.name)
  game.changeInterior()
  assert.ok(state.position.distanceTo(old)<.01)
})

test('checkout preserves balances and returns across reloads, inventory limits and transfers',()=>{
  const inv=restore('{"bag":{"pass":1}}')
  assert.equal(balance(inv),250)
  assert.ok(buy(inv,'clips'))
  assert.equal(transfer(inv,'bag','clips'),1)
  assert.equal(refund(inv,'clips'),false)
  const saved=restore(JSON.stringify(inv))
  assert.equal(balance(saved),250-items.clips.price)
  assert.equal(transfer(saved,'trunk','clips'),1)
  assert.ok(refund(saved,'clips'))
  assert.equal(refund(saved,'clips'),false)
  assert.equal(balance(saved),250)
  take(saved,{item:'pin',count:120})
  assert.equal(buy(saved,'soda'),false)
  assert.equal(balance(saved),250)
  const empty=restore('{"cash":0}')
  assert.equal(buy(empty,'clips'),false)
  assert.equal(balance(empty),0)
  assert.deepEqual(empty.bag,{})
})

test('upper shops have a continuous clear route from the escalator landing',()=>{
  const visible=new Set(),queue=[[-214,1034]]
  const doors=signs.filter(s=>s.retail&&s.level===1)
  const reached=new Set()
  for(let i=0;i<queue.length;i++){
    const [x,z]=queue[i]
    for(const s of doors)if(Math.hypot(s.x-x,s.z-z)<1.9)reached.add(s)
    for(const [u,v] of [[x+.25,z],[x-.25,z],[x,z+.25],[x,z-.25]]){
      const k=u*16384+v
      if(visible.has(k))continue
      visible.add(k)
      if(walkHeightAt(u,v,deck)!==deck)continue
      pt.set(u,deck,v)
      game.pushOut(pt,zero,.303)
      if(Math.abs(u-pt.x)+Math.abs(v-pt.z)<.001)queue.push([u,v])
    }
  }
  assert.deepEqual(doors.filter(s=>!reached.has(s)).map(s=>s.name),[])
})
