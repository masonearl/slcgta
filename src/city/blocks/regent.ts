import {shop,windows} from './storefront'
import * as T from 'three'
import {Parts,material,type Point} from '../../game/geometry'
import type {Breakable} from '../../game/breakables'
import type {GroundHeight} from '../terrain'
import heights from '../../../docs/blocks/regent-heights.json'
import inventory from './regent.json'
import street from './regent-street.json'
import {Panels} from './panels'

type Role=keyof typeof heights
type Wall=ReturnType<Panels['wall']>
const models=new Map(inventory.buildings.flatMap(b=>b.parts.map(([key,role])=>[key,role as Role] as const)))
const ink=0x26282b,slate=0x49565c,iron=0x626466,glass=0x274050,silver=0xaeb8b9,ivory=0xf0e2c8
const cream=0xdac5a4,buff=0xbda583,brick=0x985438,granite=0x92918b,gold=0xd49d51,white=0xe8e7df
const V=(x:number,z:number)=>new T.Vector2(x,z)
const rect=(l:number,t:number,r:number,b:number)=>[V(l,t),V(l,b),V(r,b),V(r,t)]

function towerGlass(f:Wall,h:number,entry:boolean){
  const w=f.length
  f.panel(0,w,-2,h,0,0x315061,1)
  // The column-free base is glazed to the underside of a 35-foot lobby.
  for(let i=0;i<23;i++){
    const y=10.65+i*(h-14)/23
    f.panel(0,w,y,y+.96,.024,0x446472,1)
    f.panel(0,w,y+.95,y+1.09,.037,slate)
  }
  const n=Math.round(w/1.56)
  for(let i=0;i<=n;i++){
    const u=i*w/n
    f.panel(u-.035,u+.035,10.6,h,.086,silver)
    f.band(u-.031,u+.031,0,10.64,.21,silver)
  }
  f.band(0,w,10.31,10.66,.28,white)
  f.panel(0,w,h-3.3,h,.09,0x83a0ae,1)
  f.band(0,w,h-.16,h,.23,white)
  if(entry){
    const c=w/2
    // A bronze-lined portal sits inside the full-height glass wall.
    for(const x of [c-5.32,c+5.32])f.band(x-.26,x+.26,0,6.58,.64,0xa87844)
    f.band(c-5.58,c+5.58,6.27,6.76,.76,0xac804a)
    f.panel(c-5.03,c+5.03,0,6.24,.26,0x4b4941,5)
    for(const u of [c-3.36,c,c+3.36]){
      f.band(u-1.58,u+1.58,2.76,3,.51,slate)
      for(const x of [u-1.51,u,u+1.51])f.band(x-.037,x+.037,0,2.85,.45,ink)
    }
    f.sign('111   MAIN',c,5.39,4.98,1.13,.38,'#354954','#ffffff')
  }
}

