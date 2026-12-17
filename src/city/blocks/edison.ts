import * as T from 'three'
import type {Breakable} from '../../game/breakables'
import type {BuildingBounds} from '../buildings'
import type {GroundHeight} from '../terrain'
import heights from '../../../docs/blocks/edison-heights.json'
import inventory from './edison.json'
import street from './edison-street.json'
import {Panels} from './panels'
import {shop,windows} from './storefront'

type Role=keyof typeof heights
type Wall=ReturnType<Panels['wall']>
const parts=new Map(inventory.buildings.flatMap(b=>b.parts.map(([k,r])=>[k,{role:r as Role,owner:b.way}] as const)))
const ink=0x202327,steel=0x555a5c,silver=0xa5afb4,stone=0xc2b7a6,ivory=0xe8e5dc,buff=0xc7aa86
const blue=0x28435a,brick=0x8e4933,brass=0xb8965e,light=0xffdd9d,walnut=0x704432
const V=(x:number,z:number)=>new T.Vector2(x,z)
const rect=(l:number,t:number,r:number,b:number)=>[V(l,t),V(l,b),V(r,b),V(r,t)]
function edge(a:T.Vector2,b:T.Vector2){
  const x=b.x-a.x,z=b.y-a.y,horizontal=Math.abs(x)>Math.abs(z)
  return {north:horizontal&&x<0,south:horizontal&&x>0,west:!horizontal&&z>0,east:!horizontal&&z<0}
}
function portal(f:Wall,u:number,w:number){
  f.panel(u-w/2-.15,u+w/2+.15,-.4,3.52,.34,steel)
  f.panel(u-w/2,u+w/2,-.4,3.4,.35,0x11191d)
  for(let i=0;i<4;i++)f.panel(u-w/2,u+w/2,2.6+.18*i,2.68+.18*i,.36,steel)
  f.band(u-w/2-.18,u+w/2+.18,3.48,3.73,.71,ink)
  f.sign('P   PARKING',u,3.99,3.33,.66,.4,'#164261')
}
function lamp(f:Wall,x:number,y:number){
  f.band(x-.19,x+.19,y,y+.25,.35,light)
  f.panel(x-.16,x+.16,y+.01,y+.23,.358,light,4)
  f.band(x-.23,x+.23,y+.24,y+.36,.4,ink)
}

// Parkside and Broadway Centre have floor plates that recede on multiple
// sides. Align the glass bands even across the short facets of the rotunda.
function ribbon(f:Wall,h:number,parkside:boolean,terraced:boolean){
  const w=f.length,step=parkside?4.23:4.18,trim=parkside?0xd1c7b6:0xb7b0a3
  f.panel(0,w,-3,h,0,trim,2)
  const top=terraced?1:h-.48
  f.panel(0,w,-.23,Math.min(top,4.3),.038,0x162938,1)
  for(let y=4.38;y<top-.6;y+=step){
    f.panel(0,w,y,Math.min(top,y+(parkside?1.98:2.98)),.038,parkside?0x171f2b:0x23506b,1)
    f.panel(0,w,y-.13,y,.087,ink)
  }
  const n=Math.max(1,Math.round(w/1.72))
  for(let i=0;i<n;i++){
    const u=w*i/n
    f.panel(u,u+.047,0,top,.052,parkside?steel:0x657177)
  }
  f.band(0,w,h-.43,h+.04,.16,parkside?ink:silver)
  f.panel(0,w,h-.07,h+.06,.17,ivory)
  if(terraced){
    f.panel(0,w,1,h-.51,.054,0xcabeaa,2)
    f.panel(0,w,.15,3.82,.069,0x172632,1)
    if(h>6)f.panel(0,w,5.3,h-1.34,.069,blue,1)
    const bays=Math.ceil(w/5.32)
    for(let j=0;j<=bays;j++){
      const x=j*w/bays
      f.band(x-.18,x+.18,-.23,h-.38,.36,stone)
    }
    f.band(0,w,3.85,4.84,.29,0xbfb3a1)
    if(w>16){
      const u=w/2
      shop(f,u-4.1,u+4.1,'',walnut)
      f.band(u-4.34,u+4.34,3.31,3.66,1.16,walnut)
      f.sign('SECOND + STATE',u,4.27,7.6,.85,.37,'#393f41')
      for(let j=-3;j<=3;j++)f.panel(u+j-.11,u+j+.11,3.34,3.42,1.18,light,4)
    }
  }
}

