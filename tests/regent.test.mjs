import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
import * as T from 'three'
import {createGrade} from '../src/city/grade.ts'

const read=p=>JSON.parse(readFileSync(p))
const city=read('public/geo/slc.json')
const block=read('public/blocks/data.json').central.blocks.find(b=>b.id==='central--123-1260')
const street=read('src/city/blocks/regent-street.json')
const profiles=read('docs/blocks/regent-heights.json')

test('Regent roof profiles match all 28 outlines and the canopy uses mapped tree locations',()=>{
  assert.deepEqual(block.streets,['100 South','200 South','Main Street','State Street'])
  assert.equal(block.models.length,22)
  const parts=block.models.flatMap(model=>model.parts)
  assert.equal(new Set(parts.map(([key])=>key)).size,28)
  for(const [key,name] of parts){
    const p=profiles[name]
    assert.ok(p.way&&p.groundCells>20)
    assert.deepEqual(block.profiles[key],p.samples.map(s=>s.rise))
    assert.ok(p.samples.every(s=>s.cells>=8&&s.rise>3))
  }
  assert.ok(profiles.tribune.samples[0].rise-profiles.tribune.samples[1].rise>25)
  assert.ok(profiles.eccles.samples[1].rise>profiles.eccles.samples[0].rise)
  assert.ok(profiles.beacon.samples[0].rise>profiles.tower.samples[0].rise)
  const trees=new Set()
  for(let i=0;i<city.trees.length;i+=2)trees.add(city.trees[i]+','+city.trees[i+1])
  const heights=read('src/city/blocks/regent-trees.json')
  assert.equal(Object.keys(heights).length,70)
  for(const [id,h] of Object.entries(heights))assert.ok(trees.has(id)&&h>1&&h<20)
})

async function modules(t){
  const server=await createServer({configFile:false,server:{middlewareMode:true,watch:null,hmr:false},
    appType:'custom',cacheDir:'node_modules/.vite-regent',optimizeDeps:{noDiscovery:true}})
  t.after(()=>server.close())
  return server
}

test('Regent fixtures clear road edges and retain the State Street stop',async t=>{
  const server=await modules(t)
  const {layout}=await server.ssrLoadModule('/src/city/streetscape/layout.ts')
  const roads=city.roads.map(p=>Array.from({length:p.length/2},(_,i)=>[p[i*2]/10,p[i*2+1]/10]))
  const all=layout(roads,city.roadNames,city.roadRadii,city)
  const objects=all.filter(f=>street.fixtures.some(item=>item.id===f.source))
  assert.equal(objects.length,108)
  assert.deepEqual(objects.map(o=>o.source).sort(),street.fixtures.map(o=>o.id).sort())
  assert.equal(street.lamps.length,48)
  assert.equal(objects.find(o=>o.type==='bus').source,street.fixtures.find(o=>o.code==='126507').id)
  for(const {x,z,source} of objects)for(const [i,line] of roads.entries()){
    for(let j=1;j<line.length;j++){
      const [u,v]=line[j-1],dx=line[j][0]-u,dz=line[j][1]-v
      if(Math.abs(x-u)+Math.abs(z-v)>Math.abs(dx)+Math.abs(dz)+50)continue
      const t=Math.max(0,Math.min(1,(dx*(x-u)+dz*(z-v))/(dx*dx+dz*dz||1)))
      assert.ok(Math.hypot(x-u-dx*t,z-v-dz*t)-Math.abs(city.roadRadii[i])>.52,String(source))
    }
  }
})

