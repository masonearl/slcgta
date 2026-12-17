import test from 'node:test'
import assert from 'node:assert/strict'
import {capacity,items,keys,limits,restore,sites,take,transfer,leaveScrap,weight} from '../src/game/inventory.ts'

test('souvenirs survive transfer and reload and can only be collected once',()=>{
  const inv=restore(null)
  const site=sites[0]
  const pickup={...site,count:1}
  assert.equal(take(inv,pickup),1)
  assert.equal(pickup.count,0)
  assert.equal(transfer(inv,'bag',site.item),1)
  const saved=restore(JSON.stringify(inv))
  assert.deepEqual(saved,inv)
  assert.equal(take(saved,{...site,count:1}),0)
  assert.equal(leaveScrap(saved,site.item),false)
  assert.equal(transfer(saved,'trunk',site.item),1)
  assert.equal(saved.bag[site.item],1)
  assert.equal(weight(saved,'trunk'),0)
})

test('stack transfers stop at capacity and preserve exact quantities',()=>{
  for(const item of keys){
    const inv=restore(null)
    const spawn={item,count:1000}
    const max=capacity(inv,'bag',item)
    for(let i=0;i<6;i++){
      assert.equal(take(inv,spawn),max)
      assert.equal(take(inv,spawn),0)
      transfer(inv,'bag',item,true)
      assert.ok(weight(inv,'bag')<=limits.bag&&weight(inv,'trunk')<=limits.trunk)
      assert.equal(weight(inv,'bag')+weight(inv,'trunk'),(1000-spawn.count)*items[item].weight)
    }
    assert.deepEqual(restore(JSON.stringify(inv)),inv)
    assert.equal(transfer(inv,'bag',item,true),0)
  }
})

test('a full bag leaves a site intact and scrap can free space',()=>{
  const inv=restore(null)
  assert.equal(take(inv,{item:'metal',count:99}),10)
  const pickup={...sites[0],count:1}
  assert.equal(take(inv,pickup),0)
  assert.deepEqual(inv.found,[])
  assert.equal(leaveScrap(inv,'metal'),true)
  assert.equal(take(inv,pickup),1)
  assert.equal(leaveScrap(inv,pickup.item),false)
  assert.equal(inv.bag.metal,9)
})

test('bad storage never supplies unknown, duplicated or overweight items',()=>{
  for(const payload of ['{',null,'[]','{"bag":null}',' '.repeat(9000)]){
    assert.deepEqual(restore(payload),{bag:{},trunk:{},found:[]})
  }
  const bad={bag:{pin:1,unknown:102,brick:55,wire:3.4,ticket:-5},trunk:{metal:'1',map:NaN},found:['capitol','capitol','fake','sugar']}
  assert.deepEqual(restore(JSON.stringify(bad)),{bag:{pin:1},trunk:{},found:['capitol']})
})

test('all site IDs are unique, cover all four areas and fit in one backpack',()=>{
  assert.equal(new Set(sites.map(s=>s.id)).size,sites.length)
  assert.deepEqual(new Set(sites.map(s=>s.area)),new Set(['','sugar','millcreek','holladay']))
  const inv=restore(null)
  for(const s of sites)assert.equal(take(inv,{...s,count:1}),1)
  assert.deepEqual(restore(JSON.stringify(inv)),inv)
})
