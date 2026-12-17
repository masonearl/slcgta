// Approximate stalls between mapped aisles in the State Street surface lot.
// Parked vehicles share the stripe pitch and stay out of the circulation lanes.
export const stalls={first:32,width:2.68,depth:4.97,count:23,
  rows:[1766,1771.4,1784,1789.4,1802.5,1807.9,1819,1824.4]}
const occupied=[[2,3,7,14,18],[4,8,16,17],[3,13,14,19],[5,6,12,18],
  [1,4,13,16,18],[3,7,8,14],[5,9,16,19],[2,6,9,13,18]]
export const parked=occupied.flatMap((row,i)=>row.map(slot=>({
  x:stalls.first+stalls.width*(slot+.5),z:stalls.rows[i]+stalls.depth/2,
  yaw:(i+slot)%3?0:Math.PI
})))
