import {Vector2} from 'three'
import type {Obstacle} from '../game/collision'
import {along,crossings,belts,stream,tributary,upstairs,type Span,type galleryFloor} from './gallery'
import type {GroundHeight} from './terrain'

type Point=[number,number]
type Palette<B>={
  stone:B,steel:B,pane:B,clear:B,glow:B,lamp:B,shrub:B,basin:B,pebbles:B,tree:B,grasses:B
  block:(batch:B,color:number,x:number,y:number,z:number,w:number,h:number,d:number,yaw?:number,pitch?:number)=>void
  beam:(batch:B,color:number,a:Point,b:Point,ya:number,yb:number,h:number,w:number)=>void
  label:(name:string,x:number,y:number,z:number,yaw:number,width:number,height:number)=>void
  random:()=>number
}

// Build in the existing material batches. The measured centre lines of
// the bridges also control the walk surface and the gaps in the railings.
export function eastGallery<B>(ground:GroundHeight,deck:number,floor:ReturnType<typeof galleryFloor>,obstacles:Obstacle[],art:Palette<B>){
  const {stone,steel,pane,clear,glow,lamp,shrub,basin,pebbles,block,beam,label,random}=art
  const iron=0x282930,cream=0xd6c5ac,gold=0xad8452,umber=0x613b2b,brick=0xad7653
  function fence([x,z]:Point,[u,v]:Point,low:number,high:number){
    const a=new Vector2(x,z),b=new Vector2(u,v)
    obstacles.push({minX:Math.min(x,u),maxX:Math.max(x,u),minZ:Math.min(z,v),maxZ:Math.max(z,v),
      minY:low,maxY:high,walls:[[a,b]],footprint:[a,b]})
  }
  function fixture(x:number,z:number,r:number,h:number){
    obstacles.push({minX:x-r,maxX:x+r,minZ:z-r,maxZ:z+r,maxY:ground(x,z)+h})
  }
  function globe(x:number,y:number,z:number,height=2.5){
    block(basin,iron,x,y+.16,z,.14,.32,.14)
    block(basin,iron,x,y+height/2,z,.051,height,.051)
    for(const h of [.34,height-.18])block(basin,gold,x,y+h,z,.085,.056,.085)
    block(basin,iron,x,y+height,z,.131,.15,.131)
    block(lamp,0xfff8df,x,y+height+.255,z,.172,.241,.172)
    block(basin,iron,x,y+height+.474,z,.09,.046,.09)
    block(lamp,gold,x,y+height+.512,z,.045,.056,.045)
  }
  function frame({a,b}:Span){
    const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)
    return {
      l,yaw:-Math.atan2(dz,dx),
      at:(d:number,n=0):Point=>[a[0]+(dx*d-dz*n)/l,a[1]+(dz*d+dx*n)/l]
    }
  }
  for(const span of upstairs){
    const {l,at,yaw}=frame(span)
    const {width,kind,rail}=span
    const cross=kind==='crossing'
    const trim=cross?1.5:-.14
    beam(stone,cream,at(trim),at(l-trim),deck-.185,deck-.185,.37,width)
    // Beamed soffits and recessed lights visible from the lower promenade.
    beam(stone,cross?iron:0x997054,at(trim),at(l-trim),deck-.405,deck-.405,.096,width-.09)
    for(let d=.55+trim;d<l-trim;d+=1.32){
      beam(steel,cross?0x413834:umber,at(d,-width*.46),at(d,width*.46),deck-.475,deck-.475,.07,.072)
      if(!cross)block(lamp,0xffe1a5,...xyz(at(d,.12),deck-.536),.098,.038,.098)
    }
    if(kind==='landing'){
      if(span.a[0]< -250)continue
      // Openings for the two belts on opposite sides of the court.
      const a=at(4.01,-width/2),b=at(8.44,-width/2)
      fence(a,b,deck,deck+1.12)
      for(const y of [.09,1.1])beam(steel,iron,a,b,deck+y,deck+y,.085,.08)
      beam(clear,0x92afb6,a,b,deck+.6,deck+.6,1,.04)
      continue
    }
    for(const side of (cross?[-1,1]:[rail])){
      const n=side*(width/2-.055)
      const start=cross?1.58:0,end=cross?l-1.58:l
      const edge=(d:number)=>at(d,n)
      if(cross){
        // Stepped springing to the shallow steel arch. The inner span is
        // clear under the crossing and lamp piers meet the balcony edges.
        for(let i=0;i<16;i++){
          const depth=.712+.39*((i-7.5)/7.5)**2
          beam(steel,iron,edge(start+i*(end-start)/16),edge(start+(i+1)*(end-start)/16),deck-depth*.5,deck-depth*.5,depth,.16)
        }
        for(const d of [start,end]){
          block(stone,cream,...xyz(edge(d),deck+.54),.53,1.18,.53,yaw)
          block(stone,0xe6dcca,...xyz(edge(d),deck+1.16),.64,.12,.64,yaw)
          globe(...xyz(edge(d),deck+1.2),1.56)
        }
        if(span.a[0]===-166.7&&side<0)label('Macy’s',...xyz(at(l/2,n-.102),deck-.365),yaw+Math.PI,4.7,.61)
      }else{
        beam(stone,0xe6d6c1,edge(0),edge(l),deck-.07,deck-.07,.117,.32)
        beam(steel,gold,edge(0),edge(l),deck-.32,deck-.32,.052,.19)
      }
      const intervals=Math.ceil((end-start)/(cross?.39:1.11))
      for(let i=0;i<intervals;i++){
        const left=start+(end-start)*i/intervals,right=start+(end-start)*(i+1)/intervals
        const mid=edge((left+right)*.5)
        if(!cross&&upstairs.some(s=>s.kind!=='balcony'&&along(s,...mid,.18)>=0))continue
        const a=edge(left),b=edge(right)
        fence(a,b,deck,deck+1.14)
        beam(steel,iron,a,b,deck+1.139,deck+1.139,.071,.088)
        beam(steel,iron,a,b,deck+.11,deck+.11,.067,.068)
        block(steel,iron,...xyz(a,deck+.55),.046,1.1,.045)
        if(cross){
          beam(steel,iron,a,b,deck+.13,deck+1.11,.027,.033)
          beam(steel,iron,b,a,deck+.13,deck+1.11,.027,.033)
        }else beam(clear,0x98b7b9,a,b,deck+.59,deck+.59,.98,.037)
      }
    }
  }
  for(const lift of floor.lifts){
    const {at,l}=frame(lift)
    const base=lift.y(0),half=lift.width/2,z=lift.a[1]
    // Solid chassis contact over the whole footprint, including end-on hits.
    // The foot layer instead uses the moving surface between the glass sides.
    obstacles.push({minX:Math.min(lift.a[0],lift.b[0]),maxX:Math.max(lift.a[0],lift.b[0]),
      minZ:z-half,maxZ:z+half,maxY:deck+.1,vehiclesOnly:true})
    beam(steel,0x565963,lift.a,lift.b,base-.31,deck-.31,.5,lift.width)
    for(const side of [-1,1]){
      const n=side*half
      const a=at(0,n),b=at(l,n)
      fence(a,b,base-.28,deck+1.1)
      beam(steel,0x929596,a,b,base-.1,deck-.1,.62,.16)
      beam(clear,0x86bbbf,a,b,base+.56,deck+.56,.95,.071)
      beam(steel,iron,a,b,base+1.04,deck+1.04,.078,.135)
      beam(glow,0xf7ddba,a,b,base+.12,deck+.12,.034,.18)
      for(const exit of [false,true]){
        const d=exit?l:0,y=exit?deck:base,sign=exit?1:-1
        const end=at(d+sign*.37,n)
        beam(steel,iron,at(d,n),end,y+1.04,y+1.04,.078,.135)
        beam(steel,iron,end,at(d+sign*.48,n),y+1.04,y+.85,.077,.135)
        block(steel,0x898884,...xyz(end,y+.45),.33,.9,.135)
        block(lamp,exit===lift.up?0xff4539:0x45f883,...xyz(at(d+sign*.56,n),y+.71),.04,.05,.05)
      }
    }
    for(const t of [0,1]){
      block(steel,0x928f85,...xyz(at(t*l),lift.y(t)-.04),.66,.08,lift.width-.08)
      block(steel,0xeac05a,...xyz(at(t*l),lift.y(t)+.012),.058,.028,lift.width-.15)
    }
  }
  for(const bridge of floor.low){
    const {l,at}=frame(bridge)
    for(let j=0;j<12;j++){
      const a=j/12,b=(j+1)/12
      beam(stone,j%2?0xd5c5b1:0xcabba6,at(l*a),at(l*b),bridge.height(a)-.09,bridge.height(b)-.09,.18,bridge.width)
      for(const s of [-1,1]){
        const d=bridge.width*.49*s
        beam(steel,gold,at(l*a,d),at(l*b,d),bridge.height(a),bridge.height(b),.024,.054)
      }
    }
  }
  function xyz(p:Point,y:number):[number,number,number]{return [p[0],y,p[1]]}

  // North court. The arch runs perpendicular to the main east vault.
  const cx=-177.1,sill=deck+6.28
  function arch(j:number){
    const t=j/12
    return {x:cx+17.45*(t-.5),y:sill+12.3*t*(1-t)}
  }
  for(let i=0;i<=7;i++){
    const z=1004.9+i*3.56
    for(let j=0;j<12;j++){
      const a=arch(j),b=arch(j+1)
      beam(steel,0x493b34,[a.x,z],[b.x,z],a.y,b.y,i%3===0?.46:.17,.168)
      if(i===7)continue
      block(clear,0x91bacc,(a.x+b.x)/2,(a.y+b.y)/2,z+1.78,Math.hypot(b.x-a.x,b.y-a.y),.044,3.56,0,Math.atan2(b.y-a.y,b.x-a.x))
      block(steel,0x493b34,a.x,a.y,z+1.78,.069,.094,3.56)
    }
  }
  // Multi-storey department store window, illuminated sign and timber entry.
  const front:Span={a:[-186.1,1003.3],b:[-166.2,1004.9],width:2}
  const {at,l,yaw}=frame(front)
  const ledge=deck+3.43
  for(let i=0;i<12;i++){
    const a=l*i/12,b=l*(i+1)/12
    const peak=sill+2.75*(1-((i-5.5)/6)**2)
    beam(pane,0x528493,at(a,1.12),at(b,1.12),(peak+ledge)*.5,(peak+ledge)*.5,peak-ledge,.085)
    block(steel,0x413732,...xyz(at(a,1.21),(deck+peak)/2),.074,peak-deck,.066,yaw)
    for(const h of [4.19,5.55,6.91])if(peak>deck+h)
      beam(steel,0x4d433b,at(a,1.21),at(b,1.21),deck+h,deck+h,.069,.075)
  }
  block(stone,umber,...xyz(at(l/2,1.23),deck+2.95),l,.87,.27,yaw)
  block(glow,0xffdfa2,...xyz(at(l/2,1.23),deck+5.24),10.6,3.24,.145,yaw)
  label('Macy’s',...xyz(at(l/2,1.34),deck+5.24),yaw,10.18,2.85)
  for(const s of [-1,1]){
    const x=s===1?-168.41:-185.84
    for(let j=0;j<5;j++){
      const z=1007.15+4.13*j
      block(stone,brick,x,deck+2.68,z,.57,6.42,4.14)
      block(pane,0x446273,x-s*.32,deck+3.24,z,.097,3.61,2.8)
      for(const step of [-1,0,1])block(steel,iron,x-s*.39,deck+3.24,z+step*.91,.088,3.62,.053)
      block(stone,cream,x-s*.39,deck+1.38,z,.19,.16,3.1)
      block(stone,cream,x-s*.33,deck+2.83,z-1.96,.24,5.84,.29)
      block(glow,0xffdcaa,x-s*.44,deck-1.32,z,.12,.095,3.56)
    }
  }

  // Banks sit outside the mapped walking lanes. Leave clear aprons at each
  // of the six footbridges, including the path through Macy's court.
  for(const path of [stream,tributary])for(let i=1;i<path.length;i++){
    const {at,l,yaw}=frame({a:path[i-1],b:path[i],width:2})
    for(let d=.35;d<l;d+=.68)for(const side of [-1,1]){
      const [x,z]=at(d,side*(1.32+.19*random()))
      if(crossings.some(c=>along(c,x,z,.94)>=0)||belts.some(b=>along(b,x,z,.16)>=0))continue
      const y=ground(x,z)
      block(pebbles,0x6c5e44,x,y+.12,z,.68,.148,.49,yaw)
      const tall=random()*.29+.19
      if(random()<.46){
        block(pebbles,random()<.5?0x847666:0xab9d8b,x,y+.18,z,.28+random()*.36,tall*.72,.32,yaw)
      }else block(shrub,0x42602a,x,y+.27,z,.4,tall,.31,yaw)
      for(let j=0;j<3;j++){
        const a=random()*6.28
        block(art.grasses,[0x395721,0x68833c,0x8a9f46][j],x+.2*Math.sin(a),y+.24,z+.24*Math.cos(a),
          .22+random()*.22,tall+.26*random(),.32,a)
      }
    }
  }
  for(const [x,z] of [[-218,1032],[-186,1037.8],[-164,1035.9],[-151,1041.5],[-178,1014.6],[-176,1021.8]]){
    const y=ground(x,z)
    fixture(x,z,.714,1.16)
    block(basin,0xa98d71,x,y+.23,z,.88,.46,.88)
    block(basin,cream,x,y+.44,z,.92,.09,.92)
    block(basin,0x42332a,x,y+.482,z,.78,.04,.78)
    block(basin,0x564132,x,y+1.53,z,.086,2.36,.086)
    for(let i=0;i<3;i++)block(art.tree,0x89ab62,x,y+2.96,z,3.72,5.42,1,i*Math.PI/3)
  }
  for(const [x,z,yaw] of [[-178.1,1019,1.48],[-174,1016,1.48],[-185,1038.4,-.14],[-161.1,1036.4,-.09],[-151,1037.2,-.2]]){
    const y=ground(x,z)
    fence([x-Math.cos(yaw),z+Math.sin(yaw)],[x+Math.cos(yaw),z-Math.sin(yaw)],y,y+.5)
    for(const s of [-1,1])block(steel,iron,x+s*.81*Math.cos(yaw),y+.23,z-s*.81*Math.sin(yaw),.115,.46,.58,yaw)
    for(let i=-2;i<=2;i++)block(stone,0x95603b,x+.125*i*Math.sin(yaw),y+.474,z+.125*i*Math.cos(yaw),2.34,.085,.106,yaw)
  }
  for(const [x,z] of [[-219,1037],[-185,1034.1],[-162,1040.6],[-149.6,1038.05],[-178.7,1018.2],[-182.4,1021.9]])
    {fixture(x,z,.123,2.8);globe(x,ground(x,z),z,2.78)}
}
