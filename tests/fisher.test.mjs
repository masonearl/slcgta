import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
import * as T from 'three'
import {collisionGrid} from '../src/game/collision.ts'

test('Fisher Brewing follows both OSM footprints and leaves the public approach clear',async()=>{
  const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,ws:false,watch:null},
    appType:'custom',cacheDir:'node_modules/.vite-fisher',optimizeDeps:{noDiscovery:true}})
  try{
    const {fisherBrewing}=await server.ssrLoadModule('/src/city/fisher.ts')
    const context=new Proxy({},{get:(obj,key)=>obj[key]??(()=>context)})
    globalThis.document={createElement:()=>({getContext:()=>context})}
    const obstacles=[]
    const model=fisherBrewing(()=>-92.3,obstacles,{value:0})
    const {buildings}=JSON.parse(readFileSync('public/geo/slc.json'))
    const walls=obstacles.filter(b=>b.footprint)
    assert.equal(walls.length,2)
    for(const {footprint} of walls){
      // The model starts with the south wall and winds clockwise. OSM
      // polygons can start on any corner and use either winding.
      const outline=footprint.map(v=>[Math.round(v.x*10),Math.round(v.y*10)])
      const n=outline.length
      assert.ok(buildings.some(b=>{
        if(b.length!==2*n+3)return false
        const start=outline.findIndex(([x,z])=>b[3]===x&&b[4]===z)
        if(start<0)return false
        return [-1,1].some(dir=>outline.every((_,i)=>{
          const [x,z]=outline[(start+dir*i+n)%n]
          return b[3+2*i]===x&&b[4+2*i]===z
        }))
      }))
    }
    const {pushOut}=collisionGrid(obstacles,{minX:-2000,maxX:5000,minZ:-1500,maxZ:4000})
    const approach=new T.Vector3(-1038.72,-92.3,2813.25)
    const atDoor=approach.clone()
    pushOut(atDoor,new T.Vector3(),.5)
    assert.deepEqual(atDoor,approach)
    atDoor.z=2809.95
    pushOut(atDoor,new T.Vector3(),.5)
    assert.ok(atDoor.z>2810.35)
    const bounds=new T.Box3().setFromObject(model)
    assert.ok(Math.abs(bounds.max.y+92.3-7.26)<.01)
    let count=0
    model.traverse(node=>{if(node.isMesh)count++})
    assert.ok(count<=6)
  }finally{
    delete globalThis.document
    await server.close()
  }
})
