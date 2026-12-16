import * as T from 'three'
import type { BuildingBounds } from './buildings'
import type { GroundHeight } from './terrain'

// Reference: Safdie Architects and VCBO, Main Library, Salt Lake City.
// Fit two independent arcs to OSM way 33194160, parts 1319653044–56.
// The public plaza faces southeast. World coordinates are in meters.
type Pt = [number,number]
const polar = (x:number,z:number,r:number,degrees:number):Pt =>
  [x+r*Math.cos(degrees*Math.PI/180),z+r*Math.sin(degrees*Math.PI/180)]
const lerp = (a:Pt,b:Pt,t:number):Pt => [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
const stone=0xdecbb4, trim=0xefe7dc, frame=0x364749, mullion=0x8d9da0
const shadow=0x776c61, windowColor=0x436573, grass=0x6c803e
const levels=[0.36,5.02,9.52,14.02,18.52,23.02]

class Panels {
  pos:number[]=[]
  uv:number[]=[]
  color:number[]=[]
  ix:number[]=[]
  // Pair each plan point with its own height for inclined glazed surfaces.
  face(a:Pt,ya:number,b:Pt,yb:number,c:Pt,yc:number,d:Pt,yd:number,tint=0xffffff){
    const n=this.pos.length/3
    this.pos.push(a[0],ya,a[1],b[0],yb,b[1],c[0],yc,c[1],d[0],yd,d[1])
    this.ix.push(n,n+1,n+2,n,n+2,n+3)
    this.uv.push(0,0,1,0,1,1,0,1)
    const color=new T.Color(tint)
    for(let j=0;j<4;j++)this.color.push(color.r,color.g,color.b)
  }
  wall(a:Pt,b:Pt,base:number,top:number,color?:number){
    this.face(a,base,b,base,b,top,a,top,color)
  }
  mesh(material:T.Material){
    const geom=new T.BufferGeometry()
    for(const [name,values,n] of [['position',this.pos,3],['color',this.color,3],['uv',this.uv,2]] as const)
      geom.setAttribute(name,new T.Float32BufferAttribute(values,n))
    geom.setIndex(this.ix)
    geom.computeVertexNormals()
    const mesh=new T.Mesh(geom,material)
    mesh.receiveShadow=true
    mesh.castShadow=!material.transparent
    material.side=T.DoubleSide
    material.forceSinglePass=true
    return mesh
  }
}

// A wall of stacks recessed behind each reading gallery. Repeated at
// different depths from the glazing, it provides real parallax on approach.
function libraryStacks(dusk:{value:number}) {
  const sheet=document.createElement('canvas')
  sheet.width=512;sheet.height=256
  const ctx=sheet.getContext('2d')!
  ctx.fillStyle='#52483f';ctx.fillRect(0,0,512,256)
  ctx.fillStyle='#b7b4a7';ctx.fillRect(0,0,512,54)
  ctx.fillStyle='#faf2d3';ctx.fillRect(18,39,476,7)
  let seed=291
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let j=0;j<4;j++){
    const x=j*128
    ctx.fillStyle='#988574';ctx.fillRect(x+2,71,6,185)
    for(let k=0;k<6;k++){
      const y=92+k*27
      for(let i=x+11;i<x+112;){
        const w=2+random()*6,h=12+random()*12
        ctx.fillStyle='hsl('+Math.floor(random()*360)+',29%,'+Math.floor(random()*41+31)+'%)'
        ctx.fillRect(i,y-h,w,h)
        ctx.fillStyle='#ede4cea0';ctx.fillRect(i,y-6,w,2)
        i+=w+1
      }
      ctx.fillStyle='#b3aa98';ctx.fillRect(x+8,y,118,3)
    }
  }
  const texture=new T.CanvasTexture(sheet)
  texture.colorSpace=T.SRGBColorSpace
  const m=new T.MeshBasicMaterial({map:texture})
  m.onBeforeCompile=shader=>{
    shader.uniforms.dusk=dusk
    shader.fragmentShader='uniform float dusk;\n'+shader.fragmentShader.replace(
      '#include <map_fragment>',`#include <map_fragment>
      diffuseColor.rgb*=mix(vec3(.38,.44,.45),vec3(2.2,1.62,.96),dusk);`)
  }
  return m
}

