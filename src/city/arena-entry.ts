// Northeast face of OSM way 23335190. The same local axes drive the
// doorway, the floor, collision polygon and the invitation to take a seat.
const k=Math.SQRT1_2
export const cx=-1088.7,cz=1018.8
export const east=(x:number,z:number)=>cx+(x-z)*k
export const south=(x:number,z:number)=>cz+(x+z)*k
export const across=(x:number,z:number)=>(x-cx+z-cz)*k
export const depth=(x:number,z:number)=>(z-cz-x+cx)*k
export const entranceWidth=2.86
export const lobbyEdge=8.4
export const lobbyBack=-72
export const portal=[
  [entranceWidth,-85.58],[entranceWidth,-84.62],[lobbyEdge,-84.62],
  [lobbyEdge,lobbyBack],[-lobbyEdge,lobbyBack],[-lobbyEdge,-84.62],
  [-entranceWidth,-84.62],[-entranceWidth,-85.58],
]
export const atTickets=(x:number,z:number)=>Math.abs(across(x,z))<lobbyEdge && depth(x,z)>-75.5 && depth(x,z)<-71.6
export function atriumFloor(x:number,z:number,current:number,level:number){
  const a=Math.abs(across(x,z)),d=depth(x,z)
  if(a>lobbyEdge+.15||d< -86.6||d> -71.5)return current
  const t=Math.min(1,(d+86.6)/1.6)
  return current+(level+.125-current)*t
}
