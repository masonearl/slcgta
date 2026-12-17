import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
import * as T from 'three'

const read=p=>JSON.parse(readFileSync(p))
const block=read('public/blocks/data.json').central.blocks[1]
const survey=read('docs/blocks/city-creek-east-heights.json')
const street=read('src/city/blocks/city-creek-street.json')
const city=read('public/geo/slc.json')
const roads=city.roads.map(line=>Array.from({length:line.length/2},(_,i)=>[line[2*i]/10,line[2*i+1]/10]))

test('City Creek East associates all 30 outlines with original ways and curb-relative samples',()=>{
  assert.deepEqual(block.streets,['100 South','Main Street','South Temple','State Street'])
  assert.equal(block.models.length,14)
  const parts=block.models.flatMap(b=>b.parts)
  assert.equal(parts.length,30)
  assert.equal(new Set(parts.map(([,role])=>role)).size,30)
  for(const [key,role] of parts){
    const record=survey[role]
    assert.ok(record.way&&record.groundCells>20)
    assert.deepEqual(block.profiles[key],record.samples.map(s=>s.rise))
    assert.ok(record.samples.every(s=>s.rise>4&&s.cells>=8))
  }
  assert.ok(survey.eagleCore.samples[1].rise>survey.eagleWest.samples[0].rise)
  assert.ok(survey.regentLow.samples[0].rise<survey.regent.samples[0].rise)
  const trees=new Set()
  for(let i=0;i<city.trees.length;i+=2)trees.add(city.trees[i]+','+city.trees[i+1])
  const canopy=read('src/city/blocks/city-creek-trees.json')
  assert.equal(Object.keys(canopy).length,143)
  for(const [id,h] of Object.entries(canopy))assert.ok(trees.has(id)&&h>1&&h<20)
})

test('City Creek street objects stay outside the road, and the bus shelter sits on its polygon',async t=>{
  const server=await modules(t,'furniture')
  const {layout}=await server.ssrLoadModule('/src/city/streetscape/layout.ts')
  const fixtures=layout(roads,city.roadNames,city.roadRadii,city)
    .filter(f=>f.x> -236&&f.x< -9&&f.z>904&&f.z<1129&&!['signal','paint','blade','curb'].includes(f.type))
  assert.deepEqual(fixtures.map(f=>f.source).sort(),street.fixtures.map(f=>f.id).sort())
  assert.equal(fixtures.length,62)
  assert.equal(street.lamps.length/4,16)
  const stops=fixtures.filter(f=>f.type==='bus')
  assert.equal(stops.length,1)
  assert.ok(Math.abs(stops[0].z-1009.81)<.02)
  assert.ok(fixtures.some(f=>f.shelter&&f.seat&&Math.abs(f.z-1003.18)<.02))
  for(const {x,z,source} of fixtures){
    for(const [i,line] of roads.entries())for(let j=1;j<line.length;j++){
      const [u,v]=line[j-1],dx=line[j][0]-u,dz=line[j][1]-v
      if(Math.abs(x-u)+Math.abs(z-v)>Math.abs(dx)+Math.abs(dz)+50)continue
      const h=Math.max(0,Math.min(1,(dx*(x-u)+dz*(z-v))/(dx*dx+dz*dz||1)))
      assert.ok(Math.hypot(x-u-h*dx,z-v-h*dz)-Math.abs(city.roadRadii[i])>.52,String(source))
    }
  }
})

async function modules(t,name){
  const server=await createServer({configFile:false,server:{middlewareMode:true,watch:null,hmr:false},appType:'custom',
    cacheDir:'node_modules/.vite-creek-'+name,optimizeDeps:{noDiscovery:true}})
  t.after(()=>server.close())
  return server
}

test('drive into all four City Creek frontages and keep the food court, bridge and Regent Street open',async t=>{
  const server=await modules(t,'limits')
  const {createBuildings}=await server.ssrLoadModule('/src/city/buildings.ts')
  const {createGame}=await server.ssrLoadModule('/src/game.ts')
  const {createGrade}=await server.ssrLoadModule('/src/city/grade.ts')
  const dem=readFileSync('public/geo/terrain.bin')
  const {heightAt}=createGrade(dem.buffer.slice(dem.byteOffset,dem.byteOffset+dem.byteLength),city)
  const proxy=new Proxy({},{get:(obj,key)=>obj[key]??(()=>proxy)})
  globalThis.document={createElement:()=>({getContext:()=>proxy})}
  t.after(()=>{delete globalThis.document})
  const {obstacles,group}=createBuildings(block.buildings.map(k=>city.buildings[k]),heightAt)
  const model=group.getObjectByName('City Creek East · Main Street to State Street')
  assert.ok(model)
  let calls=0
  model.traverse(item=>{
    if(!item.isMesh)return
    calls++
    assert.ok(item.geometry.attributes.position.array.every(Number.isFinite))
  })
  assert.equal(calls,3)
  const bounds=obstacles.filter(b=>b.minX>=-225&&b.maxX<=-20&&b.minZ>=917&&b.maxZ<1120)
  assert.equal(bounds.length,30)
  assert.ok(bounds.every(b=>b.footprint))
  const game=createGame(new T.Scene(),new T.PerspectiveCamera(),{heightAt,obstacles:bounds},{x:0,z:0,yaw:0})
  const east=Math.PI/2,west=-east
  for(const [x,z,yaw,wall] of [[-239,970,east,-224.6],[-239,1109,east,-223],
    [-1,1013,west,-21.5],[-5,1078,west,-22.1],[-211,1138,0,1118.8],[-90,1138,0,1117.8],
    [-202,900,Math.PI,917.7],[-79,900,Math.PI,917.8]]){
    game.reset({x,z,yaw})
    for(let i=0;i<180;i++)game.update(1/60,{forward:1,right:0})
    const p=game.state.position
    const gap=yaw===east?wall-p.x:yaw===west?p.x-wall:yaw===0?p.z-wall:wall-p.z
    assert.ok(gap>1.55&&gap<4,'wall at '+wall+', clearance '+gap)
  }
  function aisle(x,z,r){
    const p=new T.Vector3(x,heightAt(x,z),z)
    game.pushOut(p,new T.Vector3(),r)
    assert.ok(Math.hypot(p.x-x,p.z-z)<.001,'blocked at '+[x,z])
  }
  for(let x=-119;x<=-16;x++)aisle(x,980,.4)
  for(let x=-234;x<=-156;x++)aisle(x,1034,.4)
  for(let z=1088;z<1132;z++)aisle(-130,z,1.06)
  for(let x=-82;x< -16;x++)aisle(x,1048,1.06)
})
