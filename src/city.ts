import * as T from 'three'
import { createTerrain, type Ortho } from './city/terrain'
import { createBuildings } from './city/buildings'
import { streetLamps, templeSpires } from './city/details'
import { mallLayer, type Store } from './city/creek'
import { createTrees } from './city/trees'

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
  const response = await fetch(import.meta.env.BASE_URL+'geo/'+path)
  if(!response.ok) throw Error('Unable to load map '+path+' ('+response.status+')')
  return response
}

export async function createCity(ortho?:Ortho) {
  const [map,dem,streets,ranges,valley,shadows] = await Promise.all([
    read('slc.json').then(r=>r.json() as Promise<MapData>),
    read('terrain.bin').then(r=>r.arrayBuffer()),
    new T.TextureLoader().loadAsync(import.meta.env.BASE_URL+'geo/streets.png'),
    new T.TextureLoader().loadAsync(import.meta.env.BASE_URL+'geo/ranges.webp'),
    new T.TextureLoader().loadAsync(import.meta.env.BASE_URL+'geo/valley.jpg'),
    new T.TextureLoader().loadAsync(import.meta.env.BASE_URL+'geo/shadows.webp'),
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
  const {land,heightAt,setAerial}=createTerrain(dem,streets,ranges,valley,shadows,ortho)
  const {group:buildings,obstacles,dusk} = createBuildings(map.buildings,heightAt,map.wallColors,map.partBases)
  // Clear the inferred roadside planting across the Delta Center forecourt,
  // including its trunk collider. Mapped trees remain in place.
  for(let i=map.streetTrees.length-2;i>=0;i-=2) {
    const x=map.streetTrees[i],z=map.streetTrees[i+1]
    if(x>-10130 && x< -9820 && z>9070 && z<9440) map.streetTrees.splice(i,2)
  }
  const trees = createTrees(map.trees.concat(map.streetTrees),heightAt)
  const group = new T.Group()
  group.name='Salt Lake City'
  const mall=mallLayer(heightAt,map.shops)
  buildings.add(templeSpires(heightAt),mall.group)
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
    walkHeightAt:mall.walkHeightAt, storefronts:mall.signs, roads, roadNames:map.roadNames, roadRadii:map.roadRadii}
}
