import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
import * as T from 'three'
import {createGrade} from '../src/city/grade.ts'

const read=p=>JSON.parse(readFileSync(p))
const city=read('public/geo/slc.json')
const atlas=read('public/blocks/data.json').central
const block=atlas.blocks.find(b=>b.id==='central-123-1991')
const street=read('src/city/blocks/washington-street.json')
const profiles=read('docs/blocks/washington-heights.json')
const roads=city.roads.map(p=>Array.from({length:p.length/2},(_,i)=>[p[i*2]/10,p[i*2+1]/10]))

test('Washington Square follows Exchange Place and accounts for the whole civic building',()=>{
  for(const id of ['central-122-1865','central--118-1864']){
    assert.ok(!atlas.blocks.some(b=>b.id===id),'TRAX median in the building queue '+id)
  }
  const next=atlas.blocks[atlas.blocks.indexOf(block)+1]
  assert.equal(next.id,'central--122-1989')
  assert.equal(next.buildings.length,21)
  assert.equal(atlas.blocks[atlas.blocks.indexOf(block)-1].id,'central--122-1742')
  assert.deepEqual(block.streets,['200 East','400 South','500 South','State Street'])
  assert.equal(block.models.length,1)
  const [{parts,way}]=block.models
  assert.equal(way,33155164)
  assert.equal(new Set(parts.map(([key])=>key)).size,16)
  assert.deepEqual(parts.map(([,role])=>profiles[role].index).sort(),[...block.buildings].sort())
  assert.equal(Object.keys(profiles).length,21)
  for(const [key,name] of parts){
    const p=profiles[name]
    assert.ok(p.way&&p.groundCells>12)
    assert.deepEqual(block.profiles[key],p.samples.map(s=>s.rise))
    assert.ok(p.samples.every(s=>s.cells>=4&&Number.isFinite(s.rise)))
  }
  assert.equal(profiles.lantern.samples[2].rise,76.1)
  assert.equal(street.walks.length,46)
  assert.deepEqual(street.parking.map(p=>[p.count,p.reserved]),[[7,0],[6,2]])
  assert.equal(street.accessible.length,3)
  assert.equal(street.gardens.length,13)
  assert.equal(street.flags.length,3)
  assert.equal(street.art.length,4)
  assert.equal(street.lamps.length,40)
  assert.equal(street.pathLights.length,92)
  const trees=new Set()
  for(let i=0;i<street.extraTrees.length;i+=2)trees.add(street.extraTrees.slice(i,i+2).join(','))
  assert.equal(trees.size,165)
  for(let i=0;i<city.trees.length;i+=2)assert.ok(!trees.has(city.trees.slice(i,i+2).join(',')))
  // 400 South reserves more driving width than the mapped road.
  for(const [pts,stride] of [[street.extraTrees,2],[street.lamps,4]]){
    for(let i=0;i<pts.length;i+=stride){
      const x=pts[i]/10,z=pts[i+1]/10
      if(z>1890)continue
      for(const [k,line] of roads.entries()){
        if(city.roadNames[k]!=='400 South')continue
        for(let j=1;j<line.length;j++){
          const [a,b]=line[j-1],dx=line[j][0]-a,dz=line[j][1]-b
          const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)))
          assert.ok(Math.hypot(x-a-t*dx,z-b-t*dz)>Math.abs(city.roadRadii[k])+.6,'400 South '+x)
        }
      }
    }
  }
  const heights=read('src/city/blocks/washington-trees.json')
  assert.equal(Object.keys(heights).length,147)
  for(const [id,h] of Object.entries(heights))assert.ok(trees.has(id)&&h>1&&h<30,id)
})

async function modules(t){
  const server=await createServer({configFile:false,server:{middlewareMode:true,watch:null,hmr:false},
    appType:'custom',cacheDir:'node_modules/.vite-washington',optimizeDeps:{noDiscovery:true}})
  t.after(()=>server.close())
  return server
}

