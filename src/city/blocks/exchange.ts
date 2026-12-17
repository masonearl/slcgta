import * as T from 'three'
import type {Breakable} from '../../game/breakables'
import type {BuildingBounds} from '../buildings'
import type {GroundHeight} from '../terrain'
import heights from '../../../docs/blocks/exchange-heights.json'
import inventory from './exchange.json'
import street from './exchange-street.json'
import {Panels} from './panels'
import {shop,windows} from './storefront'

type Role=keyof typeof heights
type Wall=ReturnType<Panels['wall']>
const roles=new Map(inventory.buildings.flatMap(b=>b.parts.map(([key,role])=>[key,role as Role] as const)))
const V=(x:number,z:number)=>new T.Vector2(x,z)
const ring=(pts:number[][])=>pts.map(([x,z])=>V(x,z))
const limestone=0xd0c3ac,cream=0xe4d8c2,buff=0xccac86,peach=0xc38d6c,sand=0xdab78f
const ink=0x25272a,slate=0x505455,glass=0x21313a,iron=0x4d3f34,red=0x984637,brick=0x905440
const cement=0xb8b3a8,green=0x497165,bronze=0x725644,maroon=0x7f2d27
function cornice(f:Wall,y:number,c:number,deep=.52){
  f.band(0,f.length,y-.86,y-.65,.25,c)
  f.band(0,f.length,y-.29,y+.09,deep,c)
  f.band(0,f.length,y+.09,y+.19,deep+.09,c)
  const n=Math.ceil(f.length/.91)
  for(let i=0;i<n;i++){
    const u=f.length*(i+.5)/n
    f.band(u-.1,u+.1,y-.65,y-.28,deep*.76,c)
  }
}
// Tall, narrow double-hung sashes and deep lintels on the historic façades.
// A pair has a dark central stile and masonry to either side of the opening.
function sash(f:Wall,lo:number,hi:number,rows:number,cols:number,trim:number,pair=false){
  const dx=f.length/cols,dy=(hi-lo)/rows
  const half=dx*(pair?.296:.219)
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const u=dx*(i+.5),a=lo+dy*(j+.14),b=lo+dy*(j+.83)
    f.panel(u-half-.075,u+half+.075,a-.1,b+.12,.058,iron)
    f.panel(u-half,u+half,a,b,.073,(i+j*3)%5===0?0x1f2225:0x192632,1)
    f.panel(u-half,u+half,a+(b-a)*.51,a+(b-a)*.51+.073,.088,trim)
    if(pair)f.panel(u-.085,u+.085,a,b,.096,trim)
    f.band(u-half-.19,u+half+.19,a-.18,a,.21,trim)
    f.panel(u-half-.15,u+half+.15,b+.11,b+.25,.097,trim)
  }
}
function arcade(f:Wall,n:number,y:number,rise:number,stone:number){
  const w=f.length/n,r=w*.34
  for(let i=0;i<n;i++){
    const u=(i+.5)*w,top=y+rise-r
    f.arch(u,top,r,.19,.18,stone,glass)
    f.panel(u-r,u+r,y,top,.18,glass,1)
    for(const dx of [-r-.09,r+.09])f.band(u+dx-.09,u+dx+.09,y-.09,top,.28,stone)
    for(const dx of [-.3,.3])f.panel(u+dx*r-.04,u+dx*r+.04,y,top+r*.86,.205,stone)
    f.panel(u-r,u+r,top-.08,top+.07,.22,stone)
    f.band(u-r-.28,u+r+.28,y-.18,y,.35,stone)
    f.band(u-.16,u+.16,top+r-.09,top+r+.28,.33,stone)
  }
}