function theatre(f:Wall){
  const w=f.length
  // Pelli Clarke’s Main Street elevation has an open top terrace, a
  // projecting white frame and a double-height end bay facing 111 Main.
  f.panel(0,w,-3,23.2,0,0x46413b,5)
  // The broad white frame surrounds amber gallery ceilings and glass.
  // The high opening at 111 Main is the full width of two sets of doors.
  for(const [bottom,top] of [[4.87,10.88],[12.23,18.08]]){
    f.panel(1.2,10.91,bottom,top,.052,0x59432e,5)
    for(let i=0;i<11;i++){
      const u=1.45+i*.873
      f.panel(u,u+.056,bottom,top,.18,ivory)
      f.panel(u+.18,u+.46,top-.42,top-.28,.195,0xffcf89,4)
    }
    f.band(.78,11.43,top-.18,top,.47,0xc98b4a)
  }
  for(let i=0;i<12;i++){
    const x=12.31+i*(w-13.13)/12
    f.panel(x,x+(w-13.13)/12-.12,5.66,18.05,.021,0x76634d,5)
  }
  for(let i=0;i<3;i++){
    const y=6.8+i*4.29
    for(let j=0;j<20;j++){
      const u=12.34+j*(w-13.7)/20
      f.panel(u,u+.69,y-.53,y-.38,.139,0xffd793,4)
    }
    f.panel(12,w-1,y,y+.81,.045,[0x215da8,0xbc5536,0xe69e4c][i],4)
    for(let j=0;j<6;j++){
      const u=13.16+j*6.14
      f.panel(u,u+.32,y+.83,y+3.98,.061,white)
    }
    f.panel(12,w-1,y-.21,y,.058,ivory)
    for(let j=0;j<19;j++)f.panel(12+j*1.91,12.07+j*1.91,y+.66,y+1.59,.06,iron)
    f.panel(12,w-1,y+1.48,y+1.56,.067,cream)
  }
  for(let i=0;i<=38;i++){
    const u=i*w/38
    f.band(u-.051,u+.051,.06,18.38,.24,silver)
    if(i>=10&&i%2===0)f.band(u-.112,u+.112,5.1,18.5,.38,white)
  }
  for(let i=0;i<9;i++)f.panel(12,w,6.31+i*1.35,6.4+i*1.35,.25,white)
  for(let i=0;i<5;i++)shop(f,i*w/5+.18,(i+1)*w/5-.18,i===4?'TIN ANGEL':'',slate)
  for(const u of [.4,11.82,w-.4])f.band(u-.39,u+.39,0,22.58,.86,white)
  f.band(.4,11.82,10.88,12.23,1.43,white)
  f.band(.36,w-.36,18.12,19.14,1.49,white)
  for(let j=0;j<=7;j++){
    const x=.71+(w-1.42)*j/7
    f.band(x-.26,x+.26,19.04,22.76,.68,white)
    if(j<7)f.panel(x+.26,x+(w-1.42)/7-.25,21.82,22.74,.11,0xffce84,4)
  }
  for(let j=0;j<136;j++){
    const x=.44+j*.352
    f.panel(x,x+.045,19.09,20.03,1.16,silver)
  }
  f.band(.38,w-.38,20,20.08,1.21,iron)
  f.band(0,w,22.51,23.26,1.88,white)
  for(const x of [1.37,6.9,w-5.07]){
    f.band(x,x+3.66,.59,3.11,.31,ink)
    for(let j=0;j<3;j++){
      const u=x+.127+j*1.17
      f.panel(u,u+1.05,.69,2.97,.34,[0x935134,0x34476c,0x9b7243][j])
      f.panel(u+.06,u+.99,1.09,2.28,.36,[0xd5a653,0x5779a0,0xe5c793][j],4)
      f.panel(u+.15,u+.9,2.71,2.82,.37,white,4)
    }
  }
  for(const x of [14.1,20.1,26.1,32.1]){
    for(const s of [-1,1]){
      const u=x+s*.69
      f.band(u-.659,u+.659,.01,3.78,.45,iron)
      f.panel(u-.587,u+.587,.26,3.64,.478,glass,5)
      f.band(u-.51*s-.025,u-.51*s+.025,.83,1.91,.59,cream)
    }
  }
  // Marquee downlights under the long white fascia, with the
  // projecting canopy continuing across the northern restaurant bay.
  for(let i=0;i<43;i++)for(const d of [.87,2.36]){
    const x=.82+i*(w-1.64)/42
    f.band(x-.082,x+.082,4.63,4.68,d+.082,white,d-.082)
    f.panel(x-.064,x+.064,4.635,4.677,d+.088,0xfff5da,4)
  }
  f.band(.24,w-.29,4.68,4.89,2.95,white)
  f.band(11.7,w-.91,4.93,6.24,2.88,ivory,2.37)
  f.sign('E C C L E S   T H E A T E R',(w+10.8)/2,5.62,24.16,1.26,2.91,'#968771','#fff6dc')
  f.band(11.68,w-.89,6.24,6.33,2.99,silver)
  f.panel(11.71,w-.91,4.93,5.01,2.93,0xffce84,4)
  for(let i=0;i<95;i++){
    const x=.71+(w-1.42)*i/94
    f.panel(x-.068,x+.068,4.72,4.85,2.98,0xffd990,4)
    if(i%3===0)f.panel(x-.095,x+.095,22.21,22.39,.77,0xffda90,4)
  }
}

function walker(f:Wall,h:number,front:boolean){
  const w=f.length
  f.panel(0,w,-3,h,0,front?0xc5a77b:0xa87c55,3)
  if(w<2)return
  const n=Math.max(1,Math.round(w/3.13))
  windows(f,front?5.4:.6,h-1.12,front?15:16,n,front?ivory:buff,true)
  if(!front)return
  const bay=w/5
  f.panel(0,w,-1,5.4,.08,granite,2)
  for(let i=0;i<5;i++){
    shop(f,i*bay+.41,(i+1)*bay-.41,'',slate)
    f.band(i*bay-.31,i*bay+.31,0,5.37,.42,cream)
  }
  f.band(-.67,w+.67,4.44,4.8,1.92,iron)
  f.sign('WALKER CENTER',w/2,4.98,7.8,.94,1.96,'#574838','#ffefc4')
  for(const y of [5.32,11.77,44.16,47.44,h-1.34,h-.46]){
    f.band(0,w,y-.08,y+.18,y>53?.87:.32,ivory)
    f.band(0,w,y-.32,y-.2,.28,buff)
  }
  for(let i=0;i<=n;i++){
    const x=i*w/n
    f.band(x-.28,x+.28,47.6,h-1.46,.27,ivory)
    f.band(x-.32,x+.32,h-1.73,h-.61,.65,cream)
    for(const s of [-1,1])f.band(x+s*.155-.07,x+s*.155+.07,47.8,h-1.79,.36,buff)
    if(i<n)f.arch(x+w/n/2,h-2.26,.72,.16,.22,ivory,glass)
  }
}

// Regent garage over Orpheum Avenue. The east strip over Plum Alley
// remains elevated south of the crossing. Use the *same* cut lines for
// walls, lanes and collision, including the taper of the outer walls.
function passages(pts:T.Vector2[]){
  const [nw,ne,sw,se]=[...pts].sort((a,b)=>a.y-b.y)
  const at=(a:T.Vector2,b:T.Vector2,z:number)=>a.clone().lerp(b,(z-a.y)/(b.y-a.y))
  return [[nw,at(nw,sw,1214.56),at(ne,se,1214.56),ne],
    [at(nw,sw,1222.38),sw,sw.clone().lerp(se,(-99.16-sw.x)/(se.x-sw.x)),V(-99.42,1222.38)]]
}

