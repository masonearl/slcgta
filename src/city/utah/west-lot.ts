import * as T from 'three'
import type {GroundHeight} from '../terrain'
import type {BuildingBounds} from '../buildings'
import {depth,lamps,pitch,rows} from './parking'
import lot from './west-lot.json'

type Point=number[]
const walk=0xb9b5aa,blacktop=0x51555b,paint=0xd6b974,white=0xe9e6de,steel=0x39434a
const lineLength=(a:Point,b:Point)=>Math.hypot(b[0]-a[0],b[1]-a[1])
const mix=(a:Point,b:Point,t:number)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]

// Split convex decals at the X, Z and NE–SW triangle boundaries of the
// 16 m terrain mesh. This keeps even long, thin stripes on the pavement
// over changes in slope, without levelling the site or changing physics.
function pavement(ground:GroundHeight){
  const pos:number[]=[],colors:number[]=[],uv:number[]=[],indices:number[]=[]
  const color=new T.Color()
  function piece(poly:Point[],base:number,tint:number,axis=0){
    if(poly.length<3)return
    if(axis<3){
      const coords=poly.map(p=>axis===2?p[0]+p[1]:p[axis])
      const min=Math.min(...coords),max=Math.max(...coords)
      const seam=Math.floor((min+max)/32+.5)*16
      if(seam<=min+.00001||seam>=max-.00001){piece(poly,base,tint,axis+1);return}
      const before:Point[]=[],after:Point[]=[]
      for(let i=0,j=poly.length-1;i<poly.length;j=i++){
        const a=coords[j]-seam,b=coords[i]-seam
        if(a*b<0){
          const point=mix(poly[j],poly[i],a/(a-b))
          before.push(point);after.push(point)
        }
        if(b<=0)before.push(poly[i])
        if(b>=0)after.push(poly[i])
      }
      piece(before,base,tint,axis)
      piece(after,base,tint,axis)
      return
    }
    const start=pos.length/3
    color.setHex(tint)
    for(const [x,z] of poly){
      pos.push(x,ground(x,z)+base,z)
      colors.push(color.r,color.g,color.b)
      uv.push(x/6,z/6)
    }
    for(let i=2;i<poly.length;i++)indices.push(start,start+i-1,start+i)
  }
  function polygon(poly:Point[],base:number,tint:number){
    const pts=poly.map(([x,z])=>new T.Vector2(x,z))
    for(const [i,j,k] of T.ShapeUtils.triangulateShape(pts,[]))piece([poly[i],poly[j],poly[k]],base,tint)
  }
  function rect(x:number,z:number,w:number,h:number,base:number,tint:number){
    piece([[x,z],[x+w,z],[x+w,z+h],[x,z+h]],base,tint)
  }
  function line(a:Point,b:Point,width:number,y:number,tint:number,pad=0){
    const d=lineLength(a,b)
    if(!d)return
    const u=(b[0]-a[0])/d,v=(b[1]-a[1])/d
    const p=(x:number,z:number)=>[a[0]+u*x-v*z,a[1]+v*x+u*z]
    const half=width/2
    piece([p(-pad,-half),p(d+pad,-half),p(d+pad,half),p(-pad,half)],y,tint)
  }
  function path(points:Point[],width:number,y:number,tint:number,pad=0){
    for(let i=1;i<points.length;i++)line(points[i-1],points[i],width,y,tint,pad)
  }
  function mesh(){
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
    if(typeof document!=='undefined'){
      const grit=new T.TextureLoader().load('/asphalt.webp')
      grit.wrapS=grit.wrapT=T.RepeatWrapping
      grit.anisotropy=4
      material.map=grit
      material.onBeforeCompile=s=>{
        s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
          vec3 stone=texture2D(map,vMapUv).rgb;
          float wear=texture2D(map,vMapUv.yx*.28).r;
          diffuseColor.rgb*=clamp(pow(stone*2.32,vec3(1.54))*(wear+.56),.45,1.55);`)
      }
    }
    const mesh=new T.Mesh(geometry,material)
    mesh.receiveShadow=true
    return mesh
  }
  return {polygon,rect,line,path,mesh}
}

export function westStadiumLot(ground:GroundHeight,obstacles:BuildingBounds[]){
  const group=new T.Group()
  group.name='West Stadium Lot 1 · Stadium TRAX'
  const {polygon,rect,line,path,mesh}=pavement(ground)
  const boxes:{matrix:T.Matrix4,color:number}[]=[],pose=new T.Object3D()
  function box(x:number,y:number,z:number,w:number,h:number,d:number,color:number,angle=0){
    pose.position.set(x,y,z)
    pose.rotation.y=angle
    pose.scale.set(w,h,d)
    pose.updateMatrix()
    boxes.push({matrix:pose.matrix.clone(),color})
  }
  function block(x:number,z:number,w:number,d:number,h:number,vehiclesOnly=false){
    obstacles.push({minX:x-w*.5,maxX:x+w*.5,minZ:z-d*.5,maxZ:z+d*.5,maxY:ground(x,z)+h,vehiclesOnly})
  }
  // A single small text atlas for repeated station and parking signs.
  const signs:{x:number,y:number,z:number,dir:number,station:boolean}[]=[]
  function parkingSign(x:number,z:number,dir:number){
    const y=ground(x,z)
    box(x,y+.88,z,.075,1.76,.075,steel)
    block(x,z,.1,.1,2.75)
    for(const yaw of [dir,dir+Math.PI])signs.push({x,y:y+2.08,z,dir:yaw,station:false})
  }
  polygon(lot.edge,.012,blacktop)
  path(lot.westGate,6.8,.016,blacktop,.1)
  path(lot.entrance,7.8,.016,blacktop,.5)
  path(lot.service,5.32,.015,blacktop,.3)
  // Tire-darkened runs on the mapped aisle centrelines.
  for(const road of [...lot.aisles,lot.circulation]){
    path(road,5.6,.017,0x4d5257,.28)
    for(let i=1;i<road.length;i++)for(const dz of [-.85,.85]){
      const a=road[i-1],b=road[i]
      if(Math.abs(b[0]-a[0])>30)line([a[0],a[1]+dz],[b[0],b[1]+dz],.44,.019,0x494e52)
    }
  }
  // Main concourse between the asphalt and the west stadium entrance.
  polygon([[3203,1915],[3222,1886],[3222,1995],[3236,2038],[3226,2065],
    [3216,2075],[3216,2061],[3209,2065],[3205,2030],[3207,2017],[3207,1981],
    [3203,1948]],.026,walk)
  for(const points of lot.walks)path(points,2.61,.028,walk,.23)
  for(const crossing of lot.crossings){
    const a=crossing[0],b=crossing[crossing.length-1],n=Math.floor(lineLength(a,b)/1.23)
    path(crossing,3.95,.034,a[0]>3100?blacktop:walk,.12)
    for(let i=0;i<n;i++)line(mix(a,b,(i+.24)/n),mix(a,b,(i+.73)/n),3.35,.038,white)
  }
  parkingSign(3144.1,1891.66,Math.PI)
  parkingSign(3181.33,2081.05,0)
  parkingSign(3053.52,2039.17,-Math.PI/2)
  // Thin concrete curbs around the lot. Leave the side entry at Stadium
  // Station, both street mouths and the pedestrian crossings open.
  for(let i=1;i<lot.edge.length;i++){
    const a=lot.edge[i-1],b=lot.edge[i],m=mix(a,b,.5)
    if(m[1]>2084||m[1]<1891&&m[0]>3145||m[0]<3055&&m[1]>1904)continue
    line(a,b,.24,.048,0xb1aca2)
  }
  for(const [a,b] of [[1905,1913.65],[1917.4,2019.5],[2024,2040.2],[2048.3,2054]])
    line([3053.2,a],[3053.2,b],.24,.048,0xb1aca2)
  // Low, raised curb along the traffic island at the southern entrance.
  for(let i=0;i<17;i++){
    const z=2042.6+i*2
    for(const x of [3193.97,3197.21])box(x,ground(x,z)+.061,z,.21,.19,2,0xc4bfb0)
  }
  // Painted, hatched end islands shown in the USDA orthophoto.
  function hatch(x:number,z:number,w:number,d:number){
    rect(x,z,w,d,.022,0x585a5d)
    path([[x,z],[x+w,z],[x+w,z+d],[x,z+d],[x,z]],.112,.032,paint)
    for(let i=-w;i<d;i+=1.22){
      const a=Math.max(0,-i),b=Math.min(w,d-i)
      if(b-a>.1)line([x+a,z+i+a],[x+b,z+i+b],.105,.033,paint)
    }
  }
  for(const band of rows){
    const {x,z,count}=band
    const w=count*pitch,d=band.single?depth:depth*2
    const start=z-d/2
    for(let i=0;i<=count;i++)rect(x+i*pitch-.055,start,.11,d,.031,paint)
    rect(x,band.single?start:z-.055,w,.118,.032,paint)
    if(!band.single&&band!==rows.at(-1))hatch(x-3.13,start,3.13,d)
    hatch(x+w,start,2.31,d)
  }
  for(const [x,z] of lamps){
    const y=ground(x,z)
    hatch(x-pitch/2,z-depth,pitch,depth*2)
    box(x,y+.45,z,.71,.9,.71,0xaaa69d)
    box(x,y+6.41,z,.173,11.34,.173,steel)
    box(x,y+12,z,.15,.15,2.76,steel)
    for(const side of [-1,1]){
      box(x,y+12,z+side*1.42,.73,.19,.61,steel)
      box(x,y+11.88,z+side*1.42,.64,.059,.49,0xe9e4ce)
    }
    block(x,z,.75,.75,12.1)
  }
  // Concrete splitter and the small diagonal bank next to Cauldron Plaza.
  polygon([[3193.6,2041],[3195,2037.2],[3198.8,2033.4],[3200.7,2041],
    [3197.4,2041],[3197.4,2073.2],[3203.5,2075.6],[3194.1,2076]],.041,walk)
  block(3195.25,2058.8,3.22,33.8,.38,true)
  for(let i=0;i<11;i++){
    const z=2042.13+i*2.88
    line([3197.45,z],[3202.28,z+2.13],.116,.038,white)
  }
  for(const z of [2076,2080.7,2084.4])rect(3188.8,z,.15,2.73,.036,paint)
  for(let i=2;i<lot.entrance.length-2;i++){
    const a=lot.entrance[i],b=lot.entrance[i+1]
    if(a[1]<2016||a[1]>2075)continue
    line(a,b,.133,.032,paint)
  }
  // Side platforms and six mapped shelter roofs. Keep the train paths and
  // both at-grade pedestrian crossings clear of all collision geometry.
  for(const [k,platform] of lot.platforms.entries()){
    polygon(platform,.059,walk)
    line(platform[0],platform[1],.36,.068,0xefbd4f)
    block(k?3034.26:3047.70,1967,5.83,96,.35,true)
  }
  for(const shelter of lot.shelters){
    const xs=shelter.map(p=>p[0]),zs=shelter.map(p=>p[1])
    const x=(Math.min(...xs)+Math.max(...xs))/2,z=(Math.min(...zs)+Math.max(...zs))/2
    const w=Math.max(...xs)-Math.min(...xs),d=Math.max(...zs)-Math.min(...zs)
    const y=ground(x,z)
    box(x,y+3.69,z,w,.26,d,0xdedfd8)
    box(x,y+3.48,z,w-.12,.17,d-.1,steel)
    box(x,y+3.85,z,.92,.10,d-.6,0x9fa8aa)
    for(const s of [-1,1]){
      const v=z+s*(d/2-.71)
      const floor=ground(x,v)
      box(x,(floor+y+3.5)/2,v,.19,y+3.5-floor,.18,steel)
      box(x,y+3.31,v,w-.39,.17,.16,steel)
      block(x,v,.21,.21,3.6)
    }
    if(d<8)continue
    for(const side of [1,-1])signs.push({x:x+side*(w*.5+.02),y:y+3.12,z,dir:Math.PI/2*side,station:true})
    box(x,y+.58,z,.96,.13,4.2,0x656d72)
    box(x,y+.93,z,.12,.81,4.2,0x525a60)
    block(x,z,.95,4.2,1.32)
  }
  const fixtures=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),boxes.length)
  boxes.forEach(({matrix,color},i)=>{fixtures.setMatrixAt(i,matrix);fixtures.setColorAt(i,new T.Color(color))})
  fixtures.castShadow=fixtures.receiveShadow=true
  group.add(fixtures,mesh())
  if(typeof document!=='undefined'){
    const canvas=document.createElement('canvas')
    canvas.width=512;canvas.height=256
    const c=canvas.getContext('2d')!
    c.fillStyle='#16427a';c.fillRect(0,0,512,256)
    c.fillStyle='#b31e2c';c.fillRect(0,0,512,128)
    c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle'
    c.font='bold 83px sans-serif';c.fillText('Stadium',256,65)
    c.font='bold 92px sans-serif';c.fillText('P',69,199)
    c.font='bold 49px sans-serif';c.fillText('WEST STADIUM',314,170,362)
    c.font='bold 51px sans-serif';c.fillText('LOT 1',314,224)
    const texture=new T.CanvasTexture(canvas)
    texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
    const pos:number[]=[],uv:number[]=[]
    for(const {x,y,z,dir,station} of signs){
      for(const i of [0,1,2,0,2,3]){
        const u=i===0||i===3?0:1,v=i<2?0:1
        const a=(u-.5)*(station?3.18:1.64)
        pos.push(x+Math.cos(dir)*a,y+(v-.5)*(station ? .53 : .72),z-Math.sin(dir)*a)
        uv.push(u,.007+.486*v+(station ? .5 : 0))
      }
    }
    const planes=new T.BufferGeometry()
    planes.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    planes.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    group.add(new T.Mesh(planes,new T.MeshBasicMaterial({map:texture,toneMapped:false})))
  }
  return group
}
