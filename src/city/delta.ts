import * as T from 'three'
import type { BuildingBounds } from './buildings'
import type { GroundHeight } from './terrain'
import {Panels} from './blocks/panels'
import {cx,cz,east,south,portal,entranceWidth,lobbyEdge,lobbyBack} from './arena-entry'

// OSM way 23335190 is rotated 45 degrees from the street grid. The northeast
// canopy sits at local -Z. Dimensions in this model are metres. See public/geo.
const k=Math.SQRT1_2
const front=Math.PI, side=front/2

function canvas(w:number,h:number) {
  const source=document.createElement('canvas')
  source.width=w
  source.height=h
  const ctx=source.getContext('2d')!
  const map=new T.CanvasTexture(source)
  map.anisotropy=4
  map.colorSpace=T.SRGBColorSpace
  return {ctx,map}
}


// Bake a low-cost angular skyline from local building extents and terrain.
// Combine it with the scene's specular sky. The reflection direction follows
// the camera without a second render of downtown for each glass wall.
function curtainWall(ground:GroundHeight,features:number[][],dusk:{value:number},threshold:number) {
  const w=1536,h=256,horizon=162,scale=w/(Math.PI*2)
  const {ctx,map}=canvas(w,h)
  const sky=ctx.createLinearGradient(0,0,0,h)
  sky.addColorStop(0,'#709abe')
  sky.addColorStop(.52,'#c8dce5')
  sky.addColorStop(.68,'#dce5e7')
  sky.addColorStop(1,'#617782')
  ctx.fillStyle=sky
  ctx.fillRect(0,0,w,h)
  const eye=ground(cx,cz)+6
  ctx.fillStyle='#7f97ad'
  for(let i=0;i<w;i+=3) {
    const a=i/scale-Math.PI
    let peak=0
    for(let r=350;r<4000;r*=1.15) {
      const x=cx+r*Math.cos(a),z=cz+r*Math.sin(a)
      if(x< -2304||x>2304||z< -1792||z>3328)break
      peak=Math.max(peak,(ground(x,z)-eye)/r)
    }
    const y=horizon-Math.atan(peak)*scale
    ctx.fillRect(i,y,3,horizon-y+1)
  }
  const faces:number[][]=[]
  for(const b of features) {
    if(Math.abs(b[3]/10-cx)>1600 || Math.abs(b[4]/10-cz)>1600) continue
    let x1=Infinity,x2=-Infinity,z1=Infinity,z2=-Infinity
    for(let j=3;j<b.length;j+=2) {
      x1=Math.min(x1,b[j]/10);x2=Math.max(x2,b[j]/10)
      z1=Math.min(z1,b[j+1]/10);z2=Math.max(z2,b[j+1]/10)
    }
    const x=(x1+x2)/2-cx,z=(z1+z2)/2-cz,r=Math.hypot(x,z)
    if(r<93 || r>1400) continue
    const height=b[0]/10 || (b[1]||2)*3.3
    const width=(Math.abs(z)*(x2-x1)+Math.abs(x)*(z2-z1))/r
    const rise=ground(cx+x,cz+z)-eye
    const y=horizon-scale*Math.atan((rise+height)/r)
    faces.push([r,w*.5+scale*Math.atan2(z,x),y,2*scale*Math.atan(width/(r*2)),scale*3.5/r])
  }
  for(const [distance,u,y,width,row] of faces.sort((a,b)=>b[0]-a[0])) {
    const s=Math.round(45+distance*.04+u%28)
    ctx.fillStyle='rgb('+s+','+(s+21)+','+(s+34)+')'
    for(const du of [-w,0,w]) {
      const x=u-width/2+du
      if(x>w||x+width<0)continue
      ctx.fillRect(x,y,width,horizon-y+2)
      ctx.save()
      ctx.fillStyle='rgba(178,195,209,.46)'
      for(let v=y+1;v<horizon;v+=Math.max(2.2,row)) ctx.fillRect(x+.5,v,width*.92,.82)
      ctx.fillStyle='rgba(16,32,48,.38)'
      ctx.fillRect(x,y,width*.24,horizon-y+2)
      ctx.restore()
    }
  }
  ctx.fillStyle='#64787a'
  ctx.fillRect(0,horizon,w,h-horizon)
  map.wrapS=T.RepeatWrapping
  const material=new T.MeshStandardMaterial({metalness:.52,roughness:.115,envMapIntensity:1.5})
  material.onBeforeCompile=shader=>{
    shader.uniforms.localSkyline={value:map}
    shader.uniforms.dusk=dusk
    shader.uniforms.threshold={value:threshold}
    shader.fragmentShader='uniform sampler2D localSkyline; uniform float dusk,threshold;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',/* glsl */`
        vec3 ray = transformDirectionByInverseViewMatrix(reflect(-normalize(vViewPosition),normal),viewMatrix);
        float angle = atan(ray.z,ray.x)*.15915494+.5;
        float elevation = .3671875 + asin(clamp(ray.y,-1.,1.))*.955;
        vec3 reflectedCity = texture2D(localSkyline,vec2(angle,elevation)).rgb;
        float gleam = .17+.58*clamp(length(totalDiffuse+totalSpecular),0.,.53);
        outgoingLight += reflectedCity*vec3(.18,.29,.38)*gleam*(1.-.63*dusk);
        // Recessed lights and floor edges shift behind the window grid.
        vec3 viewOffset = (vec4(vViewPosition,0.)*viewMatrix).xyz;
        vec3 world = cameraPosition-viewOffset;
        vec3 inside = world-normalize(viewOffset)*2.3;
        float row = fract((inside.y-threshold)*.2);
        float run = abs(fract((inside.x+inside.z)*.128)-.5);
        float soffit = smoothstep(.62,.94,row);
        float strip = (1.-smoothstep(.005,.035,abs(row-.78)))*(1.-smoothstep(.28,.33,run));
        float lobby = (1.-smoothstep(6.,15.,world.y-threshold))*(.5+.5*smoothstep(.1,.3,run));
        float office = .5+.5*step(.2,run);
        outgoingLight += vec3(.82,.56,.31)*(.022+.40*dusk)*
                         (.42*lobby+.04*office+.17*soffit+.98*strip);
        #include <opaque_fragment>
      `)
  }
  return material
}

