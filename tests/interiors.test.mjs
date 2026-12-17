import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createServer} from 'vite'

async function load(t){
  const server=await createServer({configFile:false,server:{middlewareMode:true,watch:null,hmr:false,ws:false},
    appType:'custom',cacheDir:'node_modules/.vite-interiors',optimizeDeps:{noDiscovery:true}})
  t.after(()=>server.close())
  const {createGame}=await server.ssrLoadModule('/src/game.ts')
  const {makeRoom}=await server.ssrLoadModule('/src/city/interiors.ts')
  const scene=new T.Scene(),heightAt=()=>0
  const spawn={x:-28,z:1038.18,yaw:-Math.PI/2}
  const game=createGame(scene,new T.PerspectiveCamera(),{heightAt,obstacles:[]},spawn)
  const ctx=new Proxy({},{get:(o,k)=>o[k]??(()=>ctx)})
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  t.after(()=>{delete globalThis.document})
  return {game,scene,spawn,room:(id,reward=()=>{})=>makeRoom(id,heightAt,reward)}
}

test('City Creek parking keeps the same vehicle and a separate collision layer',async t=>{
  const {game,scene,spawn,room}=await load(t)
  const garage=room('parking')
  game.changeInterior(garage)
  const s=game.state
  assert.equal(game.carRoot.parent,garage.scene)
  assert.equal(game.avatarRoot.parent,garage.scene)
  assert.ok(s.position.y<0)
  assert.equal(garage.floor(-70,1050),-10,'driveway grade stays within its walls')
  const y=s.position.y
  for(let i=0;i<120;i++)game.update(1/60,{forward:1})
  assert.ok(s.position.y<y-1&&s.position.x<-82)
  assert.equal(game.interact(),true)
  assert.equal(s.mode,'walk')
  assert.equal(game.interact(),true)
  game.changeInterior()
  assert.equal(s.interior,undefined)
  assert.equal(game.carRoot.parent,scene)
  assert.equal(game.avatarRoot.parent,scene)
  assert.equal(s.position.x,spawn.x)
  assert.equal(s.position.z,spawn.z)
  assert.ok(Math.sin(s.yaw)>.99,'face out onto State Street')
  game.changeInterior(garage)
  game.interact()
  game.reset()
  assert.equal(s.interior,undefined)
  assert.equal(s.mode,'drive')
  assert.equal(game.carRoot.parent,scene)
})

test('walk-in scenes leave the car outside and the three stars unlock one reward',async t=>{
  const {game,scene,room}=await load(t)
  let rewards=0
  const stars=room('stars',()=>rewards++)
  game.interact()
  const parked=game.state.carPosition.clone(),entry=game.state.position.clone()
  for(const destination of [room('eccles'),stars]){
    game.changeInterior(destination)
    assert.equal(game.carRoot.parent,scene)
    assert.equal(game.avatarRoot.parent,destination.scene)
    assert.equal(game.state.mode,'walk')
    assert.equal(game.interact(),false)
    game.changeInterior()
    assert.equal(game.avatarRoot.parent,scene)
    assert.deepEqual(game.state.position,entry)
    assert.deepEqual(game.state.carPosition,parked)
  }
  for(const [x,z] of [[-318,781],[-306,781],[-318,781]])stars.update(.1,x,z)
  assert.equal(rewards,0)
  for(let i=0;i<10;i++)stars.update(.1,-312,771)
  assert.equal(rewards,1)
  assert.match(stars.name,/3\/3/)
})
