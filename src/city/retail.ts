import type {Product} from '../game/inventory'

export type Door={name:string,x:number,z:number,y:number,level:number,retail:boolean}
export function nearestDoor(doors:Door[],p:{x:number,y:number,z:number}){
  let best=2.85**2,nearest:Door|undefined
  for(const door of doors){
    if(Math.abs(door.y-p.y)>1.45)continue
    const distance=(door.x-p.x)**2+(door.z-p.z)**2
    if(distance>=best)continue
    nearest=door
    best=distance
  }
  return nearest
}

const shelves: [RegExp,number,Product[]][]=[
  [/Rocket Fizz/,0xc63429,['soda','candy']],
  [/claire/i,0x9451ac,['clips','hoops','chain']],
  [/Morgan|Swarovski|Pandora|Tiffany|Alex and Ani|Mineral/,0x1f4849,['chain','hoops']],
  [/Vans|Journeys|Foot Locker/,0x2b333a,['trainers','socks','hoodie']],
  [/Freebird|Tecovas/,0x794431,['boots','socks']],
  [/Cotton On Body/,0xb36763,['tee','socks','pouch']],
  [/Apple Store|T-Mobile/,0x475b76,['earbuds','charger']],
  [/Luxor|Sephora|Lush|Walgreens|Spa/,0x574435,['scent','cream','candle']],
  [/Sunglass|LensCrafters|Coach|Tumi|Louis Vuitton/,0x825734,['shades','pouch']],
  [/Red Balloon|Toys R Us|Copper Pearl/,0xbc5c31,['bear','puzzle']],
  [/west elm|DWR|Restoration/,0x41594f,['mug','candle']],
  [/Macy|Nordstrom/,0x8e282e,['hoodie','scent','trainers','hoops']],
]
export function stock(name:string):{accent:number,goods:Product[]}{
  for(const [pattern,accent,goods] of shelves)if(pattern.test(name))return {accent,goods}
  return {accent:0x354b60,goods:['tee','hoodie','socks']}
}