const frontEdge=(x:number)=>Math.max(x-148.4,-155.35-x,-143.75)
export function plazaLift(x:number,z:number) {
  if(x< -1140||x> -943||z<868||z>1030)return 0
  const along=(x-cx+z-cz)*k,across=(z-cz-x+cx)*k
  return Math.abs(along)<55&&across<=-55&&across>=frontEdge(along)?.055:0
}

export function deltaCenter(ground:GroundHeight, outline:T.Vector2[], obstacles:BuildingBounds[],
                            features:number[][],dusk:{value:number}) {
  const group=new T.Group()
  const y0=ground(east(0,-85),south(0,-85))
  const grade=(x:number,z:number)=>ground(east(x,z),south(x,z))-y0
  group.name='Delta Center • 301 West South Temple'
  group.position.set(cx,y0,cz)
  group.rotation.y=-Math.PI/4

  // The OSM outer ring follows the projecting canopy. Move the collision edge
  // under it to let visitors walk right up to the recessed glass doors.
  const footprint=outline.flatMap(p=>{
    const x=(p.x-cx+p.y-cz)*k,z=(p.y-cz-p.x+cx)*k
    if(z> -90) return [p]
    const corner=(u:number,v:number)=>new T.Vector2(east(u,v),south(u,v))
    // Clockwise OSM ring, traversed from the east edge to the north edge.
    if(x>0) return [corner(26.1,-68.8),corner(26.1,-85.3),corner(12.28,-85.58),
      ...portal.map(([x,z])=>corner(x,z))]
    return [corner(-12.28,-85.58),corner(-26.1,-85.3),
      corner(-26.1,-68.8),corner(-32.94,-68.8)]
  })
  const xs=footprint.map(p=>p.x),zs=footprint.map(p=>p.y)
  obstacles.push({minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),
    maxZ:Math.max(...zs),maxY:y0+35.8,footprint})
  // The pedestrian opening is clear for the walking camera. The vehicle
  // barrier follows the door threshold, not the roof overhang.
  const threshold=[[-3.3,-85.7],[3.3,-85.7],[3.3,-85],[-3.3,-85]]
    .map(([x,z])=>new T.Vector2(east(x,z),south(x,z)))
  obstacles.push({minX:east(-3.3,-85),maxX:east(3.3,-85.7),
    minZ:south(-3.3,-85.7),maxZ:south(3.3,-85),footprint:threshold,vehiclesOnly:true,maxY:y0+3})
  function solid(x:number,z:number,r:number,height:number) {
    const a=east(x,z),b=south(x,z)
    obstacles.push({minX:a-r,maxX:a+r,minZ:b-r,maxZ:b+r,maxY:ground(a,b)+height})
  }

  // Instanced trim and cladding. Detail is culled as a single block.
  type Batch={shape:T.BufferGeometry, material:T.Material, poses:T.Matrix4[], colors:T.Color[]}
  const batches:Batch[]=[]
  function pool(material:T.Material,shape:T.BufferGeometry=new T.BoxGeometry()) {
    const b:Batch={material,shape,poses:[],colors:[]}
    batches.push(b)
    return b
  }
  const shell=pool(new T.MeshStandardMaterial({roughness:.72}))
  const metal=new T.MeshStandardMaterial({roughness:.35,metalness:.5})
  const steel=pool(metal)
  const glass=pool(curtainWall(ground,features,dusk,y0))
  const post=pool(metal,new T.CylinderGeometry(1,1,1,12))
  const bulbs=pool(new T.MeshLambertMaterial({emissive:0xffeed7,emissiveIntensity:1.1}))
  const pose=new T.Object3D()
  function box(b:Batch,color:number,x:number,y:number,z:number,w:number,h:number,d:number,angle=0,roll=0) {
    pose.position.set(x,y,z)
    pose.scale.set(w,h,d)
    pose.rotation.set(0,angle,roll,'YXZ')
    pose.updateMatrix()
    b.poses.push(pose.matrix.clone())
    b.colors.push(new T.Color(color))
  }
  // Measure façade elements along each outward edge, left to right as seen
  // from the plaza. Positive depth points toward the viewer.
  function facade(angle:number) {
    const c=Math.cos(angle),s=Math.sin(angle)
    return (b:Batch,color:number,u:number,y:number,d:number,w:number,h:number,t:number,roll=0)=>
      box(b,color,u*c+d*s,y,d*c-u*s,w,h,t,angle,roll)
  }
  const paint=0xbdbdbb, silver=0xc5cbca, join=0x818989, frame=0x6e8186
  const panel=0xc3c3bf, blue=0x408b9d
  function panes(angle:number,u:number,d:number,width:number,lo:number,hi:number,color:number) {
    const face=facade(angle)
    const rows=Math.round((hi-lo)/1.24),cols=Math.round(width/2.48)
    const h=hi-lo
    // Slight tint changes from bay to bay and a continuous horizontal grid.
    for(let i=0;i<cols;i++) {
      const du=width/cols
      face(glass,color+((i*7)%5)*0x030303,u-width*.5+du*(i+.5),(lo+hi)*.5,d,du-.018,h,.16)
    }
    for(let i=0;i<=cols;i++)
      face(steel,frame,u+width*(i/cols-.5),(lo+hi)*.5,d+.102,.064,h,.095)
    for(let i=0;i<=rows;i++)
      face(steel,silver,u,lo+h*i/rows,d+.14,width,.064,.066)
  }
  function seams(angle:number,u:number,d:number,w:number,lo:number,hi:number) {
    const face=facade(angle)
    const n=Math.round(w/2.7)
    for(let i=1;i<n;i++) face(shell,0x979c9b,u+w*(i/n-.5),(lo+hi)/2,d+.007,.025,hi-lo,.022)
    for(let y=hi-1.43;y>lo;y-=1.43) face(shell,0xa3a6a4,u,y,d+.015,w,.025,.016)
  }
  function louver(angle:number,u:number,d:number,y:number,w:number,h:number) {
    const face=facade(angle)
    face(steel,0x374044,u,y,d+.06,w,h,.18)
    for(let p=.08;p<h;p+=.14) face(steel,join,u,y-h/2+p,d+.185,w,.08,.088)
  }

  // High central volume, shallow pitched white membrane and solar arrays.
  // Heights read from the 2023 USGS lidar surface at the northeast corner.
  box(shell,paint,0,12.8,0,106.4,38,119.5)
  const pv=canvas(256,128)
  pv.ctx.fillStyle='#78878c'
  pv.ctx.fillRect(0,0,256,128)
  for(let x=0;x<8;x++) for(let z=0;z<8;z++) {
    const t=34+(x*5+z*7)%11
    pv.ctx.fillStyle='rgb('+t+','+(t+10)+','+(t+21)+')'
    pv.ctx.fillRect(x*32+1,z*16+1,31,15)
  }
  pv.map.wrapS=pv.map.wrapT=T.RepeatWrapping
  pv.map.repeat.set(1.24,3.8)
  const panels=pool(new T.MeshStandardMaterial({map:pv.map,metalness:.29,roughness:.46}))
  for(const s of [-1,1]) {
    const pitch=-s*.031
    box(shell,0xeeeae5,s*26.61,32.05,0,53.25,.76,119.66,0,pitch)
    box(steel,silver,s*53.11,31.98,0,.22,1,119.78)
    for(const t of [-1,1]) {
      box(steel,paint,s*26.61,32.25,t*59.85,53.26,.97,.17,0,pitch)
      for(const u of [9.9,29.7]) {
        box(panels,0xffffff,s*u,33.38-.031*u,t*39.5,18.88,.17,37.2,0,pitch)
      }
    }
    box(panels,0xffffff,s*29.7,32.46,0,18.88,.17,39.8,0,pitch)
    for(const x of [42,45.2,48.4,51.6]) box(steel,0xbabcb9,s*x,33.28-.031*x,0,.08,.07,119.6)
  }
  box(shell,0xaeb6b5,0,34.2,0,12,3.4,20)
  box(shell,0xe4e5df,0,36.1,0,12.7,.46,20.5)
  for(const a of [0,front]) louver(a,0,10,34.9,9,1.45)

  // Entrances on the short sides are flanked by two glazed stair wells.
  for(const a of [front,0]) {
    const face=facade(a)
    const entry=a===front
    const d=entry?68.5:77.9
    const width=entry?65.7:65.45
    const top=entry?28.8:28.35
    const base=entry?-2:-6
    const wall=(d-59.6)
    face(shell,panel,0,(top-6.2)/2,d-wall/2,width,top+6.2,wall)
    face(steel,silver,0,top+.12,d-wall/2,width+.14,.26,wall+.2)
    face(shell,0xa6adad,0,top+.22,d-.1,width,.59,.26)
    face(steel,silver,0,21.26,d+.067,width+.05,.12,.22)
    seams(a,0,d,width,21.28,top)
    for(const s of [-1,1]) {
      const u=s*43
      panes(a,u,59.87,19.7,base-.7,16.83,0x386476)
      panes(a,u,59.87,19.7,18.41,21.22,blue)
      seams(a,u,59.75,19.8,21.3,31.8)
      louver(a,s*19.45,d,25.08,6.55,3.21)
      const outer=entry?s*side:-s*side
      const lateral=(d+59.7)/2 * s
      panes(outer,lateral,width/2+.13,wall-.85,base,16.95,0x315365)
      panes(outer,lateral,width/2+.13,wall-.85,18.41,21.16,blue)
      louver(outer,lateral,width/2,25.05,wall*.45,3.04)
    }
    for(const [u,w] of [[-27.5,8.29],[0,44.1],[27.5,8.29]]) {
      if(entry) panes(a,u,d+.14,w,base,16.91,0x316380)
      panes(a,u,d+.14,w,18.45,21.18,blue)
    }
    if(!entry) {
      seams(a,0,d,width,5.4,18.36)
      face(steel,0x838889,0,1,d+.088,width,8.8,.18)
      for(let i=-5;i<=5;i++) louver(a,i*5.72,d+.24,.27,5,4.9)
    } else {
      // Interior escalator silhouettes seen through blue curtain-wall glass.
      for(const s of [-1,1]) {
        face(glass,0x578094,s*11.15,12.18,d+.245,21.95,1.37,.025,-s*.345)
        face(steel,0x93a7aa,s*11.15,12.91,d+.27,21.92,.11,.029,-s*.345)
      }
    }
  }

  for(const a of [-side,side]) {
    const face=facade(a)
    const d=62.8
    face(shell,panel,0,11.91,d-4.97,76.2,35.82,9.94)
    face(shell,0xe3e2dc,0,29.92,d-5,76.45,.31,10.36)
    seams(a,0,d,76.1,21.22,29.78)
    for(const s of [-1,1]) {
      const u=s*48.9
      panes(a,u,53.35,21.24,-3.4,16.94,0x33586e)
      panes(a,u,53.35,21.24,18.42,21.16,blue)
      panes(a,s*19.05,d+.13,37.42,18.42,21.16,blue)
      panes(a,s*24.5,d+.14,25.3,-3,16.76,0x385a6b)
      louver(a,s*27,d,25.38,9.32,3.58)
    }
    seams(a,0,d,23.5,8,18.32)
    face(shell,0xa7aba9,0,1.37,68.64,23.45,14.37,11.82)
    face(steel,silver,0,8.6,68.52,23.97,.44,12.57)
    panes(a,0,74.71,22.4,-3,7.45,0x365568)
  }

  // The low projecting portico is independent of the taller glazed stair hall.
  const entrance=facade(front)
  for(const s of [-1,1])entrance(shell,0x343d42,s*18.05,1.93,76.69,15.8,11.94,16.62)
  entrance(shell,0x343d42,0,7.52,76.69,20.4,.76,16.62)
  entrance(steel,0x9a9c99,0,8.46,81.72,67.45,.93,27.21)
  entrance(shell,0xe8e6df,0,8.96,81.72,67.58,.185,27.28)
  entrance(steel,silver,0,8.56,95.39,67.65,1.03,.19)
  entrance(steel,0x333c41,0,8.01,95.22,67.25,.092,.37)
  for(let x=-32.5;x<33;x+=2.5) {
    entrance(steel,0x5a6266,x,7.96,81.73,.053,.09,27.16)
    entrance(steel,silver,x,9.061,81.65,.051,.06,26.94)
    entrance(steel,join,x,8.55,95.5,.026,1,.032)
  }
  for(let i=-7;i<=7;i++) for(const d of [87,93])
    entrance(bulbs,0xfff7ee,i*4.16,7.886,d,1.16,.085,.22)
  for(const s of [-1,1]) {
    const x=31.7*s,z=-93.7,y=grade(x,z)
    box(post,join,x,y/2+3.9,z,.27,8.2-y,.27)
    box(post,silver,x,y+.22,z,.34,.58,.34)
    solid(x,z,.26,8.4)
    panes(s*side,s*76.89,26.03,15.82,-2,7.75,0x25475a)
    panes(front,s*19.1,85.1,13.58,-1.6,7.73,0x284858)
    entrance(steel,0xcbd1d1,s*12.03,3.58,85.34,.41,8.19,.48)
    entrance(steel,0x6d7876,s*19.12,.26,85.36,13.72,.47,.26)
  }

  // Three sets of double doors and a continuous line of transoms.
  for(const x of [-8.04,0,8.04]) {
    if(x)entrance(steel,0xbac2c2,x,1.45,85.24,7.97,3.55,.46)
    else entrance(steel,0xbac2c2,0,2.87,85.24,7.97,.74,.46)
    for(let j=0;j<8;j++) {
      const u=x+(j-3.5)*.955
      if(!x&&Math.abs(u)<entranceWidth){
        entrance(glass,0x37566a,u,2.87,85.48,.827,.51,.062)
        continue
      }
      const handle=u+(j%2===0?.32:-.32)
      entrance(glass,0x284555,u,1.25,85.48,.823,2.19,.062)
      entrance(glass,0x37566a,u,2.8,85.48,.827,.62,.062)
      entrance(steel,0x53616a,u,.227,85.52,.82,.135,.045)
      entrance(steel,0xdde4df,handle,1.17,85.614,.038,.67,.057)
      for(const y of [.882,1.462]) entrance(steel,0x85918f,handle,y,85.544,.058,.041,.177)
      entrance(steel,silver,u,1.123,85.531,.815,.047,.024)
      entrance(bulbs,0xffecce,u,3.164,85.54,.357,.032,.04)
    }
  }
  entrance(steel,0x282f36,0,5.37,85.36,24.39,4.1,.41)
  entrance(steel,join,0,3.33,85.66,24.6,.11,.41)
  const billboard=canvas(1536,256)
  const ctx=billboard.ctx
  ctx.textBaseline='middle'
  ctx.textAlign='center'
  for(const j of [0,1]) {
    const left=768*j
    const gradient=ctx.createLinearGradient(left,0,left+768,140)
    gradient.addColorStop(0,j?'#112b41':'#40328e')
    gradient.addColorStop(1,j?'#376981':'#171c45')
    ctx.fillStyle=gradient
    ctx.fillRect(left,0,768,256)
    ctx.fillStyle=j?'#6aa4b9':'#9084ba'
    for(let i=0;i<8;i++) {
      ctx.beginPath()
      ctx.moveTo(left+i*96,255)
      ctx.lineTo(left+i*96+38,178-i%3*17)
      ctx.lineTo(left+i*96+112,255)
      ctx.fill()
    }
    ctx.fillStyle='#141d2e'
    ctx.fillRect(left,211,768,45)
    ctx.fillStyle=j?'#bfebff':'#fff0c4'
    ctx.font='bold 24px Arial, sans-serif'
    ctx.fillText(j?'I C E   H O C K E Y':'B A S K E T B A L L',left+384,51)
    ctx.font='900 78px Arial, sans-serif'
    ctx.fillStyle='white'
    ctx.fillText(j?'UTAH MAMMOTH':'UTAH JAZZ',left+384,123,671)
    ctx.font='bold 21px Arial, sans-serif'
    ctx.fillText('D O O R   5     /     M A I N   E N T R A N C E',left+384,235)
  }
  ctx.fillStyle='rgba(9,18,27,.25)'
  for(let j=0;j<256;j+=4) ctx.fillRect(0,j,1536,1)
  const led=new T.Mesh(new T.PlaneGeometry(24.04,3.88),
    new T.MeshBasicMaterial({map:billboard.map,toneMapped:false}))
  led.rotation.y=front
  led.position.set(0,5.37,-85.59)
  group.add(led)
  channelLetters(group,dusk)
  addAtrium()

  // Concrete forecourt clipped to the South Temple and 300 West sidewalks.
  // Drape over the DEM at roughly one-meter intervals to meet the door thresholds.
  const paving=canvas(512,512)
  const p=paving.ctx
  p.fillStyle='#868079'
  p.fillRect(0,0,512,512)
  let seed=8547
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  for(let i=0;i<8;i++)for(let j=0;j<8;j++) {
    const t=187+Math.floor(random()*14)
    p.fillStyle='rgb('+t+','+(t-1)+','+(t-3)+')'
    p.fillRect(i*64+.78,j*64+.78,63.22,63.22)
  }
  for(let i=0;i<14000;i++) {
    p.fillStyle=random()>.5?'rgba(60,51,41,.06)':'rgba(255,254,250,.15)'
    p.fillRect(random()*512,random()*512,1,1)
  }
  for(const x of [0,256,512]) for(let j=-1;j<44;j++) for(let i=-2;i<2;i++) {
    p.fillStyle=['#ac8474','#a47d72','#a78376','#b88f7d'][Math.floor(random()*4)]
    p.fillRect(x+7*i+1,j*12+6*(i%2),6.55,11.4)
  }
  paving.map.wrapS=paving.map.wrapT=T.RepeatWrapping
  const pavement=new T.BufferGeometry()
  const pos:number[]=[],uv:number[]=[],idx:number[]=[],color:number[]=[]
  const nx=100,nz=76
  for(let i=0;i<=nx;i++) {
    const x=55*(2*i/nx-1)
    for(let j=0;j<=nz;j++) {
      const z=T.MathUtils.lerp(frontEdge(x),-55,j/nz)
      const v=pos.length/3
      pos.push(x,grade(x,z)+.054,z)
      uv.push(x/24+.25,z/24)
      const wall=T.MathUtils.smoothstep(Math.max(Math.abs(x)-26,-z-85),0,9)
      const sun=T.MathUtils.smoothstep(-z,92,119)
      const dx=Math.abs(x)-12.55
      const dz=z+98.4+8.2*T.MathUtils.clamp(Math.round((-z-98.4)/8.2),0,3)
      const planter=1-T.MathUtils.smoothstep(Math.hypot(.62*dx,dz),.75,2.2)
      const plinth=1-T.MathUtils.smoothstep(Math.hypot(x-5.15,z+128),1.15,2.75)
      const tone=(.46+.36*wall+.18*sun)*(1-.46*(planter+plinth))
      color.push(tone,tone,tone)
      if(i<nx && j<nz) {
        const r=v+nz+1
        idx.push(v,v+1,r,r,v+1,r+1)
      }
    }
  }
  pavement.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  pavement.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  pavement.setAttribute('color',new T.Float32BufferAttribute(color,3))
  pavement.setIndex(idx)
  pavement.computeVertexNormals()
  const court=new T.Mesh(pavement,new T.MeshLambertMaterial({map:paving.map,vertexColors:true}))
  court.receiveShadow=true
  group.add(court)

  // Paired lamp standards and low planters line the approach. The center
  // aisle stays open for both the map spawn and a walk to the main doors.
  const greenery=pool(new T.MeshLambertMaterial(),new T.IcosahedronGeometry(1,0))
  for(const s of [-1,1]) {
    for(let i=0;i<4;i++) {
      const x=10*s,z=-98.4-i*8.2,y=grade(x,z)
      box(post,0x50595e,x,y+2.18,z,.114,4.61,.114)
      box(post,0x3f4546,x,y+.16,z,.185,.42,.185)
      box(post,silver,x,y+4.51,z,.126,.13,.126)
      box(post,0xd8e4df,x,y+5.48,z,.1,1.87,.1)
      box(bulbs,0xf8fcfc,x,y+5.47,z,.112,1.73,.114)
      solid(x,z,.145,6.37)
      // Textile pennants and horizontal support rods.
      const a=x+s*.654
      const hue=s===1?0x17334e:0x443485
      box(shell,hue,a,y+3.32,z,1.08,2.06,.039)
      for(const j of [-1,1]) box(steel,0x6a7178,a,y+3.32+j*1.056,z,1.264,.061,.063)
      for(let j=0;j<3;j++) {
        box(shell,j===1?0xf5f9ed:s===1?0x87bbde:0xc5ace2,a,y+2.92+.36*j,z-.023,
          .942,.177,.022,0,s*.41)
      }
      const u=x+s*2.55,h=grade(u,z)
      box(shell,0x939495,u,h+.295,z,3.32,.699,1.44)
      box(shell,0xd6d3c7,u,h+.701,z,3.48,.19,1.55)
      box(shell,0x503b29,u,h+.82,z,3.17,.1,1.26)
      for(let j=0;j<27;j++) {
        const px=u+random()*2.92-1.46,pz=z+random()*1.12-.56
        const growth=.13+random()*.32
        box(greenery,[0x708739,0x815f37,0x587b2c,0x3d642d][j%4],
          px,h+.88,pz,.29,growth,.31,j*.35)
        if(j%3) box(greenery,j%2?0xffaf30:0xb75076,px,h+.869+growth,pz,.128,.115,.108)
      }
      for(const dx of [-1.11,0,1.11]) solid(u+dx,z,.66,.89)
    }
    // Stainless-steel bollards stop short of the central entry sightline.
    for(let i=0;i<29;i++) {
      const x=s*(6.4+i*1.29),z=frontEdge(x)+1.63,y=grade(x,z)
      box(post,0x666969,x,y+.51,z,.154,1.013,.154)
      box(post,silver,x,y+1.033,z,.155,.057,.155)
      box(post,0x343837,x,y+.11,z,.171,.12,.171)
      solid(x,z,.135,1.06)
    }
  }

  // Openwork sphere, an original plaza ornament on a low circular base.
  const plinthX=5.15, plinthZ=-128, plinthY=grade(plinthX,plinthZ)
  box(post,0x828588,plinthX,plinthY+.193,plinthZ,1.54,.49,1.54)
  box(post,0xd3d5d7,plinthX,plinthY+.454,plinthZ,1.58,.089,1.58)
  box(post,0x343942,plinthX,plinthY+.67,plinthZ,.49,.38,.49)
  solid(plinthX,plinthZ,1.22,3.6)
  const hoops=pool(metal,new T.TorusGeometry(1.39,.075,8,42))
  for(let i=0;i<6;i++) {
    pose.rotation.set(i===5?Math.PI/2:0,i*Math.PI/5,0)
    pose.position.set(plinthX,plinthY+2.17,plinthZ)
    pose.scale.setScalar(1-i*.0062)
    pose.updateMatrix()
    hoops.poses.push(pose.matrix.clone())
    hoops.colors.push(new T.Color(i===2?0xc59c51:0x526179))
  }


  function addAtrium(){
    const stone=0xcac3b7, dark=0x192532, birch=0xba7950
    const signs=new Panels('bold 54px Arial, sans-serif')
    function label(text:string,x:number,y:number,z:number,w:number,h:number,bg='#152333',ink='#fff4df'){
      signs.wall(new T.Vector2(x+1,z),new T.Vector2(x-1,z),0).sign(text,1,y,w,h,0,bg,ink)
    }
    // Level terrazzo, a ribbed ceiling and a pair of open glass leaves
    // beside the centre aisle. The rotating exterior glass stays outdoors.
    box(shell,stone,0,-.08,-78.53,17.2,.41,13.15)
    for(let i=-5;i<=5;i++)box(steel,0x847568,i*1.5,.127,-78.5,.022,.006,13)
    for(let i=0;i<=8;i++)box(steel,0x847568,0,.127,-84.97+1.5*i,16.85,.006,.022)
    box(shell,dark,0,.133,-83.2,5.75,.014,3.95)
    for(let j=0;j<38;j++)box(steel,0x415061,0,.143,-85+j*.098,5.67,.01,.014)
    box(shell,dark,0,6.92,-78.5,17.2,.32,13.2)
    for(let i=-35;i<=35;i++)box(shell,birch,i*.24,6.72,-78.5,.142,.25,13)
    for(let s=-1;s<=1;s+=2){
      box(steel,silver,s*entranceWidth,1.34,-85.31,.13,2.6,.71)
      box(steel,silver,s*(entranceWidth+.17),1.34,-84.45,.16,2.6,1.49)
      box(glass,0x234960,s*3.46,1.34,-85.27,1.09,2.6,.3)
      box(shell,dark,s*6.24,1.35,-84.91,4.38,2.7,.52)
      box(shell,dark,s*10.08,3.25,-78.5,.22,7.2,13.2)
      for(const u of [1.89,6.76])box(bulbs,0xffffff,s*u,6.54,-78.55,.12,.07,12.57)
      // Recessed displays. Keep the glass flush with the collision boundary.
      box(shell,0x383d44,s*9.18,.38,-78.26,1.68,.64,12.6)
      box(shell,dark,s*9.18,4.24,-78.26,1.68,2.1,12.6)
      box(bulbs,0xffefd4,s*8.95,3.17,-78.26,.16,.044,12.27)
      for(let j=0;j<=6;j++){
        const z=-84.53+2.09*j
        box(steel,0x303742,s*lobbyEdge,1.92,z,.114,2.57,.08)
        if(j===6)continue
        const base=s===1?0x493982:0x143346,trim=s===1?0xe6c46c:0x89d6ef
        const dye=j%3===1?0xeee7df:base
        const stripe=j%3===1?base:trim
        box(shell,0x90644c,s*9.9,1.98,z+1.045,.14,2.48,2.04)
        box(steel,0x969fa8,s*9.19,2.7,z+1.045,.93,.055,.055)
        box(shell,dye,s*8.89,2.03,z+1.045,.18,1.13,.81)
        for(const e of [-1,1]){
          box(shell,dye,s*8.89,2.33,z+1.045+e*.48,.18,.43,.26)
          box(shell,stripe,s*8.78,2.24,z+1.045+e*.48,.07,.067,.27)
        }
        box(shell,stripe,s*8.77,1.61,z+1.045,.065,.094,.82)
        box(shell,stripe,s*8.77,2.47,z+1.045,.065,.085,.25)
        for(let h=0;h<3;h++)box(shell,h===2?trim:base,s*8.93,.77+.1*h,z+1.045,.63,.096,.62)
      }
      const wall=signs.wall(new T.Vector2(s*lobbyEdge,-78.4-s),new T.Vector2(s*lobbyEdge,-78.4+s),0)
      wall.sign(s===1?'UTAH   JAZZ':'UTAH   MAMMOTH',1,3.83,7.1,.95,.05,s===1?'#332665':'#153747')
      // Canopy wayfinding on the plaza. Keep a wide central walking route.
      const x=s*6.8,z=-101.7,y=grade(x,z)
      box(shell,dark,x,y+1.42,z,1.54,2.88,.38)
      box(bulbs,0xffffff,x,y+2.86,z,1.52,.052,.39)
      label('DOOR',x,y+2.48,z-.2,1.43,.39)
      label('5',x,y+1.73,z-.2,1.43,1.19,'#152333','#ffca68')
      label('ENTRANCE',x,y+.92,z-.2,1.43,.33)
      for(const u of [-.37,.37])solid(x+u,z,.4,2.91)
    }
    // Ticket booths and illuminated entry lanes straight ahead of Door 5.
    box(shell,0x1a2027,0,3.19,lobbyBack+.1,20.2,7.2,.16)
    box(shell,0x374258,0,4.91,lobbyBack,20.1,3.92,.16)
    label('A M E R I C A   F I R S T    /    A T R I U M',0,5.56,lobbyBack-.1,12.2,1.02,'#374258')
    label('GAME   ENTRY',0,3.32,lobbyBack-.16,5.9,.83,'#e9be6f','#101b28')
    label('TEAM STORE',5.91,3.32,lobbyBack-.16,4.25,.83,'#423374')
    label('TICKETS',-5.91,3.32,lobbyBack-.16,4.25,.83)
    for(let j=-4;j<=4;j++){
      const x=j*1.91
      box(steel,0x9badae,x,1.54,lobbyBack-.09,.1,2.83,.09)
      if(j===4)continue
      box(shell,j< -2||j>1?0x285266:0x0e1a21,x+.95,1.64,lobbyBack-.08,1.78,2.37,.071)
      box(bulbs,0xffffff,x+.95,2.76,lobbyBack-.16,1.29,.035,.086)
      box(steel,0x80848a,x+.95,.55,lobbyBack-.21,1.81,.86,.38)
    }
    for(let j=-2;j<2;j++){
      const x=(j+.5)*1.91
      // Recessed light strips, scan pedestals and illuminated lane numbers.
      box(shell,0x253249,x,1.62,lobbyBack-.14,1.58,2.05,.09)
      for(const s of [-1,1]){
        box(steel,0xb2b9b9,x+s*.66,1.42,lobbyBack-.32,.19,1.72,.39)
        box(bulbs,0xfff2bb,x+s*.66,2.34,lobbyBack-.32,.19,.029,.39)
      }
      box(shell,0x121c29,x,1.12,lobbyBack-.41,.42,1.33,.61)
      box(steel,0x93b2c9,x,1.61,lobbyBack-.75,.33,.24,.07)
      box(bulbs,0xeeffda,x,1.37,lobbyBack-.76,.24,.028,.047)
      label('0'+(j+3),x,2.27,lobbyBack-.22,.49,.41,'#253249')
    }
    for(const s of [-1,1]){
      box(shell,birch,s*5.74,1.04,lobbyBack-.52,3.78,.13,1.03)
      for(let i=0;i<13;i++)box(shell,birch,s*(4.02+i*.28),.58,lobbyBack-.8,.18,.81,.16)
      for(const x of [4.83,6.73]){
        box(steel,0x111927,s*x,1.41,lobbyBack-.62,.71,.52,.15)
        box(steel,0x879397,s*x,1.2,lobbyBack-.62,.11,.22,.15)
        box(shell,0x247b9a,s*x,1.41,lobbyBack-.72,.59,.42,.057)
      }
    }
    group.add(signs.build(dusk))
  }

  for(const {shape,material,poses,colors} of batches) {
    const mesh=new T.InstancedMesh(shape,material,poses.length)
    poses.forEach((m,i)=>{mesh.setMatrixAt(i,m); mesh.setColorAt(i,colors[i])})
    mesh.castShadow=true
    mesh.receiveShadow=true
    group.add(mesh)
  }
  return group
}