function apartments(f:Wall,h:number,role:Role,a:T.Vector2,b:T.Vector2){
  const {north,west,east,south}=edge(a,b),w=f.length,randi=role==='randi',lower=role==='asterSouth'
  const dark=0x45474b,porcelain=0xcdcbc3,face=randi?east||north:west||(lower?north:south)
  const lo=randi?4.45:lower?4.67:7.62,rows=randi?5:lower?7:10
  const step=(h-lo-.55)/rows,count=Math.max(1,Math.round(w/(randi?4.04:3.36))),pitch=w/count
  f.panel(0,w,-3,h,0,randi?0xafa08d:dark,2)
  f.panel(0,w,-.32,lo,.041,randi?stone:dark,2)
  f.band(0,w,h-.49,h+.1,.33,randi?ink:steel)
  if(w<2.2)return
  for(let i=0;i<count;i++){
    const u=pitch*(i+.5),l=u-pitch*.5,r=l+pitch
    const bay=face&&(randi?i<2||i>=count-2:west?(lower?i<2:i>=count-5):i%6<3)
    const shade=bay?(randi?ink:porcelain):dark
    const d=bay?.39:.08
    if(bay)f.band(l,r,lo,h-.45,d,shade)
    const radius=pitch*(bay?.41:.29)
    if(!lower&&!randi&&face)f.panel(u-.53,u+.53,4.99,6.44,.093,blue,1)
    for(let j=0;j<rows;j++){
      const y=lo+j*step,balcony=face&&!bay&&i%4===1
      const bottom=y+(bay?.091:.53),top=y+step-.29
      f.panel(u-radius-.1,u+radius+.1,bottom-.1,top+.09,d+.018,ink)
      f.panel(u-radius,u+radius,bottom,top,d+.033,bay?0x35545f:blue,1)
      f.panel(u-.054,u+.054,bottom,top,d+.051,ink)
      f.panel(u-radius,u+radius,top-.47,top-.396,d+.067,ink)
      if(balcony){
        f.band(l+.21,r-.21,y,y+.15,.79,dark)
        f.panel(l+.22,r-.22,y+.15,y+.97,.77,0x324148,1)
        f.band(l+.21,r-.21,y+.96,y+1.03,.81,ink,.71)
      }
    }
  }
  if(face&&w>3){
    const bays=Math.max(1,Math.round(w/8))
    for(let i=0;i<bays;i++)shop(f,w*i/bays+.12,w*(i+1)/bays-.12)
    for(let i=0;i<=bays;i++)f.band(i*w/bays-.14,i*w/bays+.14,-.3,4.53,.37,randi?stone:buff)
    if(randi&&w>10){
      f.sign('theRANDI',east?w-3.88:3.88,h-2.48,7.45,1.4,.67,'#1c1c1d')
      if(east){
        f.sign('THE BLOCK BARBERSHOP',w-11.1,3.78,8.5,.88,.44)
        portal(f,a.y-1445.07,4.58)
      }
    }else if(west&&!lower&&w>20){
      f.sign('THE ASTER',w-7.22,5.76,11.5,1.58,.39,'#414447')
      f.band(3,w-.38,4.01,4.31,1.24,brass)
    }else if(lower&&north&&a.x>56&&b.x<56){
      f.sign('BUZZED COFFEEHOUSE',a.x-55.5,3.84,5.95,.92,.4,'#66523b')
    }
  }else if(role==='aster'&&east&&a.y>1497.49&&b.y<1497.49)portal(f,a.y-1497.49,4.92)
  else if(w>5)windows(f,.24,4.2,1,Math.round(w/4),steel,true)
}

