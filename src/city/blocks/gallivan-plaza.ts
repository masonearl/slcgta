import * as T from 'three'
import type {GroundHeight} from '../terrain'
import type {BuildingBounds} from '../buildings'
import type {Breakable} from '../../game/breakables'
import type {Panels} from './panels'
import street from './gallivan-street.json'

type Point=[number,number,number]
const V=(x:number,z:number)=>new T.Vector2(x,z)
const cream=0xe7ded0,steel=0x576569,white=0xd9e3e3,black=0x243037,green=0x335855,bronze=0x795443

// All tubing and posts go into the same facade batch as the block. The
// endpoints are world coordinates so the bridge deck stays level over grade.
function tube(walls:Panels,a:Point,b:Point,r:number,color:number,finish=0){
  const axis=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize()
  const u=new T.Vector3().crossVectors(axis,Math.abs(axis.y)>.98?new T.Vector3(1,0,0):new T.Vector3(0,1,0)).normalize()
  const v=new T.Vector3().crossVectors(axis,u)
  const point=(p:Point,i:number)=>{
    const t=i*Math.PI/3
    return new T.Vector3(...p).addScaledVector(u,r*Math.cos(t)).addScaledVector(v,r*Math.sin(t)).toArray()
  }
  for(let i=0;i<6;i++)walls.face([point(a,i),point(a,i+1),point(b,i+1),point(b,i)],color,finish)
}
function obstacle(target:Breakable,items:BuildingBounds[],x:number,z:number,w:number,d:number,maxY:number){
  const box={minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,maxY,target}
  items.push(box)
  ;(target.members??=[]).push(box)
}

// Elevated pedestrian bridge across Weechquootee Place. The two landings
// are mapped independently. Only the steel arch feet touch the street.
export function bridge(walls:Panels,ground:GroundHeight,items:BuildingBounds[]){
  const [x1,z1]=street.entries['10871039362'],[x2,z2]=street.entries['10871039361']
  const z=(z1+z2)/2,y=ground((x1+x2)/2,z)+5.32
  const target:Breakable={kind:'building'}
  walls.capture(target,()=>{
    const deck=walls.wall(V(x1,z),V(x2,z),y)
    deck.band(0,x2-x1,0,.49,2.28,steel,-2.28)
    for(let i=0;i<13;i++){
      const x=x1+(x2-x1)*i/12
      tube(walls,[x,y-.026,z-2.25],[x,y-.026,z+2.25],.078,white)
    }
    const vault=(x:number,i:number):Point=>[x,y+.51+4.86*Math.sin(i*Math.PI/16),z+2.22*Math.cos(i*Math.PI/16)]
    for(let i=0;i<16;i++){
      walls.face([vault(x1,i),vault(x2,i),vault(x2,i+1),vault(x1,i+1)],0x417981,1)
      tube(walls,vault(x1,i),vault(x2,i),.031,green)
      for(let j=0;j<=10;j++){
        const x=x1+(x2-x1)*j/10
        tube(walls,vault(x,i),vault(x,i+1),.046,pewter)
      }
    }
    for(const side of [-1,1]){
      const arc=(i:number):Point=>{
        const a=Math.PI*i/28
        return [(x1+x2)/2+8.46*Math.cos(a),y-5.04+13.89*Math.sin(a),z+side*(3.28+.85*Math.sin(a))]
      }
      for(let i=0;i<28;i++){
        tube(walls,arc(i),arc(i+1),.237,white)
        if(i%2===0&&i>=4&&i<=24){
          const [x]=arc(i)
          tube(walls,arc(i),[x,y+.24,z+side*2.26],.044,white)
        }
      }
      for(const i of [0,28]){
        const [x,,pz]=arc(i),floor=ground(x,pz)
        tube(walls,[x,floor-.3,pz],[x,y-4.31,pz],.61,0x998f82)
        obstacle(target,items,x,pz,1.24,1.24,y+8.85)
      }
    }
  })
}
const pewter=0xa1b4b7,stone=0xc7b399,ink=0x242528,gold=0xd4a962