export function mainLibrary(heightAt:GroundHeight, obstacles:BuildingBounds[], dusk:{value:number}) {
  const group=new T.Group()
  group.name='Main Library · Library Square'
  const ground=heightAt(313,1940)
  const grade=(p:Pt)=>heightAt(p[0],p[1])-ground
  group.position.y=ground
  const opaque=new Panels(), glazing=new Panels(), books=new Panels(), pool=new Panels()
  const boxes:{matrix:T.Matrix4,color:number}[]=[]
  const trees:typeof boxes=[]
  const obj=new T.Object3D()
  function box(p:Pt,y:number,w:number,h:number,d:number,color:number,yaw=0,pitch=0,leaf=false) {
    obj.position.set(p[0],y,p[1]);obj.scale.set(w,h,d)
    obj.rotation.set(pitch,yaw,0,'YXZ')
    obj.updateMatrix()
    ;(leaf?trees:boxes).push({matrix:obj.matrix.clone(),color})
  }
  function beam(a:Pt,y:number,b:Pt,t:number,w:number,h:number,color:number){
    const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)
    box(lerp(a,b,.5),(y+t)/2,w,h,Math.hypot(len,t-y)+.015,color,
      Math.atan2(dx,dz),-Math.atan2(t-y,len))
  }
  function obstacle(points:Pt[],height:number){
    const xs=points.map(p=>p[0]),zs=points.map(p=>p[1])
    obstacles.push({minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs),
      maxY:ground+height,footprint:points.map(([x,z])=>new T.Vector2(x,z))})
  }
  function tree(p:Pt,y:number,h:number){
    box(p,y+h*.44,.15,h*.88,.15,0x69513c)
    box(p,y+h*.88,h*.37,h*.46,h*.41,0x587036,.1,.1,true)
    box([p[0]+h*.19,p[1]],y+h*.78,h*.29,h*.31,h*.34,0x7e9142,.47,.3,true)
    box([p[0]-.15*h,p[1]+.09*h],y+h*.67,h*.23,h*.24,h*.28,0x698139,.62,.35,true)
  }

  // Slender western administration wing, with a perforated parapet and
  // flush vertical slots overlooking 200 East.
  box([278.1,1943.8],10.35,11.35,26.7,63,stone)
  box([278.1,1943.8],23.77,11.4,.24,63.2,trim)
  box([278.1,1943.8],23.93,9.6,.2,60,shadow)
  for(let k=0;k<15;k++){
    const z=1913.1+k*4.34
    box([278.1,z],25.38,11.36,3.08,1.04,stone)
    if(k===14)continue
    box([272.36,z+2.13],11.51,.22,21.59,2.31,frame)
    for(const y of levels)box([272.18,z+2.13],y,.31,.48,2.34,stone)
    box([272.22,z+2.13],11.5,.08,21.54,.083,mullion)
  }
  for(const x of [272.85,283.4])box([x,1943.7],26.81,1.01,.87,63.13,stone)
  for(const z of [1912.31,1975.34]){
    for(let i=0;i<3;i++){
      box([274.65+i*3.29,z],11.6,2.45,21.9,.13,windowColor)
      for(const y of levels)box([274.65+i*3.29,z],y,2.53,.45,.2,stone)
    }
  }
  for(let j=0;j<3;j++)box([278,1924+j*10],24.75,5.8,1.33,7.1,mullion)
  box([285.75,1945.5],10.03,4.21,25.4,59.6,0xc0b6a6)

  // The 74 m bowed lens has two skins, floor edges, tall fins and
  // alternating shelves and seating in the space behind the outer grid.
  const lens=(t:number,inset=0)=>polar(263.25,1865.52,112.16-inset,77.29-37.77*t)
  const pivot:Pt=[286,1903.3]
  const core:Pt[]=[[272.4,1975.3],[272.4,1912.4],[283.6,1912.2],[285.7,1901.8],
    [295.9,1898],[311.6,1901.6],[328.5,1908.9],[344.6,1920.7],[354.5,1932.4]]
  const bays=24
  for(let i=0;i<=bays;i++){
    const a=lens(i/bays),back=lens(i/bays,1.47)
    core.push(lens(1-i/bays))
    box(a,11.1,.124,24.6,.124,frame)
    box(back,11.45,.118,23.3,.118,mullion)
    if(i===bays)continue
    const b=lens((i+1)/bays),far=lens((i+1)/bays,1.47)
    glazing.wall(a,b,-.32,23.12)
    opaque.wall(a,b,-3,-.17,shadow)
    opaque.face(pivot,23.18,a,23.18,b,23.18,pivot,23.18,grass)
    opaque.face(a,23.27,b,23.27,lens((i+1)/bays,5),23.27,lens(i/bays,5),23.27,trim)
    beam(a,23.23,b,23.23,.42,.71,trim)
    beam(a,24.41,b,24.41,.067,.08,frame)
    box(a,23.91,.052,1.03,.052,frame)
    for(let k=0;k<levels.length;k++){
      const h=levels[k]
      beam(a,h,b,h,.14,.105,frame)
      beam(back,h,far,h,.31,.29,shadow)
      beam(a,h,back,h,.1,.14,frame)
      if(k===5)continue
      beam(a,h+2.25,b,h+2.25,.08,.082,frame)
      if(i%4===0)box(lens(i/bays,2.19),h+2.16,.47,4.63,.47,stone)
      const v=6+(k%2)*1.45
      opaque.face(back,h,far,h,lens((i+1)/bays,12),h,lens(i/bays,12),h,stone)
      if(i%2===0)books.wall(lens(i/bays,v),lens((i+2)/bays,v),h,h+4.55)
      if(i%3===1){
        beam(lens(i/bays,2.6),h+.82,lens((i+1)/bays,2.6),h+.82,.85,.095,0xb59b6e)
        for(const sign of [.14,.78])box(lens((i+sign)/bays,2.6),h+.41,.1,.82,.61,frame)
      }
    }
    const edge=lens(i/bays,-5.6),end=lens((i+1)/bays,-5.6)
    pool.face(a,grade(a)+.15,b,grade(b)+.15,end,grade(end)+.15,edge,grade(edge)+.15)
    beam(edge,grade(edge)+.22,end,grade(end)+.22,.29,.37,stone)
  }
  obstacle(core,24.4)

  // Native terrace planting and a promenade around the upper reading room.
  for(let i=0;i<9;i++)tree(lens((i+1)/11,7.7),23.2,2.7+.61*(i%3))
  for(let i=0;i<6;i++)tree([291.5+i*5.9,1914.8+i*3.2],23.2,2.35+.38*(i%2))
  for(let i=0;i<4;i++){
    const p:Pt=[295.7+5.25*i,1930+i*2.72]
    box(p,23.69,4.86,.94,3.64,stone,-.47)
    box(p,24.2,4.46,.18,3.3,windowColor,-.47)
  }
  beam([287,1960],23.29,[295,1916],23.29,3.7,.12,0xd5c3a8)
  beam([293,1921],23.29,[337,1939],23.29,3.7,.12,0xd5c3a8)

  // A second independent radius defines the rising crescent. Its upper
  // edge inclines inward as the outer stair climbs toward the roof garden.
  const arc=(t:number,inset=0,y=0)=>polar(289.44,1983.29,90.53-inset-.129*y,-88.9+t*121.24)
  const ramp=(t:number)=>26.45-24.88*Math.max(0,(t-.112)/.888)
  const count=42
  for(let i=0;i<count;i++){
    const t=i/count,u=(i+1)/count
    const h=ramp(t),k=ramp(u)
    const width=6.64-1.66*t
    const bottom=grade(arc(t))-.45
    for(const d of [0,width]){
      const a=arc(t,d,h),b=arc(u,d,k)
      beam(arc(t,d,bottom),bottom,a,h,.97,.94,stone)
      beam(a,h,b,k,.84,1.39,stone)
      beam(a,h+.73,b,k+.73,.94,.105,trim)
      for(let level=1;level<6;level++){
        const y=levels[level]
        if(y>=h-1.5||y>=k-.91)break
        const first=arc(t,d,y),second=arc(u,d,y)
        beam(first,y,second,y,.75,.68,stone)
        if(d===0&&i<21)beam(first,y+.92,second,y+.92,.13,.105,mullion)
      }
      const [x,z]=arc(t,d)
      obstacles.push({minX:x-.43,minZ:z-.43,maxX:x+.43,maxZ:z+.43,maxY:ground+h})
    }
    beam(arc(t,0,h-.51),h-.51,arc(t,width,h-.51),h-.51,.74,.56,stone)
    opaque.face(arc(t,0,h),h-.61,arc(u,0,k),k-.61,arc(u,width,k),k-.61,arc(t,width,h),h-.61,shadow)
    // Four steps per full bay, using the same profile as the side walls.
    for(let b=0;b<4;b++){
      const f=t+(u-t)*b/4,g=t+(u-t)*(b+1)/4,r=ramp(f)-.32
      const a=arc(f,1,r),c=arc(g,1,r),d=arc(g,width-1,r),e=arc(f,width-1,r)
      opaque.face(a,r,c,r,d,r,e,r,0xb3aeaa)
      opaque.wall(c,d,r-.21,r,shadow)
    }
    if(t<.68){
      const a=arc(t,1.22),b=arc(u,1.22),endH=t<.44?Math.min(21.88,k-1):5
      opaque.face(a,-3,b,-3,arc(u,1.22,endH),endH,arc(t,1.22,endH),endH,windowColor)
      for(let n=1;n<3;n++) {
        const f=t+(u-t)*n/3
        beam(arc(f,1.08),-1,arc(f,1.08,endH),endH,.074,.106,mullion)
      }
      if(t>=.44){
        opaque.wall(arc(t,width-.94),arc(u,width-.94),-3,5,windowColor)
        beam(arc(t,width-.71),4.8,arc(u,width-.71),4.8,.48,.62,shadow)
      }
      obstacle([a,b,arc(u,width-.94),arc(t,width-.94)],endH)
    }
  }
  // Fan-shaped skylight over the room between the two arcs, and the
  // glazed piazza entry at its southeast end.
  const tip=lens(1),mouth=arc(.426,6.45)
  const edge=(t:number)=>lerp(pivot,tip,t)
  for(let i=0;i<23;i++){
    const a=i/23,b=(i+1)/23
    const r=arc(.426*a,5.82,22),s=arc(.426*b,5.82,22)
    const h=ramp(.426*a)-.58,k=ramp(.426*b)-.58
    glazing.face(edge(a),23.65,edge(b),23.65,s,k,r,h)
    beam(edge(a),23.75,r,h,.15,.29,mullion)
    beam(edge(a),23.65,edge(b),23.65,.35,.66,stone)
    for(let n=0;n<5;n++)books.wall(edge(a),edge(b),levels[n],levels[n+1])
    for(let j=1;j<4;j++){
      const f=j/4
      beam(lerp(edge(a),r,f),23.65+(h-23.65)*f,lerp(edge(b),s,f),23.65+(k-23.65)*f,.09,.11,frame)
    }
  }
  const entryHeight=ramp(.426)-.58
  const crest=arc(.426,5.82,22)
  glazing.face(tip,-1,mouth,-1,crest,entryHeight,tip,23.65)
  for(let i=0;i<=4;i++){
    const t=i/4
    beam(lerp(tip,mouth,t),-1,lerp(tip,crest,t),23.65+(entryHeight-23.65)*t,.16,.16,frame)
  }
  for(let i=0;i<10;i++)beam(tip,i*2.365,lerp(mouth,crest,i/10),i*entryHeight/10,.15,.14,frame)
  beam(tip,4.09,mouth,4.09,3.1,.28,mullion)
  const sign=document.createElement('canvas')
  sign.width=768;sign.height=112
  const lettering=sign.getContext('2d')!
  lettering.fillStyle='#203640';lettering.fillRect(0,0,768,112)
  lettering.fillStyle='#f1f5ed';lettering.textAlign='center'
  lettering.font='600 62px Arial, sans-serif'
  lettering.fillText('THE CITY LIBRARY',384,80,718)
  const map=new T.CanvasTexture(sign)
  map.colorSpace=T.SRGBColorSpace
  const banner=new Panels()
  banner.wall([350.6,1938.2],[357.2,1932.9],3.95,5.08)
  group.add(banner.mesh(new T.MeshBasicMaterial({map})))
  // Low circular auditorium with a folded metal roof toward 400 South.
  const disk:Pt[]=[]
  for(let i=0;i<36;i++){
    const a=polar(362.8,1911.5,11.41,i*10),b=polar(362.8,1911.5,11.41,(i+1)*10)
    const ha=6.65+Math.abs(a[0]-362.8)*.284,hb=6.65+Math.abs(b[0]-362.8)*.284
    disk.push(a)
    opaque.face(a,-2,b,-2,b,hb,a,ha,0xced0cd)
    opaque.face(a,ha,b,hb,[362.8,b[1]],6.65,[362.8,a[1]],6.65,0x9aa9b2)
  }
  obstacle(disk,9.88)

  // Limestone paving follows the same sampled terrain used for walking.
  for(let x=268;x<382;x+=4)for(let z=1892;z<2032;z+=4){
    const a:Pt=[x,z],b:Pt=[x+4,z],c:Pt=[x+4,z+4],d:Pt=[x,z+4]
    opaque.face(a,grade(a)+.054,b,grade(b)+.054,c,grade(c)+.054,d,grade(d)+.054,
      (x+z)%12===0?0xc6bbad:0xcabfb1)
  }
  for(let i=0;i<27;i++)for(let j=0;j<5;j++){
    const a=polar(338,1963,5.7+.79*j,-30+i*8),b=polar(338,1963,5.7+.79*j,-22+i*8)
    beam(a,grade(a)+.12+j*.155,b,grade(b)+.12+j*.155,.82,.37+j*.18,trim)
  }
  for(let i=0;i<6;i++){
    const p:Pt=[291+i*7.7,1999+i*.33]
    const y=grade(p)
    box(p,y+.29,5.5,.65,4.6,stone)
    box(p,y+.68,5.19,.2,4.31,grass)
    tree(p,y+.6,4.2+(i%3)*.53)
    obstacles.push({minX:p[0]-2.75,maxX:p[0]+2.75,minZ:p[1]-2.3,maxZ:p[1]+2.3,maxY:ground+y+1})
  }

  const stoneMaterial=new T.MeshLambertMaterial({vertexColors:true})
  const glass=new T.MeshStandardMaterial({color:0x668996,roughness:.105,metalness:.39,
    transparent:true,opacity:.44,depthWrite:false,envMapIntensity:1.89})
  glass.onBeforeCompile=shader=>{
    shader.uniforms.dusk=dusk
    shader.fragmentShader='uniform float dusk;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
      float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
      diffuseColor.a=clamp(.50-.25*dusk+.38*edge,.22,.94);
      outgoingLight+=vec3(.05,.105,.137)*edge*(1.-dusk);
      #include <opaque_fragment>`)
  }
  group.add(opaque.mesh(stoneMaterial),books.mesh(libraryStacks(dusk)),
    glazing.mesh(glass),pool.mesh(new T.MeshStandardMaterial({color:0x486e68,metalness:.47,roughness:.21})))
  for(const [list,geometry] of [[boxes,new T.BoxGeometry()],[trees,new T.DodecahedronGeometry(1,0)]] as const){
    const mesh=new T.InstancedMesh(geometry,new T.MeshLambertMaterial(),list.length)
    list.forEach(({matrix,color},i)=>{
      mesh.setMatrixAt(i,matrix)
      mesh.setColorAt(i,new T.Color(color))
    })
    mesh.castShadow=mesh.receiveShadow=true
    mesh.computeBoundingSphere()
    group.add(mesh)
  }
  return group
}
