import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
import * as T from 'three'
import {createGrade} from '../src/city/grade.ts'

const read=p=>JSON.parse(readFileSync(p))
const city=read('public/geo/slc.json')
const block=read('public/blocks/data.json').central.blocks.find(b=>b.id==='central--122-1497')
const street=read('src/city/blocks/gallivan-street.json')
const profiles=read('docs/blocks/gallivan-heights.json')

test('The Gallivan block has a survey for each footprint and frontage',()=>{
  assert.deepEqual(block.streets,['200 South','300 South','Main Street','State Street'])
  assert.equal(block.models.length,9)
  const parts=block.models.flatMap(model=>model.parts)
  assert.equal(new Set(parts.map(([key])=>key)).size,33)
  assert.deepEqual(Object.values(profiles).map(p=>p.index).sort(),[...block.buildings].sort())
  for(const [key,name] of parts){
    const p=profiles[name]
    assert.ok(p.way&&p.groundCells>12)
    assert.deepEqual(block.profiles[key],p.samples.map(s=>s.rise))
    assert.ok(p.samples.every(s=>s.cells>=4&&Number.isFinite(s.rise)))
  }
  assert.ok(profiles.pyramid.samples[0].rise>profiles.glassSW.samples[0].rise)
  assert.equal(Object.keys(street.entries).length,7)
  const trees=new Set()
  for(let i=0;i<city.trees.length;i+=2)trees.add(city.trees[i]+','+city.trees[i+1])
  const heights=read('src/city/blocks/gallivan-trees.json')
  assert.equal(Object.keys(heights).length,242)
  for(const [id,h] of Object.entries(heights))assert.ok(trees.has(id)&&h>1&&h<20)
})

async function modules(t){
  const server=await createServer({configFile:false,server:{middlewareMode:true,watch:null,hmr:false},
    appType:'custom',cacheDir:'node_modules/.vite-gallivan',optimizeDeps:{noDiscovery:true}})
  t.after(()=>server.close())
  return server
}

