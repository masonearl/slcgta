import {bars} from './bennett-bars'
import * as T from 'three'
import {Parts,material} from '../../game/geometry'
import type {GroundHeight} from '../terrain'
import heights from '../../../docs/blocks/bennett-heights.json'
import street from './bennett-street.json'
import inventory from './bennett.json'
import {Panels} from './panels'

type Role=keyof typeof heights
type Part={role:Role,pts:T.Vector2[],roofY:number}
type Wall=ReturnType<Panels['wall']>
const models=new Map(inventory.buildings.flatMap(b=>b.parts.map(([key,role])=>[key,role as Role] as const)))
const white=0xe4e2dc,silver=0xbfc5c6,black=0x26292b,blue=0x224861,teal=0x247572
const rust=0x914f32,sand=0xd6bd93,stone=0xb4ab99,wood=0x9c724d,red=0xab3134
const zinc=0x5c6369,gray=0x8a8c8a,brick=0xa16d50,plaster=0xd9cdb7

// Upper openings, transom lights and contrasting courses on the 1909
// Stratford. The ground-floor tenants use the shared shopfronts layer.
function stratford(f:Wall,h:number) {
  const {length:w,panel,band}=f
  const n=Math.max(1,Math.round(w/3.19)),pitch=w/n
  panel(0,w,0,h,.018,0xbb9770,3)
  band(-.11,w+.11,h-.7,h-.1,.49,0x803a30)
  band(-.24,w+.24,h-.12,h+.21,.71,0x712d23)
  for(let i=0;i<n;i++){
    const x=i*pitch,r=pitch*.286
    const c=x+pitch/2
    band(x-.147,x+.147,.2,h-.65,.33,stone)
    band(x-.236,x+.236,h-1,h-.67,.47,plaster)
    for(let j=0;j<4;j++)band(x+j*pitch/4,x+j*pitch/4+.19,h-.52,h-.21,.61,0x9d493b)
    for(const y of [5.1,9.26]){
      panel(c-r,c+r,y,y+2.61,.085,blue,1)
      for(const u of [c-r,c,c+r])panel(u-.048,u+.048,y,y+2.6,.146,black)
      panel(c-r,c+r,y+1.76,y+1.86,.16,black)
      band(c-r-.19,c+r+.19,y-.31,y-.01,.36,0x8f4536)
      band(c-r-.05,c+r+.05,y+2.61,y+2.77,.25,plaster)
    }
    panel(c-r,c+r,-.25,3.92,.037,black,1)
  }
  band(0,w,4.37,4.59,.41,0x813a32)
  band(0,w,4.22,4.38,.35,plaster)
}

