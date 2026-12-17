import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
import * as T from 'three'
import {createGrade} from '../src/city/grade.ts'

const read=p=>JSON.parse(readFileSync(p))
const city=read('public/geo/slc.json')
const block=read('public/blocks/data.json').central.blocks.find(b=>b.id==='central-123-1498')
const street=read('src/city/blocks/edison-street.json')
const profiles=read('docs/blocks/edison-heights.json')

test('The Edison block has a survey for each footprint including the mapped canopy',()=>{
  assert.deepEqual(block.streets,['200 East','200 South','300 South','State Street'])
  assert.equal(block.models.length,25)
  const parts=block.models.flatMap(model=>model.parts)
  assert.equal(new Set(parts.map(([key])=>key)).size,41)
  assert.deepEqual(Object.values(profiles).map(p=>p.index).sort(),[...block.buildings].sort())
  for(const [key,name] of parts){
    const p=profiles[name]
    assert.ok(p.way&&p.groundCells>12)
    if(name==='shelter'){
      assert.ok(p.exclude)
      assert.equal(block.profiles[key],undefined)
    }else assert.deepEqual(block.profiles[key],p.samples.map(s=>s.rise))
    assert.ok(p.samples.every(s=>s.cells>=4&&Number.isFinite(s.rise)))
  }
  assert.ok(profiles.aster.samples[0].rise>profiles.asterSouth.samples[0].rise)
  assert.equal(Object.keys(street.entries).length,7)
  const trees=new Set()
  for(let i=0;i<city.trees.length;i+=2)trees.add(city.trees[i]+','+city.trees[i+1])
  const heights=read('src/city/blocks/edison-trees.json')
  assert.equal(Object.keys(heights).length,41)
  for(const [id,h] of Object.entries(heights))assert.ok(trees.has(id)&&h>1&&h<20)
})

async function modules(t){
  const server=await createServer({configFile:false,server:{middlewareMode:true,watch:null,hmr:false},
    appType:'custom',cacheDir:'node_modules/.vite-edison',optimizeDeps:{noDiscovery:true}})
  t.after(()=>server.close())
  return server
}

test('Edison fixtures clear road edges and preserve both 200 South shelter spans',async t=>{
  const server=await modules(t)
  const {layout}=await server.ssrLoadModule('/src/city/streetscape/layout.ts')
  const roads=city.roads.map(p=>Array.from({length:p.length/2},(_,i)=>[p[i*2]/10,p[i*2+1]/10]))
  const all=layout(roads,city.roadNames,city.roadRadii,city)
  const objects=all.filter(f=>street.fixtures.some(item=>item.id===f.source))
  assert.equal(objects.length,37)
  assert.deepEqual(objects.map(o=>o.source).sort(),street.fixtures.map(o=>o.id).sort())
  assert.equal(street.lamps.length,68)
  const shelters=all.filter(f=>f.type==='shelter'&&f.span&&f.z>1380&&f.z<1399&&f.x>5&&f.x<235)
  assert.deepEqual(shelters.map(f=>Math.round(f.span)),[9,12])
  assert.equal(objects.filter(f=>f.type==='bus').length,3)
  for(const {x,z,source} of objects)for(const [i,line] of roads.entries()){
    for(let j=1;j<line.length;j++){
      const [u,v]=line[j-1],dx=line[j][0]-u,dz=line[j][1]-v
      if(Math.abs(x-u)+Math.abs(z-v)>Math.abs(dx)+Math.abs(dz)+50)continue
      const t=Math.max(0,Math.min(1,(dx*(x-u)+dz*(z-v))/(dx*dx+dz*dz||1)))
      assert.ok(Math.hypot(x-u-dx*t,z-v-dz*t)-Math.abs(city.roadRadii[i])>.52,String(source))
    }
  }
})

test('Edison retains polygon collisions on its four frontages and open driveway approaches',async t=>{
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
  const model=group.getObjectByName('Edison Street · State to 200 East')
  assert.ok(model)
  let calls=0
  model.traverse(o=>{
    if(!o.isMesh)return
    calls++
    assert.ok(o.geometry.attributes.position.array.every(Number.isFinite))
  })
  assert.equal(calls,2)
  const bounds=obstacles.filter(b=>b.minX>=18&&b.maxX<=220&&b.minZ>=1389&&b.maxZ<=1602)
  // Forty ground contacts, two BMO piers, the proposed podium and six piers.
  // The transit shelters have independent supports in the furniture layer.
  assert.equal(bounds.length,49)
  assert.ok(bounds.every(b=>b.footprint?.length>=3))
  assert.equal(new Set(bounds.map(b=>b.target)).size,25)
  for(const [x,z,n] of [[18.3,1400.4,10],[18.1,1544.4,8]]){
    const {target}=bounds.find(b=>b.minX===x&&b.minZ===z)
    assert.equal(target.members.length,n)
    assert.equal(target.pieces.filter(p=>p.mesh.geometry.hasAttribute('faceData')).length,n)
    assert.ok(target.members.every(m=>m.target===target))
  }
  group.updateMatrixWorld(true)
  const above=(x,z)=>new T.Raycaster(new T.Vector3(x,heightAt(x,z),z),
    new T.Vector3(0,1,0)).intersectObject(model,true)[0]?.distance
  assert.ok(above(122,1438)>3&&above(122,1438)<6)
  assert.equal(above(193,1454),undefined)
  const platforms=furniture.filter(b=>b.minZ>1382&&b.maxZ<1399&&b.minX>10&&b.maxX<220&&b.target.members?.length===6)
  assert.equal(platforms.length,12)
  assert.equal(new Set(platforms.map(b=>b.target)).size,2)
  const game=createGame(new T.Scene(),new T.PerspectiveCamera(),{heightAt,obstacles:[...bounds,...platforms]},{x:0,z:0,yaw:0})
  const east=Math.PI/2,west=-east
  for(const [x,z,yaw,wall] of [
    [5,1426,east,18.3],[5,1501,east,18.79],[5,1580,east,18.2],
    [234,1423,west,217.8],[234,1488,west,211],[234,1590,west,219.85],
    [119,1380,Math.PI,1400.1],[163,1380,Math.PI,1399.86],
    [67,1617,0,1583.3],[107,1617,0,1601.75],[155,1617,0,1601],
    [139,1495,west,134],[139,1483,east,143.91]]){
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
  for(let x=139;x<=235;x++)clear(x,1454)
  for(let z=1454;z<=1551;z++)clear(215,z,.53)
  assert.equal(bounds.find(b=>b.minX===144&&b.minZ===1458).target.members.length,7)
  assert.equal(bounds.find(b=>b.minX===112.8).target.members.length,3)
  for(let x=105;x<=139;x++)clear(x,1438)
  for(const ring of street.shelters){
    const [[x,z],,[ex,ez]]=ring
    clear((x+ex)/2,(z+ez)/2,.45)
    const supports=platforms.filter(b=>b.minX>x&&b.maxX<ex)
    assert.equal(supports.length,6)
    assert.ok(supports.every(b=>b.target===supports[0].target&&b.target.pieces.length))
  }
  for(let z=1381;z<=1615;z++)clear(139,z)
  for(let z=1584;z<=1615;z++)clear(67.45,z,.48)
  for(const path of street.walks)for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],[ex,ez]=path[i]
    for(let j=0;j<=40;j++)clear(x+(ex-x)*j/40,z+(ez-z)*j/40,.45)
  }
  game.reset({x:107,z:1438,yaw:east})
  for(let i=0;i<220;i++)game.update(1/60,{forward:1,right:0})
  assert.ok(game.state.position.x>136,'stopped beneath the BMO canopy')
})
