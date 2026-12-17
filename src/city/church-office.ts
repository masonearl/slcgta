import * as T from 'three'
import {Parts,material} from '../game/geometry'
import type {GroundHeight} from './terrain'

export const OFFICE_HEIGHT=420*.3048

// OSM 1041554426 and 1434285907–09. Keep the 420-foot roof only
// over the projecting central core, not over both observation terraces.
export function churchOffice(ground:GroundHeight){
  const kit=new Parts()
  const stone=material(0xd5cec0), trim=material(0xe5dfd5),shadow=material(0x887f73)
  const glazing=material(0x334452,.29,.36), metal=material(0x858584,.46,.33)
  const mid=-97.25,z=713.5
  // Two projecting wings flank the recessed plaza entrance.
  kit.box(glazing,143.4,21.6,55.2,mid,6.8,713.7)
  kit.box(stone,144.2,2.4,56.2,mid,17.8,713.7)
  for(const x of [-152.7,-41.4]){
    kit.box(stone,32.8,23.95,64.9,x,6.94,718.45)
    kit.box(shadow,33,.34,65.14,x,16.67,718.45)
    kit.box(trim,33.1,1.41,65.22,x,18.29,718.45)
    // Low relief globe on the south-facing end of each wing.
    kit.add(new T.CylinderGeometry(6.55,6.55,.28,48).rotateX(Math.PI/2),trim,x,9,751)
    for(const ratio of [1,.62,.24])
      kit.add(new T.TorusGeometry(6.48,.095,5,40).scale(ratio,1,1),stone,x,9,751.19)
    for(let i=-2;i<=2;i++)kit.box(stone,2*Math.sqrt(42-i*i*5.76),.15,.13,x,9+i*2.4,751.17)
  }
  for(let i=-12;i<=12;i++)
    kit.box(stone,.98,18,1.16,mid+i*3.15,7.9,741.39)
  kit.box(trim,23,.76,7.1,mid,5.6,744)
  for(const x of [-107.5,-87])kit.box(stone,.91,7,.92,x,1.9,746.87)
  // Black recessed glazing behind full-height fluted precast piers.
  kit.box(glazing,52.35,91.3,40.48,mid,64.5,z)
  for(const s of [-1,1]){
    for(let i=0;i<=25;i++)
      kit.box(stone,.71,91.48,.69,mid+s*26.03,64.51,z-20.18+i*1.615)
    for(let i=0;i<10;i++)for(const side of [-1,1])
      kit.box(stone,.65,91.48,.75,mid+s*(11.73+i*1.57),64.51,z+side*20.31)
    for(let i=0;i<23;i++){
      const y=22.6+3.89*i
      kit.box(metal,.19,1.05,40.53,mid+s*26.18,y,z)
      kit.box(metal,52.4,1.05,.17,mid,y,z+s*20.25)
    }
    kit.box(stone,15.6,2.38,41.74,mid+s*18.91,109.86,z)
    kit.box(metal,15.4,.23,41.44,mid+s*18.91,111.17,z)
    for(const side of [-1,1])
      kit.box(metal,15.32,.99,.14,mid+s*18.91,111.74,z+side*20.82)
    kit.box(metal,.14,.99,41.64,mid+s*26.58,111.74,z)
  }
  kit.box(stone,22.3,OFFICE_HEIGHT-18.9,44,mid,(OFFICE_HEIGHT+18.9)/2,z)
  for(const s of [-1,1]){
    for(const side of [-1,1]){
      const x=mid+side*7.85
      kit.box(shadow,.24,106,.27,x-side*1.77,72,z+s*21.98)
      for(let i=0;i<27;i++)
        kit.box(glazing,3.2,1.69,.16,x,23.2+i*3.86,z+s*22.02)
    }
    for(let j=-5;j<=5;j++)
      kit.box(trim,.09,107.8,.12,mid+j,73.09,z+s*22.03)
    for(let j=0;j<24;j++)
      kit.box(shadow,.14,10.15,.26,mid+s*11.16,118.06,z-19.53+j*1.7)
  }
  kit.box(trim,22.85,.87,44.49,mid,OFFICE_HEIGHT-.435,z)
  const group=kit.build()
  group.name='Church Office Building'
  group.position.y=ground(-97,755)
  return group
}
