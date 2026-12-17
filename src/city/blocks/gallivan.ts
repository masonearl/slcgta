import * as T from 'three'
import type {Breakable} from '../../game/breakables'
import type {BuildingBounds} from '../buildings'
import type {GroundHeight} from '../terrain'
import heights from '../../../docs/blocks/gallivan-heights.json'
import inventory from './gallivan.json'
import street from './gallivan-street.json'
import {Panels} from './panels'
import {shop,windows} from './storefront'
import {plaza,bridge} from './gallivan-plaza'

type Role=keyof typeof heights
type Wall=ReturnType<Panels['wall']>
const parts=new Map(inventory.buildings.flatMap(b=>b.parts.map(([key,r])=>[key,{role:r as Role,owner:b.way}] as const)))
const V=(x:number,z:number)=>new T.Vector2(x,z)
const cream=0xeadfc9,ivory=0xf3ecdd,stone=0xc7b399,rose=0xb47762,red=0x934f40,clay=0x944e32
const blue=0x304d60,deep=0x192937,steel=0x545b5f,pewter=0x879397,ink=0x242528,gold=0xd4a962,lit=0xffe2af

function direction(a:T.Vector2,b:T.Vector2){
  const x=b.x-a.x,z=b.y-a.y
  return {north:-x>Math.abs(z),south:x>Math.abs(z),west:z>Math.abs(x),east:-z>Math.abs(x)}
}
function entry(f:Wall,u:number,w:number,name:string,paint=ink){
  shop(f,u-w/2,u+w/2,'',paint)
  f.band(u-w/2-.1,u+w/2+.1,3.09,3.37,1.28,paint)
  f.sign(name,u,3.96,w-.31,.88,.36)
  for(const side of [-1,1]){
    const x=u+side*(w/2-.23)
    f.panel(x-.065,x+.065,1.68,2.71,.24,lit,4)
  }
}
function ramp(f:Wall,u:number,w:number){
  f.panel(u-w*.5-.15,u+w*.5+.15,-.26,3.53,.35,steel)
  f.panel(u-w*.5,u+w*.5,-.22,3.34,.37,0x12161a)
  f.band(u-w*.5-.12,u+w*.5+.12,3.29,3.63,.79,ink)
  for(let i=-2;i<=2;i++)f.panel(u+i-.21,u+i+.21,3.37,3.48,.81,i%2?gold:ivory,4)
  f.sign('P   PARKING',u,4.13,4.09,.87,.57,'#184066')
}
function porthole(f:Wall,u:number,y:number,r:number,depth:number){
  f.arch(u,y,r,.15,depth,cream,deep)
  // Lower semicircle shares the upper arch's radius and tangent.
  for(let i=0;i<25;i++){
    const v=r*(i+.5)/25
    const a=Math.sqrt(r*r-v*v),b=Math.sqrt((r+.15)**2-v*v)
    f.panel(u-b,u+b,y-v-r/40,y-v+r/40,depth+.06,cream)
    f.panel(u-a,u+a,y-v-r/40,y-v+r/40,depth+.08,deep,1)
  }
  f.panel(u-.38*r,u+.38*r,y-r-.11,y-r+.01,depth+.09,cream)
}

