import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const read=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url),'utf8'))
const index=read('public/blocks/data.json')
const reviews=read('docs/blocks/reviews.json')
function key([,,, ...ring]){
  const x=ring.filter((_,i)=>!(i%2)),z=ring.filter((_,i)=>i%2)
  return [Math.min(...x),Math.min(...z),Math.max(...x),Math.max(...z)].join(',')
}
for(const [name,area] of Object.entries(index)){
  const city=read('public/geo/'+(name==='central'?'':name+'/')+'slc.json')
  test(name+' block queue accounts for every footprint exactly once',()=>{
    assert.equal(area.timestamp,city.timestamp)
    assert.equal(new Set(area.blocks.map(b=>b.id)).size,area.blocks.length)
    const ids=area.blocks.flatMap(b=>b.buildings).concat(area.unassigned).sort((a,b)=>a-b)
    assert.deepEqual(ids,city.buildings.map((_,i)=>i))
    for(const block of area.blocks){
      assert.ok(block.ring.length>=3&&block.streets.length>=2)
      if(!block.review)continue
      assert.deepEqual(block.review,reviews[block.id])
      const model=read('src/city/blocks/'+block.review.model+'.json')
      assert.equal(model.id,block.id)
      assert.deepEqual(model.buildings,block.models)
      assert.deepEqual(block.models.flatMap(b=>b.parts.map(([box])=>box)).sort(),
        block.buildings.map(id=>key(city.buildings[id])).sort())
    }
  })
}
test('Social Hall is the first street block and keeps measured planting',()=>{
  const block=index.central.blocks[0],data=read('public/geo/slc.json')
  assert.deepEqual(block.streets,['100 South','200 East','South Temple','State Street'])
  assert.equal(block.models.length,13)
  assert.equal(block.buildings.length,17)
  const trees=new Set()
  for(let i=0;i<data.trees.length;i+=2)trees.add(data.trees[i]+','+data.trees[i+1])
  const canopy=read('src/city/blocks/canopy.json')
  assert.equal(Object.keys(canopy).length,75)
  for(const [id,h] of Object.entries(canopy))assert.ok(trees.has(id)&&h>1&&h<20)
  for(const [,x,z] of read('public/geo/fronts.json'))assert.ok(x<10||x>235||z<907||z>1126)
})