function garage(walls:Panels,pts:T.Vector2[],base:number,h:number,rings:T.Vector2[][],ground:GroundHeight){
  // Concrete beam at the mapped 13'6" clearance, retail along Regent.
  // The curb used by the roof survey slopes down to the south. Anchor
  // the underside to the actual roadway through the crossing.
  const bottom=ground(-110,1218.45)-base+4.115
  const soffit=pts.map(p=>[p.x,base+bottom,p.y])
  walls.face(soffit.reverse(),0x595b57)
  for(const ring of rings)ring.forEach((a,i)=>{
    const b=ring[(i+1)%ring.length],f=walls.wall(a,b,base),w=f.length
    f.panel(0,w,-3,bottom,0,0x787974,2)
    if(b.y-a.y>15){
      const shops:[number,number,string,number][]=[
        [1193.3,6.6,'ROCKWELL',0x654136],[1200,6.2,'HONEST EATERY',0x424638],
        [1208,7.2,'P   REGENT',0x24425b],[1226.4,7.4,'CHINESE BISTRO',0x732c27],
        [1237.6,11.2,'H. M. COLE',0x303439],[1254,19.6,'',slate],
        [1266,3.7,'P',0x295899],[1271.3,6,'MAIZE',0x68553c],
        [1277.4,5.8,'URBAN GYRO',0x454746],[1292.6,14.9,'FRESH FIN',0x1d5857],
        [1304.4,6.7,'P   REGENT',0x24425b]]
      for(const [z,width,name,color] of shops){
        const u=z-a.y
        if(u<0||u>w)continue
        shop(walls.wall(a,b,ground(a.x-1,z)),Math.max(0,u-width/2),Math.min(w,u+width/2),name,color,'#323a3f','#fff5dc',1.18)
      }
    }else if(a.y-b.y>14){
      const z=a.y>1250?1278.65:1193.3
      const c=a.y-z
      f.panel(c-2.98,c+2.98,-1,3.72,.08,ink)
      f.sign('P   PARKING',c,3.99,5.96,.63,.13,'#215780')
    }else if(a.y>1214&&a.y<1223){
      f.panel(.1,w-.1,.85,1.1,.03,gold,4)
      for(let j=1;j<w;j+=5)f.band(j,j+.22,-.6,bottom,.16,granite)
    }
  })
  pts.forEach((a,i)=>{
    const b=pts[(i+1)%pts.length],f=walls.wall(a,b,base),w=f.length
    const west=b.y-a.y>50
    f.panel(0,w,bottom,h,0,ink)
    // The garage has open decks, brick spandrels between concrete
    // columns and glazed stair/elevator towers rising above the parapet.
    const deck=west?7.59:bottom
    if(west){
      f.panel(0,w,bottom,deck,.08,glass,1)
      for(let u=0;u<w;u+=1.68)f.panel(u,u+.08,bottom,deck,.16,iron)
    }
    for(let j=0;j<9;j++){
      const y=deck+j*(h-deck)/9
      f.band(0,w,y,y+1.22,.28,west?cream:granite)
      if(west){
        f.panel(0,w,y+.11,y+1.06,.31,0xbf8b6b,3)
        f.panel(0,w,y+1.18,y+1.32,.34,ivory)
      }
    }
    for(let u=.2;u<w;u+=7.58){
      f.band(u,u+.53,bottom,h,.39,0xd5cfc0)
      if(west)for(let j=0;j<9;j++){
        const y=deck+j*(h-deck)/9
        f.panel(u-.22,u+.77,y+.42,y+1.21,.41,0x738386)
      }
    }
    if(west){
      for(const z of [1208,1265,1304]){
        const u=z-a.y,hi=h+(z===1304?6.85:3.72)
        f.band(u-3.55,u+3.33,4.51,hi,.71,cream)
        f.panel(u-3.46,u-1.32,4.55,hi-.19,.73,0xc39475,3)
        f.panel(u-1.26,u+3.24,4.56,hi-.09,.79,0x37638a,1)
        for(let j=0;j<19;j++){
          const y=4.61+j*(hi-4.61)/19
          f.panel(u-1.3,u+3.28,y,y+.09,.86,silver)
        }
        for(let j=0;j<4;j++)f.panel(u-1.27+1.48*j,u-1.2+1.48*j,4.58,hi,.87,silver)
        f.sign('P',u-2.36,6.7,1.49,1.9,.89,'#114882','#ffffff')
      }
      const u=1218.46-a.y
      f.sign('ORPHEUM AVE    13′ 6″',u,bottom+.55,7.82,.91,.92,'#343534','#ffcf5e')
    }
    f.band(0,w,h-.27,h+.14,.68,white)
  })
}

function deck(f:Wall,h:number,east:boolean,south:boolean,north:boolean){
  const w=f.length
  f.panel(0,w,-3,h,0,0x282a2c)
  for(let y=0;y<h-.1;y+=3.3){
    f.band(0,w,y,y+1.24,.28,0xb5b0a8)
    f.panel(0,w,y+.94,y+1.09,.31,white)
  }
  for(let u=.2;u<w;u+=7.72)f.band(u,u+.62,-1,h,.39,cream)
  if(south||east){
    const c=south?street.entries['10147950002'][0]+177.7:1361.6-street.entries['10147950003'][1]
    f.panel(c-4.05,c+4.05,-.6,3.8,.47,ink)
    f.sign('P     WALKER CENTER',c,4.31,8.63,1.15,.52,'#1d5158')
    for(const x of [c-4.17,c+4.17])f.band(x-.21,x+.21,0,4.92,.59,granite)
  }
  if(north){
    // Abstract folded metal shading rather than a copy of the public art.
    for(let i=0;i<35;i++){
      const y=16+4*Math.cos(i*.19)
      f.band(i*.95,i*.95+.64,y-6,y+8,.73+.19*Math.cos(i*2),silver,.24)
    }
  }
}