// One Utah Center. The pink stone piers continue into four gable ends
// around the central pyramid. The southwest and northeast wings are glass.
function oneUtah(f:Wall,role:Role,h:number,a:T.Vector2,b:T.Vector2){
  const {north,west,east,south}=direction(a,b),w=f.length
  const base=role.startsWith('utah'),glass=role==='glassSW'||role==='glassNE'||role==='pyramid'
  f.panel(0,w,-3,h,0,glass?deep:rose,glass?1:2)
  f.band(0,w,h-.36,h+.05,.19,base?stone:red)
  if(w<.64)return
  const n=Math.max(1,Math.round(w/(base?4.6:3.96))),pitch=w/n
  if(base){
    f.panel(0,w,-.16,h-1.19,.026,deep,1)
    for(let i=0;i<n;i++){
      const x=i*pitch
      f.band(x,x+.53,-.24,h-.5,.32,rose)
    }
    f.band(0,w,3.94,4.49,.41,rose)
    if(role==='utahLobby'&&west&&w>17)entry(f,w*.51,10.64,'ONE UTAH CENTER',red)
    if(south&&w>16)entry(f,w*.5,7.8,'201 SOUTH MAIN',red)
    return
  }
  if(!glass){
    for(let y=5.57;y<h-2.32;y+=3.96){
      f.panel(.17,w-.17,y,y+2.23,.033,deep,1)
      f.panel(.17,w-.17,y-.09,y+.04,.08,red)
    }
    for(let i=0;i<=n;i++){
      const x=i*pitch
      f.panel(x-.24,x+.24,4.63,h-.57,.081,rose,2)
      f.panel(x-.057,x+.057,4.63,h-.57,.099,0xd8a18b)
    }
  }else{
    for(let y=4.71;y<h-.62;y+=3.96)f.panel(0,w,y,y+.13,.038,ink)
    for(let i=0;i<n*2;i++)f.panel(i*pitch/2,i*pitch/2+.063,0,h-.38,.06,steel)
  }
  f.panel(0,w,-.16,4.37,.12,deep,1)
  for(let i=0;i<n;i++)f.band(i*pitch,i*pitch+.48,-.25,4.72,.34,red)
  if(role==='gableN'&&north&&w>11){
    shop(f,w/2-4.43,w/2+4.43)
    f.sign('CHASE',w/2,5.06,6,.9,.36,'#1a4370')
  }
  if((role==='glassSW'&&west||role==='glassNE'&&north)&&w>6){
    entry(f,w/2,Math.min(9,w-.43),'ONE UTAH CENTER',red)
    if(w>6.7)porthole(f,w/2,7.49,1.48,.24)
  }
  if(east&&role==='gableE'&&w>14)entry(f,w/2,7.47,'201',red)
}

function gable(walls:Panels,role:Role,ring:T.Vector2[],eaves:number,peak:number){
  const xs=ring.map(p=>p.x),zs=ring.map(p=>p.y)
  const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...zs),b=Math.max(...zs)
  const corners=[V(l,t),V(l,b),V(r,b),V(r,t)]
  const across=role==='gableE'||role==='gableW'
  const ridge=(p:T.Vector2)=>across?[p.x,peak,(t+b)/2]:[(l+r)/2,peak,p.y]
  for(let i=0;i<4;i++){
    const a=corners[i],c=corners[(i+1)%4]
    const row=[[a.x,eaves,a.y],[c.x,eaves,c.y]]
    if((i%2===0)===across){
      walls.face([...row,ridge(a)],rose,2)
      const f=walls.wall(a,c,eaves)
      porthole(f,f.length/2,(peak-eaves)*.33,1.53,.23)
    }else walls.face([...row,ridge(c),ridge(a)],clay)
  }
}

function wells(f:Wall,role:Role,h:number,a:T.Vector2,b:T.Vector2){
  const {west,east,north,south}=direction(a,b),w=f.length
  const rotunda=role==='rotunda',tall=role==='wells'||role.startsWith('shoulder')
  const glazing=role==='drum'?0x263d41:rotunda?0x174355:0x3b6474
  f.panel(0,w,-3,h,0,glazing,1)
  const bays=Math.max(1,Math.round(w/4.35)),pitch=w/bays
  if(role==='drum')return
  for(let i=0;i<bays;i++){
    const u=i*pitch
    f.panel(u,u+.055,.08,h,.043,steel)
    if(pitch>2){
      f.panel(u+pitch/2,u+pitch/2+.055,0,h,.041,steel)
      if(tall)f.band(u-.14,u+.14,.12,h,.23,0xa4b2b7)
    }
  }
  for(let y=4.98;y<h-.42;y+=4.62){
    f.panel(0,w,y-.18,y+.069,.059,0x728a93)
    f.panel(0,w,y-.27,y-.15,.081,ink)
  }
  f.band(0,w,h-.46,h+.12,.37,0x618080)
  if(w<2.52)return
  if(west&&w>25){
    const u=a.y<1555?w-5.76:5.76
    f.band(u-5.41,u+5.41,.14,9.34,.4,steel)
    f.panel(u-5.25,u+5.25,.29,9.13,.43,deep,1)
    for(let i=-3;i<=3;i++)f.band(u+i*1.53-.055,u+i*1.53+.055,.1,9.45,.58,pewter)
    f.band(u-5.7,u+5.7,3.8,4.23,1.64,steel)
    // One office lobby and one bank entrance flank the Main Street fold.
    for(const d of [-1,1]){
      const x=u+1.06*d
      f.panel(x-.99,x+.99,-.2,3.23,.62,ink)
      f.panel(x-.88,x+.88,.14,3.12,.64,deep,1)
      f.band(x-.05,x+.05,.98,1.62,.74,pewter,.63)
    }
    if(a.y<1555){
      f.sign('299   SOUTH MAIN',u,4.89,7.18,1.07,.65,'#303d44')
      f.sign('WELLS FARGO',w/2,h-3.15,16.43,2.48,.37,'#344e54','#f5eee1')
    }else f.sign('WELLS FARGO',u,4.93,8.5,1.31,.65,'#862526','#ffda79')
  }else if(south&&role==='south1'){
    shop(f,w*.55-4.86,w*.55+4.86,'',ink,'','',1.18)
    f.sign('WELLS FARGO',w*.55,4.09,9.48,1.23,.55,'#9a2027','#ffdc72')
  }else if(east&&role==='south2'&&w>10)entry(f,w/2,6.67,'caffe d’bolla')
  else if(rotunda&&north&&w>4)entry(f,w*.5,Math.min(w-.11,7.03),'APPLE SPICE')
}