export function bennettBlock(ground:GroundHeight){
  const walls=new Panels('bold 52px Arial')
  const details=new Parts(),light=material(silver),grille=material(zinc),concrete=material(stone)
  const parts:Part[]=[]
  function model(pts:T.Vector2[],minX:number,minZ:number,maxX:number,maxZ:number,_base:number,_top:number){
    if(minX<18||minZ<1158||maxX>221||maxZ>1362)return false
    const key=[minX,minZ,maxX,maxZ].map(n=>Math.round(n*10)).join(',')
    const role=models.get(key)
    if(!role)return false
    const {curb,samples}=heights[role]
    const base=ground(curb[0],curb[1])
    const roofY=base+samples[0].rise
    let maxY=roofY
    function raised(x:number,z:number,w:number,d:number,i=1,mat=grille){
      const y=base+samples[i].rise
      if(y<=roofY)return
      details.box(mat,w,y-roofY,d,x,(y+roofY)/2,z)
      details.box(light,w+.19,.12,d+.19,x,y,z)
      maxY=Math.max(y+.06,maxY)
    }
    // Each mass references a measured roof patch. The smaller decks
    // remain separate from the centre of the slab on Liberty Sky.
    switch(role){
      case 'bennett':
        raised(71.2,1186.5,16.7,24,1,light)
        raised(128,1193,10,16,2)
        break
      case 'tower':
        raised(169,1188.7,21,20.1,1,light)
        raised(198,1171,16,16.1,2)
        break
      case 'sky':
        raised(40.7,1289.8,8.8,23.9,1,concrete)
        raised(54.7,1290,19.12,21,2,light)
        raised(66.4,1289.7,4.18,22.5,3,grille)
        break
      case 'northGarage':raised(156.7,1243.7,5.15,8.8,1,concrete);break
      case 'southGarage':
        raised(93.2,1356.36,5.36,6.98,1,concrete)
        raised(139.33,1356.34,4.47,6.94,2,concrete)
        break
      case 'crest':raised(207.7,1285,11.3,8.7);break
      case 'maverik':raised(36,1342.4,13.83,23.6);break
    }
    // Both of the north office outlines include a low entrance projection.
    // Keep the outline at grade and cut it back for the tower above.
    let roofPts=pts
    if(role==='bennett'||role==='tower'){
      const federal=role==='bennett'
      roofPts=federal
        ? [[47.8,1166.51],[47.8,1208.3],[142.8,1208.1],[142.7,1166.3]].map(([x,z])=>new T.Vector2(x,z))
        : pts.filter(p=>p.y<1205)
      const entrance=base+samples[3].rise
      for(let i=0;i<pts.length;i++){
        const a=pts[i],b=pts[(i+1)%pts.length]
        const x=(a.x+b.x)/2,z=(a.y+b.y)/2
        if(federal?x>=47.79&&z>=1166.49:z<1205)continue
        const y=ground(x,z),h=entrance-y
        const {length:w,panel,band,sign}=walls.wall(a,b,y)
        panel(0,w,-2,h,.017,teal,1)
        const n=Math.max(1,Math.round(w/1.76))
        for(let j=0;j<=n;j++)band(j*w/n-.05,j*w/n+.05,-1,h,.119,silver)
        band(0,w,h-.48,h,.22,white)
        if(federal&&x<43&&w>18){
          band(0,w,h-.84,h-.62,1.72,silver)
          band(0,w,h-.36,h+.48,.26,0x313b41)
          sign('WALLACE F. BENNETT FEDERAL BUILDING',w*.5,h+.06,17,.88,.34,'#313b41')
          for(const k of [-1,1]){
            const c=w*.5+k*.82
            panel(c-.77,c+.77,-.32,2.93,.21,black,1)
            band(c-k*.62-.03,c-k*.62+.03,.87,1.54,.35,silver)
          }
        }
      }
      if(federal){
        details.box(light,5.91,.18,21.78,45.1,entrance-.09,1179.13)
        details.box(light,2.64,.18,15.73,46.56,entrance-.09,1197.72)
        details.box(light,6.76,.18,4.1,51.35,entrance-.09,1164.45)
      }else details.box(concrete,5.92,.14,8.96,196.86,entrance-.07,1207.34)
    }
    parts.push({pts:roofPts,role,roofY})
    return {roofY,maxY,roofPts}
  }

  function side({role,roofY}:Part,a:T.Vector2,b:T.Vector2){
    const x=(a.x+b.x)/2,z=(a.y+b.y)/2
    const y=ground(x,z),h=roofY-y
    const f=walls.wall(a,b,y)
    const {length:w,band,panel,sign}=f
    if(w<.01)return
    const nx=(a.y-b.y)/w,nz=(b.x-a.x)/w
    const west=nx<-.9,east=nx>.9,south=nz>.9
    const trim=(v:number,t:number,d:number,paint:number)=>band(-.01,w+.01,v-t,v,d,paint)
    const glazing=(lo:number,hi:number,spacing:number,color=blue,bar=zinc)=>{
      panel(0,w,lo,hi,.022,color,1)
      const n=Math.max(1,Math.round(w/spacing))
      for(let i=0;i<=n;i++)panel(i*w/n-.043,i*w/n+.043,lo,hi,.048,bar)
    }
    const door=(u:number,r:number,t:number,color:number)=>{
      band(u-r,u+r,-.65,t,.37,color)
      for(const s of [-1,1]){
        panel(u+s*r/2-r*.43,u+s*r/2+r*.43,.13,t-.09,.39,black,1)
        band(u+s*.135-.026,u+s*.135+.026,.83,1.51,.49,silver,.39)
      }
    }
    const lobby=(center:number,name:string,span:number)=>{
      door(center,1.89,3.18,black)
      band(center-span/2,center+span/2,3.54,3.8,1.96,zinc)
      sign(name,center,4.49,span,.98,.64,'#293438')
    }
    const garage=role.endsWith('Garage')
    const commercial=['la','beer','johnny','barX'].includes(role)
    const low=role==='courtN'||role==='courtS'
    const tint=role==='bennett'?silver:role==='tower'?plaster:role==='maverik'?sand:
      role==='sky'||garage?gray:role==='crest'||low?plaster:brick
    panel(0,w,-6,h,0,tint,commercial?3:2)
    if(w<.24)return
    if(role==='bennett') {
      // Seven pale sun shades and an open-looking double-height base.
      // X and V bracing sits between the first two levels of the frame.
      glazing(-1,h-.43,1.53,teal,silver)
      const first=7.24,rows=6
      for(let i=0;i<=rows;i++) {
        const v=first+(h-.24-first)*i/rows
        trim(v,.49,.24,white)
        trim(v-.46,.18,.96,silver)
        if(i<rows)panel(0,w,v+1.16,v+1.24,.087,silver)
      }
      const n=Math.max(1,Math.round(w/8.64))
      for(let i=0;i<=n;i++){
        const u=i*w/n
        band(u-.22,u+.22,-2.08,h+.07,.51,silver)
        if(i<n&&(i%4===0||i%4===3)&&w/n>6){
          const du=i%4===0?w/n:-w/n
          const c=u+w/(2*n)
          const brace=new T.BoxGeometry(.39,Math.hypot(du,6.84),.43)
          brace.rotateZ(-Math.atan2(du,6.84)).rotateY(Math.atan2(nx,nz))
          details.add(brace,light,a.x+nz*c+nx*.26,y+3.39,a.y-nx*c+nz*.26)
        }
      }
    } else if(role==='tower'){
      const corner=w<7&&nx>.4&&nz<-.4
      glazing(-1,h-1.31,1.55,0x244252,0x999387)
      for(let j=1;j<=8;j++){
        const v=6.11+(h-6.9)*(j-1)/7
        panel(0,w,v-.54,v,.075,j===1?stone:0x3f5059)
        panel(0,w,v+.16,v+.27,.095,silver)
      }
      if(!corner){
        const n=Math.max(1,Math.round(w/5.49))
        for(let i=0;i<=n;i++)band(i*w/n-.24,i*w/n+.24,-1.5,h,.34,plaster)
        for(const v of [8.9,h-3.9])trim(v,.62,.37,plaster)
        trim(h,1.24,.48,plaster)
        if(w>22){
          for(let i=0;i<=n;i++)band(i*w/n-.18,i*w/n+.18,h,h+1.71,.12,stone,-.21)
          trim(h+1.94,.42,.18,plaster)
        }
      }else {
        trim(h,.72,.68,stone)
        lobby(w/2,'102 TOWER',w*.95)
      }
    } else if(role==='maverik'){
      const corner=w<7,limit=h-3.34
      glazing(-.49,limit,1.7,0x23384f,0x353842)
      for(let i=0;i<12;i++){
        const v=4.39+(limit-4.39)*i/12
        trim(v,1.28,.17,plaster)
        trim(v-.18,.088,.21,stone)
        if(corner&&[2,3,5,6,9,10].includes(i)){
          panel(0,w,v,v+1.88,.102,black)
          for(let k=0;k<2;k++){
            const l=k===0?0:w/2
            panel(l,l+.075,v,v+1.97,.21,plaster)
            walls.face([[l,v+1.86],[l+w/2,v+.42],[l+w/2,v+.61],[l,v+2.05]].map(([u,t])=>
              [a.x+nz*u+nx*.18,y+t,a.y-nx*u+nz*.18]),stone)
          }
        }
      }
      const n=corner?1:Math.max(1,Math.round(w/6.79))
      for(let i=0;i<=n;i++)band(i*w/n-.18,i*w/n+.18,-1.1,limit,.26,plaster)
      trim(h,3.43,.3,red)
      if(w>12){
        sign('MAVERIK    BASE CAMP',w/2,h-1.81,w*.82,2.14,.38,'#ab3134','#fcf5df')
        if(south||west)band(0,w,4.42,4.76,1.38,rust)
      }else if(nx<-.4&&nz>.4)door(w*.5,1.43,2.97,stone)
    } else if(role==='sky'){
      glazing(-1.53,h-.29,1.73,0x25475a,black)
      const n=Math.max(1,Math.round(w/5.53)),stories=21
      for(let i=0;i<=n;i++){
        const c=i*w/n
        band(c-.129,c+.129,-1.73,h,.23,stone)
        if(i%3===1&&i<n)panel(c,c+Math.min(w/n,1.15),4.22,h,.108,stone)
      }
      for(let j=1;j<=stories;j++){
        const v=4.79+(h-4.79)*(j-1)/(stories-1)
        trim(v,.247,.29,silver)
        if(j<stories&&w>9){
          for(let i=0;i<n;i+=3){
            const l=i*w/n+.18,r=(i+1)*w/n-.16
            band(l,r,v-.17,v,1.03,gray,.29)
            panel(l,r,v,v+.94,1,0x475c67,1)
            band(l,r,v+.94,v+1.01,1.04,black,.96)
          }
        }
      }
      if(west&&w>15)lobby(w/2,'LIBERTY SKY',11.84)
    } else if(role==='crest'||low){
      const base=low?h:7.15
      panel(0,w,-2,base,.021,0x95745b,3)
      const n=Math.max(1,Math.round(w/3.74)),pitch=w/n
      for(let j=0;j<(low?2:7);j++){
        const v=j<2?j*base/2:base+(h-base)*(j-2)/5
        const dy=(j<2?base/2:(h-base)/5)
        for(let i=0;i<n;i++){
          const c=(i+.5)*pitch,r=Math.min(1.03,pitch*.35)
          const balcony=(i===0||i===n-1)&&w>14&&j>=2
          if(j>=2&&(i===1||i===n-2))panel(c-pitch*.5,c+pitch*.5,v,v+dy,.026,j===6?0xc08041:0x9c7754)
          const lo=v+(balcony?.14:.61),hi=v+dy-.52
          band(c-r-.103,c+r+.103,lo-.1,hi+.12,.141,white)
          panel(c-r,c+r,lo,hi,.16,black,1)
          panel(c-.045,c+.045,lo,hi,.18,white)
          if(balcony){
            band(c-pitch*.47,c+pitch*.47,v-.06,v+.16,1.29,plaster)
            panel(c-pitch*.45,c+pitch*.45,v+.16,v+1.09,1.22,0x77929c,1)
            band(c-pitch*.47,c+pitch*.47,v+1.04,v+1.12,1.27,silver,1.18)
          }
        }
      }
      trim(h,.24,.6,zinc)
      if(east&&w>16&&z>1274&&z<1297)lobby(w/2,'LIBERTY CREST',10.66)
      if(east&&low&&w>4){
        band(.13,w-.13,-.28,3.27,.31,black)
        for(let i=1;i<=11;i++)panel(.18,w-.18,i*.27,i*.27+.051,.34,zinc)
        sign('P   PARKING',w/2,3.82,Math.min(w,4.72),.88,.45,'#425770')
      }
    } else if(garage) {
      const count=5
      const bays=Math.max(1,Math.round(w/8.2))
      for(let j=0;j<count;j++){
        const a=j*h/count,b=(j+1)*h/count
        panel(.11,w-.11,a,b,.035,0x292b2c)
        trim(b,1.02,.28,0xb4b1a8)
        panel(0,w,a+.06,a+.21,.11,gray)
      }
      for(let i=0;i<=bays;i++)band(i*w/bays-.23,i*w/bays+.23,-1.76,h+.07,.33,stone)
      if(role==='southGarage'&&south){
        const c=street.entries['10148002983'][0]-a.x
        band(c-3.79,c+3.79,-1,3.17,.43,black)
        for(const u of [-3.66,0,3.66])band(c+u-.11,c+u+.11,-1,3.37,.58,silver)
        sign('P    PUBLIC PARKING',c,3.68,7.67,1.06,.54,'#284f67')
      }
    } else if(role==='stratford'){
      stratford(f,h)
      if(south)sign('S T R A T F O R D',w*.45,4.89,7.71,.76,.54,'#79362d')
    } else if(commercial){
      const facade=Math.max(h,4.54)
      panel(0,w,h,facade,.014,brick,3)
      band(-.09,w+.09,facade-.25,facade,.17,0x705445)
      if(south&&w>7){
        panel(0,w,-.77,3.25,.033,role==='la'?0x9f6642:0x462e29,3)
        if(role==='barX'||role==='beer')bars(f,role==='beer',a,b,y,details)
      }
    }
  }

  function build(dusk:{value:number}){
    if(!parts.length)return new T.Group()
    for(const part of parts)for(let i=0;i<part.pts.length;i++){
      side(part,part.pts[i],part.pts[(i+1)%part.pts.length])
    }
    // Mapped driveway covers attached to Maverik and Liberty Sky. Leave the
    // drive aisle open below the cantilever. Decorative beams are overhead.
    street.canopies.forEach((outline,i)=>{
      if(!parts.some(p=>p.role===(i===0?'maverik':'sky')))return
      const [[x,z],[,north],[east]]=outline
      const cx=(x+east)/2,cz=(z+north)/2
      const y=ground(cx,cz)+(i===0?4.58:5.17)
      details.box(light,east-x,.34,z-north,cx,y,cz)
      for(let j=0;j<=6;j++)details.box(grille,.094,.31,z-north,x+j*(east-x)/6,y-.24,cz)
    })
    const group=walls.build(dusk)
    group.name='Bennett block · State to 200 East'
    const solid=new T.MeshLambertMaterial({vertexColors:true})
    // Keep the gold faces of the channel letters legible at dusk without
    // a separate material per glyph or light sources over the pavement.
    solid.onBeforeCompile=shader=>{
      shader.uniforms.signLight=dusk
      shader.fragmentShader='uniform float signLight;\n'+shader.fragmentShader.replace(
        '#include <color_fragment>',`#include <color_fragment>
        float lit=step(.91,diffuseColor.r)*step(diffuseColor.b,.071)*step(diffuseColor.g,.52);
        totalEmissiveRadiance+=lit*vec3(.94,.41,.089)*signLight;`)
    }
    group.add(details.fabric(solid))
    return group
  }
  return {model,build}
}