// Three tiers wrap around the two rounded corners into the pedestrian court.
function twin(f:Wall,h:number,front:boolean,court:boolean,boston:boolean){
  const w=f.length,curve=w<3,shaft=0xbeb19f
  const n=curve?1:Math.round(w/3.16)
  f.panel(0,w,-3,h,0,shaft,2)
  f.panel(0,w,-2,9.44,.03,limestone,2)
  for(const y of [4.75,9.32,h-9.32,h-8.72,h-4.75])f.band(0,w,y-.19,y+.13,curve?.25:.39,cream)
  if(curve){
    f.panel(.18,w-.18,.31,4.34,.08,glass,5)
    f.panel(.18,w-.18,5.3,8.86,.08,glass,1)
  }else{
    for(let i=0;i<n;i++){
      const u=(i+.5)*w/n,r=w/n*.35
      f.panel(u-r,u+r,.28,4.47,.087,glass,front||court?5:1)
      f.panel(u-r,u+r,5.27,8.92,.08,glass,1)
      f.panel(u-r,u+r,3.1,3.21,.12,iron)
      f.panel(u-.06,u+.06,.27,4.48,.12,iron)
      f.band(u-r-.21,u+r+.21,8.85,9.02,.23,cream)
    }
    if(court){
      const u=w/2
      shop(f,u-3.2,u+3.2,boston?'BOSTON':'NEWHOUSE',bronze,'#604638','#fff1c6',1.32)
      for(const dx of [-3.61,3.61])f.band(u+dx-.39,u+dx+.39,-.6,9.37,.57,cream)
    }
    if(front&&boston)shop(f,w-8.8,w-.45,'AKER',ink,'#192725','#f3d6a0',.91)
  }
  sash(f,9.85,h-9.58,7,n,limestone)
  sash(f,h-8.53,h-1.13,2,n,cream)
  if(!curve)for(let j=0;j<=n;j++){
    const x=j*w/n
    f.band(x-.2,x+.2,h-8.65,h-1.05,.23,limestone)
    f.band(x-.34,x+.34,h-1.42,h-1.01,.44,cream)
    f.band(x-.34,x+.34,h-8.48,h-8.09,.37,cream)
  }
  for(let i=0;i<n;i++){
    const u=(i+.5)*w/n
    f.panel(u-.25,u+.25,h-5.35,h-4.95,.15,buff)
    if(!curve)f.band(u-.26,u+.26,9.05,9.54,.51,limestone)
  }
  cornice(f,h,cream,curve?.46:.94)
}

function club(f:Wall,h:number){
  const w=f.length,u=w/2
  f.panel(0,w,-2,h,0,0x78635b,3)
  f.panel(0,w,-2,6.8,.02,sand,2)
  f.band(0,w,-1.2,1.06,.18,peach)
  arcade(f,5,1.38,4.52,cream)
  f.panel(u-1.44,u+1.44,.08,4.19,.29,iron)
  for(const dx of [-.65,.65])f.panel(u+dx-.52,u+dx+.52,.34,3.53,.32,glass,5)
  for(const dx of [-1.89,1.89]){
    f.band(u+dx-.31,u+dx+.31,.07,6.75,.68,buff)
    for(let i=0;i<9;i++)f.band(u+dx-.36,u+dx+.36,.53+i*.64,.65+i*.64,.74,cream)
  }
  f.band(0,w,6.43,6.84,.42,buff)
  f.band(u-3,u+3,6.68,7.01,1.1,cream)
  f.sign('COMMERCIAL CLUB',u,6.27,5,.61,.79,'#bc9167','#332313')
  sash(f,7.3,h-5,3,5,limestone,true)
  for(let i=0;i<5;i++){
    const x=(i+.5)*w/5
    f.panel(x-1.05,x+1.05,h-5.34,h-4.72,.17,peach)
    for(let k=-2;k<=2;k++)f.panel(x+.38*k-.13,x+.38*k+.13,h-5.24,h-4.87,.18,k%2?green:cream)
  }
  f.panel(0,w,h-4.58,h,.03,limestone,2)
  windows(f,h-4.58,h-.83,1,10,buff)
  cornice(f,h,green,.95)
}

