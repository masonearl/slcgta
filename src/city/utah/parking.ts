import lot from './west-lot.json'

// Stalls face the mapped aisles. Dimensions and the painted end islands
// are inferred from the 2024 NAIP image. This is a normal non-event day.
export const pitch=2.61,depth=5.23
export const rows=[
  {x:3068.2,z:1899.3,count:30,single:true},
  {x:3065.8,z:1914.4,count:44},
  {x:3065.8,z:1933.2,count:47},
  {x:3065.8,z:1951.9,count:47},
  {x:3065.8,z:1970.5,count:48},
  {x:3065.8,z:1989.0,count:49},
  {x:3065.8,z:2007.75,count:49},
  {x:3065.8,z:2026.35,count:44},
  {x:3065.8,z:2044.85,count:43},
  {x:3149.2,z:2063.3,count:12},
]
export const lamps:number[][]=[]
export const stalls:{x:number,z:number,yaw:number,row:number,slot:number}[]=[]
export const stadiumParked:typeof stalls=[]
let seed=1939
function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
for(const [row,band] of rows.entries()){
  for(let slot=0;slot<band.count;slot++){
    const x=band.x+(slot+.5)*pitch
    const light=[1,3,5,7].includes(row)&&[16,37].includes(slot)
    if(light)lamps.push([x,band.z])
    for(const side of band.single?[0]:[-1,1]){
      const z=band.z+side*depth/2
      if(light)continue
      const stall={x,z,yaw:side===1?Math.PI:0,row,slot}
      stalls.push(stall)
      if(Math.hypot(x-3144,z-1943.5)<13||random()>.108)continue
      stadiumParked.push({...stall,yaw:stall.yaw+(random()<.31?Math.PI:0)})
    }
  }
}

// Suppress the procedural roadside planting that would otherwise appear
// inside parking spaces and across the circulation lanes on 1400 East.
export function clearStadiumLot(streetTrees:number[],lamps:number[],buildings:number[][]){
  // Four transit shelters in the base extract were classified as houses.
  // Match by location, retaining array indices for all other building parts.
  for(const row of buildings){
    if(row.length!==11||row[3]<30300||row[3]>30510||row[4]<19170||row[4]>20210)continue
    if(lot.shelters.some(ring=>ring.every(([x,z])=>{
      for(let j=3;j<row.length;j+=2)if(Math.hypot(x-row[j]/10,z-row[j+1]/10)<.15)return true
      return false
    })))row.length=3
  }
  for(const [points,step] of [[streetTrees,2],[lamps,4]] as const){
    for(let i=points.length-step;i>=0;i-=step){
      const x=points[i]/10,z=points[i+1]/10
      if(x<3050||x>3217||z<1887||z>2086)continue
      let inside=false
      for(let k=0,j=lot.edge.length-1;k<lot.edge.length;j=k++){
        const a=lot.edge[k],b=lot.edge[j]
        if((a[1]>z)!==(b[1]>z)&&x<a[0]+(z-a[1])*(b[0]-a[0])/(b[1]-a[1]))inside=!inside
      }
      if(inside)points.splice(i,step)
    }
  }
}