// The first storey spans both shafts. Only the upper floors recede.
// Interpolate the opening on the tilted Main Street edge, keeping the
// original ground ring continuous for collisions.
function herald(walls:Panels,pts:T.Vector2[],base:number,h:number){
  const cap:T.Vector2[]=[]
  const limestone=0xd7d5c9
  pts.forEach((a,i)=>{
    const b=pts[(i+1)%pts.length],f=walls.wall(a,b,base)
    cap.push(a)
    if(b.y-a.y<10){
      f.panel(0,f.length,-3,h,0,0x9a816a,3)
      if(a.y-b.y>10)windows(f,4.7,h-.82,4,4,granite)
      return
    }
    const left=a.clone().lerp(b,.408),right=a.clone().lerp(b,.592)
    const nw=left.clone().add(V(9.4,0)),sw=right.clone().add(V(9.4,0))
    cap.push(left,nw,sw,right)
    const court=[left,nw,sw,right]
    walls.face(court.map(v=>[v.x,base+4.66,v.y]).reverse(),granite)
    for(let j=0;j<3;j++){
      const g=walls.wall(court[j],court[j+1],base)
      g.panel(0,g.length,4.47,h,0,0x89867d,2)
      windows(g,5.19,h-.99,4,j===1?1:3,iron)
    }
    const c=f.length/2
    f.panel(0,f.length,-2,4.73,0,limestone,2)
    f.panel(c-1,c+1,.04,2.79,.09,ink)
    f.arch(c,2.78,1.02,.27,.21,white,glass)
    f.band(c-1.68,c+1.68,4.17,4.65,.38,white)
    for(const [p,q,title] of [[a,left,'THE HERALD'],[right,b,'ERECTED 1905']] as const){
      const g=walls.wall(p,q,base),w=g.length
      g.panel(0,w,4.52,h,0,limestone,2)
      windows(g,4.97,h-1.22,4,2,0x827d76)
      for(const y of [4.67,16.18,h-1.03,h-.41])g.band(0,w,y,y+.28,.48,white)
      for(let j=0;j<16;j++)g.band(j*w/16,j*w/16+.18,h-1.42,h-.89,.39,cream)
      for(let i=0;i<3;i++)g.band(.18+i*(w-.36)/2-.13,.18+i*(w-.36)/2+.13,5.16,15.87,.15,white)
      g.band(w*.15,w*.85,h-.18,h+.83,.52,limestone)
      g.sign(title,w/2,h+.31,w*.65,.72,.55,'#cac6b9','#615e54')
      for(let j=0;j<8;j++)g.band(.84+j*.235,w-.84-j*.235,h+.82+j*.091,h+.93+j*.091,.53,white)
      shop(g,.17,w-.17,p===a?'RAMBLIN ROADS':'',ink,'#272624','#f5efdc',1.22)
    }
  })
  return cap
}

