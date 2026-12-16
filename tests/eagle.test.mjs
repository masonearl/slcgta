import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Raycaster,Vector3} from 'three'
import {createGrade} from '../src/city/grade.ts'
import {createEagleGate} from '../src/city/eagle.ts'

test('Eagle Gate has four curb posts, overhead clearance, and an open South Temple crossing',()=>{
  const read=name=>readFileSync(new URL('../public/geo/'+name,import.meta.url))
  const dem=read('terrain.bin')
  const map=JSON.parse(read('slc.json'))
  const {heightAt}=createGrade(dem.buffer.slice(dem.byteOffset,dem.byteOffset+dem.byteLength),map)
  const obstacles=[],gate=createEagleGate(heightAt,obstacles)
  gate.updateMatrixWorld(true)
  assert.equal(obstacles.length,4)
  const up=new Raycaster(new Vector3(),new Vector3(0,1,0))
  const hits=(x,z)=>{
    up.ray.origin.set(x,heightAt(x,z),z)
    return up.intersectObject(gate)
  }
  for(const b of obstacles) {
    assert.ok(b.maxX < -16.7 || b.minX > 6.6)
    assert.ok(b.maxZ < 883)
    assert.ok(hits((b.minX+b.maxX)/2,(b.minZ+b.maxZ)/2).length)
  }
  // Check underneath both arms at both lane edges and each approach.
  let crossings=0
  for(const x of [-16.5,-13,-9,-5,-1,2,6.5])for(let i=-18;i<=18;i++) {
    const hit=hits(x,869.88+i*.25)[0]
    if(!hit)continue
    crossings++
    assert.ok(hit.distance>5,'clearance '+hit.distance+' metres at x='+x)
  }
  assert.ok(crossings>30)
  for(const z of [890.7,903.6])for(let x=-20;x<12;x+=2)assert.equal(hits(x,z).length,0)
})
