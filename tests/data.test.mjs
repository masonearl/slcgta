import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
const read=name=>readFileSync(new URL('../public/geo/'+name,import.meta.url))
const data=JSON.parse(read('slc.json'))
test('road geometry, attributes and driving edges agree',()=>{
  assert.ok(data.roads.length>1800)
  assert.equal(data.roadNames.length,data.roads.length)
  assert.equal(data.roadRadii.length,data.roads.length)
  assert.ok(data.roadNames.includes('State Street'))
  for(const line of data.roads) {
    assert.equal(line.length%2,0)
    assert.ok(line.length>=4&&line.every(Number.isFinite))
  }
})
test('building coordinates are valid projected polygons',()=>{
  assert.ok(data.buildings.length>10000)
  for(const feature of data.buildings){
    assert.equal((feature.length-3)%2,0)
    assert.ok(feature.length>=9&&feature.every(Number.isFinite))
  }
})
test('DEM covers the driveable district, is north-up, and meets the Capitol model at zero',()=>{
  const dem=read('terrain.bin')
  const w=dem.readUInt16LE(),h=dem.readUInt16LE(2)
  const axis=(offset,n)=>Array.from({length:n},(_,i)=>dem.readFloatLE(4+4*(offset+i)))
  const x=axis(0,w),z=axis(w,h)
  for(const values of [x,z]){
    assert.ok(values.every((v,i)=>!i||v>values[i-1]))
    assert.ok(values.includes(0))
  }
  assert.equal(x.indexOf(2304)-x.indexOf(-2304),288)
  assert.equal(z.indexOf(3328)-z.indexOf(-1792),320)
  const offset=4+4*(w+h)
  assert.equal(dem.length,offset+2*w*h)
  assert.equal(dem.readInt16LE(offset+2*(z.indexOf(0)*w+x.indexOf(0))),0)
})
