import * as T from 'three'
import type {Breakable} from '../../game/breakables'
import type {BuildingBounds} from '../buildings'
import type {GroundHeight} from '../terrain'
import heights from '../../../docs/blocks/city-centre-heights.json'
import inventory from './city-centre.json'
import street from './city-centre-street.json'
import {Panels} from './panels'
import {shop,windows} from './storefront'

type Role=keyof typeof heights
type Wall=ReturnType<Panels['wall']>
const parts=new Map(inventory.buildings.flatMap(b=>b.parts.map(([key,r])=>[key,{role:r as Role,owner:b.way}] as const)))
const V=(x:number,z:number)=>new T.Vector2(x,z)
const silver=0xbcc2c3,stone=0xd7cbb6,concrete=0xb6afa3,ivory=0xe7e4da,slate=0x424950,ink=0x24262a
const glass=0x1a3041,bronze=0x36282a,red=0x954e3a,brick=0x85513d,umber=0x614435,lit=0xffe4b5
function facing(a:T.Vector2,b:T.Vector2){
  const x=b.x-a.x,z=b.y-a.y
  return {north:-x>Math.abs(z),south:x>Math.abs(z),west:z>Math.abs(x),east:-z>Math.abs(x)}
}
function crown(walls:Panels,x:number,z:number,width:number,depth:number,base:number,top:number,paint=slate){
  const f=walls.wall(V(x,z+depth),V(x+width,z+depth),base)
  f.band(0,width,0,top-base,0,paint,-depth)
  for(let i=0;i<width;i+=1.7)f.panel(i,i+.06,0,top-base,.035,ink)
}
function gate(f:Wall,u:number,w:number,title:string){
  const l=u-w/2,r=u+w/2
  f.panel(l,r,-.41,3.34,.32,ink)
  for(let j=0;j<13;j++)f.panel(l+.14,r-.14,.23*j,.23*j+.19,.34,slate)
  f.band(l-.15,r+.15,3.17,3.55,.72,concrete)
  f.sign(title,u,3.8,w*.79,.72,.51,'#26405a')
}

// Cut the first storey at the same two planes in the mesh and collision.
// Both cuts cross a single wing. Keep upper floors and roof continuous.
function cut(pts:T.Vector2[],z:number,north:boolean){
  const ring:T.Vector2[]=[]
  pts.forEach((a,i)=>{
    const b=pts[(i+1)%pts.length]
    if((a.y<z)===north)ring.push(a)
    if((a.y<z)!==(b.y<z))ring.push(a.clone().lerp(b,(z-a.y)/(b.y-a.y)))
  })
  return ring
}
function passage(walls:Panels,pts:T.Vector2[],base:number,ceiling:number,lo:number,hi:number,bank:boolean){
  const rings=[cut(pts,lo,true),cut(pts,hi,false)]
  for(const ring of rings)ring.forEach((a,i)=>{
    const b=ring[(i+1)%ring.length],f=walls.wall(a,b,base),w=f.length
    const {west,east,north}=facing(a,b)
    const inside=(a.y===lo&&b.y===lo)||(a.y===hi&&b.y===hi)
    f.panel(0,w,-4,ceiling,0,inside?slate:bank?stone:brick,inside?0:2)
    if(inside){
      for(let j=2;j<w-1;j+=4){
        f.panel(j,j+1.42,ceiling-.39,ceiling-.26,.06,lit,4)
        f.panel(j-.05,j+.06,0,ceiling-.59,.02,ink)
      }
      if(bank&&a.y===lo)f.panel(9,12,.84,2.38,.07,glass,1)
    }else if(bank&&w>6){
      if(!north){
        f.panel(.5,w-.5,.29,ceiling-.37,.04,glass,1)
        for(let u=0;u<w;u+=4.55)f.band(u,u+.42,-.44,ceiling,.22,stone)
      }
    }else if(w>7){
      f.panel(.4,w-.4,.44,ceiling-.39,.04,glass,5)
      for(let u=.12;u<w-.24;u+=3.84)f.band(u,u+.31,-.18,ceiling,.28,red)
      if(east&&w>43){
        shop(f,w-21,w-9,'THE METRO')
        f.band(w-21,w-9,3.02,3.21,1.31,ink)
      }else if(west&&w>27)gate(f,w/2,5.6,'SERVICE')
    }
  })
  const soffit=cut(cut(pts,lo,false),hi,true)
  for(const tri of T.ShapeUtils.triangulateShape(soffit,[])){
    walls.face(tri.map(i=>[soffit[i].x,base+ceiling,soffit[i].y]),slate)
  }
  return rings
}