function masonry(f:Wall,role:Role,h:number,front:boolean){
  const w=f.length
  const paint=role==='tracy'?0x5c5c56:role==='brown'?0x824632:
    role==='zim'?0x863b2f:role==='pines'?0x957158:role==='bank'?0xb7b5a7:role==='jeanie'?0x654232:
    role==='walk'?0x847366:role==='eva'?0x174675:role==='pawn'?0xdfd8c5:role==='press'?0x996043:buff
  f.panel(0,w,-3,h,0,paint,role==='tracy'||role==='bank'?2:3)
  f.band(0,w,h-.3,h+.07,.31,front?ivory:granite)
  if(!front){
    if(w>5&&w<27)windows(f,3.94,h-.56,Math.max(1,Math.floor((h-4)/3.69)),Math.round(w/3.64),iron)
    if(w>3)f.panel(w*.36,w*.36+1.63,-.6,2.63,.07,slate)
    return
  }
  if(role==='brown'){
    const c=w/2
    f.panel(0,w,-1,h,.03,0xb67858,2)
    for(const u of [c-3.6,c+3.6]){
      f.panel(u-1.36,u+1.36,.6,4.63,.12,glass,5)
      for(const x of [u-.68,u+.68]){
        f.panel(x-.57,x+.57,6,8.38,.1,glass,1)
        f.arch(x,8.38,.57,.19,.15,0xcc906b,glass)
      }
    }
    f.band(c-1.91,c+1.91,0,h,.3,0xbc815f)
    f.panel(c-1.22,c+1.22,-.21,3.21,.33,0x251c18)
    f.arch(c,3.18,1.22,.46,.36,0xe0ab89,ink)
    f.sign('BROWNSTONE 22',c,2.71,2.38,.54,.41,'#2e3426','#ecd098')
    for(const y of [5.01,9.81,14.51])f.band(0,w,y,y+.24,.42,0xd49d79)
    for(const u of [c-3.57,c,c+3.57]){
      for(const y of (u===c?[6,11.11]:[11.11])){
        f.panel(u-1.13,u+1.13,y,y+2.89,.36,0x18232b,1)
        f.panel(u-.06,u+.06,y,y+2.89,.41,ink)
        f.panel(u-1.13,u+1.13,y+2,y+2.12,.41,ink)
      }
      for(const x of [u-1.66,u+1.66])f.band(x-.13,x+.13,0,h,.46,0xd79872)
    }
    for(let j=0;j<14;j++)f.band(c-2+j*.14,c+2-j*.14,h+j*.14-.08,h+j*.14+.12,.43,0xc78863)
    return
  }
  if(role==='eva'){
    const blue=0x4799cf
    f.panel(0,w,-.5,h,.07,blue)
    for(const [l,r] of [[.53,1.29],[1.45,2.64],[2.82,4.47],[4.66,w-.41]]){
      f.panel(l,r,l===1.45?.48:1.02,2.89,.14,glass,5)
      f.panel(l,r,3.04,3.7,.15,glass,1)
      f.band(l-.06,l+.01,.12,3.74,.23,blue)
      f.band(l,r,.85,1.01,.21,blue)
    }
    f.band(0,w,3.86,4.11,1.04,0xf1cb70)
    f.sign('CAFÉ      EVA’S BAKERY      CAFÉ',w/2,4.04,w-.08,.48,1.06,'#f8d78b','#493d27')
    f.sign('BOULANGERIE',w/2,4.83,w-.53,.95,.19,'#69a9d3','#4d371e')
    for(const u of [.24,w-.24])f.band(u-.17,u+.17,0,h-.31,.36,blue)
    for(let i=0;i<14;i++)f.panel(i*w/14,(i+.65)*w/14,3.69,3.81,1.061,0xf1cb70)
    return
  }
  if(role==='jeanie'){
    f.panel(0,w,0,h,.04,0x935942,3)
    for(const u of [w*.23,w*.76]){
      f.panel(u-1.03,u+1.03,4.17,6.63,.075,ink,1)
      f.panel(u-.043,u+.043,4.17,6.66,.1,ink)
      f.band(u-1.12,u+1.12,3.98,4.17,.21,0x704934)
    }
    f.panel(2.85,5.49,0,3.16,.08,0x32251f)
    f.panel(3.47,5.12,.11,2.82,.13,ink,5)
    f.panel(5.92,7.63,.84,2.86,.13,ink,1)
    f.sign('Jeanie’s Smoke Shop',w/2,3.41,w-.44,1.05,.29,'#262222')
    for(let i=0;i<17;i++)f.band(.16+.49*i,.39+.49*i,7.06,7.91,.19,0xa26e4e)
    return
  }
  if(role==='pines'){
    const w3=w/3
    f.panel(0,w,-2,h,.03,0xe3e0d5,2)
    for(let i=0;i<3;i++){
      const x=i*w3
      f.panel(x+.44,x+w3-.44,.23,4.71,.17,glass,5)
      for(const y of [5.38,10.72]){
        f.panel(x+.47,x+w3-.47,y,y+3.61,.11,glass,1)
        f.panel(x+w3/2-.062,x+w3/2+.062,y,y+3.61,.16,ivory)
        f.band(x+.21,x+w3-.21,y+3.6,y+3.88,.47,white)
      }
    }
    for(let i=0;i<=3;i++){
      const u=i*w3
      f.band(u-.19,u+.19,0,h-.52,.29,ivory)
      for(const y of [4.52,9.86,15.03])f.band(u-.33,u+.33,y,y+.38,.49,white)
    }
    f.band(0,w,15.47,15.79,.57,ivory)
    f.band(.3,w-.3,16.02,h-.11,.41,white)
    f.sign('THREE PINES COFFEE',w*.72,4.13,w*.5,.61,.53)
    return
  }
  if(h>9){
    const rows=role==='zim'||role==='annex'?3:role==='press'?2:1
    windows(f,4.96,h-1.03,rows,Math.max(2,Math.round(w/3.32)),role==='tracy'?granite:cream,true)
    for(let u=.25;u<w;u+=.53)f.band(u,u+.23,h-1,h-.48,.36,cream)
    f.band(0,w,4.55,4.79,.4,ivory)
    f.band(-.16,w+.16,h-.54,h-.26,.59,ivory)
  }
  if(role==='zim'){
    shop(f,.42,w/2-.32,'SIZZURP',ink)
    shop(f,w/2+.31,w-.45,'SALT LAKE PROPER',ink)
    for(const u of [.17,w/2,w-.17])f.band(u-.2,u+.2,0,h-.62,.44,brick)
  }else if(role==='annex'){
    shop(f,0,w/2,'REPEAL',0x343133,'#292622','#dec38a',1.57)
    shop(f,w/2,w,'FedEx Office',silver,'#3e2e68')
  }else if(role==='pawn'){
    shop(f,0,w,'PAWN BROKERS EXCHANGE',0x766844,'#8d2823','#ffdf9d',.71)
    for(let x=.35;x<w;x+=.29)f.panel(x,x+.037,0,2.88,.29,iron)
  }else{
    const name=role==='tracy'?'THE LADY BAG':
      role==='press'?'165':role==='bank'?'159':''
    shop(f,.19,w-.19,name,ink,'#252724','#fff5da',1.04)
    if(role==='tracy')f.sign('TRACY  LOAN  &  TRUST',w/2,h-1.23,w-.46,.67,.44,'#777468','#dbd7c5')
  }
}

