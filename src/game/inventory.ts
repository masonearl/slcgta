// Integer tenths of a kilogram keep repeated stack transfers exact.
export const items = {
  pin:      {name:'Beehive pin',       weight:1,  tint:0xffd367},
  pass:     {name:'Transit token',     weight:1,  tint:0x77caff},
  ticket:   {name:'Ticket stub',       weight:1,  tint:0xc7a5ff},
  book:     {name:'Pocket journal',    weight:3,  tint:0xff9b88},
  map:      {name:'Trail map',         weight:1,  tint:0x8de5ba},
  postcard: {name:'Vintage postcard',  weight:1,  tint:0xebbc89},
  patch:    {name:'Wasatch patch',     weight:1,  tint:0x91deec},
  brick:    {name:'Reclaimed brick',   weight:18, tint:0xef9274},
  planks:   {name:'Pine boards',       weight:9,  tint:0xe2bc80},
  wire:     {name:'Copper wire',       weight:5,  tint:0xf6a15e},
  metal:    {name:'Scrap metal',       weight:12, tint:0xa5c5dd},
  soda:     {name:'Cherry soda',       weight:4, tint:0xff7663,price:4},
  candy:    {name:'Saltwater taffy',   weight:2, tint:0xffacdd,price:7},
  tee:      {name:'Cotton tee',        weight:2, tint:0xabe4ff,price:19},
  hoodie:   {name:'Fleece hoodie',     weight:6, tint:0xb9bef5,price:46},
  socks:    {name:'Crew socks',        weight:1, tint:0xffce95,price:9},
  trainers: {name:'Canvas sneakers',   weight:8, tint:0xc7e5ff,price:59},
  boots:    {name:'Leather boots',     weight:12,tint:0xd39765,price:92},
  hoops:    {name:'Gold hoops',        weight:1, tint:0xffda81,price:32},
  clips:    {name:'Pearl hair clips',  weight:1, tint:0xffb8eb,price:8},
  chain:    {name:'Silver necklace',   weight:1, tint:0xd4deef,price:75},
  cream:    {name:'Rose hand cream',   weight:2, tint:0xffb99d,price:12},
  scent:    {name:'Cedar cologne',     weight:3, tint:0xe2b379,price:38},
  earbuds:  {name:'Wireless earbuds',  weight:1, tint:0xbbf9df,price:68},
  charger:  {name:'Pocket charger',    weight:2, tint:0x79d9e5,price:23},
  shades:   {name:'Sunglasses',        weight:1, tint:0xddaf77,price:29},
  pouch:    {name:'Travel pouch',      weight:2, tint:0x89caa9,price:16},
  bear:     {name:'Plush bear',        weight:4, tint:0xf7c29c,price:22},
  puzzle:   {name:'Skyline puzzle',    weight:5, tint:0x89bcee,price:15},
  mug:      {name:'Stoneware mug',     weight:4, tint:0xd4edcd,price:11},
  candle:   {name:'Juniper candle',    weight:5, tint:0xffcc99,price:18},
}
export type Item = keyof typeof items
export const salvage:Item[] = ['brick','planks','wire','metal']
export const keys = Object.keys(items) as Item[]
export const limits = {bag:120,trunk:600}
export type Container = keyof typeof limits
export type Stack = {item:Item, count:number}
export type Inventory = Record<Container,Partial<Record<Item,number>>> & {found:string[],cash?:number}

// Fictional collectibles in public areas near the fast-travel stops. Stable
// IDs let one browser save span the independently-loaded neighborhoods.
type Site = {id:string, area:string, name:string, x:number, z:number, item:Item}
export const sites:Site[] = [
  {id:'capitol',area:'',name:'Capitol Hill · west sidewalk',x:-8,z:185,item:'pin'},
  {id:'plaza',area:'',name:'Capitol · south plaza',x:-10,z:56,item:'postcard'},
  {id:'trax',area:'',name:'TRAX · City Center',x:-241.5,z:1063,item:'pass'},
  {id:'arena',area:'',name:'Delta Center · plaza',x:-997,z:926,item:'ticket'},
  {id:'library',area:'',name:'Main Library · courtyard',x:345,z:2001,item:'book'},
  {id:'liberty',area:'',name:'Liberty Park · north path',x:1197,z:3155,item:'map'},
  {id:'campus',area:'',name:'University of Utah',x:3152,z:1935,item:'patch'},
  {id:'avenues',area:'',name:'The Avenues · 5th Avenue',x:531,z:250.5,item:'postcard'},
  {id:'monument',area:'sugar',name:'Sugar House Monument',x:2365,z:5794,item:'pin'},
  {id:'sugar',area:'sugar',name:'Sugar House Park',x:3293,z:5808,item:'map'},
  {id:'common',area:'millcreek',name:'Millcreek Common',x:3005,z:8538,item:'ticket'},
  {id:'village',area:'holladay',name:'Holladay Village',x:5357,z:12044,item:'postcard'},
  {id:'olympus',area:'holladay',name:'Mount Olympus Trailhead',x:6918,z:13867,item:'patch'},
]

