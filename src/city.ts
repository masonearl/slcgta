import * as T from 'three'
import { createTerrain, type Ortho } from './city/terrain'
import { createBuildings } from './city/buildings'
import { streetLamps, templeSpires } from './city/details'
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
    for(const texture of [ranges,valley,shadows]) {
      const source=texture.image as HTMLImageElement
      const small=document.createElement('canvas')
      small.width=source.width/2
      small.height=source.height/2
      small.getContext('2d')!.drawImage(source,0,0,small.width,small.height)
      ;(texture as T.Texture).image=small
    }
  }
  valley.colorSpace=T.SRGBColorSpace
  streets.anisotropy=4
  ranges.colorSpace=T.SRGBColorSpace
  const {land,heightAt,setAerial}=createTerrain(dem,streets,ranges,valley,shadows,ortho)
  const {group:buildings,obstacles} = createBuildings(map.buildings,heightAt)
  const trees = createTrees(map.trees.concat(map.streetTrees),heightAt)
  const group = new T.Group()
  group.name='Salt Lake City'
  buildings.add(templeSpires(heightAt))
  const lamps=streetLamps(map.lamps,heightAt)
  group.add(land,buildings,trees,lamps)
  const roads = map.roads.map(coords=>{
    const line:number[][]=[]
    for(let i=0;i<coords.length;i+=2) line.push([coords[i]/10,coords[i+1]/10])
    return line
  })
  return {group, land, buildings, trees, lamps, setAerial, heightAt, obstacles, roads, roadNames:map.roadNames, roadRadii:map.roadRadii}
}