// The street wall at 132 State combines the former theatre and an
// adjoining lower set of bays. East-facing edges run south to north.
function orpheum(f:Wall,h:number,east:boolean,north:boolean){
  const w=f.length
  f.panel(0,w,-3,h,0,east?0x966348:0xa17f57,3)
  if(w<4)return
  if(!east){
    const end=north?Math.min(w,11.4):0
    if(end){
      f.panel(0,end,0,h,.05,0xc9a46b,2)
      f.band(0,end,h-.45,h+.15,.53,ivory)
      for(const y of [5.96,9.74])for(let i=0;i<3;i++){
        const u=1.81+3.41*i
        f.panel(u-.87,u+.87,y,y+2.39,.09,glass,1)
        f.band(u-1,u+1,y-.19,y,.28,ivory)
        if(y>9)f.arch(u,y+2.37,.87,.22,.19,ivory,glass)
      }
      shop(f,0,4.84,'WORKBOX',cream,'#40382d')
    }
    for(let u=end+1;u<w-4;u+=5.8){
      for(let i=0;i<3;i++){
        const y=2.2+4.25*i
        f.panel(u,u+4.47,y,y+2.31,.07,ink)
        f.band(u-.15,u+4.65,y-.19,y+.19,.34,granite)
      }
    }
    return
  }
  const start=w-27.63,bay=(w-start)/5,c=start+bay*2.5
  f.panel(start,w,-2,h,.09,0xcba669,2)
  f.panel(start,w,-1,5.19,.15,ivory,2)
  for(let i=0;i<3;i++){
    const u=(i+.5)*start/3
    shop(f,u-2.59,u+2.59,'',0x42352b)
    for(const y of [6.05,10.23]){
      f.panel(u-1.47,u+1.47,y,y+2.51,.11,glass,1)
      f.band(u-1.63,u+1.63,y-.18,y,.24,ivory)
      f.band(u-1.66,u+1.66,y+2.5,y+2.74,.24,ivory)
    }
  }
  f.band(0,w,4.89,5.37,.47,white)
  f.band(0,start,h-1.09,h-.34,.32,ivory)
  for(let j=0;j<5;j++){
    const u=start+bay*(j+.5)
    f.panel(u-2.06,u+2.06,j===2?-.33:1.18,4.37,.22,glass,5)
    for(let i=-2;i<=2;i++)f.panel(u+i-.04,u+i+.04,.96,4.47,.29,0xb39560)
    f.panel(u-2.15,u+2.15,3.62,3.77,.3,cream)
    for(const x of [u-bay/2,u+bay/2]){
      f.band(x-.25,x+.25,5.26,h-.69,.4,0xd4ae7a)
      f.band(x-.43,x+.43,h-1.68,h-1.22,.51,ivory)
    }
    f.panel(u-1.74,u+1.74,5.79,12.23,.19,ivory)
    for(const x of [u-.83,u+.83]){
      f.panel(x-.71,x+.71,6,8.72,.23,glass,1)
      f.panel(x-.71,x+.71,9.79,12.11,.23,glass,1)
      if(j!==2)f.arch(x,12.09,.71,.2,.28,ivory,glass)
    }
    f.band(u-1.9,u+1.9,8.73,9.54,.37,ivory)
  }
  f.band(start,w,h-.94,h-.68,.54,cream)
  f.band(start-.19,w+.19,h-.49,h+.14,.94,ivory)
  for(let i=0;i<66;i++){
    const x=start+i*.416
    f.band(x,x+.22,h-.79,h-.45,.69,white)
  }
  f.arch(c,11.98,1.63,.32,.49,ivory,glass)
  for(const u of [c-2.37,c+2.37]){
    f.band(u-.35,u+.35,0,h+.29,.64,ivory)
    for(let i=-1;i<=1;i++)f.band(u+.19*i-.044,u+.19*i+.044,1,4.35,.79,cream)
  }
  f.band(c-3,c+3,4.14,4.92,1.04,ivory)
  f.sign('O R P H E U M',c,4.57,4.38,.64,1.08,'#e6d5b9','#46392a')
  for(let i=0;i<18;i++)f.panel(c-2.31+i*.26,c-2.25+i*.26,4.9,5.77,.85,white)
  f.band(c-2.48,c+2.48,5.73,5.85,.92,white)
  for(let i=0;i<12;i++){
    const r=3.44*Math.sqrt(1-(i/12)**2)
    f.band(c-r,c+r,h+i*.15,h+.16+i*.15,.86,ivory)
  }
}