// Brooks Arcade's chamfer is an actual edge of the footprint. Each street
// elevation carries a row of recessed paired windows with stone arches.
function arcade(f:Wall,h:number,a:T.Vector2,b:T.Vector2){
  const {north,west,east,south}=direction(a,b),w=f.length
  const corner=w<5,front=east||south||corner
  const sand=0xc3a58a,brown=0x826649
  f.panel(0,w,-3,h,0,front?sand:0xad7353,front?2:3)
  if(!front){
    windows(f,4.77,h-.6,2,Math.round(w/4.1),brown,true)
    if(north)entry(f,w/2,7.1,'BROOKS ARCADE')
    if(west)for(let u=5;u<w;u+=11.31)f.panel(u-1,u+1,.02,2.87,.14,steel)
    return
  }
  const n=Math.max(1,Math.round(w/4.23)),pitch=w/n
  const spring=h-3.87,middle=(5.4+spring)/2
  for(let j=0;j<n;j++){
    const u=pitch*(j+.5),r=pitch*.284
    f.panel(u-r-.18,u+r+.18,5.07,spring,.05,brown)
    f.panel(u-r,u+r,5.21,spring,.074,deep,1)
    f.arch(u,spring,r,.22,.103,0xe0c5a6,deep)
    f.panel(u-.071,u+.071,5.18,spring+.03,.18,ink)
    f.panel(u-r,u+r,spring-.19,spring,.17,ink)
    // A stone spandrel separates the two storeys. Dark transoms, sills
    // and alternating blocks give each arched opening a visible reveal.
    f.band(u-r-.2,u+r+.2,middle-.93,middle+.88,.216,sand)
    for(const bottom of [5.22,middle+.87]){
      f.band(u-r-.27,u+r+.27,bottom-.19,bottom+.09,.32,stone)
      f.panel(u-r,u+r,bottom+.8,bottom+.91,.183,ink)
      f.panel(u-r,u+r,bottom+.1,bottom+.26,.187,brown)
    }
    f.band(u-r-.18,u+r+.18,middle-.99,middle-.79,.28,brown)
    f.panel(u-r+.07,u+r-.07,middle-.56,middle+.57,.24,0xb39373,2)
    for(const side of [-1,1]){
      const v=u+side*r
      f.band(v-.077,v+.077,5.22,spring,.17,brown)
      f.band(v-.19,v+.19,spring-.17,spring+.1,.33,stone)
    }
    f.band(u-r-.26,u+r+.26,4.87,5.16,.29,0xd9bda0)
    const x=j*pitch
    f.band(x-.24,x+.24,-.2,h-1.33,.21,sand)
    f.band(x-.33,x+.33,spring-.04,spring+.18,.31,cream)
    f.band(x-.31,x+.31,.03,.67,.36,brown)
  }
  f.band(0,w,4.42,4.71,.31,brown)
  f.band(0,w,h-1.72,h-1.48,.43,stone)
  f.band(0,w,h-1.38,h-1.09,.36,0x987a60)
  for(let u=.07;u<w-.16;u+=.39)f.panel(u,u+.17,h-.97,h-.62,.29,brown)
  f.band(0,w,h-.59,h-.25,.58,stone)
  f.band(0,w,h-.21,h+.14,.45,brown)
  if(corner){
    shop(f,.12,w-.12)
    return
  }
  // Storefront widths estimated between the mapped tenant centres.
  if(east){
    const x=(z:number)=>a.y-z
    for(const [l,r,name] of [[0,x(1582),'BEANS & BREWS'],[x(1582),x(1563),'CELTIC BANK'],
          [x(1563),w,'MONARCA']] as const)shop(f,l+.23,r-.23,name,ink,'#272429','#f6d8a1',.92)
    f.sign('CELTIC BANK',11.25,h-.71,15.33,1.63,.68,'#2a313e')
  }else if(south){
    shop(f,.19,10.62,'The Robin’s Nest',ink,'#4d4036')
    shop(f,10.89,w-10.5)
    shop(f,w-10.21,w-.2,'Charles Schwab',ink,'#246382')
    f.sign('CELTIC BANK',w-10.4,h-.71,14.95,1.63,.68,'#2a313e')
  }
}