function brighton(f:Wall,a:T.Vector2,b:T.Vector2,h:number,bottom:number,drive:boolean){
  const {north,south,west,east}=facing(a,b)
  if(drive&&north||!drive&&south)return
  const w=f.length,n=west||east?4:5
  f.panel(0,w,bottom,h,0,stone,2)
  f.band(0,w,h-.69,h+.05,.32,concrete)
  windows(f,4.4,h-.76,3,n,0x998264,true)
  for(let i=0;i<=n;i++){
    const x=w*i/n
    f.band(x-.22,x+.22,drive?bottom:-.28,h-.44,.33,0xd2bb9a)
    f.panel(x-.12,x+.12,4.35,h-.96,.35,ivory)
  }
  if(!drive){
    f.panel(0,w,-.24,4.23,.025,glass,1)
    if(west||east)shop(f,w/2-3.71,w/2+3.71,'BRIGHTON BANK',umber,'#294b47')
    if(north||west)f.sign('BRIGHTON  BANK',w*.49,h-.79,10.7,1.27,.44,'#31504a')
  }else if(west||east){
    const u=Math.abs(a.y-1674.74)
    f.band(u-2.67,u+2.67,bottom,bottom+.52,.55,umber)
    f.sign(west?'EXIT  ONLY':'DRIVE  THRU',u,bottom+.29,3.57,.54,.58,'#294b47')
  }
}

function offices(f:Wall,a:T.Vector2,b:T.Vector2,h:number,wells:boolean){
  const {north,east,west}=facing(a,b),w=f.length
  const facade=wells?0xd8d9d6:west||north?0x997461:stone
  f.panel(0,w,-4,h,0,facade,wells?0:2)
  if(w<1.2)return
  const step=(h-5.3)/5
  if(wells){
    // The northwest chamfer is the deeply shadowed main entrance.
    const entrance=a.x>146&&b.x<131&&a.y<1660
    const inset=w<13?w:w*.052
    for(let j=0;j<5;j++){
      const y=5.36+j*step
      f.panel(inset,w-inset,y+.42,y+1.99,.02,glass,1)
      f.panel(inset,w-inset,y+.31,y+.45,.047,slate)
      for(let x=inset+1.86;x<w-inset;x+=1.86)
        f.panel(x-.033,x+.033,y+.42,y+2,.05,slate)
    }
    for(let x=1.7;x<w;x+=1.7)f.panel(x,x+.024,0,h,.012,silver)
    for(let j=0;j<6;j++)f.panel(0,w,5+j*step,5.04+j*step,.013,silver)
    if(w>15){
      f.panel(1,w-1,-.33,4.92,.042,ink,1)
      f.band(.78,w-.78,4.89,5.3,1.07,ivory)
      if(entrance){
        shop(f,w*.5-5.55,w*.5+5.55,'HEBER M. WELLS',ink,'#2d3435')
        for(const u of [3,w-3])f.panel(u-.1,u+.1,1.12,3.18,.18,lit,4)
      }else if(a.x>185&&a.y>1695&&b.y<a.y)gate(f,w/2,5.6,'P   PARKING')
    }
    if(north&&w>33)f.sign('STATE   OF   UTAH',w-5,3.82,7,.77,.18)
    return
  }
  const n=Math.max(1,Math.round(w/4.41)),pitch=w/n
  // The light stone steps upward along the plaza side of the brick office.
  for(let i=0;i<n;i++){
    const l=i*pitch,r=l+pitch,tiers=east?Math.round(2+(i+.5)*4/n):0
    if(east)f.panel(l,r,-1,5+step*(tiers-1),.04,stone,2)
    for(let j=0;j<6;j++){
      const y=j===0?-.28:5.09+step*(j-1)
      const color=j>=tiers&&!north?0x91644b:stone
      f.panel(l+.21,r-.21,y+.34,y+step-.53,.08,glass,1)
      f.panel(l+pitch*.5-.066,l+pitch*.5+.066,y+.31,y+step-.49,.105,slate)
      f.band(l,l+.25,y-.02,y+step,.26,color)
      f.band(l,r,y+step-.56,y+step-.4,.28,color)
    }
  }
  if(a.x>111&&b.x<101&&b.y<a.y){
    shop(f,w*.5-4.52,w*.5+4.52,'WORKFORCE SERVICES',slate)
    f.band(w*.5-4.76,w*.5+4.76,4.44,4.72,1.83,stone)
  }
  if(east&&w>11){
    for(let u=.1;u<w-.24;u+=pitch)f.band(u,u+.5,-.41,9.27,.76,stone)
    f.band(0,w,8.84,9.46,.82,stone)
  }
  if(north&&w>25)f.sign('OLENE S. WALKER BUILDING',w*.5,4.52,13.31,.93,.37,'#d7cfc2','#232831')
  if(west&&w>53)gate(f,7.32,5.86,'DELIVERIES')
  f.band(0,w,h-.37,h+.19,.25,concrete)
}

