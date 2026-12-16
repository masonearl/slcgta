import * as T from 'three'
import {Parts,material} from '../game/geometry'
import type {GroundHeight} from './terrain'
import type {Obstacle} from '../game/collision'

const x=1870,z=2566.4
export const insideTulie=(a:number,b:number)=>a>x-5&&a<x+5.3&&b>z-16.7&&b<z-.12
// The walkable interior is an original interpretation within the surveyed shell.
export function tulie(ground:GroundHeight,obstacles:Obstacle[]){
  const wall=material(0xe4ddcd),trim=material(0x262427),wood=material(0xba8250)
  const floor=material(0x989389),shelf=material(0xe6d5bc),bread=material(0xb96a2f)
  const dough=material(0xe0a252),cocoa=material(0x502f22),cloth=material(0x786952)
  const light=material(0xfff0c5)
  light.emissive.setHex(0xffde8a)
  const p=new Parts()
  const h=ground(x,z)+.35
  const block=(a:number,b:number,c:number,d:number,vehiclesOnly=false)=>
    obstacles.push({minX:x+a,maxX:x+b,minZ:z+c,maxZ:z+d,maxY:h+5.2,vehiclesOnly})
  block(-5.2,5.5,-17,0,true)
  block(-5.2,-4.93,-17,0);block(5.1,5.5,-17,0)
  block(-5.2,5.5,-17,-16.4)
  block(-5.2,-1.09,-.18,.08);block(1.09,5.5,-.18,.08)
  block(-4.8,3.4,-11,-7.7)
  block(-5,-3.2,-7.5,-1)
  for(const s of [-1,1]){
    p.box(wall,.26,5.8,17,s<0?-5.08:5.26,2,-8.5)
    p.box(trim,.14,3.32,.15,1.08*s,1.58,0)
    p.box(wall,3.97,.65,.28,s*3.11,.24,-.02)
    for(let i=1;i<=3;i++)p.box(trim,.078,3.14,.14,s*(1.08+i*1.31),1.73,0)
    p.box(trim,4.08,.13,.21,s*3.07,.59,0)
    p.box(trim,4.08,.083,.17,s*3.07,2.84,0)
    p.box(trim,.53,4.75,.47,5.03*s,2.1,.02)
  }
  p.box(floor,10.5,.16,16.9,.1,-.08,-8.47)
  p.box(wall,10.56,5.6,.24,.1,2,-16.74)
  p.box(wall,10.65,.32,17.18,.1,4.52,-8.4)
  p.box(trim,10.8,.21,17.5,.08,4.78,-8.27)
  p.box(wall,10.5,1.42,.39,.08,3.86,-.07)
  p.box(trim,10.7,.12,1.4,.1,3.18,.52)
  for(let i=0;i<16;i++)p.box(wood,.29,.06,1.12,-4.9+i*.66,3.1,.54)
  // Entrance apron descends continuously to the sidewalk.
  const apron=new T.PlaneGeometry(10.4,12,8,12).rotateX(-Math.PI/2).translate(.1,0,6)
  const attr=apron.attributes.position
  for(let i=0;i<attr.count;i++){
    const a=attr.getX(i),b=attr.getZ(i)
    attr.setY(i,(ground(x+a,z+b)-h+.026)*Math.min(1,b/6))
  }
  apron.computeVertexNormals()
  p.add(apron,floor)
  p.box(wood,8.2,1,1.35,-.7,.5,-8.43)
  p.box(shelf,8.25,.08,1.45,-.7,1.04,-8.43)
  for(const y of [1.09,1.47,1.82]){
    p.box(trim,6.65,.045,.75,-1.38,y,-8.3)
    for(let i=0;i<12&&y<1.8;i++){
      const a=-4.36+i*.54
      p.box(shelf,.5,.022,.55,a,y+.035,-8.28)
      for(const b of [-8.38,-8.16])p.oval([bread,dough,cocoa][i%3],.15,.067,.092,a,y+.107,b)
    }
  }
  for(const a of [-4.66,-2.46,-.26,1.94])p.box(trim,.032,.75,.032,a,1.45,-7.93)
  for(let i=0;i<4;i++){
    const b=-1.75-i*1.63
    p.box(wood,1.15,.08,.87,-4.29,.78,b)
    p.box(trim,.1,.82,.1,-4.29,.39,b)
    p.box(cloth,.54,.53,.57,-3.52,.26,b)
    p.box(wood,1.4,.08,.98,3.64,2.45,b-8)
    for(let j=0;j<4;j++)p.oval(dough,.13,.119,.31,3.15+j*.31,2.59,b-8)
  }
  for(const a of [-3,-1,1,3]){
    p.box(trim,.02,1.49,.02,a,3.67,-7.21)
    p.oval(light,.18,.19,.18,a,2.92,-7.21)
  }
  const group=p.build()
  group.name='Tulie Bakery · 700 South'
  group.position.set(x,h,z)
  const glass=new T.MeshPhysicalMaterial({color:0xabc9ce,transparent:true,opacity:.28,depthWrite:false,roughness:.13,metalness:.52})
  for(const side of [-1,1]){
    const window=new T.Mesh(new T.PlaneGeometry(3.89,2.55),glass)
    window.position.set(side*3.06,1.86,0)
    group.add(window)
  }
  const sign=(w:number,height:number,y:number,b:number,rows:string[])=>{
    const c=document.createElement('canvas');c.width=1024;c.height=Math.round(height/w*1024)
    const ctx=c.getContext('2d')!
    ctx.fillStyle=rows.length===1?'#e4ddcd':'#242429';ctx.fillRect(0,0,c.width,c.height)
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=rows.length===1?'bold 118px Georgia':'500 48px sans-serif'
    ctx.fillStyle=rows.length===1?'#211f22':'#fff0de'
    rows.forEach((r,i)=>ctx.fillText(r,512,(i+.5)*c.height/rows.length))
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace
    const m=new T.Mesh(new T.PlaneGeometry(w,height),new T.MeshBasicMaterial({map:tex,toneMapped:false}))
    m.position.set(0,y,b);group.add(m)
  }
  sign(6,1.13,3.89,.14,['tulie bakery'])
  sign(5.1,1.8,2.62,-12,['T U L I E    B A K E R Y','PASTRIES    /    ESPRESSO','TARTS    /    SANDWICHES','Ask about seasonal specials'])
  return group
}
export function shopFloor(a:number,b:number,y:number,ground:GroundHeight){
  if(a<x-5.2||a>x+5.3||b<z-17||b>z+6)return y
  return T.MathUtils.lerp(ground(x,z)+.35,y+.026,Math.max(0,b-z)/6)
}