const stairRun=2.93,tread=.34,rise=1.22,stepCount=7,halfWidth=6.48
const columns=[-6.9,-2.3,2.3,6.9]
function portico(walls:Panels,f:Wall,a:T.Vector2,b:T.Vector2,base:number,h:number){
  const w=f.length,u=w/2,step=rise
  const point=(x:number,y:number,d:number)=>[a.x+(b.x-a.x)*x/w,base+y,a.y+(b.y-a.y)*x/w+d]
  f.panel(0,w,-3,h,0,sand,2)
  f.band(0,w,-.7,step,.24,peach)
  for(let i=-2;i<=2;i++){
    const x=u+i*4.6
    f.band(x-1.55,x+1.55,step,9.05,.26,cream)
    f.panel(x-1.2,x+1.2,step,8.55,.29,bronze)
    for(const dx of [-.57,.57]){
      f.panel(x+dx-.49,x+dx+.49,i%2===0&&i!==0?2.09:step+.1,4.54,.32,glass,1)
      f.panel(x+dx-.49,x+dx+.49,5.42,8.4,.32,glass,1)
    }
    if(Math.abs(i)<2){
      f.panel(x-1.2,x+1.2,3.73,3.86,.36,bronze)
      for(const dx of [-.16,.16])f.band(x+dx-.036,x+dx+.036,2.02,2.71,.46,buff,.35)
    }
    f.band(x-1.67,x+1.67,4.7,5.15,.41,limestone)
    f.band(x-1.79,x+1.79,8.86,9.25,.47,cream)
    if(Math.abs(i)<2)walls.face([point(x-1.76,5.15,.42),point(x+1.76,5.15,.42),point(x,5.89,.42)],cream)
  }
  for(let i=0;i<stepCount;i++)f.band(u-halfWidth,u+halfWidth,-.5,(i+1)*step/stepCount,stairRun-i*tread,limestone)
  for(const offset of columns){
    const x=u+offset
    f.band(x-.77,x+.77,-.45,1.57,2.38,buff,.47)
    f.band(x-.71,x+.71,1.57,1.85,2.22,cream,.8)
    const circle=(i:number,y:number,r:number)=>point(x+Math.cos(i*Math.PI/9)*r,y,1.58+Math.sin(i*Math.PI/9)*r)
    for(let i=0;i<18;i++){
      walls.face([circle(i+1,1.85,.58),circle(i,1.85,.58),circle(i,9.59,.44),circle(i+1,9.59,.44)],i%2?cream:limestone)
    }
    f.band(x-.56,x+.56,9.41,9.9,2.17,limestone,1)
    for(const dx of [-.57,.57]){
      f.band(x+dx-.21,x+dx+.21,9.51,9.91,2.21,cream,1.11)
      f.panel(x+dx-.096,x+dx+.096,9.59,9.78,2.23,buff)
    }
  }
  const r=8.14
  f.band(0,w,9.94,h,.71,buff)
  f.band(u-r,u+r,9.85,h,2.5,limestone)
  f.band(u-r-.22,u+r+.22,h-.24,h+.05,2.73,cream)
  for(let i=-20;i<=20;i++)f.band(u+i*.39-.075,u+i*.39+.075,h-.41,h-.24,2.62,cream,2.45)
  f.sign('SALT LAKE STOCK AND MINING EXCHANGE',u,h-1.03,14.1,.77,2.52,'#c3ab88','#45382c')
  for(const [width,top,d,c] of [[r+.13,2.64,2.5,cream],[r-1.25,2.16,2.53,buff]]){
    walls.face([point(u-width,h+.04,d),point(u+width,h+.04,d),point(u,h+top,d)],c)
  }
  for(const side of [-1,1]){
    const p=point(u+side*(r+.25),h+.01,2.72),q=point(u,h+2.73,2.72)
    const roof=[p,q,[q[0],q[1],q[2]-8.22],[p[0],p[1],p[2]-8.22]]
    walls.face(side<0?roof:roof.reverse(),limestone)
    const edge=[p,q,[q[0],q[1]-.18,q[2]],[p[0],p[1]-.18,p[2]]]
    walls.face(side<0?edge.reverse():edge,cream)
  }
}