function office(f:Wall,h:number,role:Role,front:boolean){
  const w=f.length,mid=w/2
  const reserve=role==='reserve',dispatch=role==='dispatch',grille=role==='grille'
  if(reserve){
    f.panel(0,w,-3,h,0,0xc79c84,3)
    f.panel(0,w,-1,3.53,.05,0x925c4e,2)
    const bays=front?9:Math.floor(w/4.23)
    for(let i=0;i<bays;i++){
      const u=mid+(i-(bays-1)/2)*3.71
      for(const y of [1.6,5.13,9.74]){
        f.panel(u-1.12,u+1.12,y,y+2.08,.09,cream)
        f.panel(u-.97,u+.97,y+.1,y+1.96,.12,glass,1)
        f.panel(u-.08,u+.08,y,y+2,.17,ivory)
      }
      if(front&&i>0)f.band(u-1.99,u-1.68,3.56,12.54,.37,0xb4806b)
    }
    if(front){
      f.band(mid-4.13,mid+4.13,3.32,3.73,1.87,ivory)
      f.panel(mid-3,mid+3,0,3.31,.27,ivory)
      for(let i=0;i<5;i++)f.panel(mid-2.84+i*1.15,mid-1.8+i*1.15,.55,2.98,.31,glass,1)
      f.sign('120    SALT LAKE CITY BRANCH',mid,3.56,7.9,.47,1.9,'#d9cdba','#1a1b1f')
    }
    return
  }
  f.panel(0,w,-3,h,0,grille?0xd3cfbf:dispatch?0x998c80:slate,2)
  if(w<4)return
  const n=Math.max(1,Math.round(w/4.89))
  if(dispatch){
    for(let j=0;j<9;j++){
      const y=4.94+j*3.58
      f.panel(.33,w-.33,y,y+2.37,.07,0x25363d,1)
      f.band(.13,w-.13,y-.21,y,.28,cream)
    }
  }else{
    f.panel(.51,w-.51,4.83,h-.88,.05,0x365665,1)
    for(const y of [8.21,12.09])f.band(.05,w-.05,y-.19,y+(grille?1.17:.63),.31,grille?white:silver)
    for(let u=.62;u<w;u+=1.34)f.panel(u,u+.091,4.87,h-.7,.12,ink)
  }
  for(let i=0;i<=n;i++){
    const u=i*w/n,r=dispatch?.16:.29
    f.band(u-r,u+r,.09,h-.18,.33,grille?white:dispatch?granite:iron)
    if(i<n&&(!front||dispatch))f.panel(u+.47,u+w/n-.47,.47,4.13,.08,glass,1)
  }
  f.band(0,w,h-.47,h+.08,.44,silver)
  if(!front)return
  if(grille){
    for(let i=0;i<n;i++)shop(f,i*w/n+.24,(i+1)*w/n-.24,'',ink,'','',1.26)
    f.band(0,w,4.23,4.63,1.79,ink)
    f.sign('THE CAPITAL GRILLE',mid,4.95,13.42,1.17,.42,'#222120','#eed7a8')
  }else if(dispatch){
    shop(f,mid-4.6,mid+4.6,'110  REGENT',ink,'#292a27','#fffdf6',1.38)
    f.sign('PRIORITY DISPATCH',mid,h-2.51,14.9,1.65,.38,'#383a3a')

  }
}

function truss(walls:Panels,pts:T.Vector2[],base:number,low:number,high:number){
  const kit=new Parts(),steel=material(0x41444b),neon=material(0x2d8fff)
  neon.emissive.setHex(0x1155ed)
  const corner=(i:number,t:number):Point=>{
    const a=pts[i%4],k=1-t*.32
    return [-215.05+(a.x+215.05)*k,base+low+t*(high-low),1347.95+(a.y-1347.95)*k]
  }
  for(let i=0;i<4;i++){
    kit.line(neon,.084,[corner(i,0),corner(i,1)],1)
    for(let j=0;j<6;j++){
      const a=j/6,b=(j+1)/6
      kit.line(steel,.067,[corner(i,a),corner(i+1,b)],1)
      kit.line(steel,.067,[corner(i,b),corner(i+1,a)],1)
      kit.line(j===5?neon:steel,.086,[corner(i,b),corner(i+1,b)],1)
      const [x,,z]=corner(i,1-(a+b)/2),[u,,v]=corner(i+1,1-(a+b)/2)
      const f=walls.wall(V(x,z),V(u,v),base)
      f.sign('WALKER'[j],f.length/2,high-(j+.5)*(high-low)/6,2.16,2.72,.52,'#17243a','#65cfff')
    }
  }
  return kit.build()
}

