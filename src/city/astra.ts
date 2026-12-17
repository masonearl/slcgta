import * as T from 'three'
import {Parts,material} from '../game/geometry'
import type {GroundHeight} from './terrain'

export const ASTRA_HEIGHT=450*.3048

// OSM 995054717 and its three building parts. The narrow north/south
// residential slab meets a shorter western wing over a full-block podium.
export function astraTower(ground:GroundHeight){
  const kit=new Parts()
  const ink=material(0x252b31,.47,.42),alum=material(0x919ba4,.41,.59)
  const fins=material(0xe1ddce,.6,.14),limestone=material(0xbdb7a7)
  const blue=material(0x3a6074,.22,.35),steel=material(0x58778b,.29,.37)
  const charcoal=material(0x313e4c,.22,.66),lobby=material(0x1f3741,.17,.38)
  const soffit=material(0xb27743,.57),light=material(0xfff0b9)
  light.emissive.setHex(0xffce77)
  const base=ground(-30,1367)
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
  slab(-32.45,1331.6,19.5,51.95,109,127.6,6,blue)
  // The State Street elevation has a limestone grid with three-storey
  // openings, a glass return at the south corner, and an open sky terrace.
  for(let j=0;j<=14;j++){
    const z=1306.1+j*3.16
    kit.box(fins,.88,99.9,j===0||j===14?.94:.62,-22.47,78.15,z)
  }
  for(let j=0;j<=10;j++)
    kit.box(fins,.91,.8,44.9,-22.45,28.55+j*9.9,1328.25)
  for(let j=0;j<=9;j++){
    const x=-42.4+j*2.15
    kit.box(fins,.61,99.9,.73,x,78.15,1305.5)
  }
  for(let j=0;j<=10;j++)
    kit.box(fins,19.9,.82,.76,-32.72,28.5+j*9.9,1305.5)
  // Recessed west elevation above the pool deck.
  for(let j=0;j<=9;j++)
    kit.box(fins,.9,57.3,.7,-42.52,99,1306.2+j*3.5)
  for(let j=0;j<=6;j++)
    kit.box(fins,.94,.77,32.2,-42.51,70.5+j*9.48,1321.95)
  for(let j=0;j<15;j++){
    const y=71+j*3.25
    kit.box(fins,7.4,.23,1.74,-38.8,y,1360.25)
    kit.box(steel,7.4,.98,.13,-38.8,y+.61,1361.03)
  }
  // White portal frame and backlit soffit around the recessed roof deck.
  const ceiling=ASTRA_HEIGHT-2.1
  kit.box(fins,20.68,2.1,52.9,-32.47,ASTRA_HEIGHT-1.05,1331.65)
  kit.box(soffit,20.35,.12,52.55,-32.47,ceiling-.06,1331.65)
  kit.box(fins,20.68,8.1,9.6,-32.47,131.53,1310)
  kit.box(steel,10.8,7.5,22.2,-33.1,131.25,1326.1)
  kit.box(fins,20.75,.94,52.98,-32.47,127.79,1331.65)
  for(const x of [-42.38,-22.54]){
    for(let j=0;j<=7;j++)kit.box(fins,.88,7.42,.64,x,131.37,1315.58+j*5.56)
    kit.box(steel,.12,1.17,42.7,x,128.83,1336.82)
    kit.box(light,.24,.22,41.2,x+(x<-30?.8:-.8),134.83,1336.9)
  }
  kit.box(steel,19.82,1.17,.13,-32.47,128.83,1357.94)
  for(let j=0;j<10;j++)kit.box(alum,4.87,.12,.17,-40,124+j*.33,1357.75)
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
