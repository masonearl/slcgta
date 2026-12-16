import * as T from 'three'
import {Parts,material} from '../../game/geometry'
import type {BuildingBounds} from '../buildings'
import type {GroundHeight} from '../terrain'
import {Panels} from './panels'

// The depot is a relation rather than an ordinary building way. Measurements
// along 400 West follow OSM 19669121. Bay heights and trim are estimates from
// the HABS front elevation and the city's Asher Adams project profile.
export function arenaStreet(ground:GroundHeight,obstacles:BuildingBounds[],dusk:{value:number}){
  const group=new T.Group()
  group.name='South Temple · Union Pacific Depot and arena frontage'
  const walls=new Panels(),parts=new Parts()
  const brick=0x974f3b,stone=0xd7b994,cream=0xf3d8ad,copper=0x51675e,iron=0x262e32,glass=0x192f39
  const mats=new Map<number,T.Material>()
  function paint(c:number){
    if(!mats.has(c))mats.set(c,material(c))
    return mats.get(c)!
  }
  const box=(c:number,x:number,y:number,z:number,w:number,h:number,d:number)=>
    parts.box(paint(c),w,h,d,x,y,z)
  function solid(minX:number,minZ:number,maxX:number,maxZ:number,maxY:number){
    obstacles.push({minX,minZ,maxX,maxZ,maxY})
  }
  const vec=(x:number,z:number)=>new T.Vector2(x,z)
  const base=ground(-1230,898)
  const wall=(x:number,z:number,width:number)=>walls.wall(vec(x,z+width/2),vec(x,z-width/2),base)
  // Truncated, steep lower roof. Use a smaller flat crown, with deep eaves.
  function mansard(x:number,z:number,w:number,d:number,y:number,h:number,inset:number){
    const geo=new T.BoxGeometry(w,h,d)
    const p=geo.attributes.position
    for(let i=0;i<p.count;i++)if(p.getY(i)>0){
      p.setX(i,p.getX(i)*(1-inset*2/w))
      p.setZ(i,p.getZ(i)*(1-inset*2/d))
    }
    geo.computeVertexNormals()
    parts.add(geo,paint(copper),x,base+y+h/2,z)
    box(iron,x,base+y+h,z,w-inset*2+.29,.29,d-inset*2+.29)
    box(cream,x,base+y-.14,z,w+.23,.36,d+.23)
    box(stone,x,base+y-.48,z,w-.04,.31,d-.04)
  }
  function medallion(x:number,y:number,z:number,r:number,clock=false){
    const disk=(radius:number,offset:number,c:number)=>
      parts.add(new T.CylinderGeometry(radius,radius,.15,32).rotateZ(Math.PI/2),paint(c),x+offset,base+y,z)
    disk(r+.19,0,cream);disk(r,.13,iron);disk(.89*r,.24,clock?0xffe4b1:glass)
    if(!clock)return
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6
      box(iron,x+.34,base+y+.73*r*Math.cos(a),z+.73*r*Math.sin(a),.04,.13,.085)
    }
    box(iron,x+.36,base+y,z-.38,.06,.082,.76)
    parts.add(new T.BoxGeometry(.07,.68,.082).rotateX(.89),paint(iron),x+.37,base+y-.21,z-.26)
  }
  function bay(w:ReturnType<Panels['wall']>,u:number,y:number,width:number,h:number){
    const l=u-width/2,r=u+width/2
    w.band(l-.16,r+.16,y-.19,y+h+.15,.16,cream)
    w.panel(l,r,y,y+h,.18,glass,1)
    w.band(u-.047,u+.047,y,y+h,.22,iron)
    w.band(l,r,y+h*.63,y+h*.63+.088,.22,iron)
    w.band(l-.25,r+.25,y-.24,y-.11,.34,stone)
  }
  for(const s of [-1,1]){
    const z=898.2+s*40
    box(brick,-1250,base+4.74,z,22,12.52,39.15)
    solid(-1261,z-19.6,-1239,z+19.6,base+16)
    mansard(-1250,z,22.85,39.65,11.3,5.21,2.46)
    const w=wall(-1239,z,39)
    w.panel(0,39,-.5,5.3,.02,stone,2)
    w.panel(0,39,5.3,10.8,.025,brick,3)
    w.band(0,39,5.2,5.57,.38,cream)
    for(let i=0;i<10;i++){
      const u=1.95+3.9*i
      bay(w,u,.51,2.05,3.62)
      bay(w,u,6.3,1.78,3.08)
      w.arch(u,9.38,.9,.17,.21,cream,glass)
      if(i%2===0)medallion(-1239,13.17,z+19.5-u,.55)
    }
    const t=898.2+s*15.9
    box(brick,-1245.45,base+7.55,t,30.36,17.6,10.75)
    solid(-1261,t-5.4,-1230.2,t+5.4,base+24)
    mansard(-1238.9,t,18.2,11.38,16.7,7.19,2.45)
    const tower=wall(-1230.24,t,10.65)
    tower.panel(0,10.65,-1,6,.04,stone,2)
    tower.panel(0,10.65,6,16,.05,brick,3)
    for(const u of [2.2,5.32,8.44]){
      bay(tower,u,.43,1.78,4.05)
      bay(tower,u,6.94,1.61,3.33)
      bay(tower,u,11.44,1.61,3.27)
    }
    tower.band(0,10.65,5.8,6.25,.42,cream)
    for(const e of [-1,1]){
      box(cream,-1230.09,base+8.1,t+e*5,.52,16.22,.54)
      box(iron,-1232.5,base+24.38,t+e*3.2,.123,1.38,.123)
    }
    medallion(-1230.55,19.35,t,1)
  }
  // Segmental openings along the two exposed ends of the wings.
  for(const s of [-1,1]){
    const z=898.2+s*59.61
    const end=walls.wall(vec(-1250-11*s,z),vec(-1250+11*s,z),base)
    end.panel(0,22,-.9,10.8,0,brick,3)
    end.band(0,22,5.1,5.48,.29,stone)
    for(let i=0;i<5;i++){
      bay(end,2.2+4.4*i,.64,1.83,3.74)
      bay(end,2.2+4.4*i,6.32,1.83,3.22)
    }
  }
  // The historic waiting room terminates the view down South Temple.
  const hall=wall(-1228.68,898.2,21.5)
  box(brick,-1244.8,base+7.51,898.2,32,17.9,21.6)
  solid(-1261,887.4,-1228.8,909,base+21)
  mansard(-1244.8,898.2,32.82,22.31,16.56,4.55,2.96)
  hall.panel(0,21.5,-1,5.8,0,stone,2)
  hall.panel(0,21.5,5.8,16,.02,brick,3)
  for(const u of [3.91,10.75,17.59]){
    hall.arch(u,11.12,2.62,.44,.17,cream,glass)
    hall.panel(u-2.62,u+2.62,5.57,11.13,.17,glass,1)
    for(let j=-2;j<=2;j++)hall.band(u+j*.89-.055,u+j*.89+.055,5.59,11.15+Math.sqrt(6.86-(j*.89)**2),.24,iron)
    for(let j=0;j<4;j++)hall.band(u-2.62,u+2.62,6.4+j*1.56,6.48+j*1.56,.24,iron)
    hall.band(u-.23,u+.23,13.61,14.41,.45,cream)
    for(let j=-2;j<=1;j++){
      const v=u+j*1.14
      hall.band(v,v+1.13,-.12,3.44,.2,iron)
      hall.panel(v+.075,v+1.055,.21,3.18,.22,glass,1)
      hall.band(v+.92,v+.965,.86,1.48,.32,cream)
    }
  }
  for(let i=0;i<4;i++)hall.band(.1+i*6.84,.88+i*6.84,0,14.84,.37,stone)
  hall.band(0,21.5,4.9,5.41,.56,cream)
  hall.band(.3,21.2,3.69,3.98,3.68,iron)
  hall.sign('A S H E R   A D A M S',10.75,3.89,8.16,.79,3.7,'#252c2c')
  hall.sign('U N I O N    P A C I F I C',10.75,15.29,13.25,.99,.46,'#714236')
  medallion(-1228.85,17.72,898.2,1.4,true)
  // Curved eight-storey hotel wing runs behind the depot, facing the plaza.
  const outer=[[-1264,848],[-1276,855],[-1287,870],[-1292,890],[-1292,906],[-1287,925],[-1278,939],[-1265,948]]
  for(let i=1;i<outer.length;i++){
    const [a,b]=outer[i-1],[x,z]=outer[i]
    const u=vec(a,b),v=vec(x,z)
    const c=walls.wall(u,v,base),n=Math.round(c.length/4.25)
    c.panel(0,c.length,-2,29,0,0x937267,3)
    for(let j=0;j<n;j++)for(let k=0;k<8;k++){
      const l=j*c.length/n
      c.panel(l+.29,l+c.length/n-.29,k*3.53+.6,k*3.53+3.24,.08,glass,1)
      c.band(l,l+.18,k*3.53,(k+1)*3.53,.38,stone)
    }
    walls.face([[a,base+29,b],[x,base+29,z],[-1260,base+29,z],[-1260,base+29,b]],0x6a706e)
    const inner=walls.wall(vec(-1260,z),vec(-1260,b),base)
    inner.panel(0,z-b,0,29,0,0x98735e,3)
    for(let j=0;j<8;j++)inner.panel(.21,z-b-.21,.7+j*3.52,3.1+j*3.52,.04,glass,1)
  }
  const arc=[...outer,[-1260,948],[-1260,848]].map(([x,z])=>vec(x,z))
  obstacles.push({minX:-1292,minZ:848,maxX:-1260,maxZ:948,maxY:base+29,footprint:arc})
  for(const [x,z] of [outer[0],outer[outer.length-1]])box(0x83554a,(x-1260)/2,base+14,z,-1260-x,30,.3)
  // Recessed retail glazing, awnings, dividers and street-level wayfinding.
  function shop(name:string,x:number,z:number,width:number,angle:number,color:number,bg:string){
    const u=Math.sin(angle)*width/2,v=Math.cos(angle)*width/2
    const w=walls.wall(vec(x+u,z-v),vec(x-u,z+v),ground(x,z))
    w.panel(0,width,-.2,4.26,.08,iron)
    const n=Math.round(width/1.48)
    for(let j=0;j<n;j++){
      const l=j*width/n,r=(j+1)*width/n
      w.panel(l+.072,r-.072,.15,3.68,.12,glass,1)
      w.band(l,l+.08,.08,3.87,.25,iron)
      w.band(l,r,2.68,2.79,.21,iron)
      if(j===Math.floor(n/2))w.band(r-.28,r-.21,.73,1.57,.35,cream)
    }
    w.band(-.14,width+.14,3.45,3.7,1.58,color)
    w.sign(name,width/2,3.84,Math.min(width,9.5),.94,1.61,bg)
  }
  shop('C O U N T E R P A R T',-1230.09,914.65,8.68,Math.PI,iron,'#263b39')
  shop('R O U S E R',-1238.47,930.2,11,Math.PI,0x75332a,'#733526')
  shop("F L E M I N G ’ S",-1280.33,948.89,13.35,2.39,iron,'#4e1b1d')
  shop('Fidelity Investments',-945.55,920.06,6.39,.77,0x205443,'#205443')
  shop('S T K    S T E A K H O U S E',-948.22,1179.7,10.81,0,iron,'#1b2026')
  for(const [x,z,l,name] of [[-1226.78,1000.2,18,'T H E    G A T E W A Y'],[-1228.81,1051,22,'T W O    G A T E W A Y'],[-1228.89,1094,24,'O N E    G A T E W A Y']] as const){
    shop(name,x,z,l,Math.PI,0x35404a,'#35404a')
  }
  // Southwest garage. 188 ft 10 in by 122 ft 7 in, seven storeys from
  // the city design packet. The street offsets and screen pattern are estimates.
  const gx=-1188.6,gz=1091.1,gw=57.56,gd=37.36,gy=ground(gx,gz+gd)
  solid(gx,gz,gx+gw,gz+gd,gy+24.4)
  box(0x252832,gx+gw/2,gy+10.1,gz+gd/2,gw-1,25.3,gd-1)
  const deck=[vec(gx,gz),vec(gx,gz+gd),vec(gx+gw,gz+gd),vec(gx+gw,gz)]
  for(let i=0;i<4;i++){
    const f=walls.wall(deck[i],deck[(i+1)%4],gy)
    const n=Math.round(f.length/3.4)
    f.panel(0,f.length,-3,4,0,0x4a5155,2)
    for(let j=0;j<n;j++){
      const l=f.length*j/n,r=f.length*(j+1)/n
      f.band(l,l+.19,0,23.7,.37,0x9caaae)
      for(let level=0;level<7;level++){
        const y=level*3.17+1.38
        const tint=[0x868e92,0xabb3b3,0x7a888e,0xb9c0bd][(j+Math.floor(.72*level))%4]
        f.band(l+.18,r,y,y+1.21,.19,tint)
        for(let strip=1;strip<5;strip++)f.panel(l+.19,r,y+1.22+.33*strip,y+1.33+.33*strip,.15,0x859296)
      }
    }
    f.band(0,f.length,23.5,24,.44,0xc6cecd)
    if(i<2)f.sign('D E L T A    C E N T E R',f.length/2,20.45,18,2.27,.46,'#213042')
  }
  const entry=walls.wall(deck[0],deck[1],gy)
  entry.band(9,23,-.2,4.3,.49,iron)
  entry.band(9,23,3.83,4.12,1.83,stone)
  for(const x of [12.4,19.6]){
    entry.sign('P A R K I N G',x,3.86,5.98,.75,1.9,'#1d3655')
    entry.panel(x-2.6,x+2.6,.14,3.28,.54,0x0d161f,1)
  }
  // Raised connector over the service lane.
  parts.add(new T.BoxGeometry(4.88,3.47,12).rotateY(-Math.PI/4),paint(0x627a87),-1132.7,gy+8.63,1088.2)
  const slab=0xb3a899
  for(let z=839;z<957;z+=2){
    const east=Math.abs(z-898)<22?-1228.1:-1238.5
    const h=ground(-1225,z)
    box(slab,(east-1222)/2,h-.064,z,-1222-east,.18,1.985)
  }
  group.add(parts.fabric(new T.MeshLambertMaterial({vertexColors:true})),walls.build(dusk))
  return group
}