test('Gallivan fixtures clear road edges and include State Street transit, benches and drinking water',async t=>{
  const server=await modules(t)
  const {layout}=await server.ssrLoadModule('/src/city/streetscape/layout.ts')
  const roads=city.roads.map(p=>Array.from({length:p.length/2},(_,i)=>[p[i*2]/10,p[i*2+1]/10]))
  const all=layout(roads,city.roadNames,city.roadRadii,city)
  const objects=all.filter(f=>street.fixtures.some(item=>item.id===f.source))
  assert.equal(objects.length,126)
  assert.deepEqual(objects.map(o=>o.source).sort(),street.fixtures.map(o=>o.id).sort())
  assert.equal(street.lamps.length,96)
  for(const [type,n] of [['bus',1],['bench',57],['fountain',5],['rack',14]]){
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

test('Gallivan retains polygon collisions on its four frontages and open driveway approaches',async t=>{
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
  const model=group.getObjectByName('Gallivan Center · Main to State')
  assert.ok(model)
  let calls=0
  model.traverse(o=>{
    if(!o.isMesh)return
    calls++
    assert.ok(o.geometry.attributes.position.array.every(Number.isFinite))
  })
  assert.equal(calls,2)
  const bounds=obstacles.filter(b=>b.minX>=-235&&b.maxX<=-10&&b.minZ>=1381&&b.maxZ<=1615)
  const buildings=bounds.filter(b=>b.footprint&&b.target.kind==='building')
  // 33 baked footprints plus the small triangular skywalk landing.
  assert.equal(buildings.length,34)
  assert.equal(new Set(buildings.map(b=>b.target)).size,9)
  for(const [x,z,n] of [[-223.1,1438.5,14],[-223.6,1508.1,13]]){
    const {target}=buildings.find(b=>b.minX===x&&b.minZ===z)
    assert.equal(target.members.length,n)
    assert.ok(target.members.every(b=>b.target===target))
    assert.ok(target.pieces.length>n)
  }
  const piers=bounds.filter(b=>!b.footprint&&b.target.kind==='building')
  assert.equal(piers.length,4)
  assert.equal(new Set(piers.map(b=>b.target)).size,1)
  group.updateMatrixWorld(true)
  for(let x=-180;x<=-171;x+=2){
    const up=new T.Raycaster(new T.Vector3(x,heightAt(x,1555),1555),new T.Vector3(0,1,0))
    const clearance=up.intersectObject(model,true)[0]?.distance
    assert.ok(clearance>4.7&&clearance<5.9,'skywalk '+x+' '+clearance)
  }
  const scene=new T.Scene(),camera=new T.PerspectiveCamera()
  const game=createGame(scene,camera,{heightAt,obstacles:bounds},{x:0,z:0,yaw:0})
  const east=Math.PI/2,west=-east
  for(const [x,z,yaw,wall] of [
    [-237,1431,east,-223.1],[-237,1454,east,-223.1],[-236,1573,east,-223.55],
    [-7,1441,west,-20.4],[-7,1575,west,-23.15],
    [-190,1380,Math.PI,1400.5],[-101,1380,Math.PI,1385.85],[-113,1380,Math.PI,1400.9],[-32,1380,Math.PI,1399.82],
    [-115,1616,0,1601.6],[-211,1616,0,1601.65],[-40,1616,0,1601.73],
    [-112,1529,0,1516.8],[-105,1529,Math.PI,1537.81]]){
    game.reset({x,z,yaw})
    for(let i=0;i<180;i++)game.update(1/60,{forward:1,right:0})
    const p=game.state.position
    const gap=yaw===east?wall-p.x:yaw===west?p.x-wall:yaw===0?p.z-wall:wall-p.z
    assert.ok(gap>1.55&&gap<4,'wall at '+wall+', clearance '+gap)
  }
  const nearby=furniture.filter(b=>b.minX>-235&&b.maxX< -12&&b.minZ>1380&&b.maxZ<1614)
  const posts=[]
  for(const [points,step] of [[city.trees,2],[street.lamps,4]]){
    for(let i=0;i<points.length;i+=step){
      const x=points[i]/10,z=points[i+1]/10
      if(x< -235||x> -10||z<1380||z>1615)continue
      posts.push({minX:x-.16,maxX:x+.16,minZ:z-.16,maxZ:z+.16,maxY:heightAt(x,z)+5})
    }
  }
  const world={heightAt,obstacles:[...bounds,...nearby,...posts]}
  const player=createGame(scene,camera,world,{x:-176,z:1589,yaw:0})
  const open=(x,z,r=.32)=>{
    const p=new T.Vector3(x,heightAt(x,z),z)
    player.pushOut(p,new T.Vector3(),r)
    return Math.hypot(x-p.x,z-p.z)<.001
  }
  for(let x=-166;x<=-71;x++)assert.ok(open(x,1380,1.08),'200 South '+x)
  for(const id of ['3663415241','3663415242']){
    const [x,z]=street.entries[id]
    assert.ok(!open(x,z,1.08),'unmodelled underground level '+id)
    assert.ok(open(x,z+3.8),'footpath past garage '+id)
  }
  for(let z=1544;z<=1610;z++)assert.ok(open(-175.8,z,1.08),'skywalk road '+z)
  for(let x=-151;x<=-12;x++)assert.ok(open(x,1529.6,1.08),'Gallivan Ave '+x)
  for(let x=-96;x<=-67;x++)assert.ok(open(x,1446),'rink gate '+x)
  for(let i=0;i<204;i++)player.update(1/60,{forward:1,right:0})
  assert.ok(player.state.position.z<1551,'stopped under bridge')
  const {streetView}=await server.ssrLoadModule('/src/city/blocks/views.ts')
  t.after(()=>{delete globalThis.location})
  // Search through the same collision grid as walking. All pedestrian
  // viewpoints should connect to a point within re-entry range of the coupe.
  const queue=[[-83,1525]],seen=new Set(['-83,1525'])
  for(const [x,z] of queue){
    for(const [u,v] of [[x-1,z],[x+1,z],[x,z-1],[x,z+1]]){
      const id=u+','+v
      if(u< -171||u> -52||v<1396||v>1527||seen.has(id)||!open(u,v,.51))continue
      seen.add(id)
      queue.push([u,v])
    }
  }
  for(const key of Object.keys(block.review.views)){
    globalThis.location={search:'?view='+key}
    const point=streetView()
    assert.ok(point,key)
    assert.ok(open(point.x,point.z,1.03),key+' car clearance')
    if(!point.onFoot)continue
    const {x,z}=point.onFoot
    player.reset(point)
    assert.equal(player.state.mode,'walk')
    assert.ok(seen.has(x+','+z),key+' unreachable')
    assert.ok(Math.hypot(player.state.position.x-x,player.state.position.z-z)<.01)
  }
})
