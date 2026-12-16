import heights from '../../../docs/blocks/social-hall-heights.json'
import * as T from 'three'
import {Parts,material} from '../../game/geometry'
import street from './social-street.json'
import {Panels} from './panels'
import data from './social-hall.json'
import type {GroundHeight} from '../terrain'

const models=new Map(data.buildings.flatMap(b=>b.parts.map(([key,model])=>[key,model] as const)))
const stone=0xd4c6ad, pale=0xefe1c6, iron=0x242b30, pane=0x1e303a, bronze=0x5a4634
const sandstone=0xac8060,steel=0x889396, concrete=0xb5ad9d
const skin:Record<string,number>={
  alta:0xb5835f,tanner:0xd7c5aa,belvedere:0x996a50,meeting:0xd5c9b6,
  bank:0xb0a696,office:0x886052,tires:0xc6c3b9,shop:0x805c46,
  deck:0x615d59,plant:0x83888a,plinth:0xb7ada1
}

export function socialHallBlock(ground:GroundHeight){
  const walls=new Panels(),details=new Parts()
  const tile=material(0x704731),limestone=material(stone),copper=material(0x4e554e)
  function model(pts:T.Vector2[],minX:number,minZ:number,maxX:number,maxZ:number,base:number,top:number){
    if(minX<10||minX>221.3||minZ<916||minZ>1060)return false
    // Match geometry instead of transient OSM extraction order. Unrecognized
    // footprints stay on the ordinary renderer and are caught by the audit.
    const name=models.get([minX,minZ,maxX,maxZ].map(x=>Math.round(x*10)).join(','))
    if(!name)return false
    // Each small sample uses the same curb datum as its roof. Referencing
    // game elevation at that curb preserves the surveyed rise on sloping lots.
    const record=heights[name as keyof typeof heights]
    const curb=record?ground(record.curb[0],record.curb[1]):base
    if(record)top=curb+record.samples[0].rise
    let maxY=top
    const raised=record?.samples[1]?.rise
    if(raised)maxY=curb+raised
    const height=top-base
    if(name==='bank'){
      // Raised mechanical enclosure inside the lower perimeter roof.
      details.box(copper,40.3,maxY-top,14,180.7,(top+maxY)/2,1050.2)
      details.box(limestone,40.6,.21,14.3,180.7,maxY,1050.2)
      for(let i=0;i<5;i++)details.box(tile,40.42,.12,14.12,180.7,top+.8+i*.78,1050.2)
    }
    if(name==='office'){
      details.box(copper,36.8,maxY-top,20,199.6,(top+maxY)/2,996)
      for(const x of [193,205])details.box(limestone,4.7,1.5,4.8,x,maxY+.71,1001)
    }
    if(name==='deck'){
      // The upper surface is close to street grade at the north edge.
      // The only tall roof returns are in the northwest corner.
      details.box(limestone,6.2,maxY-top,5.8,158.74,(top+maxY)/2,921.24)
      details.box(copper,6.4,.19,6,158.74,maxY,921.24)
      for(const x of [158,184]){
        for(let i=0;i<12;i++)details.box(limestone,4.9,.04,.12,x,top+.03,926+2.6*i)
      }
    }
    if(name==='alta'){
      // Broad hipped roof and two projecting chimneys above the upper loggia.
      const left=19.3,right=71.1,north=915.9,south=941.8
      const a=[left,top,north],b=[right,top,north],c=[right,top,south],d=[left,top,south]
      const west=[31,maxY,929],east=[59,maxY,929]
      maxY=top+4.15
      for(const points of [[b,a,west,east],[a,d,west],[d,c,east,west],[c,b,east]])walls.face(points,0x634a3e)
      for(const x of [29,55]){
        details.box(tile,1.7,4.05,2.1,x,top+1.91,925)
        details.box(limestone,2,.38,2.4,x,top+3.94,925)
      }
      for(const x of [26,37,48,59]){
        details.box(limestone,2.7,1.65,2.5,x,top+1,920.7)
        details.box(copper,3,.25,2.8,x,top+1.95,920.7)
        details.box(copper,1.5,1.3,.1,x,top+1,919.4)
      }
    }
    if(name==='shop'){
      // Two-storey house with a front porch, recorded in the South Temple
      // historic district survey. Roof pitch and balusters are estimates.
      const a=[191.3,top,921],b=[202.9,top,921],c=[202.9,top,944],d=[191.3,top,944]
      const front=[197,maxY,926],rear=[197,maxY,936]
      for(const ring of [[b,a,front],[a,d,rear,front],[d,c,rear],[c,b,front,rear]])walls.face(ring,0x574b40)
      details.box(copper,7.7,.32,3.82,196.6,base+3.86,920.3)
      for(const x of [193.1,195.4,197.8,200.1])details.box(limestone,.22,3.81,.22,x,base+1.9,918.6)
    }
    if(name==='tanner'){
      // The historic library has curved stair bays and a four-column entry.
      details.box(limestone,12.4,maxY-top,16,38.6,(top+maxY)/2,958.1)
      const crown=curb+heights.tanner.samples[2].rise
      details.box(copper,4.3,crown-maxY,10,39.1,(crown+maxY)/2,958.25)
      maxY=crown
      const floor=ground(26.4,958.5)
      for(const z of [951.5,965.2]){
        details.add(new T.CylinderGeometry(1.92,2.06,top-floor-.3,20),limestone,28,floor+(top-floor-.3)/2,z)
        for(const h of [1,5.2,top-floor-.53])details.add(new T.CylinderGeometry(2.22,2.22,.33,20),limestone,28,floor+h,z)
      }
      for(const z of [953.1,956.5,960.1,963.5]){
        details.add(new T.CylinderGeometry(.41,.49,8.8,12),limestone,25.68,top-6.8,z)
        for(const h of [2.3,11.1])details.box(limestone,1.18,.62,1.15,25.68,top-h,z)
      }
      for(let i=0;i<7;i++)details.box(limestone,4.3-i*.48,.16,10.7,24.26+i*.24,floor-.32+i*.155,958.3)
    }
    if(name==='meeting'){
      const y=ground(41,1041)
      details.box(limestone,2.3,20,2.1,40.9,y+9.8,1041.8)
      details.add(new T.CylinderGeometry(.12,1.02,7.1,4),copper,40.9,y+23.5,1041.8)
    }
    for(let j=0;j<pts.length;j++){
      const a=pts[j],b=pts[(j+1)%pts.length]
      const w=a.distanceTo(b)
      if(w<.01)continue
      const west=b.y-a.y>.9*w,north=a.x-b.x>.9*w,south=b.x-a.x>.9*w,east=a.y-b.y>.9*w
      const {panel,band,arch,sign}=walls.wall(a,b,base)
      const h=height
      const strip=(y:number,thick:number,d:number,tint:number)=>band(0,w,y-thick,y,d,tint)
      const doors=(u:number,foot:number,width:number,head:number,d=.22)=>{
        const l=u-width/2,r=u+width/2
        panel(l,r,foot,head,d,iron)
        for(const x of [l,u])panel(x+.105,x+width/2-.105,foot+.23,head-.14,d+.012,pane,1)
        for(const x of [u-.24,u+.24])panel(x-.036,x+.036,foot+.84,foot+1.6,d+.04,pale)
      }
      // Resolve the mapped doorway on a wall even when the ground slopes
      // across the footprint. Never place an entrance by the polygon centre.
      const portal=(id:keyof typeof street.entries,width:number,kind:'door'|'garage'|'dock')=>{
        const [x,z]=street.entries[id]
        const u=((x-a.x)*(b.x-a.x)+(z-a.y)*(b.y-a.y))/w
        const offset=Math.abs((x-a.x)*(b.y-a.y)-(z-a.y)*(b.x-a.x))/w
        if(offset>.13||u<width/2||u>w-width/2)return
        const y=ground(x,z)-base
        const l=u-width/2,r=u+width/2
        if(kind==='door'){
          doors(u,y-.14,width,y+3.16,.38)
          band(l-.52,r+.52,y+3.17,y+3.44,1.44,iron)
        }else{
          panel(l-.27,r+.27,y-.26,y+3.65,.33,concrete)
          panel(l,r,y-.22,y+3.16,.36,iron)
          if(kind==='garage')sign('P A R K I N G',u,y+3.39,width,.51,.4,'#254158')
          else for(let row=0;row<11;row++)panel(l+.14,r-.14,y+.29*row,y+.29*row+.246,.41,steel)
          for(const dx of [l+.14,r-.14])panel(dx-.094,dx+.094,y-.2,y+1.11,.43,0xe0a730)
        }
      }
      const bay=(u:number,y:number,width:number,rise:number,arched=false,trim=stone)=>{
        const l=u-width/2,r=u+width/2
        panel(l-.16,r+.16,y-.13,y+rise+.13,.041,trim)
        panel(l,r,y,y+rise,.058,iron)
        panel(l+.09,r-.09,y+.09,y+rise-.09,.078,pane,1)
        if(arched)arch(u,y+rise,width*.5,.19,.081,trim,pane)
        panel(u-.036,u+.036,y,y+rise+(arched?width/2:0),.095,iron)
        panel(l,r,y+rise*.62,y+rise*.62+.075,.1,iron)
        band(l-.23,r+.23,y-.23,y-.04,.22,trim)
      }
      if(name==='state'||name==='seraph'){
        const highrise=name==='state',start=highrise?8.23:0
        const count=24,step=(h-start)/count
        panel(0,w,-5,h,0,highrise?0x345972:0x263843,1)
        // Restrained spandrels wrap each short segment of the rounded slab.
        for(let i=0;i<count;i++){
          const y=start+step*i
          panel(0,w,y,y+(highrise?.76:.56),.036,highrise?0x25435a:0x647075)
          panel(0,w,y,y+.081,.048,steel)
        }
        const n=Math.max(1,Math.round(w/(highrise?1.53:2.7)))
        for(let i=0;i<n;i++){
          const l=i*w/n
          if(highrise)panel(l,l+.065,-3,h,.058,0x9badaf)
          else band(l,l+.41,0,h,.44,stone)
        }
        strip(h,.48,.09,steel)
        if(highrise){
          for(const y of [1.15,4.18,7.86])panel(0,w,y,y+.098,.084,iron)
          if(south&&w>5){
            strip(8.27,.31,.85,bronze)
            if(a.x>30&&a.x<32){
              doors(w/2,-2.8,4.44,3.25)
              band(-2,w+2,3.34,3.78,2.65,bronze)
              sign('95 STATE',w/2,5.8,5.1,1.01,.19)
            }
          }
          if(west&&w>18){
            doors(w*.55,-2.2,5,4.2)
            band(3,w-3,4.24,4.63,2.6,bronze)
            sign('95  STATE',w*.55,5.93,7.4,1.27,.21)
          }
        }
        continue
      }
      if(name==='museum'){
        // Glass pavilion with exposed ribs above the below-grade exhibits.
        panel(0,w,-1.5,h,0,0x42646e,1)
        const n=Math.round(w/1.55)
        for(let i=0;i<n;i++)band(i*w/n,i*w/n+.087,-.8,h,.15,steel)
        for(const y of [h,h-.36,h*.52])strip(y,.103,.19,steel)
        strip(.42,1.5,.28,concrete)
        if(west)sign('S O C I A L   H A L L',w/2,3.49,7.7,.68,.31)
        if(east)portal('14137337248',3.3,'door')
        continue
      }
      if(name==='market'||name==='terrace'){
        const store=name==='market',n=Math.max(1,Math.round(w/(store?2.3:5.6)))
        panel(0,w,-4,h,0,iron)
        panel(0,w,-3,store?6:3.9,.054,0x3a4f53,1)
        for(let i=0;i<n;i++){
          const x=i*w/n
          band(x,x+(store?.13:.54),-3.5,h,.19,store?steel:concrete)
        }
        if(store){
          strip(h,.62,.36,iron)
          strip(6,.82,.33,0x8c3925)
          for(let i=0;i<22;i++){
            const y=6+i*(h-6)/22
            panel(0,w,y,y+.32,.215,i%4?steel:0x697379)
          }
          if(north){
            portal('12883815353',4.1,'door')
            portal('10147832146',5.5,'garage')
            portal('11240936722',5.5,'garage')
          }
          if(south){
            portal('12883815354',4.46,'door')
            portal('12200481807',4.66,'dock')
            portal('13928563782',4.66,'dock')
          }
          if(south&&w>60){
            for(const x of [3.6,55]){
              band(x-3.25,x+3.25,-3,h+.4,.58,0xb94d2b)
              panel(x-2.93,x+2.93,-2.9,h-.12,.601,0x355263,1)
              for(let i=0;i<5;i++)panel(x-3,x+3,3*i-.2,3*i+.04,.64,iron)
            }
            band(6.5,24,3.83,4.29,3.3,iron)
            sign('harmons',32,9.3,19,3.9,.62,'#a5291b')
          }
        }else{
          for(let y=4.6;y<h+.3;y+=3.02)strip(y,1.14,.38,concrete)
          if(south&&w>50){
            band(0,w,3.84,4.15,1.14,bronze)
            sign('EAGLE GATE TERRACE',w*.54,4.91,13,1.16,.43)
          }
        }
        continue
      }
      const brick=name==='belvedere'||name==='shop'||name==='office'
      panel(0,w,-4,h,0,skin[name]??concrete,brick?3:2)
      if(name==='alta'){
        panel(0,w,-3,4.47,.03,sandstone,2)
        const n=Math.max(1,Math.round(w/3.58))
        if(w>2.5)for(let i=0;i<n;i++){
          const u=(i+.5)*w/n
          bay(u,.54,1.49,2.91,false,0x92694c)
          bay(u,5.38,1.71,2.99,false,stone)
          bay(u,10.21,2.3,1.83,true,stone)
          if(north&&n>6&&i===Math.floor(n/2)){
            doors(u,.2,2.86,4.1)
            band(u-2.25,u+2.25,4.08,4.48,2.01,0x384135)
            sign('ALTA  CLUB',u,4.31,4.15,.48,2.08,'#26342c')
          }
        }
        for(const y of [4.75,9.52,13.85,h])strip(y,.34,y===h?.72:.33,pale)
        if((west||north)&&w>8){
          strip(9.87,.35,.91,stone)
          for(let x=.18;x<w;x+=.52)panel(x-.066,x+.066,9.87,10.78,.86,pale)
          strip(10.88,.18,.92,pale)
        }
      }else if(name==='tanner'){
        for(const y of [1.5,5.3,h-2.13,h-.55])strip(y,.25,.31,pale)
        if(west&&w>13){
          for(const u of [w/2-3.46,w/2,w/2+3.46]){
            bay(u,5.78,2.12,2.31,true,pale)
            bay(u,1.55,2.14,2.84,false,pale)
            doors(u,.73,2.25,4.45,.28)
          }
          strip(h-1.84,.38,1.4,stone)
          band(1.85,w-1.85,4.2,5.18,1.44,bronze)
          sign('O . C .   T A N N E R',w/2,4.68,9.2,.91,1.46,'#42342a')
          for(let x=.22;x<w;x+=.54)panel(x-.11,x+.11,h-1.7,h-.28,.54,pale)
          strip(h-.22,.26,.71,pale)
        }else if(w>4){
          const n=Math.round(w/3.2)
          for(let i=0;i<n;i++)bay((i+.5)*w/n,4,1.67,5.1,true,pale)
        }
      }else if(name==='belvedere'){
        const n=Math.max(1,Math.round(w/3.37))
        panel(0,w,-2,4.12,.03,stone,2)
        if(w>2.2)for(let i=0;i<n;i++){
          const u=(i+.5)*w/n
          for(let floor=0;floor<9;floor++){
            const y=.67+floor*(h-4.95)/8
            bay(u,y,1.61,floor?2.04:2.57,false,floor===0?stone:0xa48068)
            if(west&&(floor===1||floor===8)){
              band(u-1.25,u+1.25,y-.34,y,.73,pale)
              band(u-1.23,u+1.23,y+.66,y+.81,.74,pale)
              for(let k=-4;k<5;k++)panel(u+k*.25-.051,u+k*.25+.051,y,y+.7,.7,pale)
            }
          }
        }
        for(const y of [3.78,4.18,h-2.17,h])strip(y,.24,.31,pale)
        if(west&&a.x>35&&w>5){
          doors(w/2,-1.22,3.73,2.9)
          band(.35,w-.35,3,3.48,2.75,0x30463f)
          sign('THE  BELVEDERE',w/2,3.28,5.44,.64,2.77,'#243b34')
        }
      }else if(name==='meeting'){
        const n=Math.max(1,Math.round(w/2.18))
        if(w>2)for(let i=0;i<n;i++){
          const x=i*w/n
          panel(x+.12,x+w/n-.21,2.4,h-1,.097,0x545554,1)
          band(x,x+.37,0,h,.54,stone)
        }
        if(north){doors(w*.5,-2,4.61,3.49,.56);band(w*.33,w*.67,3.52,3.91,1.84,bronze)}
        strip(h,.32,.6,pale)
      }else if(name==='plant'||name==='deck'){
        if(name==='plant')for(let i=0;i<10;i++)strip(h-i*.41,.18,.2,iron)
        else{
          panel(0,w,-2,h-1,.09,iron)
          // Two parking levels confirmed by the club. The roof is the
          // exposed upper deck. Keep the survey height and open guard rail.
          strip(h,.35,.22,concrete)
          for(let x=.4;x<w;x+=2.56)band(x,x+.095,h,h+1.03,.13,iron)
          strip(h+1.05,.094,.15,iron)
          strip(h+.57,.061,.15,iron)
          if(north){
            band(w*.5-4,w*.5+4,h+.05,h+1.01,.22,bronze)
            sign('ALTA CLUB  ·  164',w*.5,h+.53,7.3,.76,.24)
          }
          for(let x=.2;x<w;x+=5.9)band(x,x+.52,-2,h,.2,concrete)
        }
      }else if(name==='tires'){
        strip(h,.74,.23,0xa53022)
        strip(h-.74,.33,.45,0xf0e8dc)
        if(north||east){
          const n=Math.max(1,Math.round(w/4.6))
          for(let i=0;i<n;i++)panel(i*w/n+.28,(i+1)*w/n-.28,-.5,h-1.21,.09,iron,1)
          if(north&&w>8)sign('BIG O TIRES',w/2,h-.76,8.61,1.32,.32,'#bd281b')
        }
      }else{
        const bank=name==='bank',stories=bank?8:name==='plinth'?3:2
        const n=Math.max(1,Math.round(w/3.22))
        if(w>2.35)for(let i=0;i<stories;i++){
          const y=i*h/stories
          if(bank||name==='plinth'){
            panel(0,w,y+.38,y+h/stories-.56,.04,pane,1)
            for(let j=0;j<n;j++)panel(j*w/n,j*w/n+.14,y+.22,y+h/stories,.08,iron)
            strip(y+.27,.42,.24,concrete)
          }else for(let j=0;j<n;j++)bay((j+.5)*w/n,y+.81,1.71,2.17)
        }
        if(name==='office'&&south&&w>25){
          const y=ground((a.x+b.x)/2,(a.y+b.y)/2)-base
          band(w/2-4.5,w/2+4.5,y-.2,y+4.35,.32,stone)
          doors(w/2,y-.12,4.4,y+3.39,.38)
          band(w/2-3.9,w/2+3.9,y+3.4,y+3.71,1.83,bronze)
          sign('1 7 9',w/2,y+3.99,1.81,.59,.36,'#42382b')
        }
        if(bank&&north&&w>35){
          const y=ground(a.x-7,a.y)-base
          doors(7,y-.15,4.35,y+3.22)
          band(2,12,y+3.26,y+3.61,2,iron)
          sign('50 SOUTH',7,y+4.16,5.21,.87,.38)
        }
        if(bank&&east&&w>18){
          const y=ground(a.x,a.y-w*.45)-base
          doors(w*.45,y-.15,4,y+3.23)
          band(w*.45-5,w*.45+5,y+3.24,y+3.49,1.8,iron)
          sign('BANK OF UTAH',w*.45,y+4.44,9,1.46,.34,'#293848')
        }
        if(name==='plinth'&&north&&w>30){
          doors(w/2,-1.62,5.3,3.27)
          band(w/2-6,w/2+6,3.38,3.76,2.8,bronze)
          sign('S E R A P H',w/2,4.54,7,1.1,.44)
        }
        strip(h,.24,.26,concrete)
      }
    }
    return {roofY:top,maxY}
  }
  function build(dusk:{value:number}){
    const group=walls.build(dusk)
    group.name='Social Hall · State Street to 200 East'
    group.add(details.fabric(new T.MeshLambertMaterial({vertexColors:true})))
    return group
  }
  return {model,build}
}