function boards(walls:Panels,ground:GroundHeight,items:BuildingBounds[]){
  const points=street.rink.slice(0,-1).map(([x,z])=>V(x,z))
  if(!T.ShapeUtils.isClockWise(points))points.reverse()
  points.forEach((a,i)=>{
    const b=points[(i+1)%points.length],w=a.distanceTo(b)
    if(w<.31)return
    const run=w>18
    const direction=b.clone().sub(a).normalize()
    // Two public gates, one on each long side. Short sections follow
    // the slope of the plaza independently.
    const count=run?9:Math.ceil(w/3.6)
    const target:Breakable={kind:'fixture'}
    walls.capture(target,()=>{
      for(let j=0;j<count;j++){
        if(run&&j===4)continue
        const p=a.clone().addScaledVector(direction,w*j/count)
        const q=a.clone().addScaledVector(direction,w*(j+1)/count)
        const x=(p.x+q.x)/2,z=(p.y+q.y)/2,floor=ground(x,z)
        const f=walls.wall(p,q,floor),back=walls.wall(q,p,floor)
        for(const side of [f,back]){
          side.panel(0,f.length,-.28,1.02,.081,white)
          side.panel(0,f.length,.02,.14,.086,0xc59b3a)
          side.panel(0,.057,.13,1.04,.097,steel)
        }
        f.band(0,f.length,1.02,1.11,.12,0x922d27,-.12)
        const ring=[p,q,q,p].map((v,k)=>v.clone().addScaledVector(V(-direction.y,direction.x),k<2?.106:-.106))
        obstacle(target,items,x,z,Math.abs(p.x-q.x)+.22,Math.abs(p.y-q.y)+.22,floor+1.12)
        items[items.length-1].footprint=ring
      }
    })
  })
  const colors=[0xfac277,0xe26059,0x90ceef,0xe2dc88]
  for(const [index,z] of [1427,1437,1454,1464].entries()){
    const y=ground(-80,z)
    for(const x of [-91, -68.8]){
      const target:Breakable={kind:'fixture'}
      walls.capture(target,()=>{
        tube(walls,[x,y-.54,z],[x,y+5.94,z],.082,black)
        obstacle(target,items,x,z,.19,.19,y+5.94)
      })
    }
    const a=(i:number):Point=>[-91+22.2*i/24,y+5.82-1.46*Math.sin(i*Math.PI/24),z]
    for(let i=0;i<24;i++){
      const p=a(i)
      tube(walls,p,a(i+1),.021,black)
      tube(walls,p,[p[0],p[1]-.16,p[2]],.072,colors[(i+index)%4],4)
    }
  }
}

