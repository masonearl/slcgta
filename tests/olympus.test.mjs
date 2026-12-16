import {readFileSync} from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {createGrade} from '../src/city/grade.ts'
import {olympusDrive,foothills,wasatch,olympusLot,regions} from '../src/regions.ts'
import {directions} from '../src/routes.ts'

const source=file=>readFileSync(new URL('../public/geo/holladay/'+file, import.meta.url))
const data=JSON.parse(source('slc.json'))
const buffer=source('terrain.bin')
const grade=createGrade(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength),data)

test('4500 South reaches the one-way parking loop by surface streets',()=>{
  const district=regions.find(r=>r.key==='holladay')
  assert.equal(grade.gridX.max,district.left+district.width)
  assert.equal(grade.gridZ.max,district.top+district.height)
  const paths=data.roads.map(r=>Array.from({length:r.length/2},(_,i)=>[r[i*2]/10,r[i*2+1]/10]))
  const drive=directions(paths,data.roadNames,data.roadRadii)(olympusDrive,olympusLot)
  assert.ok(drive.length>6400&&drive.length<6600)
  assert.deepEqual([...new Set(drive.points.map(p=>p.road).filter(Boolean))],
    ['4500 South','4430 South','Wasatch Boulevard','Mount Olympus Trailhead'])
  assert.ok(data.roadRadii[data.roadNames.indexOf('Mount Olympus Trailhead')]<0)
  for(const {x,z} of drive.points){
    assert.ok(x>district.left+64&&x<grade.gridX.max-64)
    assert.ok(z>district.top+64&&z<grade.gridZ.max-64)
  }
})

test('approaching the sampled Olympus ridge gains angular height and road shoulders stay level',()=>{
  const {xs,zs,heights,heightAt}=grade
  let summit=-Infinity
  // Reference summit near 40.6566 N, 111.771 W. Allow for DEM sampling.
  for(let i=0;i<xs.length;i++)for(let j=0;j<zs.length;j++){
    if(Math.hypot(xs[i]-9895,zs[j]-13419)<160)summit=Math.max(summit,heights[j*xs.length+i]*.1)
  }
  assert.ok(summit>1325&&summit<1390)
  const elevation=({x,z})=>Math.atan2(summit-heightAt(x,z)-3,Math.hypot(9895-x,13419-z))*180/Math.PI
  assert.ok(elevation(olympusDrive)>11&&elevation(olympusDrive)<13)
  assert.ok(elevation(foothills)>elevation(olympusDrive)+6)
  assert.ok(elevation(wasatch)>20)
  const {x,z}=olympusLot
  assert.ok(Math.abs(heightAt(x+1,z)-heightAt(x-1,z))<.065)
  assert.ok(heightAt(x+55,z)-heightAt(x,z)>28)
})