function garage(f:Wall,h:number,role:Role,a:T.Vector2,b:T.Vector2){
  const {south,north,east}=edge(a,b),deck=role==='deck',w=f.length
  const pitch=(h-4.76)/(deck?6:2),n=Math.ceil(w/7.62)
  f.panel(0,w,-3,h,0,0x22272b)
  f.panel(0,w,-1,4.64,.065,steel,2)
  for(let i=0;i<(deck?7:3);i++){
    const top=4.76+i*pitch
    f.band(0,w,top-.95,top,.28,deck?0xd3d0c7:stone)
    f.panel(0,w,top-.98,top-.84,.3,0x8d8c89)
    if(i)for(let j=0;j<n;j++){
      const x=(j+.5)*w/n
      f.panel(x-.89,x+.89,top-1.21,top-1.14,.02,light,4)
    }
  }
  for(let i=0;i<n;i++)f.band(i*w/n,i*w/n+.4,-.4,h,.31,deck?ivory:stone)
  if(!deck&&north&&w>20)portal(f,a.x-79.12,6.3)
  if(deck&&a.x===95.8&&a.y===1599.5){
    f.panel(-.02,2.17,-.1,3,.39,ink)
    f.panel(.13,2.02,.14,2.81,.4,blue,1)
    f.sign('P',1,3.33,.89,.83,.43,'#154f82')
  }
  if(deck&&south&&w>10){
    if(a.x<106)shop(f,.23,6.89)
    else{
      portal(f,.03,6.48)
      shop(f,5,w-.24,'',ink)
      f.band(6,w-.16,3.07,3.39,1.19,ink)
      f.sign('COPPER COMMON',122.8-a.x,4.15,8.87,.96,.43,'#211d1b','#edbd94')
    }
  }
  if(deck&&east&&w>30){
    shop(f,.38,10.94)
    shop(f,11.12,15.31)
    shop(f,15.62,22,'',walnut)
    f.sign('ABYSS',13.17,4.17,3.78,.89,.44)
    f.sign('HOT BUNS',18.77,4.17,5.85,.89,.44,'#792c20')
    for(let i=24;i+6<w;i+=8)f.panel(i,i+6,.08,3.51,.14,ink)
  }
}

function cinema(f:Wall,h:number,a:T.Vector2,b:T.Vector2){
  const {south,west,east}=edge(a,b),w=f.length
  f.panel(0,w,-3,h,0,stone,2)
  f.band(0,w,h-.41,h+.05,.26,ivory)
  if(south&&a.x<67.45&&b.x>67.45){
    const u=67.45-a.x
    shop(f,.08,w-.08)
    f.band(-.3,w+.3,3.2,3.74,2.93,0x666667)
    f.panel(0,w,3.22,3.34,2.95,light,4)
    f.sign('BROADWAY CENTRE CINEMAS',w/2,3.99,w+.23,1.17,2.98,'#31343b','#fff6dc')
    f.sign('SALT LAKE FILM SOCIETY',u,5.14,7.62,.79,.34,'#777571')
    for(let j=0;j<=24;j++){
      const c=w*j/24
      f.panel(c-.045,c+.045,3.25,3.34,3.02,light,4)
    }
    for(let i=1;i<=3;i++)f.band(0,w,-.36,.29-.09*i,i*.32,0xa7a299)
  }else if(south&&a.x>84&&w>7){
    shop(f,.07,w-.08,'The Copper Onion',ink,'#eee6cf','#832e20',1.42)
    f.band(0,w,4.6,4.81,.39,0x8c372a)
  }else if(west&&a.x>70&&w>4||south&&a.x>72&&w>4){
    const n=Math.floor(w/1.66)
    for(let j=0;j<n;j++){
      const u=(j+.5)*w/n
      f.band(u-.7,u+.7,.61,2.98,.14,ink)
      f.panel(u-.59,u+.59,.72,2.87,.18,[0x315668,0xa04832,0x887355][j%3],4)
      f.panel(u-.32,u+.32,1.58,2.31,.2,0xe1c87a)
      f.sign(['WEST','UTAH','SUNDOWN'][j%3],u,1.16,1.09,.36,.25)
    }
  }else if(west||east&&w<10){
    if(w>3)shop(f,.16,w-.16)
  }else if(w>9){
    for(let u=3;u<w-2;u+=8.74)f.panel(u,u+1.92,0,2.83,.1,steel)
  }
}