test('Washington Square retains mapped benches and street furniture',async t=>{
  const server=await modules(t)
  const {layout}=await server.ssrLoadModule('/src/city/streetscape/layout.ts')
  const all=layout(roads,city.roadNames,city.roadRadii,city)
  const objects=all.filter(f=>street.fixtures.some(item=>item.id===f.source))
  assert.ok(all.some(o=>o.type==='signal'&&o.x>225&&o.x<235&&o.z>1960&&o.z<2005&&o.approach))
  assert.equal(objects.length,109)
  assert.deepEqual(objects.map(o=>o.source).sort(),street.fixtures.map(o=>o.id).sort())
  for(const [type,n] of [['bench',68],['rack',11],['bin',12],['recycle',12],['meter',2],['hydrant',4]]){
    assert.equal(objects.filter(o=>o.type===type).length,n)
  }
})

test('Four Washington Square portals, roof peaks, driveways, park lights and all review positions',async t=>{
  const server=await modules(t)
  const {createBuildings}=await server.ssrLoadModule('/src/city/buildings.ts')
  const {createGame}=await server.ssrLoadModule('/src/game.ts')
  const bytes=readFileSync('public/geo/terrain.bin')
  const {heightAt}=createGrade(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),city)
  const proxy=new Proxy({},{get:(obj,key)=>obj[key]??(()=>proxy)})
  globalThis.document={createElement:()=>({getContext:()=>proxy})}
  t.after(()=>{delete globalThis.document})
  const {group,obstacles,countySteps}=createBuildings(block.buildings.map(i=>city.buildings[i]),heightAt)
  const {createStreetscape}=await server.ssrLoadModule('/src/city/streetscape.ts')
  const furniture=createStreetscape(roads,city.roadNames,city.roadRadii,heightAt,city).obstacles
  const {createTrees}=await server.ssrLoadModule('/src/city/trees.ts')
  const {streetLamps}=await server.ssrLoadModule('/src/city/details.ts')
  const {streetObstacles}=await server.ssrLoadModule('/src/game/destruction.ts')
  const lamps=street.lamps.slice()
  for(let i=0;i<city.lamps.length;i+=4){
    const x=city.lamps[i]/10,z=city.lamps[i+1]/10
    if(x>5&&x<241&&z>=1890&&z<=2087)lamps.push(...city.lamps.slice(i,i+4))
  }
  const posts=streetObstacles(createTrees(street.extraTrees,heightAt),streetLamps(lamps,heightAt).group,heightAt)
  assert.equal(posts.length,165+lamps.length/4)
  delete globalThis.document
  const model=group.getObjectByName('Salt Lake City and County Building · Washington Square')
  const park=group.getObjectByName('Washington Square · park')
  assert.ok(model&&park)
  assert.equal(park.children.length,4)
  for(const obj of [model,park])obj.traverse(o=>{
    if(o.isMesh)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite))
  })
  group.updateMatrixWorld(true)
  for(const [sx,sz,role] of [[-1,-1,'wingNW'],[1,-1,'wingNE'],[-1,1,'wingSW'],[1,1,'wingSE']]){
    const ray=new T.Raycaster(new T.Vector3(120+sx*15.88,100,1984.5+sz*35.09),new T.Vector3(0,-1,0))
    const peak=ray.intersectObject(model,true)[0].point.y-heightAt(120,1984.5)
    assert.ok(Math.abs(peak-profiles[role].samples[1].rise)<.65,role+' '+peak)
  }
  const within=b=>b.minX>5&&b.maxX<241&&b.minZ>1875&&b.maxZ<2106
  const bounds=obstacles.filter(within)
  const walls=bounds.filter(b=>b.footprint)
  assert.equal(walls.length,1)
  assert.deepEqual(walls[0].footprint.map(p=>[p.x,p.y]),street.outline)
  assert.equal(bounds.filter(b=>b.vehiclesOnly).length,4)
  const lights=bounds.filter(b=>b.target?.kind==='fixture')
  assert.equal(lights.length,street.pathLights.length)
  for(const [i,lamp] of lights.entries()){
    const [pool,pole]=lamp.target.pieces
    assert.ok(pool.mesh.isInstancedMesh&&pool.first===i&&pool.end===i+1)
    assert.ok(pole.end>pole.first&&!pole.mesh.isInstancedMesh)
  }
  const scene=new T.Scene(),camera=new T.PerspectiveCamera()
  const game=createGame(scene,camera,{heightAt,obstacles:bounds},{x:0,z:0,yaw:0})
  const east=Math.PI/2,west=-east
  for(const [x,z,yaw,wall] of [
    [82,1984.5,east,94.777],[158,1984.5,west,145.223],[120,1929,Math.PI,1941.02],[120,2040,0,2027.98],
    [84,1974,east,97.8],[155,1995,west,142.5],[105,1930,Math.PI,1942.8],[135,2040,0,2026.2]]){
    game.reset({x,z,yaw})
    for(let i=0;i<180;i++)game.update(1/60,{forward:1,right:0})
    const p=game.state.position
    const gap=yaw===east?wall-p.x:yaw===west?p.x-wall:yaw===0?p.z-wall:wall-p.z
    assert.ok(gap>1.55&&gap<4,'wall at '+wall+', clearance '+gap)
  }
  const world={heightAt,obstacles:[...bounds,...furniture.filter(within),...posts],
    walkHeightAt:(x,z)=>countySteps(x,z)??heightAt(x,z)}
  const player=createGame(scene,camera,world,{x:234,z:1975,yaw:west})
  const open=(x,z,r=.32)=>{
    const p=new T.Vector3(x,heightAt(x,z),z)
    player.pushOut(p,new T.Vector3(),r)
    return Math.hypot(x-p.x,z-p.z)<.001
  }
  for(const line of street.drives)for(let j=1;j<line.length;j++){
    const [x,z]=line[j-1],[u,v]=line[j], n=Math.ceil(2*Math.hypot(x-u,z-v))
    for(let k=0;k<=n;k++){
      const a=x+(u-x)*k/n,b=z+(v-z)*k/n
      assert.ok(open(a,b,1.2),'driveway '+a+','+b)
    }
  }
  for(const [x,z,yaw,d] of [[234,1975.1,west,25],[151,1944,Math.PI,79],[214,1992,east,23]]){
    player.reset({x,z,yaw})
    for(let i=0;i<400&&Math.hypot(player.state.position.x-x,player.state.position.z-z)<d;i++)
      player.update(1/60,{forward:1,right:0})
    assert.ok(Math.hypot(player.state.position.x-x,player.state.position.z-z)>=d,'drive from '+x+','+z)
  }
  for(const [x,z,yaw,rise] of [[93,1984.5,east,1.151],[147,1984.5,west,1.151],
      [120,1939,Math.PI,.46],[120,2030,0,.46]]){
    const onFoot=createGame(scene,camera,world,{x:150,z:1950,yaw:0,onFoot:{x,z,yaw}})
    const heights=new Set()
    for(let i=0;i<270;i++){
      onFoot.update(1/60,{forward:1,right:0})
      const p=onFoot.state.position,h=countySteps(p.x,p.z)
      if(h===undefined)continue
      assert.ok(Math.abs(h-p.y)<.02,'foot height '+p.y+' expected '+h)
      heights.add(h)
    }
    assert.ok(heights.size>=3,'treads '+x+','+z+' '+heights.size)
    assert.ok(Math.abs(onFoot.state.position.y-heightAt(120,1984.5)-rise)<.02,'landing '+x+','+z)
  }
  const {streetView}=await server.ssrLoadModule('/src/city/blocks/views.ts')
  t.after(()=>{delete globalThis.location})
  for(const key of Object.keys(block.review.views)){
    globalThis.location={search:'?view='+key}
    const point=streetView()
    assert.ok(point,key)
    assert.ok(open(point.x,point.z,1.1),key+' car clearance')
    if(point.onFoot)assert.ok(open(point.onFoot.x,point.onFoot.z,.52),key+' pedestrian clearance')
  }
})
