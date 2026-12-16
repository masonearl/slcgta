import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
const read=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url),'utf8'))
const block=read('public/blocks/data.json').central.blocks[0]
const street=read('src/city/blocks/social-street.json')
const city=read('public/geo/slc.json')
const roads=city.roads.map(line=>Array.from({length:line.length/2},(_,i)=>[line[2*i]/10,line[2*i+1]/10]))

test('the seven mapped Social Hall entrances and docks fall on actual edges',()=>{
  for(const [id,p] of Object.entries(street.entries)){
    const model=block.models.find(m=>m.way===(id==='14137337248'?172543268:172543260))
    const row=block.buildings.map(i=>city.buildings[i].slice(3)).find(coords=>{
      const x=coords.filter((_,i)=>i%2===0),z=coords.filter((_,i)=>i%2)
      return [Math.min(...x),Math.min(...z),Math.max(...x),Math.max(...z)].join(',')===model.parts[0][0]
    })
    const distances=[]
    for(let i=0;i<row.length;i+=2){
      const x=row[i]/10,z=row[i+1]/10
      const dx=row[(i+2)%row.length]/10-x,dz=row[(i+3)%row.length]/10-z
      const t=Math.max(0,Math.min(1,((p[0]-x)*dx+(p[1]-z)*dz)/(dx*dx+dz*dz)))
      distances.push(Math.hypot(p[0]-x-t*dx,p[1]-z-t*dz))
    }
    assert.ok(Math.min(...distances)<.13,id)
  }
  assert.equal(Object.keys(street.entries).length,7)
})
test('the block atlas uses the same roof samples as the game',()=>{
  const survey=read('docs/blocks/social-hall-heights.json')
  assert.equal(Object.keys(block.profiles).length,8)
  for(const {parts} of block.models)for(const [key,name] of parts){
    if(!survey[name])continue
    assert.deepEqual(block.profiles[key],survey[name].samples.map(s=>s.rise))
    for(const sample of survey[name].samples)assert.ok(sample.count>8&&sample.rise>0)
  }
  const [deck,core]=survey.deck.samples
  assert.ok(deck.rise<1&&core.rise>4)
})
test('mapped street furniture replaces guessed meters, clears asphalt and retains both UTA stops',async t=>{
  const server=await createServer({configFile:false,server:{middlewareMode:true,watch:null,hmr:false},appType:'custom',
    cacheDir:'node_modules/.vite-social',optimizeDeps:{noDiscovery:true}})
  t.after(()=>server.close())
  const {layout}=await server.ssrLoadModule('/src/city/streetscape/layout.ts')
  const positions=layout(roads,city.roadNames,city.roadRadii,city)
  const selected=positions.filter(f=>f.x>7&&f.x<236&&f.z>901&&f.z<1129&&
    !['curb','signal','paint'].includes(f.type))
  assert.equal(selected.length,43)
  assert.deepEqual(selected.map(f=>f.source).sort(),street.fixtures.map(f=>f.id).sort())
  const stops=selected.filter(f=>f.type==='bus')
  assert.equal(stops.length,2)
  assert.ok(stops.some(f=>f.x<15&&f.shelter&&f.seat&&Math.abs(f.z-1036.5)<.1))
  assert.ok(stops.some(f=>f.x>220&&!f.shelter&&!f.seat))
  for(const {x,z,source} of selected){
    for(const [i,line] of roads.entries())for(let j=1;j<line.length;j++){
      const [u,v]=line[j-1],dx=line[j][0]-u,dz=line[j][1]-v
      if(Math.abs(x-u)+Math.abs(z-v)>Math.abs(dx)+Math.abs(dz)+50)continue
      const t=Math.max(0,Math.min(1,(dx*(x-u)+dz*(z-v))/(dx*dx+dz*dz||1)))
      assert.ok(Math.hypot(x-u-dx*t,z-v-dz*t)-Math.abs(city.roadRadii[i])>.52,String(source))
    }
  }
})