export function plaza(walls:Panels,ground:GroundHeight,items:BuildingBounds[]){
  boards(walls,ground,items)
  // The eastbound garage ramps on 200 South stop at the edge of the
  // underground level. The plaza terrain and pedestrian path stay intact.
  for(const [id,sign] of [['3663415241',1],['3663415242',-1]] as const){
    const [x,z]=street.entries[id],y=ground(x,z)
    const target:Breakable={kind:'fixture'}
    walls.capture(target,()=>{
      const a=V(x,z-2.17*sign),b=V(x,z+2.17*sign)
      const front=walls.wall(a,b,y),rear=walls.wall(b,a,y)
      front.band(0,4.34,-.39,.79,.2,stone,-.14)
      rear.panel(0,4.34,-.38,.79,.145,stone)
      front.panel(.16,4.18,.07,.63,.213,ink)
      for(let i=0;i<6;i++)front.panel(i*.67+.28,i*.67+.58,.22,.49,.227,gold,4)
      obstacle(target,items,x,z,.41,4.35,y+.79)
      const postZ=z+2.04
      tube(walls,[x,y+.63,postZ],[x,y+3.16,postZ],.076,steel)
      const u=sign>0?3.45:.89
      front.sign(sign>0?'P  GALLIVAN':'EXIT ONLY',u,2.72,2.41,.9,.29,sign>0?'#21567b':'#96201c')
      // Thin concrete sidewalls follow the visual approach to each mouth.
      for(const side of [-1,1]){
        const edge=z+side*2.14
        for(let i=0;i<4;i++){
          const a=x-i*6*sign,b=a-6*sign,mid=(a+b)/2
          const base=ground(mid,edge),h=.77-i*.16
          const l=V(a,edge),r=V(b,edge)
          walls.wall(l,r,base).band(0,6,-.28,h,.113,stone,-.113)
          walls.wall(r,l,base).panel(0,6,-.28,h,.113,stone)
          obstacle(target,items,mid,edge,6,.23,base+h)
        }
      }
    })
  }
  // Original sculptural studies at the three public art locations.
  for(const [x,z,h] of [[-135.7,1432.5,10.4],[-217.7,1466.7,2.88],[-178.8,1511.1,3.7]]){
    const target:Breakable={kind:'fixture'}
    walls.capture(target,()=>{
      const y=ground(x,z)
      const f=walls.wall(V(x-1.1,z),V(x+1.1,z),y)
      f.band(0,2.2,-.37,.41,1,0xa29483,-1)
      if(h>8){
        for(const side of [-1,1]){
          const u=x+side*.43
          tube(walls,[u,y+.4,z],[u,y+h,z],.39,bronze)
          tube(walls,[u,y+h,z],[u,y+h+.35,z],.4,cream)
        }
        tube(walls,[x,y+8.41,z],[x,y+9.54,z],1.29,0xb46e48)
      }else for(let i=0;i<8;i++){
        const a=i*Math.PI*.25
        tube(walls,[x+.76*Math.sin(a),y+.29,z+.76*Math.cos(a)],
          [x+.64*Math.cos(a),y+h+.51*Math.sin(a),z-.64*Math.sin(a)],.127,green)
      }
      obstacle(target,items,x,z,2.23,2.03,y+h)
    })
  }
  // Pergola over the water walk. Leave a walk-through centre and do not
  // simulate running water in the winter scene.
  for(const z of [1472.2,1479.8,1487.4]){
    const target:Breakable={kind:'fixture'},y=ground(-135.7,z)
    walls.capture(target,()=>{
      const arc=(i:number):Point=>[-135.7+4.24*Math.cos(i*Math.PI/16),y+3.23+1.87*Math.sin(i*Math.PI/16),z]
      for(let i=0;i<16;i++)tube(walls,arc(i),arc(i+1),.123,green)
      for(const i of [0,16]){
        const x=arc(i)[0]
        tube(walls,[x,y-.28,z],arc(i),.19,green)
        obstacle(target,items,x,z,.45,.45,y+3.29)
      }
    })
  }
  for(const [x,z,dx,dz] of [[-223.3,1475.7,0,1],[-144.4,1398.1,-1,0],[-125.1,1517.4,1,0]]){
    const y=ground(x,z),target:Breakable={kind:'fixture'}
    walls.capture(target,()=>{
      const f=walls.wall(V(x-1.68*dx,z-1.68*dz),V(x+1.68*dx,z+1.68*dz),y)
      f.band(0,3.36,-.28,1.41,.17,0x685c4f,-.17)
      f.band(-.04,3.4,1.4,1.49,.22,cream,-.22)
      f.sign('GALLIVAN CENTER',1.68,1.02,3.23,.56,.199,'#4c514b')
      f.sign('PLAZA   •   ICE RINK',1.68,.46,3.23,.41,.199,'#4c514b')
      obstacle(target,items,x,z,dx?3.42:.44,dz?3.42:.44,y+1.5)
    })
  }
}