function apartments(f:Wall,a:T.Vector2,b:T.Vector2,h:number,bottom:number){
  const {north,south,east}=facing(a,b),w=f.length
  const step=(h-bottom-.37)/6,n=Math.max(1,Math.round(w/4.5)),pitch=w/n
  f.panel(0,w,bottom,h,0,brick,3)
  for(let i=0;i<n;i++){
    const u=(i+.5)*pitch,balcony=i%3===1&&w>8
    if(i%3===1)f.panel(u-pitch/2,u+pitch/2,bottom,h,.045,ivory,2)
    for(let j=0;j<6;j++){
      const y=bottom+j*step
      f.panel(u-1.33,u+1.33,y+.27,y+step-.37,.063,silver)
      f.panel(u-1.22,u+1.22,y+.36,y+step-.46,.09,glass,1)
      f.panel(u-.052,u+.052,y+.36,y+step-.43,.11,ivory)
      if(!balcony||j===0&&Math.abs(Math.abs(a.y-1787.9)-u)<4.91&&(east||!north&&!south))continue
      f.band(u-1.8,u+1.8,y+.14,y+.3,1.44,concrete)
      f.band(u-1.81,u+1.81,y+1.27,y+1.35,1.48,ink,1.39)
      for(let p=-7;p<=7;p++)f.panel(u+.25*p-.021,u+.25*p+.021,y+.28,y+1.28,1.43,slate)
      for(const x of [u-1.79,u+1.79])f.band(x-.035,x+.035,y+1.27,y+1.35,1.45,ink)
    }
    if(i%3===1)f.band(u-pitch/2,u+pitch/2,h-.23,h+.49,.21,ivory)
  }
  f.band(0,w,h-.41,h-.21,.44,slate)
  if((east||!north&&!south)&&w>40){
    const u=Math.abs(a.y-1787.9)
    f.band(u-3.43,u+3.43,bottom,bottom+.42,.26,ink)
    f.sign("12' 0\"",u,bottom+.23,2.26,.41,.31,'#f7bc38','#201d18')
  }
}