// Original block capitals with metal returns. Model each stroke at full depth
// so the letters stand off the wall and cast shadows from oblique sun angles.
function channelLetters(group:T.Group,dusk:{value:number}) {
  type Point=[number,number]
  const points:number[]=[],indices:number[]=[]
  function stroke(x0:number,y0:number,line:Point[],w:number) {
    const left:T.Vector2[]=[],right:T.Vector2[]=[]
    for(let i=0;i<line.length;i++) {
      const [x,y]=line[i]
      const [a,b]=line[Math.max(0,i-1)], [c,d]=line[Math.min(i+1,line.length-1)]
      const vec=new T.Vector2(y-b,a-x).normalize()
      const next=new T.Vector2(d-y,x-c).normalize()
      const offset=vec.clone().add(next).normalize()
      offset.multiplyScalar(w*.5/Math.max(.45,offset.dot(i?vec:next)))
      left.push(new T.Vector2(x+x0,y+y0).add(offset))
      right.unshift(new T.Vector2(x+x0,y+y0).sub(offset))
    }
    const pts=[...left,...right]
    if(T.ShapeUtils.isClockWise(pts)) pts.reverse()
    const k=points.length/3,n=pts.length
    // Recess shorter joining strokes so their caps never share a depth.
    for(const z of [0,line.length===2?.269:.285]) for(const v of pts) points.push(v.x,v.y,z)
    for(const [a,b,c] of T.ShapeUtils.triangulateShape(pts,[]))
      indices.push(k+a,k+c,k+b,k+a+n,k+b+n,k+c+n)
    for(let i=0;i<n;i++) {
      const a=k+i,b=k+(i+1)%n
      indices.push(a,b,a+n,b,b+n,a+n)
    }
  }
  const alphabet:Record<string,Point[][]>={
    D:[[[.04,-.15],[.04,2.04],[.81,2.04],[1.22,1.91],[1.52,1.57],[1.61,1.09],
        [1.52,.61],[1.22,.27],[.81,.14],[.04,.14]]],
    E:[[[1.43,2.04],[.05,2.04],[.05,.12],[1.43,.12]],[[.04,1.1],[1.27,1.1]]],
    L:[[[.04,2.18],[.04,.12],[1.37,.12]]],
    T:[[[0,2.03],[1.69,2.03]],[[.84,2.03],[.84,-.02]]],
    A:[[[0,.01],[.77,2.03],[.9,2.03],[1.68,.01]],[[.22,.65],[1.42,.65]]],
    C:[[[1.58,1.84],[1.24,2.03],[.79,2.04],[.43,1.93],[.11,1.52],[.03,1.04],
        [.14,.58],[.48,.22],[.9,.1],[1.31,.14],[1.59,.3]]],
    N:[[[.04,-.02],[.04,2.04],[.14,2.04],[1.49,.11],[1.59,.11],[1.59,2.16]]],
    R:[[[.04,-.02],[.04,2.04],[.99,2.04],[1.37,1.94],[1.55,1.58],[1.43,1.25],
        [1.09,1.05],[.04,1.05]],[[.85,1.03],[1.67,.01]]]
  }
  for(const [j,line] of ['DELTA','CENTER'].entries()) {
    for(const [i,char] of [...line].entries()) {
      const x=(j?-4.4:-9.4)+i*2.73
      for(const p of alphabet[char]) stroke(x,j?22.58:25.61,p,j?.247:.34)
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const material=new T.MeshStandardMaterial({color:0x153e72,roughness:.47,metalness:.17,emissive:0x05132a})
  material.onBeforeCompile=shader=>{
    shader.uniforms.dusk=dusk
    shader.fragmentShader='uniform float dusk;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      'outgoingLight += vec3(.29,.59,1.) * dusk;\n#include <opaque_fragment>'
    )
  }
  for(const [a,d] of [[front,68.58],[0,77.98],[side,62.88],[-side,62.88]]) {
    const sign=new T.Mesh(geometry,material)
    sign.rotation.y=a
    sign.position.set(Math.sin(a)*d,0,Math.cos(a)*d)
    sign.castShadow=true
    group.add(sign)
  }
}