function hotel(f:Wall,h:number,a:T.Vector2,b:T.Vector2,upper:boolean){
  const {north,east,west,south}=direction(a,b),w=f.length
  const sand=0xe0c4a0,trim=0xd4d0c4
  if(upper){
    const n=Math.max(1,Math.round(w/3.58)),pitch=w/n
    f.panel(0,w,9.64,h,0,sand,2)
    if(w<3.4)return
    for(let i=0;i<n;i++){
      const l=pitch*i,r=l+pitch,c=(l+r)/2
      if(i%3!==1&&w>9){
        f.panel(l+.29,r-.29,10.1,h-1.95,.05,0x68818d,1)
        for(let j=0;j<8;j++){
          const y=10.1+(h-12.05)*j/8
          f.panel(l+.28,r-.28,y,y+.43,.09,0x8d9c9c)
        }
      }else for(let j=0;j<8;j++){
        const y=10.65+(h-12.13)*j/8
        f.panel(c-.92,c+.92,y,y+1.72,.04,steel)
        f.panel(c-.79,c+.79,y+.11,y+1.59,.09,blue,1)
      }
    }
    f.band(0,w,h-1.36,h-.91,.4,trim)
    if(north||south||w>14){
      f.band(-.25,w+.25,h-.68,h-.25,1.06,0xb6ac98)
      for(let i=.4;i<w;i+=3.42)f.band(i,i+.14,h-2.93,h-.56,.61,cream)
    }
    if(north&&w>16)f.sign('Marriott',w/2,h-2.43,10.46,2.03,.83,'#dfc7ac','#91283f')
    return
  }
  f.panel(0,w,-3,h,0,trim,2)
  f.band(0,w,h-.39,h+.12,.45,ivory)
  if(w<3.9)return
  const n=Math.max(1,Math.round(w/5))
  for(let i=0;i<n;i++){
    const l=i*w/n+.39,r=(i+1)*w/n-.39
    f.panel(l,r,.4,4.25,.049,blue,5)
    f.panel(l,r,5.12,h-1.16,.053,deep,1)
    f.panel((l+r)/2-.085,(l+r)/2+.085,.28,h-1.01,.104,steel)
    f.band(l-.64,l-.12,-.1,h-.38,.32,ivory)
  }
  if(east&&a.y>=1459&&b.y<=1450){
    entry(f,w/2,7.93,'Marriott')
    f.band(-1,w+1,4.12,4.69,4.15,steel)
    f.sign('Marriott',w*.5,4.87,7.1,1.28,4.2,'#692836')
    for(let i=0;i<=10;i++)f.panel(i*w/10-.092,i*w/10+.092,4.19,4.29,4.22,lit,4)
  }
  if(west&&a.y<1454&&b.y>1454)entry(f,1454-a.y,8.09,'CUPBOP')
  if(south&&a.x< -37.1&&b.x> -37.1)ramp(f,-37.11-a.x,6.49)
}