function wineStore(f:Wall,h:number,a:T.Vector2,b:T.Vector2){
  const {south,north,west}=edge(a,b),w=f.length
  f.panel(0,w,-3,h,0,0x42474c)
  for(let u=.13;u<w;u+=.42)f.panel(u,u+.034,.2,h,.05,0x282b2c)
  f.band(0,w,h-.32,h+.06,.21,steel)
  if(south&&w>12){
    f.panel(.12,w-.12,.17,h-1.18,.09,0x31434b,5)
    for(let j=0;j<23;j++){
      const u=2.14+j*.37,y=.31+j*.178
      f.panel(u,u+.38,.13+y,.29+y,.12,brass)
      f.panel(u+.26,u+.29,.27+y,1.12+y,.13,ink)
    }
    for(let j=0;j<10;j++){
      const u=(j+.5)*w/10
      f.panel(u-.014,u+.014,h-3,h-1.46,.15,ink)
      f.panel(u-.093,u+.093,h-3.25,h-2.99,.16,light,4)
    }
    for(let i=0;i<=10;i++)f.band(w*i/10-.055,w*i/10+.055,.12,h-1.09,.26,ink)
    for(let i=1;i<=4;i++){
      const y=i*(h-1.07)/4
      f.panel(0,w,y-.061,y+.061,.27,ink)
    }
    f.sign('Liquor & Wine Store',w*.62,h-.53,w*.739,1.35,.33,'#3b4146','#f9f7ee')
  }else if(south||north&&a.x>150&&b.x<150){
    if(w>4)shop(f,.04,Math.min(w-.04,4.68),'',steel)
  }else if(west&&w>12){
    f.panel(.7,w-1,4.52,h-.98,.087,blue,1)
    for(let i=1;i<w;i+=2.31)f.band(i-.08,i+.08,4.39,h-.9,.22,ink)
  }
}

