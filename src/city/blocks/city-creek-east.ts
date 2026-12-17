import * as T from 'three'
import heights from '../../../docs/blocks/city-creek-east-heights.json'
import {Parts, material} from '../../game/geometry'
import type {GroundHeight} from '../terrain'
import {Panels} from './panels'
import data from './city-creek-east.json'
import street from './city-creek-street.json'

type Role=keyof typeof heights
type Wall=ReturnType<Panels['wall']>
type Part={pts:T.Vector2[],role:Role,roofY:number}
const models=new Map(data.buildings.flatMap(b=>b.parts.map(([key,name])=>[key,name as Role] as const)))
const ivory=0xe7dec9,bronze=0x504234,gold=0xc69843,ink=0x24323b,rose=0xa3796d
const granite=0x887c70,stone=0xcbbca2,light=0xded7c8,blue=0x255265,metal=0x52636b

// The restored cast-iron shopfront stands proud of the lower department
// store roof. Its middle group of seven bays aligns to the mapped west door.
function zcmi({length:w,panel,band,arch,sign}:Wall) {
  const pitch=w/21
  band(0,w,-1.7,20,.24,ivory)
  for(let floor=0;floor<3;floor++){
    const bottom=[0,6.74,12.94][floor],top=[6.74,12.94,18.62][floor]
    const spring=top-1.7
    for(let i=0;i<21;i++){
      const c=(i+.5)*pitch,r=pitch*.396
      const entrance=floor===0&&i>=9&&i<=11
      panel(c-r,c+r,entrance?-.39:bottom+.36,spring,.28,ink,1)
      arch(c,spring,r,.119,.28,gold,ink)
      panel(c-.038,c+.038,bottom+.28,spring+r,.44,bronze)
      for(const y of [bottom+2.7,spring])panel(c-r,c+r,y,y+.08,.44,bronze)
      if(entrance)for(const offset of [-.14,.14])band(c+offset-.02,c+offset+.02,.87,1.51,.55,gold,.43)
      if(!floor&&!entrance){
        panel(c-r,c+r,-1.4,.34,.43,granite)
        // Recessed display plinths with individual silhouettes behind the trim.
        panel(c-r+.05,c+r-.05,.36,.61,.41,stone)
        const tint=[0xb69d7d,0x54787c,0x70534d,0xdecdb1][i%4]
        panel(c-.41,c+.41,.62,1.03,.4,bronze)
        panel(c-.29,c+.29,1.03,1.76,.4,tint)
        panel(c-.42,c+.42,1.58,1.76,.4,tint)
        panel(c-.13,c+.13,1.77,2,.4,stone)
        panel(c-r+.12,c+r-.12,2.56,2.63,.42,ivory)
      }
    }
    for(let i=0;i<=21;i++){
      const c=i*pitch,r=i%7?.123:.235
      band(c-r,c+r,bottom-.16,top,.58,ivory,.22)
      panel(c-r*.56,c+r*.56,bottom+.59,top-1.25,.591,stone)
      for(const y of [bottom+.24,top-1.14,top-.94]){
        band(c-r-.086,c+r+.086,y,y+.13,.67,gold,.36)
      }
    }
    band(-.12,w+.12,top-.66,top-.17,.73,light,.23)
    band(-.19,w+.19,top-.17,top+.03,.84,ivory,.17)
    panel(0,w,top-.54,top-.47,.741,gold)
  }
  for(let i=0;i<63;i++)panel(i*w/63,i*w/63+.34,18.82,19.25,.32,stone)
  for(const i of [0,1,2]){
    const c=(i+.5)*w/3
    band(c-w/6,c+w/6,19.47,19.95,.95,ivory)
    band(c-3.54,c+3.54,19.5,20.47,.7,stone)
    sign(['1868','Z C M I','1999'][i],c,20.17,5.64,1.05,.99,'#e5d5bb','#926421')
  }
  band(w/2-5.85,w/2+5.85,3.55,3.77,2.24,bronze)
  sign('★  macy’s',w/2,4.43,6.55,1.22,.91,'#282522','#fffff9')
}

function within({pts}:Part,x:number,z:number){
  let inside=false
  for(let j=0,k=pts.length-1;j<pts.length;k=j++){
    const a=pts[j],b=pts[k]
    if((a.y>z)!==(b.y>z)&&x<a.x+(b.x-a.x)*(z-a.y)/(b.y-a.y))inside=!inside
  }
  return inside
}

