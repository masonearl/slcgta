import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
import * as T from 'three'
import {createGrade} from '../src/city/grade.ts'

const read=p=>JSON.parse(readFileSync(p))
const city=read('public/geo/slc.json')
const block=read('public/blocks/data.json').central.blocks.find(b=>b.id==='central-123-1262')
const street=read('src/city/blocks/bennett-street.json')
const profiles=read('docs/blocks/bennett-heights.json')

test('Bennett roof profiles match all 15 outlines and the canopy uses mapped tree locations',()=>{
  assert.deepEqual(block.streets,['100 South','200 East','200 South','State Street'])
  assert.equal(block.models.length,13)
  const parts=block.models.flatMap(model=>model.parts)
  assert.equal(new Set(parts.map(([key])=>key)).size,15)
  for(const [key,name] of parts){
    const p=profiles[name]
    assert.ok(p.way&&p.groundCells>20)
    assert.deepEqual(block.profiles[key],p.samples.map(s=>s.rise))
    assert.ok(p.samples.every(s=>s.cells>=8&&s.rise>3))
  }
  assert.ok(profiles.sky.samples[1].rise>profiles.sky.samples[0].rise+9)
  for(const n of ['tower','bennett'])assert.ok(profiles[n].samples[3].rise<6)
  const trees=new Set()
  for(let i=0;i<city.trees.length;i+=2)trees.add(city.trees[i]+','+city.trees[i+1])
  const heights=read('src/city/blocks/bennett-trees.json')
  assert.equal(Object.keys(heights).length,79)
  for(const [id,h] of Object.entries(heights))assert.ok(trees.has(id)&&h>1&&h<20)
})

async function modules(t){
  const server=await createServer({configFile:false,server:{middlewareMode:true,watch:null,hmr:false},
    appType:'custom',cacheDir:'node_modules/.vite-bennett',optimizeDeps:{noDiscovery:true}})
  t.after(()=>server.close())
  return server
}

test('Bennett fixtures clear road edges and put the east-west bus shelter on its surveyed outline',async t=>{
  const server=await modules(t)
  const {layout}=await server.ssrLoadModule('/src/city/streetscape/layout.ts')
  const roads=city.roads.map(p=>Array.from({length:p.length/2},(_,i)=>[p[i*2]/10,p[i*2+1]/10]))
  const all=layout(roads,city.roadNames,city.roadRadii,city)
  const objects=all.filter(f=>f.x>7&&f.x<236&&f.z>1146&&f.z<1374&&!['curb','signal','paint','blade'].includes(f.type))
  assert.equal(objects.length,32)
  assert.deepEqual(objects.map(o=>o.source).sort(),street.fixtures.map(o=>o.id).sort())
  assert.equal(street.lamps.length,24)
  const seat=objects.find(o=>o.type==='bus'&&o.shelter)
  assert.ok(seat.seat&&Math.abs(seat.x-28.25)<.01&&Math.abs(seat.z-1366.83)<.01)
  for(const {x,z,source} of objects)for(const [i,line] of roads.entries()){
    for(let j=1;j<line.length;j++){
      const [u,v]=line[j-1],dx=line[j][0]-u,dz=line[j][1]-v
      if(Math.abs(x-u)+Math.abs(z-v)>Math.abs(dx)+Math.abs(dz)+50)continue
      const t=Math.max(0,Math.min(1,(dx*(x-u)+dz*(z-v))/(dx*dx+dz*dz||1)))
      assert.ok(Math.hypot(x-u-dx*t,z-v-dz*t)-Math.abs(city.roadRadii[i])>.52,String(source))
    }
  }
})

test('Bennett retains polygon collisions on its four frontages and open driveway approaches',async t=>{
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
  const model=group.getObjectByName('Bennett block · State to 200 East')
  assert.ok(model)
  let calls=0
  model.traverse(o=>{
    if(!o.isMesh)return
    calls++
    assert.ok(o.geometry.attributes.position.array.every(Number.isFinite))
  })
  assert.equal(calls,3)
  const bounds=obstacles.filter(b=>b.minX>=18&&b.maxX<=221&&b.minZ>=1158&&b.maxZ<=1362)
  assert.equal(bounds.length,15)
  assert.ok(bounds.every(b=>b.footprint?.length>=4))
  const game=createGame(new T.Scene(),new T.PerspectiveCamera(),{heightAt,obstacles:bounds},{x:0,z:0,yaw:0})
  const east=Math.PI/2,west=-east
  for(const [x,z,yaw,wall] of [[29,1178,east,42.15],[5,1288,east,19.4],
    [5,1338,east,18.6],[237,1255,west,220.7],[237,1348,west,220.4],
    [123,1150,Math.PI,1166.4],[171,1146,Math.PI,1159.6],
    [174,1376,0,1360.8],[158,1376,0,1360.5],[116,1376,0,1360.3]]){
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
  for(let x=19;x<=238;x++)clear(x,1233.2)
  for(let z=1314;z<=1378;z++)clear(71.6,z)
  for(let x=144;x<=221;x++)clear(x,1363,.4)
})
