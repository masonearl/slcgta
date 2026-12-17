import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
import * as T from 'three'
import {createGrade} from '../src/city/grade.ts'
import {magnaStack} from '../src/city/magna.ts'

const near=(actual,expected,tolerance=.01)=>assert.ok(Math.abs(actual-expected)<tolerance,
  `expected ${actual} to be within ${tolerance} of ${expected}`)

test('Astra is taller above grade, while the Church Office Building sits uphill',async t=>{
  const data=JSON.parse(readFileSync('public/geo/slc.json'))
  const bytes=readFileSync('public/geo/terrain.bin')
  const {heightAt}=createGrade(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),data)
  const server=await createServer({configFile:false,server:{middlewareMode:true,watch:null,hmr:false,ws:false},
    appType:'custom',cacheDir:'node_modules/.vite-skyline',optimizeDeps:{noDiscovery:true}})
  t.after(()=>server.close())
  const {createBuildings}=await server.ssrLoadModule('/src/city/buildings.ts')
  const features=data.buildings.filter(b=>{
    const x=b.filter((_,i)=>i>=3&&i%2===1),z=b.filter((_,i)=>i>=3&&i%2===0)
    const inside=(west,north,east,south)=>Math.min(...x)>=west&&Math.max(...x)<=east&&
      Math.min(...z)>=north&&Math.max(...z)<=south
    return b[0]>=190&&(inside(-726,13053,-225,13607)||inside(-1692,6855,-247,7512))
  })
  assert.equal(features.length,7)
  // Existing street signs create canvases. Test physical geometry only.
  const proxy=new Proxy({},{get:(obj,key)=>obj[key]??(()=>proxy)})
  globalThis.document={createElement:()=>({getContext:()=>proxy})}
  t.after(()=>{delete globalThis.document})
  const {group,obstacles}=createBuildings(features.reverse(),heightAt)
  const astra=group.getObjectByName('Astra Tower · 89 E 200 S')
  const office=group.getObjectByName('Church Office Building')
  const top=tower=>new T.Box3().setFromObject(tower,true).max.y
  for(const [tower,feet] of [[astra,450],[office,420]]){
    near(top(tower)-tower.position.y,feet*.3048)
    const colliders=obstacles.filter(o=>o.target?.object===tower)
    near(Math.max(...colliders.map(o=>o.maxY)),top(tower))
    if(tower===office){
      assert.equal(colliders.length,4)
      assert.ok(colliders.every(o=>o.target===colliders[0].target&&o.target.members.includes(o)))
    }
  }
  // Independent USGS lidar samples. The in-game ground uses a coarser DEM.
  near(office.position.y-astra.position.y,1325.7-1309.2,1)
  near(top(office)-top(astra),1453.6-(1309.2+450*.3048),1)
  assert.ok(top(office)>top(astra))

  // Reproduce the westward University sunset view. The relative heights are
  // measured vertically through each tower even when the street is hidden.
  const camera=new T.PerspectiveCamera(56,1200/720,.12,49000)
  camera.position.set(3334,heightAt(3334,1580)+160,1580)
  camera.lookAt(0,heightAt(0,1100)+117,1100)
  camera.updateMatrixWorld()
  function screen(tower,x,z){
    const point=y=>new T.Vector3(x,y,z).project(camera)
    const roof=point(top(tower)),street=point(tower.position.y)
    return {x:600*(roof.x+1),y:360*(1-roof.y),rise:(roof.y-street.y)*360}
  }
  const a=screen(astra,-32.47,1331.65),o=screen(office,-97.25,713.5)
  near(a.rise,27.48,.1)
  near(o.rise,24.55,.1)
  near(a.y-o.y,2.5,.2)
  const stack=magnaStack()
  const tip=new T.Vector3(stack.position.x,new T.Box3().setFromObject(stack).max.y,stack.position.z)
  const u=tip.project(camera).x
  assert.ok(u>-1&&600*(u+1)<a.x&&a.x<o.x&&o.x<1200)
})

test('Magna stack projects west-southwest of the Capitol at true height',()=>{
  const stack=magnaStack()
  const bounds=new T.Box3().setFromObject(stack,true)
  const {x,z}=stack.position
  near(Math.hypot(x,z),26883,1)
  near(360+Math.atan2(x,-z)*180/Math.PI,256.67)
  near(bounds.min.y,1322.1-1381.7)
  near(bounds.max.y-bounds.min.y,1215*.3048)
  near(bounds.max.x-bounds.min.x,124*.3048)
  const camera=new T.PerspectiveCamera(61,1200/720,.12,49000)
  camera.lookAt(x,0,z)
  camera.updateMatrixWorld()
  const project=y=>new T.Vector3(x,y,z).project(camera)
  const top=project(bounds.max.y),base=project(bounds.min.y)
  assert.ok(top.z<1&&base.z<1)
  near(top.x,0)
  near((top.y-base.y)*360,8.42,.04)
})
