import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
import * as T from 'three'
import {createGrade} from '../src/city/grade.ts'

const data=JSON.parse(readFileSync('public/geo/slc.json'))
const bytes=readFileSync('public/geo/terrain.bin')
const {heightAt}=createGrade(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),data)

test('Salt Lake Temple replaces the original polygon and retains four usable stair flights',async t=>{
  const server=await createServer({configFile:false,server:{middlewareMode:true,watch:null,hmr:false,ws:false},
    appType:'custom',cacheDir:'node_modules/.vite-temple',optimizeDeps:{noDiscovery:true}})
  t.after(()=>server.close())
  const {templeWalk}=await server.ssrLoadModule('/src/city/details.ts')
  const {createBuildings}=await server.ssrLoadModule('/src/city/buildings.ts')
  const {createGame}=await server.ssrLoadModule('/src/game.ts')
  const {streetView}=await server.ssrLoadModule('/src/city/blocks/views.ts')
  const candidates=data.buildings.filter(row=>row.includes(-3400)&&row.includes(7591)
    &&row.includes(-2840)&&row.includes(7955))
  assert.equal(candidates.length,1)
  // Other landmarks use canvas atlases. This test needs geometry only.
  const proxy=new Proxy({},{get:(obj,key)=>obj[key]??(()=>proxy)})
  globalThis.document={createElement:()=>({getContext:()=>proxy})}
  t.after(()=>{delete globalThis.document;delete globalThis.location})
  const {temple,group,obstacles}=createBuildings(candidates,heightAt)
  delete globalThis.document
  assert.ok(temple)
  const monument=group.getObjectByName('Salt Lake Temple')
  assert.equal(temple.target.object,monument)
  assert.equal(temple.footprint.length,(candidates[0].length-3)/2)
  assert.equal(obstacles.filter(o=>o.minX===-340&&o.minZ===759.1).length,1)
  const walkHeightAt=templeWalk(heightAt,heightAt)
  const camera=new T.PerspectiveCamera(58,16/9,.12,50000)
  const game=createGame(new T.Scene(),camera,{heightAt,walkHeightAt,obstacles:[temple]},{x:0,z:0,yaw:0})
  const base=monument.position.y
  await t.test('high-speed impacts cannot remove or sink the Temple',async()=>{
    const {destruction}=await server.ssrLoadModule('/src/game/destruction.ts')
    const world={heightAt,walkHeightAt,obstacles:[temple]}
    const damage=destruction(world,new T.Group(),()=>assert.fail('no salvage from a landmark'))
    world.strike=damage.strike
    const driver=createGame(new T.Scene(),new T.PerspectiveCamera(),world,{x:-266,z:777,yaw:-Math.PI/2})
    for(const speed of [42,64,80]){
      driver.reset()
      driver.state.carVelocity.x=-speed
      let impact=0
      for(let j=0;j<105;j++){
        driver.update(1/150)
        impact=Math.max(impact,driver.state.impact)
        damage.update(1/150,driver.state)
      }
      assert.ok(impact>32)
      assert.ok(driver.state.position.x>temple.maxX)
      assert.equal(monument.position.y,base)
      assert.equal(monument.scale.y,1)
      assert.ok(monument.visible&&!temple.removed&&!temple.walls)
    }
  })
  await t.test('six separately profiled tower tops, two cullable meshes and no invalid vertices',()=>{
    let count=0
    const pin=new Map()
    monument.traverse(o=>{
      if(!o.isMesh)return
      count++
      const p=o.geometry.attributes.position
      assert.ok(p.array.every(Number.isFinite))
      assert.ok(o.geometry.attributes.normal.array.every(Number.isFinite))
      for(let i=0;i<p.count;i++){
        if(p.getY(i)<51)continue
        const slot=[Math.sign(p.getX(i)),Math.round(p.getZ(i)/13.5)].join(',')
        pin.set(slot,Math.max(pin.get(slot)||0,p.getY(i)))
      }
    })
    assert.equal(count,2)
    assert.equal(pin.size,6)
    assert.ok(pin.get('1,0')>67&&pin.get('1,0')<69)
    for(const k of [-1,0,1])assert.ok(pin.get('1,'+k)>pin.get('-1,'+k))
  })
  await t.test('the chase camera frames both central finials from the four approaches',()=>{
    for(const approach of ['templeeast','templewest','templatenorth','templesouth']){
      globalThis.location={search:'?view='+approach}
      game.reset(streetView())
      game.update(1/60,{})
      for(const side of [-1,1]){
        const top=new T.Vector3(-312+side*23.13,base+(side>0?68.2:64.2),777.17)
        top.project(camera)
        assert.ok(Math.abs(top.y)<.93&&Math.abs(top.x)<.96,approach)
      }
    }
    delete globalThis.location
  })
  for(const end of [-1,1])for(const side of [-1,1]){
    const door=(end===1?'east':'west')+' '+(side===1?'south':'north')
    await t.test(door+' climbs, stops at the polygon and descends to grade',()=>{
      const z=777.17+side*6.966
      const yaw=-end*Math.PI/2
      game.reset({x:-312+end*33,z:z-end*1.71,yaw})
      assert.equal(game.interact(),true)
      game.update(1/60,{})
      let risen=0,prev=game.state.position.y
      for(let i=0;i<369;i++){
        game.update(1/60,{forward:1})
        const p=game.state.position
        if(p.y>prev+.06)risen++
        assert.ok(p.y-prev<.335,door+' step too high')
        prev=p.y
      }
      const p=game.state.position
      assert.equal(risen,16)
      assert.ok(Math.abs(p.y-(base+3.478))<.01)
      // The east door chord is angled about 1.5 degrees. Holding forward
      // against it briefly slides the walker by a few centimetres.
      assert.ok(Math.abs(p.z-z)<.1,door)
      assert.ok(Math.abs(Math.abs(p.x+312)-(end>0?24.66:23.69))<.51)
      for(let i=0;i<285;i++)game.update(1/60,{forward:-1})
      assert.ok(Math.abs(p.y-heightAt(p.x,p.z))<.05)
    })
  }
})