export function cityCreekEast(ground:GroundHeight){
  const walls=new Panels('bold 51px Georgia')
  const details=new Parts(), concrete=material(0xa89f91),grille=material(0x646868),pale=material(stone)
  const parts:Part[]=[]
  function model(pts:T.Vector2[],minX:number,minZ:number,maxX:number,maxZ:number){
    if(minX< -225.1||maxX> -19.9||minZ<917||maxZ>1120)return false
    const role=models.get([minX,minZ,maxX,maxZ].map(n=>Math.round(n*10)).join(','))
    if(!role)return false
    const {curb,samples}=heights[role]
    const base=ground(curb[0],curb[1])
    const roofY=base+samples[0].rise
    let maxY=roofY
    function raised(x:number,z:number,w:number,d:number,i=1,mat=grille){
      const h=base+samples[i].rise
      details.box(mat,w,h-roofY,d,x,(h+roofY)/2,z)
      details.box(concrete,w+.24,.18,d+.24,x,h,z)
      maxY=Math.max(h,maxY)
    }
    switch(role){
      case 'zions':
        raised(-192,932,30,12)
        raised(-215,931,4.5,18,2,pale)
        break
      case 'macys':raised(-172,987,51.3,27.6,1,concrete);break
      case 'exchange':raised(-70,1085,12,22,1,concrete);break
      case 'deseret':raised(-215.5,1104,8.5,11);break
      case 'fifty':{
        // Six main façade levels and the smaller raised volume behind them.
        raised(-124,950,15,16)
        const glazing=walls.wall(new T.Vector2(-131.5,958.04),new T.Vector2(-116.5,958.04),roofY)
        glazing.panel(0,15,.36,maxY-roofY-.28,.04,ink,1)
        for(let i=0;i<=10;i++)glazing.panel(1.49*i,1.49*i+.09,.25,maxY-roofY,.08,metal)
        break
      }
      case 'eagleCore':{
        // Narrow N–S ridge between the two lower glass shoulders.
        maxY=base+samples[1].rise
        const a=[minX,roofY,minZ],b=[maxX,roofY,minZ],c=[maxX,roofY,maxZ],d=[minX,roofY,maxZ]
        const n=[-79.35,maxY,minZ],s=[-79.35,maxY,maxZ]
        for(const face of [[a,n,b],[c,s,d],[a,d,s,n],[b,n,s,c]])walls.face(face,metal)
        break
      }
    }
    parts.push({pts,role,roofY})
    return {roofY,maxY}
  }

  function side(part:Part,a:T.Vector2,b:T.Vector2){
    const {role,roofY}=part
    const x=(a.x+b.x)*.5,z=(a.y+b.y)*.5
    const width=a.distanceTo(b)
    if(width<.002)return
    const nx=(a.y-b.y)/width,nz=(b.x-a.x)/width
    const base=ground(x,z),h=roofY-base
    const {panel,band,arch,sign}=walls.wall(a,b,base)
    // Only dress exposed faces. Preserve the backing wall on partially
    // shared edges and keep the upper storeys above a lower neighbour.
    const neighbour=parts.find(p=>p!==part&&within(p,x+nx*.19,z+nz*.19))
    const start=neighbour?neighbour.roofY-base:-5
    const trim=(y:number,thick:number,d:number,tint:number)=>band(0,width,y-thick,y,d,tint)
    const glass=(lo:number,hi:number,colour:number,spacing:number,mullion:number)=>{
      panel(0,width,lo,hi,.032,colour,1)
      const n=Math.max(1,Math.round(width/spacing))
      for(let i=0;i<n;i++)panel(width*i/n,width*i/n+.083,lo,hi,.066,mullion)
    }
    const tower=role.startsWith('eagle')
    const terrace=role.startsWith('terrace')
    const regent=role==='regent'||role==='regentLow'
    const historic=role==='deseret'
    const utility=role==='exchange'||role==='service'
    const wall=historic?0xc5ad8d:utility?0xb39982:terrace||tower?rose:
      regent?blue:role==='key'||role==='keyBase'?light:role==='zions'?ivory:
      role==='cheesecake'?0xc79e75:role==='south'?0xb18768:stone
    panel(0,width,-6,h,0,wall,utility?3:2)
    if(start>=h-.2||width<.36)return
    const cap=role==='key'?4.6:role==='zions'?4.8:1.15
    const top=h-cap
    if(tower||regent||role==='key'||role==='zions'){
      const zions=role==='zions',key=role==='key'
      const n=regent?(role==='regent'?20:19):tower?(role==='eagleCore'?22:18):key?26:18
      const first=tower?5.5:regent?4.6:6
      if(start<first)glass(-1.75,first,ink,1.62,bronze)
      const lo=Math.max(start,first)
      const glassTint=regent?0x336478:tower?0x292d3c:key?0x333f48:0x233849
      glass(lo,top,glassTint,regent?1.27:1.7,regent?0x96aaae:metal)
      for(let i=0;i<n;i++){
        const y=first+(top-first)*i/(n-1)
        if(y<lo-.1)continue
        const t=regent?.21:tower?.27:key?.86:1.19
        panel(0,width,y,y+t,.083,regent?0x92adb7:tower?rose:wall)
        if(i%4===0||regent)trim(y,.14,regent?.28:.17,regent?light:granite)
      }
      const divisions=Math.max(1,Math.round(width/(zions?4.13:key?3.2:tower?6:4.8)))
      for(let i=0;i<=divisions;i++){
        const u=i*width/divisions,r=key?.19:zions?.36:tower?.24:.067
        band(Math.max(0,u-r),Math.min(width,u+r),Math.max(-3,start),h,.28,regent?light:wall)
      }
      if((zions||key)&&width>18){
        const name=zions?'ZIONS BANK':'KeyBank'
        const w=Math.min(width*.72,zions?18.5:13.5)
        sign(name,width/2,h-cap/2,w,2.98,.37,'#dfd9ca',zions?'#1e3858':'#a51d25')
      }
      if(zions&&nz<-.9){
        const c=width*.72
        band(c-6,c+6,4.24,4.57,2.1,bronze)
        sign('ZIONS BANK',c,5.38,10.2,1.3,.51,'#1a3145')
        for(let i=-2;i<=2;i++)band(c+i*1.86-.05,c+i*1.86+.05,-1,4.26,.43,light)
        for(const y of [1.04,2.89])panel(0,width,y,y+.09,.36,metal)
      }
      if(zions&&nx<-.9){
        sign('ZIONS BANK',width/2,5.9,9.1,1.21,.48,'#1a3145')
        band(width/2-5,width/2+5,4.54,4.82,2.31,bronze)
      }
      if(regent&&nz>.7&&width>6)sign('THE REGENT',width/2,4.2,6,1,.45)
    }else if(historic){
      const n=Math.max(1,Math.round(width/3.28))
      const pitch=width/n
      const crown=h-5
      for(let i=0;i<n;i++){
        const c=(i+.5)*pitch,r=.365*pitch
        panel(c-r,c+r,-.45,5.85,.05,ink,1)
        arch(c,5.84,r,.22,.088,ivory,ink)
        panel(c-.065,c+.065,0,6.5,.21,bronze)
        band(c-r-.24,c-r-.05,-1,7.32,.29,ivory)
        for(let j=0;j<11;j++){
          const y=8.67+(crown-8.67)*j/11
          panel(c-r,c+r,y,y+2.6,.04,ink,1)
          panel(c-.052,c+.052,y,y+2.6,.07,stone)
          panel(c-r-.1,c+r+.1,y-.16,y+.055,.12,ivory)
        }
        panel(c-r,c+r,crown+.34,h-2.47,.08,ink,1)
        arch(c,h-2.47,r,.15,.09,ivory,ink)
      }
      for(const y of [7.91,8.34,crown,h-.91,h-.29])trim(y,.27,.55,ivory)
      if((nx<-.9||nz>.9)&&width>14){
        sign('First Security',width/2,h-1.71,14.8,1.95,.59,'#d6c2a2','#aa231d')
        for(let i=0;i<n;i++)band(i*pitch+.26,i*pitch+.61,h-1.3,h-.27,.68,stone)
        const c=width*.5
        panel(c-2,c+2,0,3.12,.36,bronze)
        for(let j=-2;j<2;j++)panel(c+j+.068,c+j+.94,.2,3.03,.38,ink,1)
        band(c-2.77,c+2.77,3.21,3.44,1.39,bronze)
        if(nx<-.9)sign('79   MAIN',c,4.11,4.32,.77,.44,'#514330')
      }
    }else if(utility){
      // The six-storey telephone building has narrow Art Deco piers
      // and a continuous relief band. The taller plant is more enclosed.
      const plant=role==='service'
      const pitch=width/Math.max(1,Math.round(width/(plant?5.4:3.45)))
      for(let u=0;u<width-.1;u+=pitch){
        band(u,u+.51,-3,h,.29,stone)
        if(!plant){
          band(u+.18,u+.36,6.51,h+.14,.4,light)
          panel(u+.46,u+pitch,6.51,top,.028,0x805f51)
          for(let k=0;k<5;k++){
            const at=u+.36+k*pitch/5
            panel(at-.17,at+.17,5.39,6.11,.381,granite)
            panel(at-.065,at+.065,5.55,6.24,.4,ivory)
          }
        }
        for(let j=0;j<(plant?2:6);j++){
          const y=j?7.06+(j-1)*(top-7.06)/5:1.06
          const left=u+.78,right=u+pitch-.28
          panel(left,right,y,y+2.97,.06,ink,plant?0:1)
          if(plant)for(let k=0;k<9;k++)panel(left,right,y+.32*k,y+.32*k+.11,.1,granite)
          else{
            panel(u+pitch/2,u+pitch/2+.12,y,y+2.97,.11,bronze)
            panel(left,right,y+2.1,y+2.22,.13,metal)
            panel(left-.12,right+.12,y-.21,y,.16,stone)
          }
        }
      }
      for(const y of [1.1,5.32,6.5,top])trim(y,.29,.36,stone)
      if(!plant&&nx>.95&&width>30){
        const c=width*.54
        band(c-3.18,c+3.18,-1,4.97,.39,stone)
        panel(c-2.64,c+2.64,-.35,4.76,.41,bronze)
        for(let i=-2;i<2;i++)panel(c+i*1.22+.09,c+i*1.22+1.15,.16,3.32,.44,ink,1)
        sign('MOUNTAIN STATES',c,4.07,5,.72,.46,'#473931','#e7cc96')
        sign('SALT LAKE THEATRE',1.6,1.76,1.77,.38,.47,'#44352a','#dec197')
        panel(.73,2.47,.85,1.58,.46,bronze)
        for(let j=0;j<8;j++)panel(.91,2.29,.98+j*.063,1+j*.063,.48,stone)
      }
    }else if(terrace||role==='fifty'||role==='keyBase'){
      const rows=role==='fifty'?6:role==='keyBase'?5:Math.max(2,Math.round(top/3.44))
      const pitch=top/rows
      glass(-2,top,terrace?0x34343e:ink,1.61,metal)
      for(let j=1;j<=rows;j++)trim(j*pitch,j===1?1.21:1,.23,wall)
      for(let i=0;i<width-.07;i+=4.93)band(i,Math.min(i+.49,width),-3,h,.32,wall)
      if(role==='fifty'&&nz<-.95&&width>25){
        band(width*.5-6,width*.5+6,3.15,3.42,1.79,metal)
        sign('50 EAST SOUTH TEMPLE',width*.5,4,11,1.18,.48)
        for(let j=0;j<rows;j++)panel(.12,width-.12,j*pitch+.11,j*pitch+.27,.35,bronze)
      }
    }else{
      // Keep the mall's separate display windows, tenant panels and upper
      // galleries visible beneath each wing's architectural screen.
      const shop=role==='mainShop'||role==='south'||role==='regentWest'||role==='regentEast'
      const court=role.startsWith('court')
      const groundFloor=court?4.7:5.46
      const row=shop?10.4:groundFloor
      glass(-1.9,Math.min(row,top),ink,1.82,bronze)
      if(top>row+2){
        glass(row+.71,top-1.13,role==='macys'?0x465963:0x394c56,1.67,bronze)
        for(let i=0;i<width-.1;i+=5.1)band(i,Math.min(width,i+.67),row,h,.19,wall)
      }
      if(h>groundFloor)trim(groundFloor,.43,.3,bronze)
      if(shop&&top>row)trim(row,.42,.36,light)
      if((role==='cheesecake'||role==='regentEast')&&nz>.8&&width>12){
        const n=Math.floor(width/3.2)
        for(let j=0;j<n;j++){
          const c=width*(j+.5)/n
          panel(c-1.4,c+1.4,.18,.42,.17,granite)
          panel(c-1.49,c+1.49,2.61,2.73,.16,bronze)
          band(c-.67,c+.67,.78,.92,.24,0xb48760)
          panel(c-.1,c+.1,.31,.83,.19,bronze)
          panel(c-.068,c+.068,1.93,2.61,.18,bronze)
          panel(c-.29,c+.29,1.73,1.97,.2,0xe0a359)
        }
      }
      if(role==='cheesecake'&&nz>.8&&width>12){
        for(let i=0;i<4;i++){
          const c=width*(i+.5)/4
          arch(c,12,width*.105,.33,.24,ivory,ink)
          panel(c-width*.105,c+width*.105,6.26,12,.24,ink,1)
          panel(c-.085,c+.085,6.26,13.95,.39,bronze)
        }
        band(1,width-1,3.51,3.77,1.79,bronze)
        sign('The Cheesecake Factory',width/2,4.61,Math.min(14,width-1),1.29,.5,'#513021','#ffdfa2')
      }
      if(role==='regentEast'&&nz>.9&&width>12){
        for(let i=0;i<4;i++)band(i*width/4+.27,(i+1)*width/4-.27,3.06,3.48,1.68,0x7d3928)
        sign('BRIO',width*.5,4.4,6,1.39,.57,'#6b3627')
      }
      if(role==='courtNorth'&&nx>.9&&width>6)sign('CITY CREEK',width*.5,4.25,5.6,.96,.41)
    }
    trim(h,.32,.39,terrace?rose:light)
  }

  function build(dusk:{value:number}){
    if(!parts.length)return new T.Group()
    for(const part of parts)for(let i=0;i<part.pts.length;i++){
      side(part,part.pts[i],part.pts[(i+1)%part.pts.length])
    }
    // Anchoring the portal itself to the terrain avoids a floating sill
    // where the long run of shops climbs towards South Temple.
    function front(id:keyof typeof street.entries,dx:number,dz:number,w:number){
      const [x,z]=street.entries[id]
      return walls.wall(new T.Vector2(x-dx*w/2,z-dz*w/2),new T.Vector2(x+dx*w/2,z+dz*w/2),ground(x,z))
    }
    if(parts.some(p=>p.role==='macys')){
      zcmi(front('12091344305',.004,1,42.67))
      const f=front('12091344303',0,-1,10)
      f.band(0,10,3.65,3.96,1.9,bronze)
      f.sign('★  macy’s',5,4.6,6.6,1.14,.55)
    }
    if(parts.some(p=>p.role==='keyBase')){
      const f=front('14137337252',1,0,12)
      f.band(0,12,3.81,4.06,2.41,bronze)
      f.sign('KeyBank',6,4.93,7.68,1.22,.6,'#e6e2d6','#a92428')
      for(let i=0;i<4;i++)f.band(2.1+i*2.58,2.21+i*2.58,-.61,3.83,.51,light)
      const east=walls.wall(new T.Vector2(-21.5,1028.6),new T.Vector2(-21.5,1002.4),ground(-21.5,1015))
      east.sign('KeyBank',13.1,5.45,8.62,1.33,.67,'#eee9e2','#ae1824')
    }
    if(parts.some(p=>p.role==='terraceGarage')){
      const f=front('13775817018',0,-1,7.4)
      f.band(0,7.4,-.7,3.4,.39,0x1e2326)
      for(let i=0;i<15;i++)f.panel(0,7.4,i*.22,i*.22+.044,.42,metal)
      f.sign('P    PARKING',3.7,4.15,6.96,.96,.48,'#1d4057')
    }
    if(parts.some(p=>p.role==='keyBase')){
      const f=front('4247053684',0,-1,6.63)
      for(const u of [0,6.63])f.band(u-.19,u+.19,-1.13,3.37,.37,granite)
      f.band(-.32,6.95,3.27,4.35,.41,metal)
      f.panel(0,6.63,-.42,3.27,.15,0x111b23)
      for(const u of [.28,6.35]){
        f.band(u-.117,u+.117,-.27,1.42,.67,0xeab447)
        f.panel(u-.122,u+.122,.9,1.09,.68,0x231f23)
      }
      f.band(-.32,6.95,4.35,4.61,1.67,metal)
      f.sign('P    CITY CREEK EAST',3.3,3.81,6.42,.8,.43,'#1e4552')
      f.sign('↓   ENTER',4.78,2.84,2.24,.52,.33,'#15704c')
      f.sign('EXIT',1.64,2.84,1.89,.52,.33,'#8e3228')
    }
    const group=walls.build(dusk)
    group.name='City Creek East · Main Street to State Street'
    group.add(details.fabric(new T.MeshLambertMaterial({vertexColors:true})))
    return group
  }
  return {model,build}
}
