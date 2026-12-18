import washingtonTrees from './blocks/washington-trees.json'
import exchangeTrees from './blocks/exchange-trees.json'
import centreTrees from './blocks/city-centre-trees.json'
import gallivanTrees from './blocks/gallivan-trees.json'
import edisonTrees from './blocks/edison-trees.json'
import regentTrees from './blocks/regent-trees.json'
import bennettTrees from './blocks/bennett-trees.json'
import eastTrees from './blocks/city-creek-trees.json'
import canopy from './blocks/canopy.json'
import * as T from 'three'
import type { GroundHeight } from './terrain'

// Generate the foliage once. A layered silhouette gives the background canopy
// fine detail without individual leaf meshes on every street.
export function treeTexture(random:()=>number) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 384
  const ctx = canvas.getContext('2d')!
  ctx.lineCap = 'round'
  const heads:number[][] = []
  function limb(x:number,y:number,r:number,angle:number,depth:number) {
    const x2=x+Math.sin(angle)*r, y2=y-Math.cos(angle)*r
    ctx.strokeStyle = depth>2 ? '#594335' : '#453732'
    ctx.lineWidth = Math.max(1,depth*2.4)
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke()
    if(depth===0) {
      heads.push([x2,y2,17+random()*21])
    } else {
      for(let i=-1;i<=1;i++) {
        limb(x2,y2,r*(.59+random()*.2),angle*.72+i*.67+random()*.47-.235,depth-1)
      }
    }
  }
  limb(192,383,115,0,4)
  heads.sort((a,b)=>b[1]-a[1])
  for (const [x,y,r] of heads) {
    const value = .89-y/540+random()*.19
    for(let i=0;i<140;i++) {
      const t=random()*Math.PI*2, d = r * Math.sqrt(random())
      const c = Math.floor(255*T.MathUtils.clamp(value + random()*.26 - .12 - Math.sin(t)*.24,.15,1))
      ctx.fillStyle='rgb('+Math.floor(c*.87)+','+c+','+Math.floor(c*.56)+')'
      ctx.beginPath()
      ctx.ellipse(x+d*Math.cos(t),y+.76*d*Math.sin(t),1+random()*5,1+random()*3,t,0,2*Math.PI)
      ctx.fill()
    }
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}

export function createTrees(trees:number[],heightAt:GroundHeight) {
  let seed = 129391
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const map=treeTexture(random)
  const group = new T.Group()
  group.name = 'Street trees'
  const material = new T.MeshLambertMaterial({map, alphaTest:.39, side:T.DoubleSide})
  material.emissive.setRGB(.012,.016,.005)
  const geometry = new T.PlaneGeometry(1,1).translate(0,.5,0)
  const tiles = new Map<number,number[]>()
  for(let i=0;i<trees.length;i+=2) {
    const x=trees[i]/10, z=trees[i+1]/10
    if(x>-172 && x<157 && z>-170 && z<165) continue
    const k = Math.floor(x/1000)+20*Math.floor(z/1000)
    if(!tiles.has(k)) tiles.set(k,[])
    tiles.get(k)!.push(x,z)
  }
  const measured:Record<string,number>={...canopy,...eastTrees,...bennettTrees,...regentTrees,...edisonTrees,...gallivanTrees,...centreTrees,...exchangeTrees,...washingtonTrees}
  const tmp = new T.Object3D()
  const color = new T.Color()
  for (const tile of tiles.values()) {
    const instances = new T.InstancedMesh(geometry,material,tile.length*1.5)
    for (let i=0;i<tile.length;i+=2) {
      const x=tile[i], z=tile[i+1]
      tmp.position.set(x,heightAt(x,z)-.17,z)
      const boulevard=x> -250 && x< -237 && z>910 && z<1120
      const plaza=x> -1100 && x< -980 && z>908 && z<1000
      const estimate = boulevard ? 3.4+random()*1.5 : plaza ? 3.65+random()*2.32 : 6.5+random()*7.4
      // Preserve the random sequence for adjacent districts. Tree positions
      // come from OSM. Heights are first-return estimates above local grade.
      const surveyed=(x>5&&x<240&&z>1875&&z<2106)||x<240&&((x> -236&&z>895&&z<1134)||((x>0||x> -237&&x< -8)&&z>1146&&z<1377)||((x>6||x> -236&&x< -8)&&z>1381&&z<1615))
      const key=Math.round(x*10)+','+Math.round(z*10)
      const h=measured[key]??(surveyed?estimate*.68:estimate)
      tmp.scale.set(h*(.71+.37*random()),h,1)
      color.setHSL(.172+random()*.095, .27+random()*.21, .268+random()*.17)
      const azimuth = random()*Math.PI
      for(let j=0;j<3;j++) {
        tmp.rotation.set(.14,azimuth+j*Math.PI/3,0,'YXZ')
        tmp.updateMatrix()
        instances.setMatrixAt(i*1.5+j,tmp.matrix)
        instances.setColorAt(i*1.5+j,color)
      }
    }
    instances.castShadow = true
    instances.receiveShadow = true
    group.add(instances)
  }
  return group
}
