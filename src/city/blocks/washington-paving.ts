import * as T from 'three'
import street from './washington-street.json'

// One local mask follows the DEM, including the 2 m fall toward 500 South.
// Red is the concrete vehicle loop, green the paths, blue the flower beds.
// White marks paint on the two parking strips. Black is grass.
export function washingtonPaving(){
  const sheet=document.createElement('canvas')
  sheet.width=sheet.height=1024
  const c=sheet.getContext('2d')!
  c.scale(4,4)
  c.translate(0,-1864)
  c.lineJoin='round';c.lineCap='round'
  const path=(pts:number[][])=>{
    c.beginPath()
    for(const [x,z] of pts)c.lineTo(x,z)
  }
  const stroke=(pts:number[][],width:number,paint:string)=>{
    c.strokeStyle=paint;c.lineWidth=width
    path(pts);c.stroke()
  }
  c.fillStyle='#000'
  path(street.park);c.fill()
  c.fillRect(13.5,1883,215,209)
  c.fillStyle='#00ff00'
  // Broad threshold aprons meet the four doorways and the accessible spur.
  c.fillRect(91.4,1976.2,57.5,16.6)
  c.fillRect(113,1937.8,13.7,93.4)
  c.fillRect(136.6,1998.1,14.5,2.6)
  c.fillRect(143.6,1990.5,5.6,8.3)
  for(const {points,width} of street.walks){
    stroke(points,width+.45,'#007e00')
    stroke(points,width,'#00ff00')
  }
  for(const pts of street.gardens){
    stroke(pts,.46,'#009600')
    c.fillStyle='#0000ff';c.fill()
  }
  for(const line of street.drives)stroke(line,7.45,'#008900')
  for(const line of street.drives)stroke(line,6.85,'#ff0000')
  for(const {points:area,count,reserved} of street.parking){
    c.fillStyle='#ff0000'
    path(area);c.fill()
    const x=Math.min(...area.map(p=>p[0])),z=Math.min(...area.map(p=>p[1]))
    const run=Math.max(...area.map(p=>p[1]))-z
    c.fillStyle='#fff'
    // The southern row has two wider accessible bays on its north end.
    const regular=(run-reserved*4.55)/(count-reserved)
    for(let i=0;i<=count;i++){
      const offset=Math.min(i,reserved)*4.55+Math.max(0,i-reserved)*regular
      c.fillRect(x,z+offset,5.44,.16)
    }
  }
  for(const [x,z] of street.accessible){
    c.fillStyle='#00ffff'
    c.fillRect(x-1.11,z-1.11,2.22,2.22)
    c.fillStyle='#fff'
    c.font='bold 1.88px sans-serif'
    c.textAlign='center';c.textBaseline='middle'
    c.fillText('♿︎',x,z)
  }
  // Keep the 200 East sidewalk crossings visible through both driveways.
  for(const z of [1975.1,1991.9]){
    for(let i=-3;i<=3;i++)c.fillRect(221.1,z+i*.95,2.52,.44)
  }
  const map=new T.CanvasTexture(sheet)
  map.flipY=false
  map.anisotropy=4
  return map
}
