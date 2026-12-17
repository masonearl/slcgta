import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
import * as T from 'three'
import {createGrade} from '../src/city/grade.ts'

const read=p=>JSON.parse(readFileSync(p))
const city=read('public/geo/slc.json')
const block=read('public/blocks/data.json').central.blocks.find(b=>b.id==='central--122-1742')
const street=read('src/city/blocks/exchange-street.json')
const profiles=read('docs/blocks/exchange-heights.json')

test('The Exchange Place block has a survey for each footprint and frontage',()=>{
  assert.deepEqual(block.streets,['300 South','400 South','Main Street','State Street'])
  assert.equal(block.models.length,27)
  const parts=block.models.flatMap(model=>model.parts)
  assert.equal(new Set(parts.map(([key])=>key)).size,27)
  assert.deepEqual(Object.values(profiles).map(p=>p.index).sort(),[...block.buildings].sort())
  for(const [key,name] of parts){
    const p=profiles[name]
    assert.ok(p.way&&p.groundCells>12)
    assert.deepEqual(block.profiles[key],p.samples.map(s=>s.rise))
    assert.ok(p.samples.every(s=>s.cells>=4&&Number.isFinite(s.rise)))
  }
  assert.equal(profiles.stock.samples[0].rise,11.4)
  assert.ok(profiles.boston.samples[2].rise>55)
  assert.equal(street.refined.stock.length,9)
  assert.ok(profiles.boiler.flue.cells>=4&&profiles.boiler.flue.rise>profiles.boiler.samples[0].rise)
  assert.equal(street.works.length,4)
  assert.equal(Object.keys(street.entries).length,2)
  const trees=new Set()
  for(let i=0;i<city.trees.length;i+=2)trees.add(city.trees[i]+','+city.trees[i+1])
  assert.equal(street.extraTrees.length,34)
  for(let i=0;i<street.extraTrees.length;i+=2){
    const id=street.extraTrees[i]+','+street.extraTrees[i+1]
    assert.ok(!trees.has(id))
    trees.add(id)
  }
  const heights=read('src/city/blocks/exchange-trees.json')
  assert.equal(Object.keys(heights).length,91)
  for(const [id,h] of Object.entries(heights))assert.ok(trees.has(id)&&h>1&&h<20)
})

async function modules(t){
  const server=await createServer({configFile:false,server:{middlewareMode:true,watch:null,hmr:false},
    appType:'custom',cacheDir:'node_modules/.vite-exchange',optimizeDeps:{noDiscovery:true}})
  t.after(()=>server.close())
  return server
}