export const storageKey='slcgta.inventory.v1'

export function weight(inventory:Inventory, side:Container){
  return keys.reduce((total,key)=>total+(inventory[side][key]??0)*items[key].weight,0)
}
export function capacity(inventory:Inventory, side:Container, item:Item){
  return Math.floor((limits[side]-weight(inventory,side))/items[item].weight)
}
function change(inventory:Inventory, side:Container, item:Item, change:number){
  const next=(inventory[side][item]??0)+change
  if(next>0)inventory[side][item]=next
  else delete inventory[side][item]
}
export function take(inventory:Inventory, source:Stack & {id?:string}){
  if(source.id&&inventory.found.includes(source.id))return 0
  if(!Number.isSafeInteger(source.count)||source.count<1)return 0
  const count=Math.min(source.count,capacity(inventory,'bag',source.item))
  if(count<=0)return 0
  change(inventory,'bag',source.item,count)
  source.count-=count
  if(source.id&&!source.count)inventory.found.push(source.id)
  return count
}
export function transfer(inventory:Inventory, from:Container, item:Item, all=false){
  const to=from==='bag'?'trunk':'bag'
  const count=Math.min(inventory[from][item]??0,capacity(inventory,to,item),all?Infinity:1)
  if(count<=0)return 0
  change(inventory,from,item,-count)
  change(inventory,to,item,count)
  return count
}
export function leaveScrap(inventory:Inventory, item:Item){
  if(!salvage.includes(item)||!inventory.bag[item])return false
  change(inventory,'bag',item,-1)
  return true
}

// Rebuild the known fields instead of trusting a saved object's keys, counts,
// or completion flags. Oversized and damaged saves never prevent startup.
export function restore(raw:string|null):Inventory {
  const inventory:Inventory={bag:{},trunk:{},found:[]}
  if(!raw||raw.length>8192)return inventory
  try{
    const data=JSON.parse(raw)
    if(Number.isSafeInteger(data?.cash)&&data.cash>=0&&data.cash<=startingCash)inventory.cash=data.cash
    for(const side of ['bag','trunk'] as const)for(const item of keys){
      const count=data?.[side]?.[item]
      if(Number.isSafeInteger(count)&&count>0&&count<=capacity(inventory,side,item))
        inventory[side][item]=count
    }
    if(Array.isArray(data?.found)){
      const ids=new Set(data.found)
      // Each unique find corresponds to a real souvenir still in storage.
      for(const {id,item} of sites)if(ids.has(id)){
        const owned=(inventory.bag[item]??0)+(inventory.trunk[item]??0)
        if(inventory.found.filter(key=>sites.find(s=>s.id===key)?.item===item).length<owned)
          inventory.found.push(id)
      }
    }
  }catch{}
  return inventory
}

// Only local game currency. Store balance and goods together in the existing
// save, including zero balances. Untouched older saves keep their original shape.
export const startingCash=250
export const balance=(inv:Inventory)=>inv.cash??startingCash
export type Product={ [K in Item]:typeof items[K] extends {price:number}?K:never }[Item]
export function buy(inv:Inventory,item:Product){
  const cash=balance(inv),cost=items[item].price
  if(cash<cost||!take(inv,{item,count:1}))return false
  inv.cash=cash-cost
  return true
}
export function refund(inv:Inventory,item:Product){
  const next=balance(inv)+items[item].price
  if(!inv.bag[item]||next>startingCash)return false
  change(inv,'bag',item,-1)
  inv.cash=next
  return true
}