function deck(f:Wall,h:number,a:T.Vector2,b:T.Vector2,shops:Wall){
  const {north,south,west,east}=direction(a,b),w=f.length
  const count=Math.max(1,Math.round(w/6.32)),step=(h-5.4)/5
  const unit=(l:number,r:number,name:string,bg:string)=>{
    shop(shops,l,r,'',ink,bg,'#fff5d6',name?1.14:0)
    if(name)shops.sign(name,(l+r)*.5,4.04,Math.min(r-l-.12,Math.max(4.4,name.length*.65)),.94,.48,bg)
  }
  f.panel(0,w,-3,h,0,0x171c1e)
  for(let j=0;j<6;j++){
    const y=5.4+j*step
    f.band(0,w,y-.89,y+.09,.23,0xc6c5bf)
    f.panel(0,w,y-.95,y-.81,.29,pewter)
    if(j)for(let i=0;i<count;i++){
      const u=(i+.5)*w/count
      f.panel(u-.76,u+.76,y-1.18,y-1.11,.057,lit,4)
    }
  }
  for(let i=0;i<=count;i++){
    const u=i*w/count
    f.band(u-.21,u+.21,-.24,h,.25,ivory)
    for(let j=1;j<=5;j++){
      const y=5.4+j*step
      f.panel(u-.4,u+.4,y-1.21,y-.86,.21,stone)
    }
  }
  if(south&&w>70){
    const units:[number,number,string,string][]=[
      [0,9.5,'','#282726'],[9.5,26.3,'SPITZ','#ae3f25'],[36.7,51,'RAMEN 930','#55241e'],
      [51,65,'','#253135'],[65,77,'BOBA GURU','#756247'],[77,84,'OZORA','#292829']]
    for(const [l,r,name,bg] of units)unit(l+.2,r-.2,name,bg)
    ramp(f,-131.7-a.x,8.04)
    ramp(f,-76.57-a.x,6.08)
    // Tall stair screen at the east end of the Broadway frontage.
    f.panel(w-8,w-.34,4.97,h-.39,.3,0x3e747d,1)
    for(let j=0;j<=5;j++)f.panel(w-8,w-.34,4.97+j*step,5.18+j*step,.36,steel)
    f.sign('P',w-4.29,h-3.67,3.51,3.54,.41,'#285471')
  }else if(north&&w>60){
    for(let i=0;i<6;i++){
      const l=i*w/6
      unit(l+.24,l+w/6-.24,i===1?'FROM SCRATCH':i===2?'ABM':'','#332a24')
    }
  }else if(west&&w>40){
    entry(shops,12.75,7.36,'EMBERS')
    entry(shops,27.39,9.14,'THE BUREAU')
  }else if(east&&w>19){
    for(let j=2;j<w-3;j+=8.14)f.panel(j,j+3.23,.03,3.53,.18,steel)
  }
}

function plazaBuilding(f:Wall,h:number,role:Role,a:T.Vector2,b:T.Vector2){
  const {north,south,west,east}=direction(a,b),w=f.length
  const hall=role==='hall',kiosk=role==='kiosk',shops=role==='cafes'
  f.panel(0,w,-3,h,0,hall?0x686966:kiosk?red:stone,hall?2:shops?3:2)
  f.band(0,w,h-.27,h+.07,.27,hall?steel:0x537065)
  if(hall){
    f.panel(.27,w-.27,.17,4.12,.056,blue,5)
    f.panel(.57,w-.57,4.85,h-.84,.066,deep,1)
    const n=Math.ceil(w/2.39)
    for(let i=0;i<n;i++){
      const x=w*i/n
      f.panel(x,x+.127,.13,h-.68,.118,ink)
    }
    f.band(0,w,4.43,4.65,.81,steel)
    if(north||south){
      entry(f,w*.54,8.4,'GALLIVAN HALL')
      f.band(0,w,5.67,5.76,.89,pewter,.76)
      for(let u=.23;u<w;u+=1.8)f.panel(u,u+.068,4.61,5.74,.86,steel)
    }else if(east){
      for(let j=0;j<22;j++){
        const u=2.46+.47*j
        f.band(u,u+.47,0,.2*(j+1),2.32,0xacaea8)
      }
    }
  }else if(shops){
    // Three recessed entrances alternate with projecting shop windows.
    if(south){
      const name=a.x< -110?'KAFÉ MAMAI':a.x< -102?'SAWADEE 2GO':'SLC PUB'
      if(w>4){
        shop(f,.09,w-.09,name,ink,a.x< -110?'#225447':a.x< -102?'#342832':'#48382b','#ffe7ae',.81)
      }else if(w>2.6)shop(f,.04,w-.04,a.x< -106?'MONKEYWRENCH':'')
    }else if(w>6)windows(f,.12,h-.37,1,Math.round(w/3),steel,true)
  }else if(kiosk){
    f.panel(.43,w-.43,.83,h-.62,.09,deep,1)
    f.panel(w/2-.063,w/2+.063,.76,h-.58,.12,steel)
    f.band(0,w,h-.56,h-.19,.49,ink)
    if(north)f.sign('GALLIVAN',w/2,h-.37,4.2,.58,.55)
  }else if(w>9){
    // The stage front is drawn across the curved projections below.
    if(east||west){
      f.band(.21,w-.21,h-1.28,h-.92,.49,cream)
      f.band(w/2-2.4,w/2+2.4,2.85,3.12,.89,steel)
      f.panel(w/2-1.36,w/2+1.36,.01,2.81,.056,0x5e5449)
    }else if(south){
      windows(f,1,5.13,1,5,steel)
      f.sign('GALLIVAN CENTER',w*.5,6.09,12.12,1.23,.34,'#435a54')
    }
  }
}