// Short, individually tenanted fronts on Edison and the two commercial rows.
function mercantile(f:Wall,role:Role,h:number,a:T.Vector2,b:T.Vector2){
  const {west,east,north,south}=edge(a,b),w=f.length,u=w*.5
  const front=['gossip','fice','store'].includes(role)?north:
    role==='rug'||role==='vintage'?south:
    ['tailor','cottage','franklin','cramer'].includes(role)?west:role!=='shed'&&east
  const paint:Partial<Record<Role,number>>={
    records:0xbab1ad,taco:0x958779,edison:0x71584a,row:0x383a3b,corner:0x916855,
    cramer:0x1b3154,tailor:0xb3b1ab,fice:buff,gossip:0xa79e89,store:0xa79888,
    rug:0xd5c6ac,vintage:0x94928a,shed:steel
  }
  const wall=paint[role]??brick
  f.panel(0,w,-3,h,0,wall,3)
  f.band(0,w,h-.19,h+.03,.13,role==='cramer'?ivory:steel)
  if(w<2.6)return
  if(!front){
    if((role==='fice'||role==='store')&&east){
      // Original colour study for the painted side wall.
      for(let i=0;i<17;i++){
        const x=w*i/17
        const palette=role==='fice'?[0x3a6c82,0xd39650,0x962e34,ink]:[0x484451,0x66828b,0xad7653,0x684050]
        f.panel(x,x+w/17,.2,Math.min(h-.21,3.5+2.62*Math.sin(i*.45)),.054,palette[i%4])
      }
    }else if((role==='cottage'||role==='cramer'||role==='edison')&&w>5){
      windows(f,.35,h-.53,h>7?2:1,Math.round(w/4.2),ivory)
    }else if(w>7){
      f.panel(1.36,2.93,-.16,2.46,.055,steel)
      for(let j=0;j<5;j++)f.panel(1.6,2.66,1.62+j*.088,1.66+j*.088,.079,ink)
      f.band(w-1.2,w-1.09,-.2,h,.13,0x747474)
    }
    return
  }
  if(role==='records'||role==='cramer'||role==='fice'){
    f.band(0,w,h-.69,h-.48,.22,role==='records'?wall:ivory)
    for(let i=.23;i<w;i+=.41)f.panel(i,i+.17,h-.96,h-.71,.13,role==='cramer'?ivory:wall)
  }
  if(role==='cramer'){
    windows(f,.59,h-1,2,4,ivory)
    f.band(w*.53,w-.25,h*.5-.35,h*.5,.94,ivory)
    for(let i=w*.53;i<w-.21;i+=.27)f.panel(i,i+.081,h*.5,h*.5+.71,.94,ivory)
    f.band(w*.53,w-.25,h*.5+.7,h*.5+.78,.99,ivory,.8)
    f.sign('1890',u,h-.4,1.84,.59,.3,'#eee7d8','#724c32')
  }else if(role==='records'){
    f.panel(.23,w-.23,-.11,2.84,.05,0x253e3d)
    for(let i=0;i<6;i++){
      const x=.31+i*(w-.62)/6
      f.panel(x+.047,x+(w-.62)/6-.047,.33,2.44,.12,blue,5)
    }
    for(const c of [1.1,u+.66]){
      f.panel(c-.57,c+.57,0,2.5,.21,0x553261)
      f.panel(c-.43,c+.43,.69,2.33,.24,ink,5)
    }
    for(const [x,r] of [[.17,.094],[.45,.056],[.79,.12]]){
      const c=w*x
      f.panel(c-w*r,c+w*r,3.32,h-.86,.08,0x233535)
      f.panel(c-w*r+.14,c+w*r-.14,3.44,h-1.01,.11,blue,1)
    }
    f.sign('DIABOLICAL RECORDS',u,2.66,5.7,.49,.25,'#322741','#eaaae6')
    for(const x of [1.43,w*.58])lamp(f,x,2.91)
    f.band(w-.53,w-.26,3.48,h-.78,.58,brass)
  }else if(role==='taco'){
    f.panel(0,w,-.3,3.6,.07,0x156264,3)
    f.panel(.33,1.69,1.28,2.53,.11,ink)
    f.panel(.44,1.58,1.39,2.42,.13,0xffd099,4)
    f.panel(.95,1.03,1.37,2.46,.16,walnut)
    f.panel(2.4,w-.37,-.12,3.23,.09,ink)
    for(let i=0;i<2;i++)f.panel(2.6+i*1.32,3.73+i*1.32,.14,3.06,.17,blue,5)
    windows(f,3.31,h-.19,1,2,ink)
    f.band(.06,w-.06,3.19,3.39,.44,ink)
    f.panel(.2,2.22,3.06,3.18,.46,0x9dffed,4)
    for(const c of [w*.25,w*.75]){
      f.panel(c-.47,c+.47,3.83,h-.53,.178,0x382925,5)
      f.panel(c-.15,c+.15,3.92,4.05,.188,light,4)
    }
    for(const c of [1.1,w-1.1])f.band(c-.058,c+.058,h-.1,h+.75,.2,ink)
    f.sign('R O C T A C O',u,h+.59,w-.71,.91,.27,'#273149','#c5ebff')
  }else if(role==='franklin'){
    for(let i=0;i<3;i++){
      const c=(i+.5)*w/3,r=w/7.41
      f.panel(c-r,c+r,-.2,3.04,.09,walnut)
      f.panel(c-r+.18,c+r-.18,.19,3.05,.16,blue,5)
      if(i===1){
        f.arch(c,3.05,r,.23,.17,0x633c31,blue)
        f.band(c-r-.16,c+r+.16,4.56,4.84,1.09,walnut)
        f.panel(c-r,c+r,4.56,4.64,1.1,0x82d948,4)
        for(const x of [-1,1])lamp(f,c+x*(r+.35),2.19)
      }else{
        f.panel(c-r+.18,c+r-.18,3.07,4.95,.16,blue,5)
        f.panel(c-r,c+r,3.91,4.03,.24,ink)
      }
      for(const x of [-.51,0,.51])f.panel(c+x*r-.051,c+x*r+.051,.23,i===1?3:4.94,.23,i===1?walnut:ink)
    }
    f.sign('FRANKLIN AVE',u,3.96,4.62,.86,.41,'#164534','#b0ff8b')
    f.sign('Cocktails & Kitchen',u,3.32,4.26,.43,.41,'#283426','#dbb481')
    if(h>7)windows(f,5.52,h-.4,Math.max(1,Math.round((h-5.9)/3.67)),5,ink)
  }else if(role==='vintage'||role==='rug'){
    if(role==='rug'){
      shop(f,.16,7.55)
      shop(f,7.73,w-.19,'SALT LAKE RUG COMPANY',walnut,'#652d24')
    }else{
      shop(f,.16,7.12,'SAANS',ink,'#303235')
      shop(f,7.29,14.76,'URBAN VINTAGE',walnut,'#652d24')
      shop(f,14.95,w-.16,'THE GREEN ANT',ink,'#526333')
    }
  }else if(role==='cottage'){
    windows(f,.36,h-.34,1,3,ivory,true)
    f.panel(u-.85,u+.85,0,2.64,.29,walnut)
    f.panel(u-.6,u+.6,.97,2.39,.31,blue,1)
  }else{
    const names:Partial<Record<Role,string>>={gossip:'GOSSIP KITCHEN',fice:'F I C E',store:'GALLENSON’S',
      tailor:'SAILOR TAILOR',row:'242',corner:'252',edison:'228'}
    shop(f,.21,w-.21,names[role],ink,role==='gossip'?'#882d26':'#1d2023','#fff5e6',role==='fice'?1.29:0)
    if(h>6.22)windows(f,4.75,h-.85,Math.max(1,Math.round((h-5.6)/3.6)),Math.round(w/3.76),ink,true)
  }
}

