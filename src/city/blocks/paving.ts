import {stalls} from './centre-parking'
import exchange from './exchange-street.json'
import centre from './city-centre-street.json'
import gallivan from './gallivan-street.json'
import edison from './edison-street.json'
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
  sheet.width=2048;sheet.height=3904
  const c=sheet.getContext('2d')!
  c.fillStyle='#000';c.fillRect(0,0,sheet.width,sheet.height)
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
  // Edison Street, Floral Street and the cinema forecourt share this
  // four-texel-per-metre decal with the other surveyed blocks.
  function path(points:number[][]){
    c.beginPath()
    for(const [x,z] of points)c.lineTo(x,z)
  }
  c.fillStyle='#008080'
  for(const [x,z,w,h] of [[11,1388,218,13],[11,1398,9,207],[216,1397,16,205],
      [14,1599,216,12],[131,1398,16,203],[49,1583,46,19],[143,1451,81,8]])
    c.fillRect(x,z,w,h)
  for(const polygon of [...edison.plazas,...edison.platforms]){
    path(polygon);c.fill()
  }
  c.lineWidth=4.25;c.strokeStyle='#008080'
  for(const way of edison.walks){path(way);c.stroke()}
  c.fillStyle='#ff0000'
  for(const lot of edison.lots){path(lot);c.fill()}
  for(const [j,way] of edison.access.entries()){
    path(way);c.lineWidth=[3,9,10].includes(j)?3.6:5.53;c.strokeStyle='#ff0000';c.stroke()
  }
  c.fillStyle='#ffff00'
  for(const [x,z,n] of [[94.9,1402,14],[95.4,1447.5,7],[97,1468,6],[159.6,1518,11]]){
    for(let j=0;j<n;j++)c.fillRect(x,z+j*2.67,4.89,.15)
  }
  for(let j=0;j<=9;j++)c.fillRect(53+j*2.72,1599.7,.21,5.2)
  // The plaza spans an underground garage. Keep the paved terrace separate
  // from the two grass seating areas and from the roadway on Gallivan Ave.
  c.fillStyle='#008080'
  for(const [x,z,w,h] of [[-233,1387,219,16],[-233,1398,12,205],[-225,1463,50,49],
      [-180,1397,139,132],[-24,1397,11,206],[-230,1599,217,14],[-176,1512,161,27],
      [-185,1524,17,79],[-169,1540,9,63],[-71,1530,13,73]])
    c.fillRect(x,z,w,h)
  for(const area of gallivan.plazas){path(area);c.fill()}
  c.lineWidth=3.2;c.strokeStyle='#008080'
  for(const line of gallivan.walks){path(line);c.stroke()}
  c.fillStyle='#ff00ff'
  for(const area of gallivan.green){path(area);c.fill()}
  c.fillStyle='#008080'
  c.fillRect(-131,1441.4,35,2.21)
  c.fillRect(-142.7,1421.7,14.6,22)
  c.fillStyle='#005151'
  for(const z of [1421.6,1441,1443.7,1469,1497.3])c.fillRect(-178,z,126,.53)
  for(const x of [-166,-143,-130.1,-97,-66.7,-56])c.fillRect(x,1398,.49,119)
  // Closely spaced tread lines follow the mapped stairs without inserting
  // vertical collision walls across the walk.
  for(const [a,...rest] of gallivan.stairs){
    const b=rest[rest.length-1]
    const length=Math.hypot(b[0]-a[0],b[1]-a[1])
    c.save();c.translate(a[0],a[1]);c.rotate(Math.atan2(b[1]-a[1],b[0]-a[0]))
    c.fillStyle='#008080';c.fillRect(0,-1.39,length,2.78)
    c.fillStyle='#003232'
    for(let u=0;u<length;u+=.52)c.fillRect(u,-1.39,.18,2.78)
    c.restore()
  }
  c.fillStyle='#ff0000'
  for(const [id,d] of [['3663415241',-1],['3663415242',1]] as const){
    const [x,z]=gallivan.entries[id]
    c.fillRect(x,z-2.13,d*31,4.26)
  }
  for(const area of gallivan.parking){path(area);c.fill()}
  for(const line of gallivan.drives){
    c.strokeStyle='#ff0000';c.lineWidth=5.92;path(line);c.stroke()
  }
  c.fillStyle='#ffffff'
  path(gallivan.rink);c.fill()
  c.save()
  c.translate(-135.7,1432.5)
  c.fillStyle='#002424'
  for(let i=0;i<12;i++){
    c.fillRect(-.11,-6.56,.22,5.24)
    c.rotate(Math.PI/6)
  }
  c.restore()
  // Broadway plazas and the mapped public walk through to 400 South.
  c.fillStyle='#008080'
  for(const [x,z,w,h] of [[13,1633,216,10],[14,1641,6,201],[65,1640,83,64],[185,1686,44,29],
      [217,1643,13,199],[125,1839,96,9],[19,1727,15,30],[21,1751,84,6],[115,1700,13,56]])
    c.fillRect(x,z,w,h)
  c.fillStyle='#ff00ff'
  for(const area of centre.grass){path(area);c.fill()}
  c.strokeStyle='#008080';c.lineWidth=3.25
  for(const line of centre.walks){path(line);c.stroke()}
  for(const [a,b] of centre.stairs){
    const dx=b[0]-a[0],dz=b[1]-a[1],run=Math.hypot(dx,dz)
    c.save();c.translate(a[0],a[1]);c.rotate(Math.atan2(dz,dx))
    c.fillStyle='#008080';c.fillRect(0,-1.38,run,2.76)
    c.fillStyle='#003939'
    for(let k=0;k<run;k+=.43)c.fillRect(k,-1.38,.16,2.76)
    c.restore()
  }
  c.fillStyle='#ff0000';c.strokeStyle='#ff0000'
  // Apron behind the covered service lane on 200 East.
  c.fillRect(154,1780,42,16.57)
  c.fillRect(180,1795,38,11.4)
  for(const area of centre.lots){path(area);c.fill()}
  for(const [i,line] of centre.drives.entries()){
    c.lineWidth=i>=13&&i<=15?5.42:5.82
    path(line);c.stroke()
  }
  c.fillStyle='#ffff00'
  for(const z of stalls.rows){
    for(let j=0;j<=stalls.count;j++)c.fillRect(stalls.first+j*stalls.width,z,.17,stalls.depth)
  }
  // Exchange Place ends at the court. Keep the turning head distinct
  // from the pedestrian paving and from the narrow alley off Broadway.
  c.fillStyle='#008080'
  for(const [x,z,w,h] of [[-233,1633,219,11],[-233,1641,11,203],[-23,1640,9,204],
      [-232,1842,215,6],[-225,1768,205,21],[-133,1785,21,58],[-176,1740,68,31]])
    c.fillRect(x,z,w,h)
  c.fillStyle='#ff00ff'
  path(exchange.grass);c.fill()
  c.strokeStyle='#008080';c.lineWidth=2.4
  for(const walk of exchange.walks){path(walk);c.stroke()}
  c.fillStyle='#ff0000';c.strokeStyle='#ff0000'
  c.beginPath();c.arc(-169,1778.6,6.6,0,2*Math.PI);c.fill()
  path(exchange.lot);c.fill()
  c.fillRect(-182,1642,14,100);c.fillRect(-170,1673,8,69)
  c.fillRect(-213,1685,43,22);c.fillRect(-196,1678,21,12)
  c.fillRect(-183,1707,12,36);c.fillRect(-176,1790,21,16)
  c.fillRect(-126,1643,40,74);c.fillRect(-62,1723,5,45)
  c.fillRect(-112,1814,61,4)
  c.fillRect(-172,1827,20,16)
  c.fillRect(-90,1767,6.4,8);c.fillRect(-22,1708,9,6)
  c.strokeStyle='#008080'
  for(const line of [exchange.alley,exchange.drive]){
    if(line===exchange.drive)c.strokeStyle='#ff0000'
    c.lineWidth=5.4;path(line);c.stroke()
  }
  c.fillStyle='#ffff00'
  for(let i=0;i<9;i++)for(const x of [-123,-105])c.fillRect(x,1716+i*2.93,5,.14)
  c.fillStyle='#0000ff'
  for(const area of exchange.works){path(area);c.fill()}
  c.fillStyle='#008080'
  path(exchange.plaza);c.fill()
  c.fillStyle='#004747'
  for(let i=0;i<8;i++)c.fillRect(-223+i*6.44,1772.6,.29,14)
  for(const z of [1772.6,1774.1,1785,1786.5])c.fillRect(-223,z,46.3,.28)
  for(let i=0;i<trees.length;i+=2){
    const x=trees[i]*.1,z=trees[i+1]*.1
    if(!((x>6&&x<236||x> -236&&x< -8)&&z>1630&&z<1853)&&!((x>6&&x<236||x> -236&&x< -8)&&z>1381&&z<1615)&&
       (x< -235||x>233||(x> -10&&x<8)||z<904||z>1368||(z>1127&&z<1151)))continue
    c.fillStyle='#0000ff'
    c.fillRect(x-.71,z-.71,1.42,1.42)
  }
  const map=new T.CanvasTexture(sheet)
  map.flipY=false
  map.anisotropy=4
  return map
}
