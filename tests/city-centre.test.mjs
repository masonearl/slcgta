import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
import * as T from 'three'
import {createGrade} from '../src/city/grade.ts'

const read=p=>JSON.parse(readFileSync(p))
const city=read('public/geo/slc.json')
const block=read('public/blocks/data.json').central.blocks.find(b=>b.id==='central-123-1742')
const street=read('src/city/blocks/city-centre-street.json')
const profiles=read('docs/blocks/city-centre-heights.json')

test('The City Centre block has a survey for each footprint and frontage',()=>{
  assert.deepEqual(block.streets,['200 East','300 South','400 South','State Street'])
  assert.equal(block.models.length,7)
  const parts=block.models.flatMap(model=>model.parts)
  assert.equal(new Set(parts.map(([key])=>key)).size,12)
  assert.deepEqual(Object.values(profiles).map(p=>p.index).sort(),[...block.buildings].sort())
  for(const [key,name] of parts){
    const p=profiles[name]
    assert.ok(p.way&&p.groundCells>12)
    assert.deepEqual(block.profiles[key],p.samples.map(s=>s.rise))
    assert.ok(p.samples.every(s=>s.cells>=4&&Number.isFinite(s.rise)))
  }
  assert.equal(profiles.tower.samples[0].rise,40)
  assert.equal(profiles.gas.storefront.rise,4.6)
  assert.equal(street.planters.length,8)
  assert.equal(street.canopies.length,2)
  assert.equal(Object.keys(street.entries).length,5)
  const trees=new Set()
  for(let i=0;i<city.trees.length;i+=2)trees.add(city.trees[i]+','+city.trees[i+1])
  assert.equal(street.extraTrees.length,36)
  for(let i=0;i<street.extraTrees.length;i+=2){
    const id=street.extraTrees[i]+','+street.extraTrees[i+1]
    assert.ok(!trees.has(id))
    trees.add(id)
  }
  const heights=read('src/city/blocks/city-centre-trees.json')
  assert.equal(Object.keys(heights).length,75)
  for(const [id,h] of Object.entries(heights))assert.ok(trees.has(id)&&h>1&&h<20)
})

async function modules(t){
  const server=await createServer({configFile:false,server:{middlewareMode:true,watch:null,hmr:false},
    appType:'custom',cacheDir:'node_modules/.vite-city-centre',optimizeDeps:{noDiscovery:true}})
  t.after(()=>server.close())
  return server
}

test('City Centre fixtures clear road edges and retain both UTA stops and the bollard row',async t=>{
  const server=await modules(t)
  const {layout}=await server.ssrLoadModule('/src/city/streetscape/layout.ts')
  const roads=city.roads.map(p=>Array.from({length:p.length/2},(_,i)=>[p[i*2]/10,p[i*2+1]/10]))
  const all=layout(roads,city.roadNames,city.roadRadii,city)
  const objects=all.filter(f=>street.fixtures.some(item=>item.id===f.source))
  assert.equal(objects.length,47)
  assert.deepEqual(objects.map(o=>o.source).sort(),street.fixtures.map(o=>o.id).sort())
  assert.equal(street.lamps.length,104)
  assert.equal(street.pathLights.length,11)
  assert.deepEqual(street.fixtures.filter(a=>a.type==='bus').map(a=>a.code),['126511','126072'])
  assert.ok(objects.find(a=>a.source===6363829023).shelter)
  for(const [type,n] of [['bus',2],['bench',2],['bollard',29],['rack',5]]){
    assert.equal(objects.filter(o=>o.type===type).length,n)
  }
  for(const {x,z,source} of objects)for(const [i,line] of roads.entries()){
    for(let j=1;j<line.length;j++){
      const [u,v]=line[j-1],dx=line[j][0]-u,dz=line[j][1]-v
      if(Math.abs(x-u)+Math.abs(z-v)>Math.abs(dx)+Math.abs(dz)+50)continue
      const t=Math.max(0,Math.min(1,(dx*(x-u)+dz*(z-v))/(dx*dx+dz*dz||1)))
      assert.ok(Math.hypot(x-u-dx*t,z-v-dz*t)-Math.abs(city.roadRadii[i])>.52,String(source))
    }
  }
})

