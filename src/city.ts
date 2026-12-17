import {landmark} from './game/breakables'
import {clearStadiumLot} from './city/utah/parking'
import creekStreet from './city/blocks/city-creek-street.json'
import {trailhead} from './city/olympus'
import {arenaStreet} from './city/blocks/arena-street'
import square from './city/blocks/washington-street.json'
import exchangeStreet from './city/blocks/exchange-street.json'
import centreStreet from './city/blocks/city-centre-street.json'
import gallivanStreet from './city/blocks/gallivan-street.json'
import edisonStreet from './city/blocks/edison-street.json'
import regentStreet from './city/blocks/regent-street.json'
import bennettStreet from './city/blocks/bennett-street.json'
import {shopfronts,type Front} from './city/storefronts'
import {createEagleGate} from './city/eagle'
import {sugarMonument} from './city/monument'
import {central,dataPath,district} from './regions'
import * as T from 'three'
import { createTerrain, type Ortho } from './city/terrain'
import { createBuildings } from './city/buildings'
import { streetLamps, templeWalk } from './city/details'
import { mallLayer, type Store } from './city/creek'
import { createTrees } from './city/trees'
import { createUtah } from './city/utah'

type MapData = {
  timestamp:string
  buildings:number[][]
  roads:number[][]
  roadNames:string[]
  roadRadii:number[]
  trees:number[]
  streetTrees:number[]
  lamps:number[]
  wallColors:Record<number,string>
  partBases:Record<number,number>
  shops:Store[]
}

async function read(path:string) {
  const response = await fetch(dataPath+path)
  if(!response.ok) throw Error('Unable to load map '+path+' ('+response.status+')')
  return response
}

