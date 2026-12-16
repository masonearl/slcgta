import test from 'node:test'
import assert from 'node:assert/strict'
import {contact,impulse} from '../src/game/impact.ts'
const coupe={x:0,z:0,fx:0,fz:-1,halfLength:2.31,halfWidth:1}
test('head-on impact separates the vehicles and reverses relative speed',()=>{
  const npc={...coupe,z:-4.5,fz:1}
  const hit=contact(coupe,npc)
  assert.ok(hit&&hit.nz>0&&Math.abs(hit.depth-.12)<.001)
  const change=impulse(hit,0,-31,1)
  assert.ok((-20+change.z)>(11-change.z))
  assert.equal(change.closing,31)
})
test('parked car damps forward motion and leaves glancing motion',()=>{
  const hit=contact(coupe,{...coupe,x:1.8,z:-1.3})
  assert.ok(hit&&hit.nx<0)
  const change=impulse(hit,7,-17,.23)
  assert.ok(7+change.x<1&&-17+change.z<-10)
  assert.equal(impulse(hit,-4,0,.2).closing,0)
})
test('orthogonal crossings do not collide outside the projected bumper bounds',()=>{
  const cross={...coupe,fx:1,fz:0,x:3.32}
  assert.equal(contact(coupe,cross),undefined)
  assert.ok(contact(coupe,{...cross,x:3.29}))
})