test('City Centre retains polygon collisions on its four frontages and open driveway approaches',async t=>{
  const server=await modules(t)
  const {createBuildings}=await server.ssrLoadModule('/src/city/buildings.ts')
  const {createGame}=await server.ssrLoadModule('/src/game.ts')
  const bytes=readFileSync('public/geo/terrain.bin')
  const {heightAt}=createGrade(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),city)
  const proxy=new Proxy({},{get:(obj,key)=>obj[key]??(()=>proxy)})
  globalThis.document={createElement:()=>({getContext:()=>proxy})}
  t.after(()=>{delete globalThis.document})
  const {group,obstacles}=createBuildings(block.buildings.map(i=>city.buildings[i]),heightAt)
  const {createStreetscape}=await server.ssrLoadModule('/src/city/streetscape.ts')
  const roads=city.roads.map(p=>Array.from({length:p.length/2},(_,i)=>[p[i*2]/10,p[i*2+1]/10]))
  const furniture=createStreetscape(roads,city.roadNames,city.roadRadii,heightAt,city).obstacles
  delete globalThis.document
  const model=group.getObjectByName('City Centre · State to 200 East')
  assert.ok(model)
  let calls=0
  model.traverse(o=>{
    if(!o.isMesh)return
    calls++
    assert.ok(o.geometry.attributes.position.array.every(Number.isFinite))
  })
  assert.equal(calls,2)
  const bounds=obstacles.filter(b=>b.minX>6&&b.maxX<236&&b.minZ>=1630&&b.maxZ<1853)
  const buildings=bounds.filter(b=>b.footprint&&b.target.kind==='building')
  // Each passage splits a ground footprint. The low Red Lotus frontage
  // occupies the gap between two mapped outlines.
  // Two more rings represent the inner deck at its own clearance height.
  assert.equal(buildings.length,22)
  assert.equal(buildings.filter(b=>b.target===buildings.find(a=>a.minX===127).target).length,4)
  assert.equal(new Set(buildings.map(b=>b.target)).size,7)
  assert.equal(bounds.filter(b=>b.target.kind==='fixture').length,19)
  for(const [x,z,n] of [[144.1,1796.5,10],[18.5,1643.2,3],[22,1715.9,2]]){
    const {target}=buildings.find(b=>b.minX===x&&b.minZ===z)
    assert.equal(target.members.length,n)
    assert.ok(target.members.every(b=>b.target===target))
    assert.ok(target.pieces.length>n)
  }
  group.updateMatrixWorld(true)
  const scene=new T.Scene(),camera=new T.PerspectiveCamera()
  const game=createGame(scene,camera,{heightAt,obstacles:bounds},{x:0,z:0,yaw:0})
  const east=Math.PI/2,west=-east
  for(const [x,z,yaw,wall] of [
    [6,1654,east,18.6],[6,1712,east,19.5],[6,1742,east,20.6],[6,1749,east,22],
    [36,1630,Math.PI,1643.4],[82,1630,Math.PI,1642.4],[165,1630,Math.PI,1649.9],
    [233,1671,west,203.5],[234,1752,west,218.8],[234,1823,west,217.3],
    [150,1854,0,1840.6],[172,1854,0,1840.6],[203,1854,0,1840.6]]){
    game.reset({x,z,yaw})
    for(let i=0;i<180;i++)game.update(1/60,{forward:1,right:0})
    const p=game.state.position
    const gap=yaw===east?wall-p.x:yaw===west?p.x-wall:yaw===0?p.z-wall:wall-p.z
    assert.ok(gap>1.55&&gap<4,'wall at '+wall+', clearance '+gap)
  }

  const nearby=furniture.filter(b=>b.minX>6&&b.maxX<236&&b.minZ>1630&&b.maxZ<1853)
  const posts=[]
  for(const [points,step] of [[city.trees,2],[street.extraTrees,2],[street.lamps,4]]){
    for(let i=0;i<points.length;i+=step){
      const x=points[i]/10,z=points[i+1]/10
      if(x<6||x>236||z<1630||z>1853)continue
      posts.push({minX:x-.16,maxX:x+.16,minZ:z-.16,maxZ:z+.16,maxY:heightAt(x,z)+5})
    }
  }
  const world={heightAt,obstacles:[...bounds,...nearby,...posts]}
  const player=createGame(scene,camera,world,{x:235,z:1788,yaw:west})
  const open=(x,z,r=.32)=>{
    const p=new T.Vector3(x,heightAt(x,z),z)
    player.pushOut(p,new T.Vector3(),r)
    return Math.hypot(x-p.x,z-p.z)<.001
  }
  for(const [start,end,z,lo,hi] of [[53,10,1674.75,19,42],[235,187,1787.87,195,218]]){
    for(let x=start;x>=end;x--){
      assert.ok(open(x,z,1.16),'driveway '+x+','+z)
      if(x<lo||x>hi)continue
      const up=new T.Raycaster(new T.Vector3(x,heightAt(x,z),z),new T.Vector3(0,1,0))
      const clearance=up.intersectObject(model,true)[0]?.distance
      assert.ok(clearance>3.1&&clearance<5,'ceiling '+x+' '+clearance)
      assert.ok(!open(x,z-4),'solid wall '+x)
    }
    player.reset({x:start,z,yaw:west})
    for(let i=0;i<240&&player.state.position.x>end;i++)player.update(1/60,{forward:1,right:0})
    assert.ok(player.state.position.x<=end,'stuck at '+player.state.position.x)
  }
  for(let z=1641;z<1755;z++)assert.ok(open(120.8,z,.48),'central walk '+z)
  for(let z=1755;z<1827;z++)assert.ok(open(128.5,z,.5),'covered sidewalk '+z)
  for(let x=128;x<146;x++)assert.ok(open(x,1827,.5),'perpendicular turn '+x)
  for(let z=1827;z<1846;z++)assert.ok(open(145.8,z,.5),'south exit '+z)
  for(let x=25;x<117;x++)assert.ok(open(x,1761,.98),'lot '+x)
  const {streetView}=await server.ssrLoadModule('/src/city/blocks/views.ts')
  t.after(()=>{delete globalThis.location})
  for(const key of Object.keys(block.review.views)){
    globalThis.location={search:'?view='+key}
    const point=streetView()
    assert.ok(point,key)
    assert.ok(open(point.x,point.z,1.1),key+' car clearance')
    if(!point.onFoot)continue
    const {x,z}=point.onFoot
    player.reset(point)
    assert.equal(player.state.mode,'walk')
    assert.ok(open(x,z,.52))
    for(let v=Math.min(point.z,z);v<=Math.max(point.z,z);v+=.5)assert.ok(open(x,v,.5),'walk back at '+v)
    for(let u=Math.min(point.x,x);u<Math.max(point.x,x);u+=.5)assert.ok(open(u,point.z,.5),'return to car '+u)
  }
})