function stateStreet(f:Wall,a:T.Vector2,b:T.Vector2,h:number,bank:boolean){
  const w=f.length,{west,east,south}=facing(a,b)
  if(!bank&&west&&a.x<24)return
  f.panel(0,w,-4,h,0,bank?0xa67c5f:brick,3)
  f.band(0,w,h-.38,h+.13,.32,slate)
  if(bank){
    windows(f,4.41,h-.41,2,Math.max(2,Math.round(w/3.63)),stone,true)
    f.panel(0,w,-.2,4.12,.03,glass,1)
    f.band(0,w,4.18,4.49,.36,stone)
    for(let u=.18;u<w-.41;u+=3.74)f.band(u,u+.41,-.21,4.35,.29,stone)
    if(west)shop(f,7,23,'MOUNTAIN AMERICA',umber,'#872e2c')
    if(a.y<1698&&b.y<1698)shop(f,11,19,'325',slate)
    return
  }
  const count=Math.max(2,Math.round(w/3.64))
  windows(f,8.26,h-.6,4,count,0x996d54,true)
  f.panel(0,w,-.37,8.05,.045,glass,1)
  f.band(0,w,7.83,8.34,.38,stone)
  f.panel(0,w,3.55,4.38,.09,umber)
  for(let i=0;i<count;i++)f.band(i*w/count,i*w/count+.56,-.28,8.16,.34,stone)
  if(south&&w>65){
    shop(f,8.74,18.92,'333  SOUTH  STATE',slate)
    f.band(7.93,19.51,4.51,4.89,2.1,silver)
    f.band(w-12,w-.2,18.32,24.47,1.5,stone)
    f.panel(w-11.6,w-.6,18.77,24.12,1.52,glass,1)
    f.band(w-13,w,24.31,24.6,2.8,silver)
  }
  if(east)gate(f,w/2,5.8,'RECEIVING')
}
function cornerTower(walls:Panels,base:number,h:number){
  // EDA's glass lantern and thin projecting metal roof on the southwest corner.
  const f=walls.wall(V(21.95,1745),V(21.95,1752.21),base)
  const s=walls.wall(V(21.95,1752.26),V(30.97,1752.26),base)
  f.panel(0,7.21,-3,h,0,glass,1)
  s.panel(0,9,-3,h,.42,0x896b58,2)
  for(let i=0;i<=5;i++){
    const x=i*1.43
    f.panel(x,x+.07,0,h,.11,silver)
  }
  for(let i=0;i<6;i++){
    const y=4.22+i*4.26
    f.band(0,7.21,y,y+.23,.29,silver)
    s.panel(.86,8.3,y+.41,y+3.59,.45,glass,1)
    for(let u=1.9;u<8;u+=2.35)s.panel(u,u+.63,y,y+4.24,.47,umber)
  }
  shop(f,.52,6.82,'333',slate)
  s.sign('ENBRIDGE',4.57,h-2.02,7.28,1.42,.59,'#533e32')
  f.band(-.25,7.58,h-.33,h,3.12,silver,-9.2)
  f.panel(.06,7.12,h-.72,h-.46,.24,lit,4)
}
function centre(f:Wall,a:T.Vector2,b:T.Vector2,h:number,role:Role){
  const w=f.length,{south,north,east,west}=facing(a,b)
  const tower=role==='tower',edge=role.endsWith('Edge')
  const top=tower?13.34:h
  const covered=role==='westEdge'||role==='westWing'||tower
  f.panel(0,w,covered?3:-4,top,0,0x965f54,3)
  if(tower){
    // Seven dark curtain-wall levels above three street levels.
    f.panel(0,w,top,h,0,0x201d20,6)
    const pitch=(h-top)/7
    for(let i=0;i<7;i++){
      const y=top+i*pitch
      f.panel(0,w,y+.09,y+pitch*.49,.04,0x433e3e)
      f.panel(0,w,y+pitch*.49,y+pitch*.51,.052,slate)
    }
    for(let u=0;u<w;u+=1.56)f.panel(u,u+.046,top,h,.07,0x595355)
    f.band(0,w,h-.15,h+.09,.13,ink)
    if(east&&w>20){
      // Shallow horizontal facets on the east return.
      f.panel(0,w,top,top+6.62,.11,glass,1)
      for(let u=0;u<w;u+=2.1)f.panel(u,u+.05,top,top+6.62,.13,slate)
    }
  }
  if(w<1)return
  const n=Math.max(1,Math.round(w/4.88))
  for(let j=covered?1:0;j<3;j++){
    const y=j*4.54
    if(y>top-1.8)break
    f.panel(0,w,y-.2,Math.min(y+2.96,top-.2),.052,0x151418,6)
    f.band(0,w,y+2.88,Math.min(y+4.36,top),.32,0x994f42)
    f.panel(0,w,y+3.12,Math.min(y+4.21,top),.34,0xa65e50,3)
    f.band(0,w,y+2.84,Math.min(y+2.98,top),.43,0x593830)
    for(let i=0;i<n;i++){
      const u=i*w/n
      f.band(u,u+.49,y-.2,y+3,.27,brick)
      f.panel(u+w/n*.5,u+w/n*.5+.04,y,y+3,.09,silver)
    }
  }
  if(tower&&south&&w>25){
    shop(f,7.1,18.7,'CITY  CENTRE',bronze,'#55322c')
    for(let x=.14;x<w;x+=6.38)f.band(x,x+.55,-.56,13.33,.57,brick)
  }
  if(tower&&east&&a.y>1800&&b.y<1800)gate(f,6.6,5.3,'LOADING')
  if(role==='eastEdge'&&south&&w>24){
    shop(f,4.1,19.7,'PLANET FITNESS',ink,'#5e3773','#ffdf6c')
    f.sign('175   EAST',w-4.7,8.08,7.88,.95,.39,'#914936')
  }
  if(role==='eastEdge'&&east&&w>20)shop(f,3.4,16.9,'PLANET FITNESS',ink,'#603984','#ffe279')

  if(role==='westEdge'&&west&&w>43)shop(f,15,27,'CITY  CENTRE',ink)
  if(!tower&&north&&w>20)f.band(0,w,top-.41,top+.09,.28,slate)
  if(edge)f.band(0,w,top-.24,top+.13,.24,stone)
}
// The covered approach threads through the west wing, the tower corner
// and the narrow outer strip. The bake clips all three to one path.
function coveredWalk(walls:Panels,role:keyof typeof street.passage,pts:T.Vector2[],base:number){
  const rings=street.passage[role].map(points=>points.map(([x,z])=>V(x,z)))
  for(const tri of T.ShapeUtils.triangulateShape(pts,[])){
    walls.face(tri.map(i=>[pts[i].x,base+3,pts[i].y]),0x817461)
  }
  for(const ring of rings){
    if(!T.ShapeUtils.isClockWise(ring))ring.reverse()
    ring.forEach((a,i)=>{
      const b=ring[(i+1)%ring.length],f=walls.wall(a,b,base),w=f.length
      const {south,west}=facing(a,b)
      f.panel(0,w,-3,3,0,brick,3)
      if(w<1.13)return
      f.panel(.17,w-.17,.13,2.83,.04,0x1e2023,6)
      for(let x=0;x<w-.29;x+=2.96)f.band(x,x+.15,-.18,2.95,.11,bronze)
      if(a.x<149&&a.y>1824&&w>=3.5){
        for(let x=1.73;x<w-.62;x+=3.61)f.panel(x-.35,x+.35,2.62,2.75,.15,lit,4)
      }
      if(role==='westEdge'&&south&&a.x<130&&a.y>1840){
        f.panel(3.3,w,-.36,2.92,.14,ink)
        f.sign('P   PARKING',w-.13,3.81,4.75,.87,.47,'#24456a')
      }
      if(role==='westEdge'&&south&&a.x>134&&a.x<135){
        f.panel(0,2.64,-.36,2.92,.14,ink)
        for(let j=0;j<14;j++)f.panel(-2.45,2.56,j*.2,j*.2+.15,.17,slate)
      }
      if(west&&a.x<131&&w>40)f.sign('CITY CENTRE',w/2,2.37,5.38,.62,.21)
    })
  }
  return rings
}

