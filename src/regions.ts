// Each extra neighborhood has a small independent DEM and street network.
// Coordinates, including the gaps between districts, stay Capitol-relative.
export const olympusDrive={title:'Mount Olympus drive',x:3480,z:11457.6,yaw:1.573}
export const olympusLot={title:'Mount Olympus Trailhead',x:6911.8,z:13868,yaw:.089,cameraYaw:1.43}
export const olympusDestination={...olympusLot,name:olympusLot.title,category:'Landmarks'}
export const foothills={title:'Olympus foothills',x:6654,z:11370.5,yaw:1.63,cameraYaw:1.92}
export const wasatch={title:'Wasatch Boulevard',x:7309,z:11464,yaw:3.73,cameraYaw:2.46}
export const regions = [
  {key:'', name:'Salt Lake City', left:-2304, top:-1792, width:7680, height:6144, stops:[]},
  {key:'sugar', name:'Sugar House', left:1280, top:4352, width:3200, height:2560,
    stops:[{title:'Sugar House Monument',x:2345,z:5782.6,yaw:1.557,cameraYaw:1.88},{title:'Sugar House Park',x:3295,z:5790,yaw:Math.PI}]},
  {key:'millcreek',name:'Millcreek',left:1536,top:7168,width:3200,height:2560,
    stops:[{title:'Millcreek Common',x:2999,z:8543,yaw:-.01},{title:'Chambers Avenue',x:3013,z:8472,yaw:-1.57}]},
  {key:'holladay',name:'Holladay',left:3200,top:10240,width:5280,height:4224,
    stops:[{title:'Holladay Village',x:5366,z:12036,yaw:3.13},{title:'Laney Avenue',x:5294,z:12016,yaw:.918},
      olympusDrive,foothills,wasatch,olympusLot]},
]
const key = typeof location==='undefined' ? '' : new URLSearchParams(location.search).get('area')
export const district = regions.find(r=>r.key===key) ?? regions[0]
export const central = district===regions[0]
export const dataPath = '/geo/'+(central?'':district.key+'/')
const {left,top,width,height} = district
export const middle = {x:left+width/2,z:top+height/2}
export const limits = central ? { minX:-2120,maxX:5200,minZ:-1620,maxZ:4200 }
  : { minX:left+64,maxX:left+width-64,minZ:top+64,maxZ:top+height-64 }