test('Exchange Place fixtures clear road edges and retain the State Street stop and court furniture',async t=>{
  const server=await modules(t)
  const {layout}=await server.ssrLoadModule('/src/city/streetscape/layout.ts')
  const roads=city.roads.map(p=>Array.from({length:p.length/2},(_,i)=>[p[i*2]/10,p[i*2+1]/10]))
  const all=layout(roads,city.roadNames,city.roadRadii,city)
  const objects=all.filter(f=>street.fixtures.some(item=>item.id===f.source))
  assert.equal(objects.length,72)
  assert.deepEqual(objects.map(o=>o.source).sort(),street.fixtures.map(o=>o.id).sort())
  assert.equal(street.lamps.length,76)
  assert.equal(street.poles.length,3)
  assert.deepEqual(street.fixtures.filter(a=>a.type==='bus').map(a=>a.code),['126509'])
  assert.ok(objects.find(a=>a.source===8542944596).seat)
  for(const [type,n] of [['bus',1],['bench',4],['bollard',15],['rack',20],['mailbox',1]]){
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

test('Exchange Place retains polygon collisions on its four frontages and open driveway approaches',async t=>{
  const server=await modules(t)
  const {createBuildings}=await server.ssrLoadModule('/src/city/buildings.ts')
  const {createGame}=await server.ssrLoadModule('/src/game.ts')
  const bytes=readFileSync('public/geo/terrain.bin')
  const {heightAt}=createGrade(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),city)
  const proxy=new Proxy({},{get:(obj,key)=>obj[key]??(()=>proxy)})
  globalThis.document={createElement:()=>({getContext:()=>proxy})}
  t.after(()=>{delete globalThis.document})
  const {group,obstacles,exchangeSteps}=createBuildings(block.buildings.map(i=>city.buildings[i]),heightAt)
  const {createStreetscape}=await server.ssrLoadModule('/src/city/streetscape.ts')
  const roads=city.roads.map(p=>Array.from({length:p.length/2},(_,i)=>[p[i*2]/10,p[i*2+1]/10]))
  const furniture=createStreetscape(roads,city.roadNames,city.roadRadii,heightAt,city).obstacles
  delete globalThis.document
  const model=group.getObjectByName('Exchange Place · Main to State')
  assert.ok(model)
  let calls=0
  model.traverse(o=>{
    if(!o.isMesh)return
    calls++
    assert.ok(o.geometry.attributes.position.array.every(Number.isFinite))
  })
  assert.equal(calls,2)
  const signs=model.children[1],{width,height}=signs.material.map.image
  assert.ok(width<=2048&&height<=2048,'sign sheet fits in 2K')
  const slots=new Set()
  const uv=signs.geometry.attributes.uv
  for(let i=0;i<uv.count;i+=6){
    const cell=j=>[Math.floor(uv.getX(j)*width/512),Math.floor((1-uv.getY(j))*height/80)].join(',')
    for(let j=i+1;j<i+6;j++)assert.equal(cell(j),cell(i))
    slots.add(cell(i))
  }
  assert.equal(slots.size,uv.count/6)
  const bounds=obstacles.filter(b=>b.minX> -235&&b.maxX< -8&&b.minZ>=1630&&b.maxZ<1853)
  const buildings=bounds.filter(b=>b.footprint&&b.target.kind==='building')
  assert.equal(buildings.length,27)
  const stock=buildings.find(b=>b.footprint.length===9&&b.maxZ<1770)
  assert.equal(stock.target.members.length,7)
  assert.equal(stock.target.members.filter(b=>b.vehiclesOnly).length,1)
  assert.equal(new Set(buildings.map(b=>b.target)).size,27)
  assert.equal(bounds.filter(b=>b.target.kind==='fixture').length,6)
  for(const b of buildings)assert.ok(b.target.pieces?.length)
  for(const [role,pts] of Object.entries(street.refined)){
    const b=buildings.find(b=>Math.abs(Math.min(...pts.map(p=>p[0]))-b.minX)<.001&&
        Math.abs(Math.min(...pts.map(p=>p[1]))-b.minZ)<.001)
    assert.deepEqual(b.footprint.map(p=>[p.x,p.y]),pts,role)
  }
  for(const [role,steps] of Object.entries(street.steps)){
    const {curb,samples}=profiles[role]
    const [x,z]=steps.low.reduce(([x,z],[a,b])=>[x+a/steps.low.length,z+b/steps.low.length],[0,0])
    const ray=new T.Raycaster(new T.Vector3(x,150,z),new T.Vector3(0,-1,0))
    const surface=ray.intersectObject(model,true)[0]?.point.y
    assert.ok(Math.abs(surface-heightAt(...curb)-samples[1].rise)<.01,'light well '+role+' '+surface)
  }
  group.updateMatrixWorld(true)
  const scene=new T.Scene(),camera=new T.PerspectiveCamera()
  const game=createGame(scene,camera,{heightAt,obstacles:bounds},{x:0,z:0,yaw:0})
  const east=Math.PI/2,west=-east
  for(const [x,z,yaw,wall] of [
    [-236,1654,east,-223.1],[-236,1681,east,-223.1],[-236,1755,east,-223.15],[-236,1801,east,-224.5],
    [-202,1630,Math.PI,1642.2],[-140,1630,Math.PI,1641.4],[-50,1630,Math.PI,1641.9],
    [-8,1711,west,-21.8],[-8,1752,west,-21.9],[-8,1802,west,-21.8],[-8,1836,west,-21.9],
    [-215,1854,0,1844.3],[-141,1854,0,1843.6],[-63,1854,0,1843.5],
    [-144,1779,Math.PI,1787.5],[-87,1779,0,1768.1],[-122,1781,0,1772.14]]){
    game.reset({x,z,yaw})
    for(let i=0;i<180;i++)game.update(1/60,{forward:1,right:0})
    const p=game.state.position
    const gap=yaw===east?wall-p.x:yaw===west?p.x-wall:yaw===0?p.z-wall:wall-p.z
    assert.ok(gap>1.55&&gap<4,'wall at '+wall+', clearance '+gap)
  }

  const nearby=furniture.filter(b=>b.minX> -235&&b.maxX< -8&&b.minZ>1630&&b.maxZ<1853)
  const posts=[]
  for(const [points,step] of [[city.trees,2],[street.extraTrees,2],[street.lamps,4]]){
    for(let i=0;i<points.length;i+=step){
      const x=points[i]/10,z=points[i+1]/10
      if(x< -235||x> -8||z<1630||z>1853)continue
      posts.push({minX:x-.16,maxX:x+.16,minZ:z-.16,maxZ:z+.16,maxY:heightAt(x,z)+5})
    }
  }
  const world={heightAt,obstacles:[...bounds,...nearby,...posts]}
  const player=createGame(scene,camera,world,{x:-20,z:1778.5,yaw:west})
  const open=(x,z,r=.32)=>{
    const p=new T.Vector3(x,heightAt(x,z),z)
    player.pushOut(p,new T.Vector3(),r)
    return Math.hypot(x-p.x,z-p.z)<.001
  }
  for(let x=-169;x< -8;x++)assert.ok(open(x,1778.5,1.16),'Exchange Place '+x)
  for(let z=1779;z<=1853;z++)assert.ok(open(-122,z,1.16),'Cactus '+z)
  for(let z=1630;z<1680;z++)assert.ok(open(-174.45,z,1.16),'Broadway alley '+z)
  for(let x=-218;x<= -169;x++)assert.ok(open(x,1783.4,.45),'plaza '+x)
  for(const [x,z,yaw,d] of [[-14,1778.5,west,139],[-122,1852,0,67],[-174.45,1629,Math.PI,49]]){
    player.reset({x,z,yaw})
    for(let i=0;i<520&&Math.hypot(player.state.position.x-x,player.state.position.z-z)<d;i++){
      player.update(1/60,{forward:1,right:0})
    }
    assert.ok(Math.hypot(player.state.position.x-x,player.state.position.z-z)>=d,'drive from '+x+','+z)
  }
  const stepLevel=(x,z)=>exchangeSteps(x,z)??heightAt(x,z)
  for(const x of [-127,-122.4,-117.8]){
    const onFoot=createGame(scene,camera,{...world,walkHeightAt:stepLevel},
      {x:-122,z:1780,yaw:0,onFoot:{x,z:1773.1,yaw:0}})
    const heights=new Set()
    for(let i=0;i<155;i++){
      onFoot.update(1/60,{forward:1,right:0})
      const p=onFoot.state.position,h=exchangeSteps(x,p.z)
      if(h!==undefined){
        assert.ok(Math.abs(h-p.y)<.02,'foot height '+p.y+' expected '+h)
        heights.add(h)
      }
    }
    assert.equal(heights.size,7)
    assert.ok(onFoot.state.position.z>1769.6&&onFoot.state.position.z<1770.1)
  }
  for(const x of [-129.3,-124.7,-120.1,-115.5])assert.ok(!open(x,1770.8),'solid portico '+x)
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
    for(let v=Math.min(point.z,z);v<=Math.max(point.z,z);v+=.5)assert.ok(open(point.x,v,.5),'walk back at '+v)
    for(let u=Math.min(point.x,x);u<Math.max(point.x,x);u+=.5)assert.ok(open(u,z,.5),'return to car '+u)
  }
})
