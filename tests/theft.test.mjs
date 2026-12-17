import * as T from 'three'
import assert from 'node:assert/strict'
import {test,after} from 'node:test'
import {createServer} from 'vite'

const server=await createServer({configFile:false,server:{middlewareMode:true,watch:null,hmr:false,ws:false},
  appType:'custom',cacheDir:'node_modules/.vite-theft',optimizeDeps:{noDiscovery:true}})
after(()=>server.close())
const {createGame}=await server.ssrLoadModule('/src/game.ts')
const {createTraffic}=await server.ssrLoadModule('/src/game/traffic.ts')

function lot(obstacles=[]){
  const scene=new T.Scene(), world={heightAt:()=>0,obstacles}
  const game=createGame(scene,new T.PerspectiveCamera(),world,{x:40,z:225,yaw:0})
  const traffic=createTraffic(scene,world,[[[0,0],[0,450],[380,450],[380,0],[0,0]]],['Main St'],[7],
    undefined,[{x:15,z:225,yaw:Math.PI/2},{x:25,z:225,yaw:0}])
  const s=game.state
  const step=t=>{for(let i=0;i<Math.round(t*30);i++)traffic.update(1/30,s)}
  traffic.update(0,s)
  assert.equal(game.interact(),true)
  function approach(x,z){
    s.walkerPosition.set(x,0,z)
    game.recenter()
    traffic.update(0,s)
    return traffic.vehicleAction(game)
  }
  return {game,traffic,s,step,approach}
}

test('F transfers the selected sedan and leaves the original car available',()=>{
  const {game,traffic,s,step,approach}=lot()
  const paint=s.color
  assert.equal(traffic.board(game),false)
  assert.equal(approach(15,226.7),'Steal car')
  assert.equal(traffic.board(game),true)
  assert.equal(s.mode,'drive')
  assert.equal(s.model,'electric')
  assert.equal(s.color,0x242b33)
  assert.equal(s.yaw,Math.PI/2)
  assert.equal(s.position.x,15)
  assert.equal(s.position.z,225)
  assert.equal(traffic.search.x,15)
  assert.equal(traffic.search.units.length,0)
  game.update(.07,{forward:1})
  assert.ok(s.carPosition.x>15)
  assert.equal(traffic.update(.02,s),undefined,'no duplicate collider')
  assert.equal(game.interact(),true)
  assert.equal(traffic.vehicleAction(game),undefined)
  const report=traffic.search
  step(.4)
  assert.equal(approach(38.35,225),'Reclaim car')
  assert.equal(traffic.board(game),true)
  assert.equal(traffic.search,report)
  assert.equal(s.model,'sport')
  assert.equal(s.color,paint)
  assert.equal(s.position.x,40)
  game.reset()
  assert.equal(s.position.x,40)
})

test('responders approach on the street, maintain visual contact and stop searching after escape',()=>{
  const {traffic,game,s,step,approach}=lot()
  approach(15,226.7)
  assert.ok(traffic.board(game))
  step(2)
  assert.equal(traffic.search.units.length,0)
  step(.6)
  const area=traffic.search
  assert.equal(area.units.length,2)
  const initial=area.distance
  step(5)
  assert.ok(area.distance<initial)
  assert.ok(area.spotted)
  assert.equal(area.x,15)
  assert.equal(area.z,225)
  const marks=traffic.group.children.filter(o=>o.name==='Patrol markings')
  assert.equal(marks.filter(o=>o.visible).length,2)
  game.reset({x:258,z:272,yaw:0})
  step(12)
  assert.equal(traffic.search,undefined)
  assert.ok(marks.every(o=>!o.visible))
  assert.equal(s.mode,'drive')
})

test('walls block entry and police sight, and an elevated walkway is out of reach',()=>{
  const {traffic,game,s,approach}=lot([{minX:14,maxX:16,minZ:226.3,maxZ:226.6}])
  assert.equal(approach(15,227.1),undefined)
  assert.equal(traffic.board(game),false)
  assert.equal(approach(15,223.5),'Steal car')
  s.walkerPosition.y=4.7
  assert.equal(traffic.board(game),false)
  s.walkerPosition.y=0
  s.interior={}
  assert.equal(traffic.board(game),false)
  assert.equal(traffic.search,undefined)
  s.interior=undefined
  assert.equal(game.clearSight(15,258),false)
})

test('second vehicle theft replaces the report without leaving stale patrols',()=>{
  const {game,traffic,s,step,approach}=lot()
  approach(15,226.7)
  traffic.board(game)
  step(3)
  const first=traffic.search
  game.interact()
  assert.equal(approach(26.6,225),'Steal car')
  assert.ok(traffic.board(game))
  assert.equal(s.model,'trail')
  assert.notEqual(first,traffic.search)
  assert.equal(traffic.search.x,25)
  assert.ok(first.units.every(unit=>unit.patrol===undefined))
  step(.1)
  assert.ok(traffic.group.children.every(o=>o.name!=='Patrol markings'||!o.visible))
})
