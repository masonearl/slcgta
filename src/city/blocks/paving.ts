import regent from './regent-street.json'
import bennett from './bennett-street.json'
import east from './city-creek-street.json'
import * as T from 'three'
import inventory from './social-street.json'

// A local decal in the terrain shader follows the same triangles as the car.
// R marks access pavement, G marks white stripes, B is a planting bed.
// Equal parts of green and blue identify the new concrete sidewalk.
export function socialPaving(trees:number[]){
  const sheet=document.createElement('canvas')
  sheet.width=2048;sheet.height=2048
  const c=sheet.getContext('2d')!
  c.fillStyle='#000';c.fillRect(0,0,2048,2048)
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
  // Concrete aprons up to the storefronts and across the front plazas.
  // The asphalt coverage and tree pits below clip the estimated curb return.
  c.fillStyle='#008080'
  for(const [x,z,w,h] of [[10.5,1150,7.99,219],[220,1150,10.7,219],
      [11,1149.5,213,7.27],[15,1360.46,209,9.83],[17,1356.9,6,4.18],
      [16,1175,27,9.22],[151,1150,71,10.21],[16,1274.4,4.1,25.48]])
    c.fillRect(x,z,w,h)
  // South of 100 South, OSM maps parking courts, service approaches
  // and the two aprons at Liberty Crest. Only their stall lines are inferred.
  c.fillStyle='#ff0000'
  // Main, the theatre forecourt, Regent Walk and the four perimeter walks.
  c.fillStyle='#008080'
  for(const [x,z,w,h] of [[-234,1151,212,9],[-234,1155,12,207],[-224,1360,201,9],
      [-24,1152,9,211],[-226,1270,83,10],[-146,1153,24,210],[-129,1182,48,9]])
    c.fillRect(x,z,w,h)
  c.fillStyle='#008600'
  for(let i=0;i<31;i++)c.fillRect(-232,1198+i*1.6,9,.2)
  for(let i=0;i<18;i++)c.fillRect(-223+i*4.5,1271,.29,7.9)
  c.fillStyle='#ff0000'
  for(const lot of [...bennett.lots,...regent.lots,regent.site]){
    c.beginPath()
    for(const [x,z] of lot)c.lineTo(x,z)
    c.fill()
  }
  for(const way of [...bennett.access,...regent.access,...regent.plum]){
    c.beginPath()
    for(const [x,z] of way)c.lineTo(x,z)
    c.lineWidth=5.85
    c.strokeStyle='#ff0000';c.stroke()
  }
  c.fillRect(95.55,1359.9,7.25,11.5)
  c.fillStyle='#ffff00'
  for(const [u,v,count] of [[51,1210,17],[97,1210,25],[20,1234.5,16],[20,1249.3,16]]){
    for(let i=0;i<count;i++)c.fillRect(u+i*2.72,v,.16,4.71)
  }
  for(let i=0;i<=13;i++)c.fillRect(52.2,1323.1+i*2.61,4.63,.16)
  // The civic plaza has a gridded paver pattern around the public fountain.
  c.fillStyle='#008600'
  for(let i=0;i<=5;i++)c.fillRect(17+i*4.1,1158,.31,39)
  for(let i=0;i<=9;i++)c.fillRect(16.9,1158+i*4.26,21,.31)
  for(let i=0;i<trees.length;i+=2){
    const x=trees[i]*.1,z=trees[i+1]*.1
    if(x< -235||x>233||(x> -10&&x<8)||z<904||z>1368||(z>1127&&z<1151))continue
    c.fillStyle='#0000ff'
    c.fillRect(x-.71,z-.71,1.42,1.42)
  }
  const map=new T.CanvasTexture(sheet)
  map.flipY=false
  map.anisotropy=4
  return map
}
