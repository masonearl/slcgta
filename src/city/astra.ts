import * as T from 'three'
import {Parts,material} from '../game/geometry'
import type {GroundHeight} from './terrain'

// OSM 995054717 and its three building parts. The narrow north/south
// residential slab meets a shorter western wing over a full-block podium.
export function astraTower(ground:GroundHeight){
  const kit=new Parts()
  const ink=material(0x252b31,.47,.42),alum=material(0x919ba4,.41,.59)
  const fins=material(0xe1ddce,.6,.14),limestone=material(0xbdb7a7)
  const blue=material(0x294453,.195,.58),steel=material(0x516879,.25,.56)
  const charcoal=material(0x313e4c,.22,.66),lobby=material(0x1f3741,.17,.38)
  const soffit=material(0xb27743,.57),light=material(0xfff0b9)
  light.emissive.setHex(0xffce77)
  const base=ground(-27,1359)
  // Ground-floor curtain wall, recessed doors and stone piers.
  kit.box(lobby,48.7,9.5,54,-47.55,1.4,1333)
  for(let j=0;j<17;j++)for(const side of [-1,1]){
    kit.box(ink,.26,7,.21,-71.6+j*3,2.6,1333+27*side)
    kit.box(ink,.21,7,.26,-47.55+24.34*side,2.6,1306+j*3.36)
  }
  for(let j=0;j<7;j++){
    kit.box(limestone,.83,7,.86,-71.6+j*8,2.6,1360)
    kit.box(limestone,.86,7,.83,-23.1,2.6,1306+j*9)
  }
  // Limestone parking screen with recessed square apertures on two axes.
  kit.box(ink,49.4,22.2,54.6,-47.55,17,1333)
  for(let i=0;i<8;i++) {
    kit.box(fins,50,.89,55.28,-47.55,6.14+i*3.09,1333)
  }
  for(const s of [-1,1]){
    for(let i=0;i<=16;i++)kit.box(fins,.9,21.5,.48,-72.1+i*3.065,16.98,1333+s*27.4)
    for(let i=0;i<=18;i++)kit.box(fins,.48,21.5,.93,-47.55+s*24.765,16.98,1305.85+i*3.014)
  }
  // Stagger glass planes, continuous vertical caps and dark spandrel bands.
  function slab(x:number,z:number,w:number,d:number,bottom:number,top:number,floors:number,glass:T.Material) {
    const h=top-bottom,y=(top+bottom)/2
    kit.box(glass,w,h,d,x,y,z)
    for(let i=0;i<=floors;i++) {
      const row=bottom+i*h/floors
      kit.box(i===floors?alum:charcoal,w+.22,.52,d+.22,x,row,z)
      kit.box(ink,w+.27,.075,d+.27,x,row-.295,z)
    }
    for(const side of [-1,1]){
      const nx=Math.round(w/1.64),nz=Math.round(d/1.64)
      for(let i=0;i<=nx;i++)kit.box(i%4?ink:alum,i%4?.095:.19,h,.33,x-w/2+w*i/nx,y,z+side*d/2)
      for(let i=0;i<=nz;i++)kit.box(i%4?ink:alum,.33,h,i%4?.095:.19,x+side*w/2,y,z-d/2+d*i/nz)
    }
  }
  slab(-57.6,1349.4,29.6,22.4,28.35,70,13,steel)
  slab(-32.65,1333,19.8,55.1,28.4,70,13,blue)
  slab(-32.65,1332.7,19.95,54.1,70,109,12,steel)
  slab(-32.45,1331.6,19.5,51.95,109,132.7,7,blue)
  for(const z of [1306.2,1324.7,1343,1359.9]){
    kit.box(fins,.45,80.3,.48,-22.62,68.7,z)
    if(z<1359)kit.box(alum,.42,23.4,.35,-22.59,120.9,z)
  }
  for(let j=0;j<15;j++){
    const y=71+j*3.25
    kit.box(fins,7.4,.23,1.74,-38.8,y,1360.25)
    kit.box(steel,7.4,.98,.13,-38.8,y+.61,1361.03)
  }
  kit.box(ink,16.2,4.8,38.3,-32.7,135,1329.6)
  kit.box(alum,16.6,.29,38.75,-32.7,137.38,1329.6)
  for(let i=0;i<10;i++)kit.box(steel,16.46,.082,38.52,-32.7,133.1+i*.4,1329.6)
  // Roof gardens and pool above the west wing.
  kit.box(limestone,29.9,.31,22.6,-57.6,70.2,1349.4)
  kit.box(material(0x438394,.18,.42),15.2,.16,6.8,-57.6,70.44,1349.4)
  for(const x of [-68,-62,-56,-50])kit.box(soffit,1.16,.33,3,x,70.55,1357.5)
  kit.box(ink,19,.76,5.58,-43,4.75,1362.6)
  kit.box(soffit,18.86,.12,5.31,-43,4.32,1362.6)
  for(let i=0;i<12;i++)kit.box(light,.07,.07,4.94,-51.25+1.5*i,4.24,1362.6)
  const group=kit.build()
  const c=document.createElement('canvas')
  c.width=1024;c.height=96
  const ctx=c.getContext('2d')!
  ctx.fillStyle='#23262a';ctx.fillRect(0,0,c.width,c.height)
  ctx.fillStyle='#fff4cc';ctx.textAlign='center';ctx.font='500 68px sans-serif'
  ctx.fillText('A S T R A   T O W E R',512,73)
  const sign=new T.CanvasTexture(c)
  sign.colorSpace=T.SRGBColorSpace
  const letters=new T.Mesh(new T.PlaneGeometry(9.9,.92),new T.MeshBasicMaterial({map:sign,toneMapped:false}))
  letters.position.set(-43,4.91,1365.41)
  group.add(letters)
  group.name='Astra Tower · 89 E 200 S'
  group.position.y=base
  return group
}