test('Regent retains polygon collisions on its four frontages and open driveway approaches',async t=>{
  const server=await modules(t)
  const {createBuildings}=await server.ssrLoadModule('/src/city/buildings.ts')
  const {createGame}=await server.ssrLoadModule('/src/game.ts')
  const bytes=readFileSync('public/geo/terrain.bin')
  const {heightAt}=createGrade(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),city)
  const proxy=new Proxy({},{get:(obj,key)=>obj[key]??(()=>proxy)})
  globalThis.document={createElement:()=>({getContext:()=>proxy})}
  t.after(()=>{delete globalThis.document})
  const {group,obstacles}=createBuildings(block.buildings.map(i=>city.buildings[i]),heightAt)
  delete globalThis.document
  const model=group.getObjectByName('Regent Street · Main to State')
  assert.ok(model)
  let calls=0
  model.traverse(o=>{
    if(!o.isMesh)return
    calls++
    assert.ok(o.geometry.attributes.position.array.every(Number.isFinite))
  })
  assert.equal(calls,4)
  const bounds=obstacles.filter(b=>b.minX>=-225&&b.maxX<=-21&&b.minZ>=1156&&b.maxZ<=1362)
  // 28 parts, two elevated elements on Walker and two elevated Astra
  // slabs. Regent has two disjoint supports instead of one solid block.
  assert.equal(bounds.length,25)
  assert.ok(bounds.every(b=>b.footprint?.length>=4))
  const walker=bounds.find(b=>b.minZ===1335.2&&b.minX===-223.4)
  assert.ok(walker.maxY>heightAt(-228,1349)+86&&walker.target.object)
  const supports=bounds.filter(b=>b.minX>=-128&&b.maxX<=-92&&b.maxZ<=1308.2&&b.minZ>1189)
  assert.equal(supports.length,2)
  assert.equal(supports[0].target,supports[1].target)
  assert.deepEqual(supports[0].target.members,supports)
  assert.ok(supports[0].target.pieces.length>=3)
  // Check the actual underside of the bridge and the open light well
  // separately from the car's ground-level collision rings.
  group.updateMatrixWorld(true)
  const above=(x,z)=>new T.Raycaster(new T.Vector3(x,heightAt(x,z),z),
    new T.Vector3(0,1,0)).intersectObject(model,true)[0]?.distance
  for(const x of [-124,-110,-94])assert.ok(Math.abs(above(x,1218.45)-4.115)<.06)
  const herald=bounds.find(b=>b.minX===-223.3&&b.minZ===1320.1)
  assert.ok(herald)
  const cap=herald.target.pieces.find(r=>r.mesh.geometry.hasAttribute('faceData'))
  assert.equal(cap.end-cap.first,8)
  assert.equal(herald.footprint.length,4)
  const game=createGame(new T.Scene(),new T.PerspectiveCamera(),{heightAt,obstacles:bounds},{x:0,z:0,yaw:0})
  const east=Math.PI/2,west=-east
  for(const [x,z,yaw,wall] of [
    [-236,1222,east,-223.3],[-236,1299,east,-223.1],[-236,1349,east,-223.35],
    [-8,1281,west,-22.76],[-8,1329,west,-22.6],[-8,1242,west,-21.34],
    [-199,1146,Math.PI,1159],[-111,1146,Math.PI,1156.7],
    [-159,1376,0,1361.5],[-201,1376,0,1361.3],
    [-132,1205,east,-124.61],[-132,1246,east,-125.72]]){
    game.reset({x,z,yaw})
    for(let i=0;i<180;i++)game.update(1/60,{forward:1,right:0})
    const p=game.state.position
    const gap=yaw===east?wall-p.x:yaw===west?p.x-wall:yaw===0?p.z-wall:wall-p.z
    assert.ok(gap>1.55&&gap<4,'wall at '+wall+', clearance '+gap)
  }
  const clear=(x,z,r=1.06)=>{
    const p=new T.Vector3(x,heightAt(x,z),z)
    game.pushOut(p,new T.Vector3(),r)
    assert.ok(Math.hypot(x-p.x,z-p.z)<.001,'blocked at '+[x,z])
  }
  for(let x=-132;x<=-8;x++){
    clear(x,1218.48)
    clear(x,1216.86)
    clear(x,1220.08)
  }
  for(let z=1219;z<=1376;z++)clear(-96.25,z)
  for(let x=-237;x<=-173;x++)clear(x,1275.72,.54)
  for(let z=1146;z<=1374;z++)clear(-130.2-(z-1145)*.023,z)
  for(const [x,yaw,dir] of [[-81,west,-1],[-132,east,1]]){
    game.reset({x,z:1218.5,yaw})
    for(let i=0;i<240;i++)game.update(1/60,{forward:1,right:0})
    assert.ok((game.state.position.x-x)*dir>42,'stopped under Regent')
  }
})