export function regentBlock(ground:GroundHeight){
  const walls=new Panels('bold 51px Arial')
  const walkerTarget:Breakable={kind:'building'}
  function model(pts:T.Vector2[],minX:number,minZ:number,maxX:number,maxZ:number){
    if(minX< -225||minZ<1156||maxX> -21||maxZ>1362)return
    const role=models.get([minX,minZ,maxX,maxZ].map(x=>Math.round(x*10)).join(','))
    if(!role||role==='wing'||role==='astra'||role==='podium')return
    const {curb,samples}=heights[role],base=ground(curb[0],curb[1])
    const h=samples[0].rise
    const raised=role==='tower'||role==='beacon'
    const target:Breakable=raised||role==='walker'?walkerTarget:{kind:'building'}
    const rings=raised?[]:role==='regent'?passages(pts):[pts]
    const roofY=base+(role==='tribune'?samples[1].rise:role==='eccles'?samples[3].rise:h)
    let roofPts=pts
    const maxY=base+(role==='walker'?heights.beacon.samples[0].rise:Math.max(...samples.map(s=>s.rise)))

    // Roof steps are internal to a single ground outline. Keep their walls
    // and caps in the same batch as the street elevation.
    function step(ring:T.Vector2[],lo:number,hi:number,color:number,decorate?:(f:Wall,i:number)=>void){
      ring.forEach((p,i)=>{
        const f=walls.wall(p,ring[(i+1)%ring.length],base)
        f.panel(0,f.length,lo,hi,0,color,2)
        f.band(0,f.length,hi-.32,hi+.07,.27,silver)
        decorate?.(f,i)
      })
      walls.face(ring.map(p=>[p.x,base+hi,p.y]),0x928f88)
    }

    walls.capture(target,()=>{
      if(role==='herald'){
        roofPts=herald(walls,pts,base,h)
        return
      }
      if(role==='regent')return garage(walls,pts,base,h,rings,ground)
      if(role==='beacon'){
        target.object=truss(walls,pts,base,heights.tower.samples[0].rise,h)
        return
      }
      if(role==='tower'){
        const low=heights.walker.samples[0].rise
        return step(pts,low,h,cream,(f,i)=>{
          if(f.length<3)return
          windows(f,low+.34,h-1.2,3,Math.round(f.length/2.81),ivory,true)
          f.band(0,f.length,h-4.86,h-4.51,.68,ivory)
          if(f.length>8)f.sign(i===0?'WALKER':'CENTER',f.length/2,h-3.21,f.length-.19,2.36,.69,'#273250','#79cfff')
        })
      }
      if(role==='eccles'){
        const [,fly,rear,loading]=samples.map(s=>s.rise)
        step(rect(-223.14,1198.49,-172.8,1246.78),loading-.16,h,ivory)
        step(rect(-172.8,1202,-151.2,1241.87),loading-.16,fly,0xbcb5a4)
        step(rect(-172.57,1241.87,-141.42,1270.86),loading-.16,rear,0x948979)
        step(rect(-218.53,1205,-201.53,1230),h,h+2.58,granite)
      }
      if(role==='tribune'){
        step(rect(-223.15,1249.17,-204.72,1271.12),samples[1].rise-.14,h,buff,(f,i)=>{
          if(i!==0)windows(f,13.24,h-.78,7,7,cream,true)
          f.band(0,f.length,h-.93,h-.52,.54,cream)
        })
      }
      pts.forEach((a,i)=>{
        const b=pts[(i+1)%pts.length],f=walls.wall(a,b,base),w=f.length
        const west=b.y-a.y>2,east=a.y-b.y>2,south=b.x-a.x>2,north=a.x-b.x>2
        if(role==='main'){
          towerGlass(f,h,west||north)
          if(north)shop(f,1.15,12.93,'ALPHA CAFE',slate)
        }else if(role==='eccles'){
          f.panel(0,w,-3,samples[3].rise,0,0x9f937e,2)
          if(west&&w>40)theatre(f)
          if(east&&w>6){
            f.panel(0,w,0,8.51,.012,0x90634e,3)
            if(a.y>1260){
              f.panel(0,w,-1,13.36,.046,0xb68c72,3)
              f.panel(0,w,6.56,11.52,.08,glass,1)
              for(let j=0;j<14;j++)f.panel(j*1.74,j*1.74+.082,6.57,11.52,.19,silver)
              f.band(0,w,5.37,6.73,1.32,ivory)
              f.band(0,w,11.47,13.42,.45,white)
              f.sign('M c C A R T H E Y   P L A Z A',w*.726,5.91,9.8,.73,1.33,'#ede1c7','#514335')
              shop(f,.9,11.91,'PRETTY BIRD',0xb4362a,'#9a2622','#fff9eb',1.29)
              shop(f,12.24,w-.48,'',slate)
            }
            else if(a.y>1230)shop(f,.3,w-.3,'ECCLES THEATER',slate,'#272d2c','#ffeabc',2.1)
            else for(let j=2;j<w-5;j+=7.3){
              f.panel(j,j+5,0,5.78,.08,slate)
              for(let k=0;k<13;k++)f.panel(j,j+5,.38+k*.4,.45+k*.4,.12,iron)
            }
          }
        }else if(role==='tribune'){
          f.panel(0,w,-3,samples[1].rise,0,buff,2)
          if(west){
            f.panel(0,w,0,h,0,0xae855b,3)
            windows(f,6.74,h-.63,11,8,0x624d3d)
            for(let k=0;k<=8;k++)f.band(k*w/8-.17,k*w/8+.17,6.31,h-.34,.32,0xbe976a)
            f.band(0,w,6.43,6.71,.43,cream)
            f.panel(0,w,-1,6.35,.036,0xcc9565,2)
            const pitch=w/5
            for(let j=0;j<5;j++){
              const c=(j+.5)*pitch,r=pitch*.423,end=j===0||j===4
              f.panel(c-r,c+r,.19,end?3.75:5.01,.085,glass,5)
              if(end){
                f.arch(c,3.74,r,.24,.16,0xe2b079,glass)
                f.sign('143',c,3.24,2.56,.59,.26)
              }
              for(const u of [c-r,c,c+r])f.band(u-.059,u+.059,.16,end?3.75:5,.25,ink)
              f.band(c-r,c+r,2.74,2.96,.3,ink)
            }
            f.sign('N E U M O N T   U N I V E R S I T Y',w/2,5.73,12.41,.84,.25,'#c99868','#33241e')
          }
        }else if(role==='walker'){
          walker(f,h,(west||south)&&w>20)
          if(west&&w>20)f.sign('Altabank',w-3.57,3.76,5.03,1.07,.38,'#2b424a')
        }else if(role==='parking')deck(f,h,east,south,north)
        else if(role==='work')orpheum(f,h,east,north)
        else if(role==='reserve'||role==='dispatch'||role==='grille'){
          office(f,h,role,w>10&&(role==='dispatch'||role==='grille'?north||west:east&&w>24))
        }else{
          const front=role==='brown'?north:role==='annex'?south:role==='rear'?false:
            role==='zim'||role==='jeanie'||role==='pawn'?east:west
          masonry(f,role,h,front)
        }
      })
    })
    return {roofY,roofPts,maxY,target,rings,raised}
  }

  function build(dusk:{value:number}){
    const group=walls.build(dusk)
    group.name='Regent Street · Main to State'
    if(walkerTarget.object)group.add(walkerTarget.object)
    return group
  }
  return {model,build}
}