function stageFront(walls:Panels,base:number,h:number){
  const z=1466.16,mid=-112.13,w=20.34
  const f=walls.wall(V(mid+w/2,z),V(mid-w/2,z),base)
  const top=Math.min(8.6,h*.71)
  f.panel(0,w,-.27,top+1.82,0,cream,2)
  f.panel(1.52,w-1.52,.54,top,.069,0x17151c)
  for(let i=0;i<12;i++){
    const u=1.99+i*1.48
    f.band(u-.09,u+.09,.73,top,.147,0x3e3235)
    f.band(u-.27,u+.27,top-.57,top-.22,.57,ink)
    f.panel(u-.175,u+.175,top-.53,top-.29,.59,i%2?lit:0x89b9dc,4)
  }
  for(const x of [1.58,w-2.79]){
    for(let i=0;i<5;i++)f.band(x,x+1.21,top-2.98+.51*i,top-2.51+.51*i,.64,0x323338)
  }
  f.band(1.1,w-1.1,-.3,.78,.89,0x736457)
  for(const d of [.3,.6,.9])f.band(7,w-7,-.08,.81-.83*d,.89+d,stone)
  f.band(-.17,w+.17,top,top+.72,1.1,stone)
  f.band(0,w,top+.72,top+1.45,.95,cream)
  f.sign('GALLIVAN CENTER',w/2,top+.81,11.13,.92,1.19,'#d9cdb9','#353d39')
  // Shallow barrel roof and concentric trim across the proscenium.
  function arc(i:number,y:number,r:number,end:number){
    const a=Math.PI*i/32
    return [mid+r*Math.cos(a),base+y+Math.sin(a)*r*.39,end]
  }
  for(let i=0;i<32;i++){
    const y=top+1.28
    walls.face([arc(i,y,0,z),arc(i+1,y,9,z),arc(i,y,9,z)],cream,2)
    for(const r of [7.78,9])walls.face([arc(i,y,r,z-.27),arc(i+1,y,r,z-.27),
      arc(i+1,y,r+.44,z-.27),arc(i,y,r+.44,z-.27)],0x68857b)
    walls.face([arc(i,y,9.44,z),arc(i+1,y,9.44,z),arc(i+1,y,9.44,z+24),arc(i,y,9.44,z+24)],0x53746c)
  }
}

function pyramid(walls:Panels,l:number,t:number,r:number,b:number,y:number,tip:number,color:number){
  const corners=[[l,y,t],[l,y,b],[r,y,b],[r,y,t]],peak=[(l+r)*.5,tip,(t+b)*.5]
  corners.forEach((p,i)=>walls.face([p,corners[(i+1)%4],peak],color))
}