// OSM marks the inner deck as a parking area. Keep its shorter height
// for camera and collision queries even though it belongs to The Metro.
function parkingDeck(walls:Panels,base:number,target:Breakable,obstacles:BuildingBounds[]){
  const {annex,deck}=heights.metro
  const [l,t,r,b]=annex.box
  const shapes=[street.deck.slice(0,-1),[[l,t],[l,b],[r,b],[r,t]]]
  shapes.forEach((shape,i)=>{
    const pts=shape.map(([x,z])=>V(x,z)),h=i?annex.rise:deck.rise
    if(!T.ShapeUtils.isClockWise(pts))pts.reverse()
    const xs=pts.map(p=>p.x),zs=pts.map(p=>p.y)
    const box={minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs),
      maxY:base+h+.65,footprint:pts,target}
    target.members!.push(box)
    obstacles.push(box)
    pts.forEach((a,j)=>{
      const f=walls.wall(a,pts[(j+1)%pts.length],base),w=f.length
      f.panel(0,w,-4,h+.65,0,concrete,2)
      for(let k=0;k<2;k++){
        f.panel(.16,w-.16,h*k/2+.76,h*(k+1)/2-.34,.04,ink)
      }
      for(let u=.1;u<w-.29;u+=4.4)f.band(u,u+.29,0,h,.22,concrete)
      if(i&&a.y===b&&w>15)gate(f,w*.49,5.42,'P   GARAGE')
    })
    for(const tri of T.ShapeUtils.triangulateShape(pts,[])){
      walls.face(tri.reverse().map(j=>[pts[j].x,base+h,pts[j].y]),slate)
    }
  })
}

