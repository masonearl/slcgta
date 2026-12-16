import {createServer} from 'vite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import * as T from 'three'
import test from 'node:test'

test('all 17 Social Hall parts retain collision, with a drive into each side',async()=>{
 const server=await createServer({configFile:false,server:{middlewareMode:true,watch:null,hmr:false},appType:'custom',cacheDir:'node_modules/.vite-contact',optimizeDeps:{noDiscovery:true}})
 try{
 const {createBuildings}=await server.ssrLoadModule('/src/city/buildings.ts')
 const {createGame}=await server.ssrLoadModule('/src/game.ts')
 const {createGrade}=await server.ssrLoadModule('/src/city/grade.ts')
 const {central}=JSON.parse(readFileSync('public/blocks/data.json'))
 const data=JSON.parse(readFileSync('public/geo/slc.json')),dem=readFileSync('public/geo/terrain.bin')
 const {heightAt}=createGrade(dem.buffer.slice(dem.byteOffset,dem.byteOffset+dem.byteLength),data)
 // Mesh generation draws text into canvases. Skip rasterization in Node.
 const proxy=new Proxy({},{get:(obj,key)=>obj[key]??(()=>proxy)})
 globalThis.document={createElement:()=>({getContext:()=>proxy})}
 const {obstacles,group}=createBuildings(central.blocks[0].buildings.map(k=>data.buildings[k]),heightAt)
 delete globalThis.document
 const block=group.getObjectByName('Social Hall · State Street to 200 East')
 assert.ok(block)
 const bounds=obstacles.filter(b=>b.minX>10&&b.maxX<225&&b.minZ>910&&b.maxZ<1122)
 assert.equal(bounds.length,17)
 const game=createGame(new T.Scene(),new T.PerspectiveCamera(),{heightAt,obstacles:bounds},{x:0,z:0,yaw:0})
 for(const [x,z,yaw,limit] of [[1,936,1.570796,20.1],[1,961,1.570796,26.4],[1,986,1.570796,17.4],[1,1020,1.570796,20.4],[1,1077,1.570796,18.6],[97,1139,0,1117.5],[236,997,-1.570796,219.2],[95,901,3.1415926,919.1]]){
   game.reset({x,z,yaw})
   for(let i=0;i<180;i++)game.update(1/60,{forward:1,right:0})
   const p=game.state.position
   const coordinate=Math.abs(yaw)>1&&Math.abs(yaw)<2?p.x:p.z
   // Check which side of the wall the car stopped on as well as clearance.
   const gap=(coordinate-limit)*Math.sign(Math.abs(Math.sin(yaw))>.5?-Math.sin(yaw):Math.cos(yaw))
   assert.ok(gap>1.55&&gap<4,'wall at '+limit+', clearance '+gap)
 }
 }finally{delete globalThis.document;await server.close()}
})
