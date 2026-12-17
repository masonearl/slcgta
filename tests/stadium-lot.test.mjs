import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {createServer} from 'vite'
import * as T from 'three'
import {createGrade} from '../src/city/grade.ts'
import {collisionGrid} from '../src/game/collision.ts'

function gap(p,road){
  let d=Infinity
  for(let i=1;i<road.length;i++){
    const [a,b]=road[i-1],x=road[i][0]-a,z=road[i][1]-b
    const t=Math.max(0,Math.min(1,((p.x-a)*x+(p.z-b)*z)/(x*x+z*z)))
    d=Math.min(d,Math.hypot(p.x-a-x*t,p.z-b-z*t))
  }
  return d
}
test('Stadium parking fits the OSM aisles, clears TRAX and follows the DEM triangles',async()=>{
  const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,ws:false,watch:null},
    appType:'custom',cacheDir:'node_modules/.vite-west-lot',optimizeDeps:{noDiscovery:true}})
  try{
    const {stadiumParked,stalls,clearStadiumLot}=await server.ssrLoadModule('/src/city/utah/parking.ts')
    const {westStadiumLot}=await server.ssrLoadModule('/src/city/utah/west-lot.ts')
    const lot=JSON.parse(readFileSync('src/city/utah/west-lot.json'))
    const data=JSON.parse(readFileSync('public/geo/slc.json')),dem=readFileSync('public/geo/terrain.bin')
    const {heightAt}=createGrade(dem.buffer.slice(dem.byteOffset,dem.byteOffset+dem.byteLength),data)
    const count=data.buildings.length
    clearStadiumLot(data.streetTrees,data.lamps,data.buildings)
    assert.equal(data.buildings.length,count)
    assert.equal(data.buildings.filter(b=>b.length===3).length,4)
    assert.ok(stalls.length>700&&stadiumParked.length>50)
    const obstacles=[]
    const group=westStadiumLot(heightAt,obstacles)
    const {pushOut}=collisionGrid(obstacles,{minX:3000,maxX:3300,minZ:1800,maxZ:2120})
    for(const p of stadiumParked){
      assert.ok(stalls.some(s=>s.x===p.x&&s.z===p.z))
      assert.ok(gap(p,lot.entrance)>6&&gap(p,lot.circulation)>4)
      for(const aisle of lot.aisles)assert.ok(gap(p,aisle)>5)
      assert.ok(Math.hypot(p.x-3144,p.z-1943.5)>13)
      const center=new T.Vector3(p.x,heightAt(p.x,p.z),p.z)
      for(const dz of [-1.38,0,1.38]){
        const car=center.clone()
        pushOut(car,new T.Vector3(),1,0,dz)
        assert.deepEqual(car,center)
      }
    }
    const pavement=group.children.find(c=>!c.isInstancedMesh).geometry
    const indices=pavement.index.array,points=pavement.attributes.position
    for(let i=0;i<indices.length;i+=3){
      const middle=axis=>(points[axis](indices[i])+points[axis](indices[i+1])+points[axis](indices[i+2]))/3
      const lift=middle('getY')-heightAt(middle('getX'),middle('getZ'))
      assert.ok(lift>.01&&lift<.08,'terrain clearance '+lift)
    }
  }finally{await server.close()}
})