function garage(f:Wall,h:number,decks:number,entry:number){
  const w=f.length,dy=h/decks,n=Math.ceil(w/7.4)
  f.panel(0,w,-3,h,0,ink)
  for(let k=0;k<decks;k++){
    const y=(k+1)*dy
    f.band(0,w,y-1.06,y,.4,cement)
    f.panel(0,w,y-1.16,y-1.04,.42,slate)
    for(let i=0;i<n;i++){
      const u=(i+.5)*w/n
      f.panel(u-.84,u+.84,y-1.51,y-1.41,.02,0xffe2aa,4)
    }
  }
  for(let i=0;i<=n;i++){
    const x=i*w/n
    if(entry&&Math.abs(x-entry)<3)continue
    f.band(x-.32,x+.32,-1,h,.53,cement)
  }
  if(entry)gate(f,entry)
}
function gate(f:Wall,u:number){
  f.panel(u-3,u+3,-.52,3.45,.55,ink)
  for(let i=0;i<15;i++)f.panel(u-2.78,u+2.78,i*.2,i*.2+.17,.58,slate)
  f.band(u-3.1,u+3.1,3.27,3.89,.76,cement)
  f.sign('P   PARKING',u,3.63,4.6,.71,.78,'#254c64')
}
function ribbon(f:Wall,h:number,front:boolean,east:boolean,corner:boolean){
  const w=f.length
  f.panel(0,w,-3,h,0,0x8e4d40,3)
  if(w<4)return
  for(let k=1;k<5;k++){
    const y=4.6+(k-1)*(h-4.6)/4
    f.panel(0,w,y+.21,y+2.84,.025,ink)
    const n=Math.round(w/2.53)
    for(let j=0;j<n;j++)f.panel(j*w/n+.05,(j+1)*w/n-.05,y+.37,y+2.69,.04,0x352b26,6)
    f.band(0,w,y+2.82,y+2.95,.17,bronze)
  }
  if(front||east||corner){
    f.panel(.1,w-.1,.24,4.1,.07,glass,1)
    for(let u=.25;u<w;u+=5.8)f.band(u,u+.35,-.57,4.49,.2,brick)
    if(corner)shop(f,.3,w-.3,'324',bronze,'#60372b','#ffebcf',1.5)
    else if(east){
      gate(f,6.7)
      shop(f,w-16,w-2,'SAYONARA',ink,'#202226','#ec6f52',.89)
    }else shop(f,w-21,w-9,'WORK HIVE',slate,'#343637','#ffcd57')
  }else f.panel(1,w-1,-.8,3.61,.03,slate)
}
function secondary(f:Wall,h:number,rows:number,entry:boolean){
  const w=f.length
  if(w<3)return
  if(rows>1)windows(f,4.8,h-.49,rows-1,Math.ceil(w/5.2),bronze)
  if(entry){
    f.panel(w/2-1,w/2+1,-.6,2.78,.08,slate)
    f.panel(w/2+.7,w/2+.78,1,1.32,.12,cement)
    f.band(w/2-1.26,w/2+1.26,2.7,2.88,.6,iron)
  }
}
function mainRow(f:Wall,role:Role,h:number){
  const w=f.length
  if(role==='repair'){
    for(let i=0;i<5;i++)f.panel(i*w/5+.04,(i+1)*w/5,-.22,4.12,.09,i%2?bronze:0x98724e)
    return
  }
  if(role==='cheers')shop(f,.16,w-.16,'CHEERS TO YOU',0x25392e,'#234434','#f6dd92',.7)
  if(role==='eva')shop(f,.26,w-.26,'eva',ink,'#191d1f','#faf5f2')
  if(role==='horse')shop(f,.18,w-.18,'WHITE HORSE',0x36443e,'#e3d8bf','#232724',.91)
  if(role==='books')shop(f,.19,w-.19,'UTAH BOOK & MAGAZINE',red,'#eee2b1','#8e2924')
  if(role==='bodega')shop(f,.24,w-.24,'BODEGA',0x343730,'#2b302e','#ffb855',.71)
  if(role==='jack')shop(f,.22,w-.22,'JACKALOPE',0x52242a,'#381c28','#f6d494',.87)
  if(role==='momo')shop(f,.17,w-.17,'MOMO’S',cream,'#f2d8d7','#512e44')
  f.band(0,w,h-.27,h,.28,limestone)
}
function realty(f:Wall,h:number,north:boolean,east:boolean,west:boolean){
  const w=f.length
  if(!north&&!east&&!west||w<4){secondary(f,h,1,w>20);return}
  f.panel(.09,w-.09,.23,h-1.29,.062,glass,1)
  const n=Math.max(1,Math.round(w/5.85))
  for(let i=0;i<=n;i++){
    const x=i*w/n
    f.band(x-.23,x+.23,-.62,h-.72,.26,peach)
    f.panel(x-.08,x+.08,.42,h-1,.29,cream)
    if(i<n)f.panel(x+.23,x+w/n-.23,h-1.44,h-1.27,.14,buff)
  }
  if(north&&w>60){
    shop(f,43,52,'BORE GLASS',iron)
    shop(f,52.5,62,'SOLE',ink,'#141617','#faf4df')
    shop(f,w-14,w-1,'EIGHT SETTLERS',bronze,'#35291d','#eddcb1',.92)
  }else if(east&&w>20){
    shop(f,.32,8.7,'CHAKRA',ink,'#251825','#eeac6e')
    shop(f,8.87,17,'SHADES',green,'#2c4943','#fce9b0',.98)
    shop(f,17.3,w-.27,'HIMALAYAN KITCHEN',maroon,'#9c3028','#f3dfa5',1.14)
  }else if(west&&w>17)shop(f,4,12,'DEVIL’S GATE',bronze)
  else if(w<7)f.band(.1,w-.1,3.23,3.55,.69,maroon)
  f.band(0,w,h-.72,h-.53,.32,buff)
  f.band(0,w,h-.26,h,.56,bronze)
}
function upperDeck(walls:Panels,y:number){
  // The west half of the pub is an open patio. The higher strip along
  // Cactus is sheltered. Keep the thin supports separate from the parapet.
  const f=walls.wall(V(-147.68,1843.41),V(-134.41,1843.64),y)
  f.band(8.95,13.27,3.35,3.61,0,green,-18.6)
  for(const x of [9.06,13.1]){
    for(let j=0;j<4;j++)f.band(x-.085,x+.085,0,3.38,-j*5.83,ink,-j*5.83-.16)
  }
  for(const side of [f,walls.wall(V(-147.38,1823),V(-147.68,1843.41),y),
      walls.wall(V(-132.9,1842),V(-132.98,1823),y)]){
    side.band(0,side.length,.98,1.08,.07,ink)
    for(let i=0;i<side.length;i+=.47)side.panel(i,i+.05,.02,1,.041,ink)
  }
  for(let j=0;j<3;j++){
    const u=2.1+j%2*4,d=-2.2-j*5.2
    f.band(u-.073,u+.073,0,2.39,d,iron,d-.14)
    f.band(u-1.44,u+1.44,2.35,2.54,d+1.4,j%2?cream:green,d-1.4)
    f.band(u-.8,u+.8,.8,.94,d+.71,bronze,d-.71)
  }
}
function elevation(walls:Panels,role:Role,a:T.Vector2,b:T.Vector2,base:number,h:number){
  const f=walls.wall(a,b,base),w=f.length,x=b.x-a.x,z=b.y-a.y
  const north=-x>Math.abs(z),south=x>Math.abs(z),west=z>Math.abs(x),east=-z>Math.abs(x)
  const corner=Math.abs(x)>3&&Math.abs(z)>3
  const stone=role==='stock'||role==='felt'||role==='hotel'||role==='offices'
  const paint=role==='grand'?0x773c2e:role==='judge'?0x6c463a:role==='pig'?0x684934:
    role==='hotel'?0xd6bd96:role==='felt'?cream:role==='offices'?0xae9d89:
    role==='books'?buff:role==='cheers'?0x73675a:role==='bodega'?0x493331:brick
  if(role==='broadway')return ribbon(f,h,north,east,corner)
  if(role==='garage'||role==='rear'){
    const entry=role==='garage'&&south&&w>30?13:role==='rear'&&west&&w>35?15:0
    return garage(f,h,role==='garage'?6:3,entry)
  }
  if(role==='boston'||role==='newhouse'){
    const court=role==='boston'?south:north
    if(w<3||west&&a.x< -218||court&&w>35)return twin(f,h,west,court,role==='boston')
    f.panel(0,w,-3,h,0,0xa2907a,3)
    return secondary(f,h,12,east)
  }
  if(role==='stock'&&south&&w>20)return portico(walls,f,a,b,base,h)
  if(role==='club'&&north)return club(f,h)
  f.panel(0,w,-3,h,0,paint,stone&&role!=='stock'?2:3)
  f.band(0,w,h-.18,h+.06,.15,iron)
  if(w<3)return
  switch(role){
    case 'stock':
      windows(f,1.82,9.77,2,Math.ceil(w/4.63),buff,true)
      f.band(0,w,9.72,10.03,.43,limestone)
      return
    case 'club':
      f.panel(0,w,-1,h,.02,0x78635b,3)
      f.panel(0,w,-1,6.62,.03,buff,2)
      f.band(0,w,6.49,6.84,.41,cream)
      sash(f,6.84,h-4.68,3,Math.ceil(w/4.5),limestone,true)
      f.panel(0,w,h-4.57,h,.03,limestone,2)
      windows(f,h-4.49,h-.85,1,Math.ceil(w/2.42),buff)
      if(east)arcade(f,7,1.43,4.54,sand)
      else if(west){
        f.band(0,w,-.65,.93,.16,peach)
        for(let i=0;i<4;i++){
          const x=2.1+i*4.58
          f.band(x-1.33,x+1.33,1.82,4.88,.1,limestone)
          f.panel(x-1.12,x+1.12,2.04,4.64,.13,glass,1)
          f.panel(x-.08,x+.08,1.99,4.74,.14,bronze)
        }
        secondary(f,h,1,true)
      }
      cornice(f,h,green,.68)
      return
    case 'judge':
      if(!north&&!west)return secondary(f,h,8,east)
      f.panel(0,w,-2,5.05,.04,limestone,2)
      sash(f,5.17,h-4.52,6,north?13:9,0xb39373)
      sash(f,h-4.24,h-.93,1,north?13:9,cream)
      for(let i=0;i<=(north?13:9);i++){
        const x=i*w/(north?13:9)
        f.band(x-.17,x+.17,5.37,h-4.46,.17,0x835543)
        f.band(x-.3,x+.3,h-4.83,h-4.53,.28,buff)
      }
      f.band(0,w,5,5.36,.37,sand)
      f.band(0,w,h-4.44,h-4.23,.28,cream)
      if(north){
        shop(f,.4,11,'JIMMY JOHN’S',ink,'#151414','#ffdfd0',.91)
        shop(f,11.3,22.2,'FedEx Office',slate,'#422d7a','#ffdfad')
        shop(f,22.6,31,'LEMONSHARK',ink,'#30342f','#ffcf53')
        shop(f,31.3,w-.4,'JUDGE BUILDING',bronze,'#604d37','#f6e5bb',1.26)
      }else for(let i=0;i<4;i++)shop(f,w*i/4+.37,w*(i+1)/4-.37,'',iron)
      cornice(f,h,limestone,.86)
      return
    case 'shops':
      if(!north)return secondary(f,h,3,south)
      windows(f,4.8,h-.74,2,6,cream,true)
      if(a.x> -140){
        shop(f,.3,9.1,'RICH’S',red,'#9f2221','#fbe3a8',.97)
        shop(f,9.35,w-.25,'JUNIOR’S TAVERN',ink,'#282122','#ffdb79',.82)
      }else{
        shop(f,.32,8)
        shop(f,8.3,w-.32,'STRADA',bronze,'#483526','#fbdabb',1.08)
      }
      cornice(f,h,bronze)
      return
    case 'felt':
      if(!west)return secondary(f,h,5,east)
      windows(f,5.1,14.92,3,6,limestone,true)
      arcade(f,6,15.24,3.62,limestone)
      for(let j=0;j<=6;j++)f.band(w*j/6-.14,w*j/6+.14,.24,17.85,.32,cream)
      shop(f,.32,7.1,'FELT',ink,'#1c2424','#ffdf98',.79)
      shop(f,7.36,12.82,'335',bronze)
      shop(f,13.06,w-.27,'',ink)
      cornice(f,h,limestone,.72)
      return
    case 'grand':
      if(!west&&!south)return secondary(f,h,5,east)
      sash(f,5.38,h-1.43,4,west?8:14,0xa47a5b,true)
      for(let i=1;i<4;i++){
        const y=5.38+i*(h-6.81)/4
        f.band(0,w,y-.14,y+.09,.19,0x8d4636)
      }
      f.band(0,w,5.1,5.38,.26,buff)
      for(let i=0;i<w-1.3;i+=1.45)f.panel(i+.3,i+1.21,h-1.31,h-.94,.11,i%2>1?buff:green)
      if(west){
        shop(f,.4,12.8,'MOTHER',maroon,'#461926','#efd1a3')
        shop(f,13.1,21.6,'ARRAY SALON',ink)
        shop(f,21.98,w-.3,'NEW GRAND',bronze,'#493527','#f5d49c',1.63)
      }else{
        shop(f,.37,8,'',ink)
        shop(f,8.4,23.7,'QUARTERS',ink,'#301937','#eb9adc',1.16)
        shop(f,24.1,32.2,'',slate)
        shop(f,32.54,w-.3,'THE GREEN ROOM',green,'#1f362a','#e5c992')
      }
      cornice(f,h,bronze,.78)
      return
    case 'hotel':
      if(north){
        f.panel(.25,w-.25,8.12,h-.27,.047,0x4f4139)
        f.sign('HOTEL PLANDOME',w/2,11.21,w-1.21,3.36,.081,'#504339','#d7c8a4')
        return
      }
      if(west)return secondary(f,h,3,false)
      sash(f,4.94,h-1.27,2,east?5:8,cream)
      for(let i=0;i<=(east?5:8);i++){
        const x=i*w/(east?5:8)
        f.band(x-.19,x+.19,4.56,h-1.11,.22,cream)
        f.band(x-.32,x+.32,h-1.44,h-.87,.33,limestone)
      }
      if(east){
        shop(f,.3,9,'SANTO TACO',red,'#b34224','#fff1b2',.88)
        shop(f,9.3,w-.23,'PERRY’S BARBERSHOP',ink)
      }else{
        shop(f,.3,10)
        shop(f,10.3,17.8,'PLANDOME',bronze,'#37281f','#ffddb2',.93)
        shop(f,18.2,w-.36)
      }
      cornice(f,h,slate,.78)
      return
    case 'realty':return realty(f,h,north,east,west)
    case 'pie':
      if(east){
        shop(f,.18,6.22,'AREMPA’S',0xa54524,'#e59935','#401c18',.67)
        shop(f,6.42,12.42,'LOST ART TATTOO',ink,'#261619','#fbd9ad')
        shop(f,12.65,19.1,'PIE HOLE',red,'#ad2d1d','#ffea9b',.9)
        shop(f,19.3,w-.22,'INTERNATIONAL',ink,'#121a26','#f9ddaa')
      }else if(south){
        f.panel(2,20,.87,4.26,.05,0x416c67)
        shop(f,5,13,'EARTH & STONES',green)
        shop(f,w-9,w-.4,'',0x9e4a24)
      }else secondary(f,h,1,west)
      return
    case 'ontop':
      if(east)shop(f,.37,w-.37,'ON TOP',ink,'#132134','#f5b765',.89)
      else secondary(f,h,1,west)
      return
    case 'pig':
      if(south||east){
        shop(f,.46,w-.44,south?'THE GREEN PIG PUB':'GREEN PIG',0x2d4936,'#183925','#fff1a0',.88)
        f.band(0,w,4.76,5.18,.42,green)
      }else secondary(f,h,1,west)
      return
    case 'boiler':
      if(north)shop(f,4,w-3,'BOILER ROOM',iron,'#341c14','#efaf5a')
      else secondary(f,h,1,west)
      return
    case 'xmission':
    case 'offices':
      windows(f,4.53,h-.21,1,Math.ceil(w/3.8),slate,true)
      if(south||west){
        f.panel(.3,w-.3,.46,3.8,.05,glass,1)
        for(let u=.45;u<w;u+=3.2)f.band(u,u+.22,0,4.31,.22,iron)
        if(south)shop(f,w/2-4,w/2+4,role==='xmission'?'XMission':'',ink,'#20242a','#b9d947',.77)
      }else secondary(f,h,1,north)
      return
    default:
      if(role==='momo'?south:role==='jack'?east:west)mainRow(f,role,h)
      else secondary(f,h,1,role==='momo'?north:role==='jack'?west:east)
  }
}

