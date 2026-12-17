import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createServer} from 'vite'

const ground=()=>0
const bounds={minX:-250,maxX:250,minZ:-250,maxZ:250}
function instances(points){
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),points.length)
  for(const [i,x] of points.entries())mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(x,0,0))
  return mesh
}
function matrix(mesh,i){
  const m=new T.Matrix4()
  mesh.getMatrixAt(i,m)
  return m
}

test('traffic props, trees and buildings share visual and physical breakage',async t=>{
  const vite=await createServer({configFile:false,server:{middlewareMode:true,ws:false,watch:null,hmr:false},appType:'custom',cacheDir:'node_modules/.vite-break',optimizeDeps:{noDiscovery:true}})
  t.after(()=>vite.close())
  const {streetObstacles,destruction}=await vite.ssrLoadModule('/src/game/destruction.ts')
  const {createGame}=await vite.ssrLoadModule('/src/game.ts')
  const {collisionGrid}=await vite.ssrLoadModule('/src/game/collision.ts')
  const trees=new T.Group().add(instances([0,0,0,11,11,11]))
  const lamps=new T.Group().add(instances([22,33]),instances([22,33]),instances([22,33]))
  const boxes=streetObstacles(trees,lamps,ground)
  assert.equal(boxes.length,4)
  const world={heightAt:ground,bounds,obstacles:boxes}
  const drops=[]
  const fx=destruction(world,lamps,[],(...p)=>{
    drops.push(p)
    game.pushOut(new T.Vector3(p[0],0,p[1]),new T.Vector3(),.50)
  })
  world.strike=fx.strike
  const game=createGame(new T.Scene(),new T.PerspectiveCamera(),world,{x:0,z:2.6,yaw:0})
  const grid=collisionGrid(boxes,bounds)
  const eye=new T.Vector3(0,.5,4)
  assert.ok(grid.cameraDistance(eye,0,-1,7,1)<4)
  game.state.carVelocity.z=-7
  game.update(.06)
  assert.equal(drops.length,0)
  assert.ok(game.state.impact>6)
  game.reset()
  game.state.carVelocity.z=-24
  game.update(.06)
  assert.ok(boxes[0].removed)
  assert.equal(drops.length,1)
  assert.ok(game.state.impact>22,'the salvage placement query preserves impact strength')
  assert.ok(game.state.speed>9&&game.state.speed<17)
  assert.equal(grid.cameraDistance(eye,0,-1,7,1),7)
  const walker=new T.Vector3(.1,0,0)
  grid.pushOut(walker,new T.Vector3(),.303)
  assert.equal(walker.x,.1)
  fx.update(.4)
  for(let i=0;i<3;i++)assert.ok(matrix(trees.children[0],i).elements[6]<-.5,'falls away from vehicle')
  assert.equal(matrix(trees.children[0],3).elements[6],0)
  game.reset({x:22,z:2.6,yaw:0})
  game.state.carVelocity.z=-15
  game.update(.06)
  fx.update(.65)
  assert.equal(drops.length,2)
  assert.equal(matrix(lamps.children[1],0).determinant(),0)
  assert.equal(matrix(lamps.children[2],0).determinant(),0)
  assert.ok(matrix(lamps.children[0],0).elements[6]<-.9)
  for(const m of lamps.children)assert.equal(matrix(m,1).determinant(),1)
  for(let i=0;i<90;i++)fx.update(.1)
  assert.equal(fx.group.children[0].count,0)
  assert.equal(matrix(lamps.children[0],0).determinant(),0)

  const {createBuildings}=await vite.ssrLoadModule('/src/city/buildings.ts')
  const proxy=new Proxy({},{get:(obj,key)=>obj[key]??(()=>proxy)})
  globalThis.document={createElement:()=>({getContext:()=>proxy})}
  const house=x=>[62,2,0,x,0,x+80,0,x+80,120,x,120]
  let city
  try{city=createBuildings([house(100),house(180)],ground)}
  finally{delete globalThis.document}
  const [a,b]=city.obstacles.filter(o=>o.maxZ===12&&o.minZ===0)
  const left=a.target.pieces[0],right=b.target.pieces[0]
  assert.equal(left.mesh,right.mesh)
  const pos=left.mesh.geometry.getAttribute('position')
  const other=pos.array.slice(right.first*3,right.end*3)
  assert.equal(fx.strike(a,7,15,0,0,-1),0)
  assert.equal(fx.strike(a,15,15,0,0,-1),0)
  assert.ok(fx.strike(a,15,15,0,0,-1)>0)
  assert.equal(drops.length,3)
  fx.update(1)
  assert.ok(a.removed&&!b.removed)
  for(let i=left.first;i<left.end;i++)assert.ok(pos.getY(i)<0)
  assert.deepEqual(pos.array.slice(right.first*3,right.end*3),other)
  const landmark=city.obstacles.find(o=>o.target?.members?.length>=2)
  assert.ok(fx.strike(landmark,50,0,0,0,1)>0)
  fx.update(3)
  assert.equal(landmark.target.object.visible,false)
  assert.ok(landmark.target.members.every(m=>m.removed))
})

test('swapping cars keeps the driver, paint, location and working wheel geometry',async t=>{
  const vite=await createServer({configFile:false,server:{middlewareMode:true,ws:false,watch:null,hmr:false},appType:'custom',cacheDir:'node_modules/.vite-garage',optimizeDeps:{noDiscovery:true}})
  t.after(()=>vite.close())
  const {createGame}=await vite.ssrLoadModule('/src/game.ts')
  const {models}=await vite.ssrLoadModule('/src/game/garage.ts')
  const g=createGame(new T.Scene(),new T.PerspectiveCamera(),{heightAt:ground,obstacles:[]},{x:63,z:17,yaw:0})
  g.setColor('#e8e9ec')
  const visited=new Set()
  for(const [model,spec] of Object.entries(models)){
    g.reset()
    g.setVehicle(model)
    const {state:s}=g
    assert.equal(s.model,model)
    assert.equal(s.color,0xe8e9ec)
    assert.equal(s.halfLength,spec.length)
    assert.equal(s.carPosition.x,63)
    const shell=[]
    g.carRoot.traverse(o=>{
      if(o.material===g.carPaint)shell.push(o)
    })
    assert.equal(shell.length,1)
    visited.add(shell[0])
    shell[0].geometry.computeBoundingBox()
    assert.ok(shell[0].geometry.boundingBox.max.z>2.1)
    g.damage.strike(0,1,18)
    for(let i=0;i<60;i++)g.update(1/60,{forward:1})
    assert.ok(s.speed>5)
    assert.ok(g.interact()&&g.interact())
  }
  assert.equal(visited.size,4)
  g.setVehicle('sport')
  g.setVehicle('invalid')
  assert.equal(g.state.model,'sport')
  assert.equal([...visited].filter(m=>m.parent).length,1)
})