export function gallivanBlock(ground:GroundHeight){
  const walls=new Panels('bold 51px Arial'),targets=new Map<number,Breakable>()
  const drawn=new Set<Role>()
  function model(pts:T.Vector2[],minX:number,minZ:number,maxX:number,maxZ:number){
    if(minX< -224||maxX> -20||minZ<1399||maxZ>1602)return
    const part=parts.get([minX,minZ,maxX,maxZ].map(v=>Math.round(v*10)).join(','))
    if(!part)return
    const {role,owner}=part,record=heights[role]
    drawn.add(role)
    const target:Breakable=targets.get(owner)??{kind:'building',members:[]}
    targets.set(owner,target)
    const base=ground(record.curb[0],record.curb[1])
    const utah=owner===33193517,bank=owner===238255654
    const pitched=role.startsWith('gable')
    const measured=record.samples[0].rise
    // A first-return median on a sloped roof falls between ridge and eaves.
    const h=role==='pyramid'?heights.glassNE.samples[0].rise:
      pitched?measured-3.58:role==='marriott'?heights.marriott.samples[2].rise:measured
    const peak=role==='pyramid'?106.68:pitched?h+7.16:role==='marriott'?heights.marriott.samples[1].rise+1.3:
      role==='stage'?Math.max(h,13.77):role==='kiosk'?h+1.13:role==='deck'?h+2.8:h
    const roofPts=role==='hall'?street.hall.slice(0,-1).map(([x,z])=>V(x,z)):pts
    if(!T.ShapeUtils.isClockWise(roofPts))roofPts.reverse()
    const roofY=base+h,rings=[roofPts]
    walls.capture(target,()=>{
      roofPts.forEach((a,i)=>{
        const b=roofPts[(i+1)%roofPts.length],f=walls.wall(a,b,base)
        if(utah)oneUtah(f,role,h,a,b)
        else if(bank)wells(f,role,h,a,b)
        else {
          // These long storefronts span more than three metres of grade.
          // Anchor each door locally while keeping a single level roof.
          const grade=ground((a.x+b.x)/2,(a.y+b.y)/2)
          const atDoor=walls.wall(a,b,grade)
          if(role==='marriott')hotel(atDoor,roofY-grade,a,b,false)
          else if(role==='brooks')arcade(atDoor,roofY-grade,a,b)
          else if(role==='deck')deck(f,h,a,b,atDoor)
          else if(role==='cafes')plazaBuilding(atDoor,roofY-grade,role,a,b)
          else plazaBuilding(f,h,role,a,b)
        }
      })
      if(pitched)gable(walls,role,pts,roofY,base+peak)
      if(role==='pyramid')pyramid(walls,minX-.89,minZ-.89,maxX+.89,maxZ+.89,roofY,base+peak,0xbc642e)
      if(role==='kiosk')pyramid(walls,minX-.34,minZ-.34,maxX+.34,maxZ+.34,roofY,base+peak,0x547269)
      if(role==='marriott'){
        const tower=pts.filter(p=>p.y<=1489.01)
        const upper=heights.marriott.samples[1].rise
        tower.forEach((a,i)=>{
          const b=tower[(i+1)%tower.length]
          hotel(walls.wall(a,b,base),upper,a,b,true)
        })
        for(const tri of T.ShapeUtils.triangulateShape(tower,[])){
          walls.face(tri.reverse().map(i=>[tower[i].x,base+upper,tower[i].y]),0x878887)
        }
        for(const z of [1399.9,1430.8,1470.5]){
          pyramid(walls,-44.33,z,-19.71,z+17.73,base+upper,base+peak,pewter)
        }
        pyramid(walls,-51.4,1490,-25,1511.2,roofY,roofY+1.64,0xa7b2b7)
      }
      if(role==='stage'){
        const apron=ground(-112.1,1466)
        stageFront(walls,apron,roofY-apron)
      }
      if(role==='deck'){
        for(const x of [-121.6,-111.2,-98.9,-87.7]){
          const f=walls.wall(V(x-1.18,1584.35),V(x+1.18,1584.35),roofY)
          f.band(.97,1.39,0,2.36,.4,steel,-.39)
          f.band(.15,2.14,1.12,2.67,.53,ivory,-.47)
          f.panel(.35,1.98,1.33,2.43,.57,pewter)
        }
      }
      if(role==='wells'){
        // The small two-storey connector is below the city mesh area cutoff.
        const link=street.link.slice(0,-1).map(([x,z])=>V(x,z))
        if(!T.ShapeUtils.isClockWise(link))link.reverse()
        link.forEach((a,i)=>{
          const f=walls.wall(a,link[(i+1)%link.length],base)
          f.panel(0,f.length,-1,9.67,0,blue,1)
        })
        walls.face(link.map(p=>[p.x,base+9.67,p.y]),pewter)
        rings.push(link)
        for(const pad of street.pads){
          walls.face(pad.slice(0,-1).map(([x,z])=>[x,roofY+.12,z]).reverse(),0x646868)
        }
      }
    })
    return {roofPts,roofY,maxY:base+peak,rings,target,raised:false}
  }

  function build(dusk:{value:number},obstacles:BuildingBounds[]){
    if(drawn.has('wells')&&drawn.has('deck'))bridge(walls,ground,obstacles)
    if(drawn.has('stage'))plaza(walls,ground,obstacles)
    const model=walls.build(dusk)
    model.name='Gallivan Center · Main to State'
    return model
  }
  return {model,build}
}