function plant(walls:Panels,box:number[],base:number,top:number){
  const [x,z,r,b]=box
  const f=walls.wall(V(x,b),V(r,b),base)
  f.band(0,r-x,0,top-base,0,slate,z-b)
  walls.wall(V(r,z),V(x,z),base).panel(0,r-x,0,top-base,0,cement)
  for(let u=.24;u<r-x;u+=1.24)f.panel(u,u+.11,0,top-base,.03,ink)
}
function chimney(walls:Panels,base:number){
  const {x,z,rise}=heights.boiler.flue
  const arc=(i:number,r:number,y:number)=>[x+Math.cos(i*Math.PI/8)*r,base+y,z+Math.sin(i*Math.PI/8)*r]
  for(let i=0;i<16;i++){
    walls.face([arc(i+1,1.31,-.4),arc(i,1.31,-.4),arc(i,.82,rise),arc(i+1,.82,rise)],brick,3)
    walls.face([arc(i+1,.94,rise-.53),arc(i,.94,rise-.53),arc(i,.94,rise),arc(i+1,.94,rise)],bronze)
    walls.face([arc(i,.94,rise),arc(i,0,rise),arc(i+1,.94,rise)],ink)
  }
}
function lowRoof(walls:Panels,pts:T.Vector2[],base:number,h:number){
  for(const tri of T.ShapeUtils.triangulateShape(pts,[])){
    walls.face(tri.reverse().map(i=>[pts[i].x,base+h,pts[i].y]),slate)
  }
  pts.forEach((a,i)=>{
    const f=walls.wall(a,pts[(i+1)%pts.length],base)
    f.panel(0,f.length,-3,h,0,brick,3)
  })
}