function pier(walls:Panels,x:number,z:number,r:number,base:number,h:number){
  const ring=rect(x-r,z-r,x+r,z+r)
  ring.forEach((a,i)=>{
    const f=walls.wall(a,ring[(i+1)%4],base)
    f.panel(0,f.length,-1,h,0,stone,2)
    f.band(0,f.length,.05,.42,.06,steel)
    f.band(0,f.length,h-.24,h,.14,ink)
  })
  return ring
}

// The mapped construction parcel is larger than the proposed ground floor.
// Keep the north public walkway and two east-facing courtyards open. This is
// a design-stage reconstruction, independent of the 41 surveyed outlines.
function project(walls:Panels,base:number,obstacles:BuildingBounds[]){
  const footprint=[V(144,1458),V(144,1475.4),V(173,1475.4),V(173,1550.4),V(211,1550.4),V(211,1458)]
  const upper=[V(144,1458),V(144,1469),V(173,1469),V(173,1550),V(214,1550),V(214,1530),
    V(193,1530),V(193,1516),V(218,1516),V(218,1496),V(193,1496),V(193,1481),V(218,1481),V(218,1458)]
  const members:BuildingBounds[]=[]
  const target:Breakable={kind:'building',members}
  members.push({minX:144,minZ:1458,maxX:211,maxZ:1550.4,maxY:base+25.3,footprint,target})
  walls.capture(target,()=>{
    // Keep the ground between the structural piers accessible.
    for(const [x,z] of [[217,1459.5],[217,1479.5],[217,1497.5],[217,1514.5],[213,1532],[213,1548]]){
      const post=pier(walls,x,z,.31,base,8.84)
      members.push({minX:x-.31,maxX:x+.31,minZ:z-.31,maxZ:z+.31,maxY:base+8.84,footprint:post,target})
    }
    for(const [i,ring] of [footprint,upper].entries()){
      // Two podium floors (29 ft) plus the five upper floors (54 ft).
      const h=i?25.3:8.84
      for(const tri of T.ShapeUtils.triangulateShape(ring,[])){
        const points=tri.map(j=>[ring[j].x,base+h,ring[j].y])
        walls.face(points.reverse(),0x81817e)
        if(i)walls.face(points.reverse().map(([x,,z])=>[x,base+8.84,z]),0x686663)
      }
      ring.forEach((a,j)=>{
        const b=ring[(j+1)%ring.length],f=walls.wall(a,b,base),w=f.length
        const n=Math.round(w/3.4),east=edge(a,b).east
        if(i){
          f.panel(0,w,8.84,h,0,westWing(a,b)?brick:0xc3bfb7,westWing(a,b)?3:2)
          windows(f,8.96,h-.4,5,n,ink,true)
          for(let k=0;k<n;k+=3)f.band(w*k/n,w*k/n+.29,8.84,h,.33,steel)
          f.band(0,w,h-.42,h+.05,.44,ink)
        }else{
          f.panel(0,w,-3,h,0,brick,3)
          for(let k=0;k<n;k++){
            const l=k*w/n+.26,r=(k+1)*w/n-.26
            f.panel(l,r,.39,h-.51,.056,ink)
            f.panel(l+.09,r-.09,.58,3.82,.083,k%4===0?0x997959:blue,k%4===0?0:1)
            f.panel(l+.09,r-.09,4.12,h-.63,.083,blue,1)
            f.panel(l-.07,r+.07,3.64,4.06,.12,steel)
          }
          f.band(0,w,h-.31,h+.01,.36,ink)
          if(east||edge(a,b).west&&a.x<145){
            f.sign('THE EDISON',w*.5,4.79,8.2,1.36,.28)
            f.sign('UNDER CONSTRUCTION',w*.5,3.77,8.2,.72,.28,'#dea344','#232527')
          }
        }
      })
    }
  })
  obstacles.push(...members)
}
function westWing(a:T.Vector2,b:T.Vector2){return a.x<150||b.x<150}

