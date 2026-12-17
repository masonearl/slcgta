import test from 'node:test'
import assert from 'node:assert/strict'
import {courier,delivery,missionStats,reel} from '../src/game/mission.ts'

function player(){
  return {mode:'drive',position:{...reel},carPosition:{...reel},nearCar:false,speed:0}
}
test('the reel requires a pickup on foot and the player’s car for storage',()=>{
  const p=player(),job=courier(p)
  assert.equal(job.advance(),false)
  p.mode='drone'
  assert.equal(job.advance(),false)
  p.mode='walk'
  p.position.x+=10
  assert.equal(job.advance(),false)
  p.position.x-=10
  assert.ok(job.advance())
  assert.equal(job.slot,'bag')
  assert.equal(job.advance(),false)
  p.nearCar=true
  assert.ok(job.advance())
  assert.equal(job.slot,'trunk')
  assert.equal(job.advance(),false)
})
test('fast travel alone cannot deliver, but actual driving and a handoff can',()=>{
  const p=player(),job=courier(p)
  p.mode='walk'
  p.nearCar=true
  job.advance();job.advance();job.update(.1)
  Object.assign(p.position,delivery)
  Object.assign(p.carPosition,delivery)
  job.update(.1)
  assert.equal(job.advance(),false)
  p.mode='drive';p.speed=10
  for(let i=0;i<21;i++){p.carPosition.x+=1;job.update(.1)}
  assert.equal(job.advance(),false)
  p.mode='walk';p.nearCar=false
  p.carPosition.x+=20
  assert.equal(job.advance(),false)
  p.carPosition.x-=20
  p.position.x-=10
  assert.equal(job.advance(),false)
  p.position.x+=10
  assert.ok(job.advance())
  assert.equal(job.stage,'done')
  assert.equal(job.slot,null)
  assert.equal(job.advance(),false)
  const atFinish=job.time
  job.update(3)
  assert.equal(job.time,atFinish)
  assert.equal(courier(p).stage,'pickup')
})
test('only well-formed mission stats unlock a saved reward',()=>{
  for(const raw of [null,'{}','[','{"runs":1,"best":"12"}','{"runs":-1,"best":12}']){
    assert.deepEqual(missionStats(raw),{runs:0,best:0})
  }
  assert.deepEqual(missionStats('{"runs":7,"best":110.5}'),{runs:7,best:110.5})
})
