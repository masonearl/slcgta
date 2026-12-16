import {readFileSync} from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {directions} from '../src/routes.ts'
test('a reverse trip on a one-way road uses the other three sides of a block',()=>{
  const route=directions([[[0,0],[200,0],[200,200],[0,200],[0,0]]],['Loop'],[-5])
  assert.equal(route({x:30,z:0},{x:170,z:0}).length,140)
  assert.equal(route({x:170,z:0},{x:30,z:0}).length,660)
})
test('actual mapped routes from Capitol Hill reach the mall and the arena',()=>{
  const data=JSON.parse(readFileSync(new URL('../public/geo/slc.json',import.meta.url)))
  const paths=data.roads.map(r=>Array.from({length:r.length/2},(_,i)=>[r[i*2]/10,r[i*2+1]/10]))
  const route=directions(paths,data.roadNames,data.roadRadii)
  const start={x:-2,z:225}
  const mall=route(start,{x:-9,z:1040})
  assert.ok(mall.length>810&&mall.length<870)
  const arena=route(start,{x:-984,z:925})
  assert.ok(arena.length>1600&&arena.length<1850)
  assert.match(arena.turn,/→ North Temple/)
})