test('the surface lot uses physical cars, leaving the cross aisles and light posts clear',async t=>{
  const server=await modules(t)
  const {parked,stalls}=await server.ssrLoadModule('/src/city/blocks/centre-parking.ts')
  const {createTraffic}=await server.ssrLoadModule('/src/game/traffic.ts')
  const {createGame}=await server.ssrLoadModule('/src/game.ts')
  assert.equal(parked.length,35)
  for(const {x,z} of parked){
    assert.ok(stalls.rows.some(v=>Math.abs(v+stalls.depth*.5-z)<.01))
    for(let i=0;i<street.lamps.length;i+=4){
      assert.ok(Math.abs(x-street.lamps[i]/10)>1.24||Math.abs(z-street.lamps[i+1]/10)>2.9)
    }
    for(const aisle of [1762,1780,1799,1815.5,1832])assert.ok(Math.abs(z-aisle)>4)
  }
  const scene=new T.Scene(),world={heightAt:()=>0,obstacles:[]}
  const {x,z}=parked[0]
  const g=createGame(scene,new T.PerspectiveCamera(),world,{x,z:z-10,yaw:Math.PI})
  const traffic=createTraffic(scene,world,[],[],[],undefined,parked)
  traffic.setBarrierSolver(g.pushOut)
  assert.equal(traffic.update(0,g.state),undefined)
  g.state.carVelocity.set(0,0,13)
  let hit=0
  for(let i=0;i<70;i++){
    g.update(1/60,{forward:1,right:0})
    const result=traffic.update(1/60,g.state)
    if(result){hit=result.strength;break}
  }
  assert.ok(hit>3)
})