export async function createCity(photo:Promise<Ortho>) {
  const [map,dem,streets,ranges,valley,shadows,fronts,ortho] = await Promise.all([
    read('slc.json').then(r=>r.json() as Promise<MapData>),
    read('terrain.bin').then(r=>r.arrayBuffer()),
    new T.TextureLoader().loadAsync(dataPath+'streets.png'),
    new T.TextureLoader().loadAsync(import.meta.env.BASE_URL+'geo/ranges.webp'),
    new T.TextureLoader().loadAsync(import.meta.env.BASE_URL+'geo/valley.jpg'),
    new T.TextureLoader().loadAsync(dataPath+'shadows.webp'),
    read('fronts.json').then(r=>r.json() as Promise<Front[]>),
    photo,
  ])
  // Distant textures need fewer texels on small displays. Keep the street
  // field at full resolution because it encodes sub-metre signed distances.
  if (window.innerWidth < 760) {
    const backgrounds:T.Texture[] = [ranges,valley,shadows]
    for(const texture of backgrounds) {
      const source=texture.image as HTMLImageElement
      const small=document.createElement('canvas')
      small.width=source.width/2
      small.height=source.height/2
      small.getContext('2d')!.drawImage(source,0,0,small.width,small.height)
      texture.image=small
    }
  }
  valley.colorSpace=T.SRGBColorSpace
  streets.anisotropy=4
  ranges.colorSpace=T.SRGBColorSpace
  if(central){
    map.trees.push(...centreStreet.extraTrees,...exchangeStreet.extraTrees,...square.extraTrees)
    clearStadiumLot(map.streetTrees,map.lamps,map.buildings)
  }
  const {land,heightAt,setAerial}=createTerrain(dem,map,streets,ranges,valley,shadows,ortho)
  const {group:buildings,obstacles,dusk,temple,countySteps,exchangeSteps} = createBuildings(map.buildings,heightAt,map.wallColors,map.partBases)
  if(central){
    const first=obstacles.length
    const arena=arenaStreet(heightAt,obstacles,dusk)
    for(const b of obstacles.slice(first))b.target={kind:'building'}
    buildings.add(arena)
  }
  buildings.add(shopfronts(fronts.filter(([name,x,z])=>
    !(central&&(x>6&&x<236||x> -235&&x< -8)&&z>1630&&z<1853)&&
    !(central&&x> -237&&x< -8&&z>1145&&z<1372)&&
    !(central&&(x>7&&x<236||x> -235&&x< -9)&&z>1384&&z<1613)&&
    name!=='Fisher Brewing Company'&&(name!=='STK Steakhouse'||x> -900)&&!((name==='Bar-X'||name==='Beer Bar')&&x>155&&x<180&&Math.abs(z-1360)<2)),heightAt,obstacles))
  if(central){
    // Use mapped lamps on Main, South Temple and 100 South. State has no
    // mapped posts along this block, so keep the procedural lights there.
    for(let i=map.lamps.length-4;i>=0;i-=4){
      const x=map.lamps[i],z=map.lamps[i+1]
      if(x>55&&x<2400&&z>18750&&z<21055&&(z<18900||z>20870)||
          x> -2350&&x< -80&&z>16300&&z<18530&&(z<16450||z>18400||x> -210)||
          x>60&&x<2360&&z>16300&&z<18530||
          x> -2330&&x< -90&&z>13800&&z<16140&&(x> -225||z<14020||z>16020||z>15210&&z<15410)||
          x>60&&x<2320&&z>13810&&z<16140&&(x<180||z<14010||z>16010)||
          x> -2360&&x< -195&&z>9040&&z<11310||
          x> -2360&&x< -2230&&z>11450&&z<13780||
          x>50&&x<2350&&z>13500&&z<13780||x> -2360&&x< -80&&z>13610&&z<13780)map.lamps.splice(i,4)
    }
    map.lamps.push(...bennettStreet.lamps,...regentStreet.lamps,...edisonStreet.lamps,...gallivanStreet.lamps,...centreStreet.lamps,...exchangeStreet.lamps,...square.lamps)
    for(let i=0;i<creekStreet.lamps.length;i+=4){
      const [x,z,dx,dz]=creekStreet.lamps.slice(i,i+4)
      map.lamps.push(x,z+(x===-254?5:0),dx,dz)
    }
  }
  // Clear the inferred roadside planting across the Delta Center forecourt,
  // including its trunk collider. Mapped trees remain in place.
  for(let i=map.streetTrees.length-2;i>=0;i-=2) {
    const x=map.streetTrees[i],z=map.streetTrees[i+1]
    // The surveyed downtown blocks have explicit OSM planting.
    if(central&&x>55&&x<2404&&z>18750&&z<21055){map.streetTrees.splice(i,2);continue}
    if(central&&(x>60&&x<2360||x> -2350&&x< -80)&&z>16300&&z<18530){map.streetTrees.splice(i,2);continue}
    if(central&&(x>60&&x<2360||x> -2350&&x< -80)&&z>13810&&z<16140){map.streetTrees.splice(i,2);continue}
    if(central&&(x>50&&x<2360||x> -2370&&x< -80)&&z>11460&&z<13780){map.streetTrees.splice(i,2);continue}
    if(central&&z>9010&&z<11310&&((x>60&&x<2370)||(x> -2360&&x< -90))){map.streetTrees.splice(i,2);continue}
    // Keep the inferred trees off the TRAX tracks and the depot forecourt.
    if(x> -12160 && x< -11860 && z>8000 && z<11410){map.streetTrees.splice(i,2);continue}
    if(x===110&&z===8749 || x>-10130 && x< -9820 && z>9070 && z<9440) map.streetTrees.splice(i,2)
  }
  if(district.key==='holladay')buildings.add(landmark(obstacles,()=>trailhead(heightAt,obstacles,dusk)))
  if(district.key==='sugar'){
    for(const [items,step] of [[map.streetTrees,2],[map.lamps,4]] as const){
      for(let i=items.length-step;i>=0;i-=step){
        if(Math.hypot(items[i]/10-2367.34,items[i+1]/10-5791.5)<7)items.splice(i,step)
      }
    }
    buildings.add(landmark(obstacles,()=>sugarMonument(heightAt,obstacles,dusk)))
  }
  const trees = createTrees(map.trees.concat(map.streetTrees),heightAt)
  const group = new T.Group()
  group.name='Salt Lake City'
  const mall=central?mallLayer(heightAt,map.shops):{walkHeightAt:heightAt,group:new T.Group(),signs:[]}
  if(central)buildings.add(landmark(obstacles,()=>createEagleGate(heightAt,obstacles)),mall.group,createUtah(heightAt,obstacles))
  const stairs=central?templeWalk(heightAt,mall.walkHeightAt):mall.walkHeightAt
  const walkHeightAt=(x:number,z:number,y:number)=>countySteps?.(x,z)??exchangeSteps?.(x,z)??(temple?.removed?mall.walkHeightAt(x,z,y):stairs(x,z,y))
  const furniture={lamps:map.lamps,trees:map.trees,streetTrees:map.streetTrees}
  const lamps=streetLamps(map.lamps,heightAt)
  group.add(land,buildings,trees,lamps.group)
  const roads = map.roads.map(coords=>{
    const line:number[][]=[]
    for(let i=0;i<coords.length;i+=2) line.push([coords[i]/10,coords[i+1]/10])
    return line
  })
  function night(active:boolean){
    dusk.value=active?1:0
    lamps.setNight(active)
  }
  return {group,land,buildings,trees,lamps:lamps.group,night,furniture,setAerial,heightAt,obstacles,
    walkHeightAt, storefronts:mall.signs, roads, roadNames:map.roadNames, roadRadii:map.roadRadii}
}