function canopy(walls:Panels,base:number){
  for(const shape of street.canopies){
    const ring=shape.slice(0,-1).map(([x,z])=>V(x,z))
    if(!T.ShapeUtils.isClockWise(ring))ring.reverse()
    for(const tri of T.ShapeUtils.triangulateShape(ring,[])){
      walls.face(tri.map(i=>[ring[i].x,base+3.01,ring[i].y]),umber)
      walls.face(tri.reverse().map(i=>[ring[i].x,base+3.32,ring[i].y]),slate)
    }
    ring.forEach((a,i)=>{
      const f=walls.wall(a,ring[(i+1)%ring.length],base)
      f.panel(0,f.length,3.01,3.32,0,bronze)
      f.panel(0,f.length,3.22,3.26,.02,silver)
    })
  }
}

export function cityCentreBlock(ground:GroundHeight){
  const walls=new Panels('bold 51px Arial'),targets=new Map<number,Breakable>()
  function model(pts:T.Vector2[],minX:number,minZ:number,maxX:number,maxZ:number){
    if(minX<18||maxX>220||minZ<1642||maxZ>1841)return
    const part=parts.get([minX,minZ,maxX,maxZ].map(v=>Math.round(v*10)).join(','))
    if(!part)return
    const {role,owner}=part,record=heights[role]
    const target:Breakable=targets.get(owner)??{kind:'building',members:[]}
    targets.set(owner,target)
    const base=ground(record.curb[0],record.curb[1]),h=record.samples[0].rise
    const roofY=base+h,maxY=base+Math.max(...record.samples.map(v=>v.rise))
    let rings=[pts]
    walls.capture(target,()=>{
      const bank=role==='drive',metro=role==='metro'
      const ceiling=bank?ground(31,1674.7)-base+4.16:metro?ground(207,1787.9)-base+3.66:0
      if(bank)rings=passage(walls,pts,base,ceiling,1672.24,1677.24,true)
      if(metro)rings=passage(walls,pts,base,ceiling,1784.69,1791.09,false)
      pts.forEach((a,i)=>{
        const b=pts[(i+1)%pts.length]
        const y=bank||metro||owner===595951861?base:ground((a.x+b.x)/2,(a.y+b.y)/2)
        const f=walls.wall(a,b,y),height=roofY-y
        if(bank||role==='brighton')brighton(f,a,b,height,bank?ceiling:-3,bank)
        else if(role==='heber'||role==='walker')offices(f,a,b,height,role==='heber')
        else if(metro)apartments(f,a,b,h,ceiling)
        else if(role==='gas'||role==='macu')stateStreet(f,a,b,height,role==='macu')
        else centre(f,a,b,h,role)
      })
      if(role==='westEdge'||role==='westWing'||role==='tower'){
        rings=coveredWalk(walls,role,pts,base)
      }
      if(role==='gas'){
        crown(walls,43,1717.4,37,24.2,roofY,base+record.samples[1].rise)
        cornerTower(walls,base,record.samples[2].rise)
        const {box,rise}=heights.gas.storefront
        const [x,z,r,b]=box
        const front=walls.wall(V(x,z),V(x,b),base)
        front.band(0,b-z,-1,rise,0,red,x-r)
        shop(front,.45,b-z-.45,'RED LOTUS BISTRO',0x822a22,'#832720','#fff0d1',1.41)
        for(const u of [1.37,b-z-1.37])front.band(u-.24,u+.24,2.28,2.99,.91,0xf4572e,.45)
        rings.push([V(x,z),V(x,b),V(r,b),V(r,z)])
      }
      if(role==='heber')crown(walls,153,1667,29,18.9,roofY,maxY,concrete)
      if(role==='walker')crown(walls,84.3,1662,16,20,roofY,maxY,concrete)
      if(role==='westWing')crown(walls,135.8,1797,7.8,14.2,roofY,maxY,brick)
      if(role==='tower'){
        canopy(walls,base)
        crown(walls,160.8,1807,13.2,11,roofY,base+record.samples[1].rise,silver)
        crown(walls,160,1821,3.9,10.4,roofY,maxY,silver)
      }
      if(role==='eastWing'){
        // Shaded fourth-floor terrace facing 400 South.
        const f=walls.wall(V(187,1835.8),V(204,1835.8),roofY)
        for(let x=0;x<=16;x+=4)f.band(x,x+.14,0,2.71,.23,ink)
        for(let i=0;i<27;i++)f.band(.61*i,.61*i+.31,2.66,2.84,.43,umber,-5.5)
        for(let x=0;x<14;x+=5)f.band(x,x+3,.1,.69,1.19,stone,.32)
      }
    })
    return {roofY,roofPts:pts,maxY,target,rings,raised:false}
  }
  function build(dusk:{value:number},obstacles:BuildingBounds[]){
    const metro=targets.get(224505513)
    if(metro){
      const [x,z]=heights.metro.curb
      walls.capture(metro,()=>parkingDeck(walls,ground(x,z),metro,obstacles))
    }
    if(targets.has(595952140)){
      // The tightly spaced lamps on the central walk follow the railing
      // rather than the roadway. Keep the stair landings unobstructed.
      for(const [x,z] of street.pathLights){
        const base=ground(x,z),target:Breakable={kind:'fixture'}
        walls.capture(target,()=>{
          const f=walls.wall(V(x,z+.09),V(x,z-.09),base)
          f.band(0,.18,-.23,1.16,.09,slate,-.09)
          f.band(0,.18,1.13,1.32,.09,ivory,-.09)
          f.panel(0,.18,1.14,1.31,.11,lit,4)
        })
        obstacles.push({minX:x-.09,maxX:x+.09,minZ:z-.09,maxZ:z+.09,maxY:base+1.32,target})
      }
      for(const area of street.planters){
        const xs=area.map(a=>a[0]),zs=area.map(a=>a[1])
        const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs)
        const base=ground((minX+maxX)/2,(minZ+maxZ)/2)
        const target:Breakable={kind:'fixture'}
        walls.capture(target,()=>{
          const f=walls.wall(V(minX,maxZ),V(maxX,maxZ),base)
          f.band(0,f.length,-.43,.39,0,concrete,minZ-maxZ)
          f.band(.17,f.length-.17,.39,.56,-.17,0x677c40,minZ-maxZ+.17)
        })
        obstacles.push({minX,maxX,minZ,maxZ,maxY:base+.56,target})
      }
    }
    const group=walls.build(dusk)
    group.name='City Centre · State to 200 East'
    return group
  }
  return {model,build}
}
