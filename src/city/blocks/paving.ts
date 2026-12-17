import east from './city-creek-street.json'
import * as T from 'three'
import inventory from './social-street.json'

// A local decal in the terrain shader follows the same triangles as the car.
// R marks access pavement, G marks white stripes and B is a planting bed.
export function socialPaving(trees:number[]){
  const sheet=document.createElement('canvas')
  sheet.width=2048;sheet.height=1024
  const c=sheet.getContext('2d')!
  c.fillStyle='#000';c.fillRect(0,0,2048,1024)
  c.scale(4,4)
  c.translate(256,-890)
  c.lineCap='round';c.lineJoin='round'
  for(const [id,points] of Object.entries(inventory.ways)){
    if(id==='1525349227')continue // canopy
    c.beginPath()
    for(const [x,z] of points)c.lineTo(x,z)
    if(id==='1182077550'||id==='1182077552'){
      c.fillStyle='#ff0000';c.fill()
    }else{
      c.lineWidth=id==='1528454089'?6.2:4.25
      c.strokeStyle='#ff0000';c.stroke()
    }
  }
  // Estimated stall widths inside the mapped parking areas. Leave the
  // mouths of both Harmons garage entrances and the cross aisle open.
  c.fillStyle='#ffff00'
  for(let i=0;i<10;i++)c.fillRect(94.2+2.66*i,1030.7,.16,4.6)
  for(let i=0;i<9;i++)c.fillRect(192.5+2.71*i,962.1,.16,4.2)
  for(let i=0;i<4;i++)c.fillRect(87.6+i*1.18,1037,.58,1.45)
  // Two State Street driveways to the underground parking portals.
  for(const way of east.access){
    c.beginPath()
    for(const [x,z] of way)c.lineTo(x,z)
    c.lineWidth=6.1
    c.strokeStyle='#ff0000';c.stroke()
  }
  for(let i=0;i<trees.length;i+=2){
    const x=trees[i]*.1,z=trees[i+1]*.1
    if(x< -235||x>233||(x> -10&&x<8)||z<904||z>1127)continue
    c.fillStyle='#0000ff'
    c.fillRect(x-.71,z-.71,1.42,1.42)
  }
  const map=new T.CanvasTexture(sheet)
  map.flipY=false
  map.anisotropy=4
  return map
}