export function edisonBlock(ground:GroundHeight){
  const walls=new Panels('bold 51px Arial')
  const targets=new Map<number,Breakable>()
  function model(pts:T.Vector2[],minX:number,minZ:number,maxX:number,maxZ:number){
    if(minX<18||minZ<1389||maxX>220||maxZ>1602)return
    const part=parts.get([minX,minZ,maxX,maxZ].map(v=>Math.round(v*10)).join(','))
    if(!part)return
    const {owner,role}=part,{curb,samples}=heights[role],base=ground(curb[0],curb[1])
    const parkside=owner===595952093,broadway=owner===595951078
    const target:Breakable=targets.get(owner)??{kind:'building',members:[]}
    targets.set(owner,target)
    const h=samples[0].rise
    let roofPts=pts
    if(role==='cramer'||role==='tailor'){
      roofPts=street.returns[role].slice(0,-1).map(([x,z])=>V(x,z))
      if(!T.ShapeUtils.isClockWise(roofPts))roofPts.reverse()
    }
    if(role==='bank')roofPts=[V(112.8,1432.4),V(133.9,1431.7),V(133.9,1400.1),V(112.9,1400.1)]
    const raised=role==='shelter'
    const roofY=base+h,maxY=roofY+(role==='office'?2.6:role==='cottage'?1.29:role==='taco'?1.05:0)
    const rings=raised?[]:[roofPts]
    if(!raised)walls.capture(target,()=>{
      roofPts.forEach((a,i)=>{
        const b=roofPts[(i+1)%roofPts.length],f=walls.wall(a,b,base),w=f.length
        const {north,west,east}=edge(a,b)
        if(role==='cinemas')cinema(f,h,a,b)
        else if(parkside||broadway){
          ribbon(f,h,parkside,role==='stairs'||role==='terrace')
          if(role==='office'&&a.x===18.3&&b.x===29.6)f.sign('SECOND + STATE',w/2,h-1.48,10.71,1.84,.29,'#c9c1b4','#272d34')
          if(role==='office'&&west&&w>25)shop(f,w*.5-6,w*.5+6,'215',ink,'#353331','#f2dab8',1.91)
          if(role==='broadway'&&east&&a.x===49.6&&a.y>1600)shop(f,.04,w-.04,'BROADWAY DELI')
          if(role==='broadway'&&a.y===1601.4&&b.y===1601.4){
            shop(f,.04,w-.04,'BROADWAY CENTRE',ink,'#233542','#f4ddab',1.44)
          }
        }else if(role==='parking'||role==='deck')garage(f,h,role,a,b)
        else if(role==='bank'){
          f.panel(0,w,-3,h,0,stone,2)
          windows(f,.14,h-1.45,2,Math.round(w/3.92),ink,true)
          if(north){
            shop(f,w/2-4.89,w/2+4.89)
            f.sign('BMO',w/2,h-.97,5.11,1.39,.29,'#155c96')
          }
          f.band(0,w,h-.33,h,.27,steel)
        }else if(role==='aster'||role==='asterSouth'||role==='randi')apartments(f,h,role,a,b)
        else if(role==='wine')wineStore(f,h,a,b)
        else mercantile(f,role,h,a,b)
      })
      if(role==='office'||role==='bank'){
        const canopy=role==='bank'
        const ring=canopy?rect(117.1,1431.7,126.5,1442):rect(22,1405,32,1414)
        const top=canopy?5.05:h+2.6
        ring.forEach((a,i)=>{
          const f=walls.wall(a,ring[(i+1)%4],base)
          f.panel(0,f.length,canopy?4.22:h,top,0,steel)
          f.band(0,f.length,top-.22,top,.17,silver)
        })
        walls.face(ring.map(p=>[p.x,base+top,p.y]),0x979693)
        if(canopy){
          walls.face(ring.map(p=>[p.x,base+4.22,p.y]).reverse(),stone)
          for(const x of [117.66,125.94])rings.push(pier(walls,x,1441.35,.23,base,4.22))
        }
      }
      if(role==='cottage'){
        const ridge=(minZ+maxZ)/2
        for(const x of [minX,maxX]){
          const gable=[[x,roofY,minZ],[x,roofY,maxZ],[x,maxY,ridge]]
          walls.face(x===minX?gable:gable.reverse(),brick,3)
        }
        for(const z of [minZ,maxZ]){
          const side=[[minX,roofY,z],[minX,maxY,ridge],[maxX,maxY,ridge],[maxX,roofY,z]]
          walls.face(z===minZ?side:side.reverse(),steel)
        }
      }
    })
    return {roofY,roofPts,maxY,target,rings,raised}
  }
  function build(dusk:{value:number},obstacles:BuildingBounds[]){
    if(targets.has(595951421))project(walls,ground(224,1503),obstacles)
    const group=walls.build(dusk)
    group.name='Edison Street · State to 200 East'
    return group
  }
  return {model,build}
}
