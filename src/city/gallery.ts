import type {GroundHeight} from './terrain'

type Point=[number,number]
export type Span={a:Point,b:Point,width:number}
export type GallerySpan=Span & {rail:-1|0|1,kind:'balcony'|'crossing'|'landing'}

// OSM levels 0 and 1 projected with the city bake. Widths and end overlaps
// fit the rendered shop fronts. The west end of the landing meets 425370854.
export const upstairs:GallerySpan[]=[]
function route(points:Point[],rail:-1|0|1,width=3.2,kind:GallerySpan['kind']='balcony'){
  for(let i=1;i<points.length;i++)upstairs.push({a:points[i-1],b:points[i],rail,width,kind})
}
route([[-215.1,1028],[-215.1,1040.5]],0,5,'landing')
// 362998235 around Macy's court, and 425365784 along the south bank.
route([[-215.1,1028],[-189.6,1028.4],[-185.6,1028.4],[-185.3,1023.9],
  [-184.4,1007.1],[-169.3,1008.3],[-170.6,1025],[-170.9,1029.7],
  [-166.7,1030.4],[-154.9,1031.9],[-138.3,1034.2]],1)
route([[-215.1,1040.5],[-204,1040.5],[-190.4,1041.2],[-179.9,1041.8],
  [-168.6,1043.1],[-156.7,1044.6],[-139.6,1047.1],[-134,1047.87]],-1,3.55)
// 371938859, 371938860, 371938862 and 371938863
route([[-138.3,1034.2],[-139.6,1047.1]],0,2.8,'crossing')
route([[-170.6,1025],[-185.3,1023.9]],0,3.1,'crossing')
route([[-189.6,1028.4],[-190.4,1041.2]],0,3.15,'crossing')
route([[-166.7,1030.4],[-168.6,1043.1]],0,3.15,'crossing')

// West landing and walkways follow the storefront runs.
route([[-272,1026.8],[-272,1042.2]],0,3.3,'landing')
route([[-338,1017.6],[-296,1025.3],[-266.6,1027.25]],1,3)
route([[-343,1030],[-299,1037.8],[-266.6,1041.49]],-1,3)

// Estimated connectors between the two west runs and Nordstrom court.
route([[-338,1017.6],[-346,1016],[-365,1015],[-380,1015],[-395,1015]],0,3.2,'landing')
route([[-343,1030],[-346,1029.5],[-346,1016]],0,3.2,'landing')
route([[-395,1001],[-395,1021],[-382,1021.5],[-369.3,1036.5]],0,3.2,'landing')
route([[-346,1016],[-346.8,1006.5],[-359.2,991],[-359.2,972]],0,3.2,'landing')

// Each side has its own direction, viewed walking towards Main Street.
// The landing positions fit the in-game bridge and are estimates.
export const belts=[
  {a:[-198,1030.96],b:[-212.76,1030.96],width:1.9,up:true},
  {a:[-198,1037.49],b:[-212.76,1037.49],width:1.9,up:false},
  {a:[-288.35,1036.5],b:[-273.55,1036.5],width:1.9,up:true},
  {a:[-288.35,1031.3],b:[-273.55,1031.3],width:1.9,up:false},
] satisfies (Span & {up:boolean})[]
export const beltSpeed=.72
export const stream:Point[]=[[-223.8,1034.3],[-215.6,1035.2],[-209,1033.9],[-199.5,1034.7],
  [-182.8,1036.4],[-169,1037.8],[-155.8,1038.3],[-144.8,1040.5],[-128,1043],[-117.5,1047.7],[-114.5,1048.5]]
export const tributary:Point[]=[[-175.2,1009.7],[-178.1,1008.8],[-182.5,1010.4],[-181.6,1015.7],
  [-181.4,1017.1],[-180,1028.1],[-180.7,1034.7],[-182.8,1036.4]]
export const crossings:Span[]=[
  {a:[-210.6,1037.3],b:[-210,1031.3],width:2.6},
  {a:[-195.6,1031.2],b:[-196,1037.5],width:2.45},
  {a:[-171.2,1032.3],b:[-172.8,1039.9],width:3.2},
  {a:[-155.8,1035.1],b:[-157.2,1041.9],width:2.65},
  {a:[-146.2,1036.8],b:[-147.2,1043.3],width:2.35},
  {a:[-173.3,1027.3],b:[-182.5,1026.1],width:2.6}
]

export function along({a,b,width}:Span,x:number,z:number,padding=0){
  const dx=b[0]-a[0],dz=b[1]-a[1]
  const u=x-a[0],v=z-a[1],d=dx*dx+dz*dz
  if((dx*v-dz*u)**2>d*(width/2+padding)**2)return -1
  const t=(dx*u+dz*v)/d
  return t>=0&&t<=1?t:-1
}

export function galleryFloor(ground:GroundHeight,deck:number){
  const lifts=belts.map(span=>{
    const base=ground(...span.a)+.068
    return {...span,y:(t:number)=>base+(deck-base)*t,
      speed:Math.sign(span.b[0]-span.a[0])*(span.up?1:-1)*beltSpeed}
  })
  function carry(x:number,z:number,y:number){
    if(x< -288.35||x> -198||z<1030||z>1039)return 0
    for(const lift of lifts){
      const t=along(lift,x,z)
      if(t>=0&&Math.abs(lift.y(t)-y)<.12)return lift.speed
    }
    return 0
  }
  // Shared with the rendered slab profile so sloping terrain never
  // produces a gap between the walk surface and a low bridge.
  const low=crossings.map(span=>{
    const a=ground(...span.a)+.085,b=ground(...span.b)+.085
    return {...span,height:(t:number)=>a+(b-a)*t+.25*Math.sin(Math.PI*t)}
  })
  function height(x:number,z:number,previous:number){
    if(x< -399||x> -133||z<965||z>1051)return
    if(previous>deck-.52 && upstairs.some(s=>along(s,x,z,.09)>=0))return deck
    for(const lift of lifts){
      const t=along(lift,x,z)
      if(t>=0&&previous>lift.y(t)-.52)return lift.y(t)
    }
    for(const crossing of low){
      const t=along(crossing,x,z)
      if(t>=0)return crossing.height(t)
    }
  }
  return {height,carry,lifts,low}
}