export function exchangeBlock(ground:GroundHeight){
  const walls=new Panels('bold 49px Georgia')
  const refined:Partial<Record<Role,number[][]>>=street.refined
  const steps:Partial<Record<Role,{upper:number[][],low:number[][]}>>=street.steps
  let rendered=false
  let stock:Breakable|undefined
  const [a,b]=street.refined.stock.slice(2,4),center=(a[0]+b[0])/2
  const front=(x:number)=>a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])
  const [cx,cz]=heights.stock.curb
  const level=ground(cx,cz)
  function walkHeight(x:number,z:number){
    if(!stock||Math.abs(x-center)>halfWidth||stock.members?.[0].removed)return
    const d=z-front(x)
    if(d<0||d>stairRun)return
    const k=Math.min(stepCount,Math.floor((stairRun-d)/tread)+1)
    return level+rise*k/stepCount
  }
  function model(pts:T.Vector2[],minX:number,minZ:number,maxX:number,maxZ:number){
    if(minX< -225||maxX> -21||minZ<1640||maxZ>1845)return
    const role=roles.get([minX,minZ,maxX,maxZ].map(v=>Math.round(v*10)).join(','))
    if(!role)return
    rendered=true
    const target:Breakable={kind:'building'}
    const {curb,samples}=heights[role],base=ground(curb[0],curb[1])
    const h=role==='pig'?samples[2].rise:samples[0].rise,roofY=base+h
    const rising=steps[role],outline=refined[role]
    const footprint=outline?ring(outline):pts
    const roofPts=rising?ring(rising.upper):footprint
    let maxY=base+Math.max(...samples.map(p=>p.rise))
    walls.capture(target,()=>{
      if(rising)lowRoof(walls,ring(rising.low),base,samples[1].rise)
      roofPts.forEach((a,i)=>elevation(walls,role,a,roofPts[(i+1)%roofPts.length],base,h))
      if(role==='stock'){stock=target;maxY=roofY+2.73}
      else if(role==='pig')upperDeck(walls,roofY)
      else if(role==='boiler'){
        chimney(walls,base)
        maxY=base+heights.boiler.flue.rise
      }
      else for(const sample of samples){
        if(sample.box&&sample.rise>h)plant(walls,sample.box,roofY,base+sample.rise)
      }
    })
    return {roofY,roofPts,maxY,target,rings:[footprint],raised:false}
  }
  function build(dusk:{value:number},obstacles:BuildingBounds[]){
    if(stock){
      // At the portico stop cars on the bottom tread, let walkers climb
      // to all three doors and keep the four stone plinths solid.
      const target=stock
      const block=(x:number,r:number,depth:number,top:number,vehiclesOnly=false)=>{
        const b={minX:x-r,maxX:x+r,minZ:front(x),maxZ:front(x)+depth,maxY:level+top,target,vehiclesOnly}
        target.members!.push(b)
        obstacles.push(b)
      }
      block(center,halfWidth,stairRun,rise,true)
      block(center,halfWidth,.35,4.6)
      for(const dx of columns)block(center+dx,.77,2.38,9.85)
    }
    if(rendered){
      for(const [x,z] of street.poles){
        const target:Breakable={kind:'fixture'},base=ground(x,z)
        walls.capture(target,()=>{
          const f=walls.wall(V(x-.09,z),V(x+.09,z),base)
          f.band(0,.18,-.29,9.16,.09,cement,-.09)
          f.band(-.17,.35,-.29,.43,.26,slate,-.26)
          f.band(.02,1.85,7.55,8.83,.025,maroon,-.025)
          f.panel(.02,1.85,8.08,8.32,.03,cream)
        })
        obstacles.push({minX:x-.2,maxX:x+.2,minZ:z-.2,maxZ:z+.2,maxY:base+9.16,target})
      }
      // Keep cleared parcels clear of invented façades and physical shop doors.
      for(const [x,z,r,b,side] of [[-222.9,1688.1,-222.7,1701.6,'west'],
          [-22.3,1732.75,-22.1,1742.9,'east'],[-121.6,1641,-92.2,1641.2,'north']] as const){
        const base=ground(x,z),target:Breakable={kind:'fixture'}
        walls.capture(target,()=>{
          const f=side==='west'?walls.wall(V(x,z),V(x,b),base):side==='east'?
            walls.wall(V(r,b),V(r,z),base):walls.wall(V(r,z),V(x,z),base)
          f.panel(0,f.length,-.36,1.92,0,0x3f5053)
          const back=side==='west'?walls.wall(V(r,b),V(r,z),base):side==='east'?
            walls.wall(V(x,z),V(x,b),base):walls.wall(V(x,b),V(r,b),base)
          back.panel(0,f.length,-.36,1.92,0,slate)
          for(let j=0;j<f.length;j+=2.2)f.band(j,j+.075,-.35,2.03,.09,cement,-.17)
          f.band(0,f.length,1.9,1.98,0,cement,-.2)
        })
        obstacles.push({minX:x,minZ:z,maxX:r,maxZ:b,maxY:base+2.03,target})
      }
    }
    const group=walls.build(dusk)
    group.name='Exchange Place · Main to State'
    return group
  }
  return {model,build,walkHeight}
}
