import * as T from 'three'
import type { GroundHeight } from './terrain'
import type { BuildingBounds } from './buildings'
import stadium from './utah/stadium.json'
import {westStadiumLot} from './utah/west-lot'

// University of Utah facilities on the east side. Data sources, raw
// geometry conventions and the footprint extractor are in ./utah/README.md.
type Point=[number,number,number]
const halfPi=Math.PI*.5
const stone=0xd6c2a3,iron=0x43464b,white=0xe4e5e2,red=0x992639,glass=0x3b586b
const sx=3323.5,sz=1939
function kit(group:T.Group) {
  const pose=new T.Object3D()
  type Pool={shape:T.BufferGeometry,material:T.Material,m:T.Matrix4[],c:T.Color[]}
  const pools:Pool[]=[]
  function pool(shape:T.BufferGeometry,material:T.Material):Pool {
    const entry:Pool={shape,material,m:[],c:[]}
    pools.push(entry)
    return entry
  }
  const masonry=new T.MeshLambertMaterial()
  const shiny=new T.MeshStandardMaterial({metalness:.46,roughness:.165})
  const panels=pool(new T.BoxGeometry(),masonry)
  const windows=pool(new T.BoxGeometry(),shiny)
  const columns=pool(new T.CylinderGeometry(1,1,1,12),masonry)
  const lights=pool(new T.BoxGeometry(),new T.MeshBasicMaterial({toneMapped:false}))
  function record(entry:Pool,color:number) {
    pose.updateMatrix()
    entry.m.push(pose.matrix.clone())
    entry.c.push(new T.Color(color))
  }
  function box(color:number,x:number,y:number,z:number,w:number,h:number,d:number,yaw=0,entry=panels) {
    pose.position.set(x,y,z)
    pose.scale.set(w,h,d)
    pose.rotation.set(0,yaw,0)
    record(entry,color)
  }
  function post(color:number,x:number,y:number,z:number,r:number,h:number) {
    box(color,x,y,z,r,h,r,0,columns)
  }
  const direction=new T.Vector3(),vertical=new T.Vector3(0,1,0)
  function beam(color:number,start:Point,end:Point,width:number) {
    const [a,b,c]=start,[x,y,z]=end
    direction.set(x-a,y-b,z-c)
    pose.position.set((x+a)*.5,(y+b)*.5,(z+c)*.5)
    pose.scale.set(width,direction.length(),width)
    pose.quaternion.setFromUnitVectors(vertical,direction.normalize())
    record(panels,color)
  }
  function finish() {
    for(const batch of pools) {
      if(!batch.m.length)continue
      const mesh=new T.InstancedMesh(batch.shape,batch.material,batch.m.length)
      batch.m.forEach((m,i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,batch.c[i])})
      mesh.castShadow=batch!==lights
      mesh.receiveShadow=true
      group.add(mesh)
    }
  }
  return {box,beam,post,finish,lights,windows}
}

function paint(width:number,height:number) {
  const source=document.createElement('canvas')
  source.width=width
  source.height=height
  const ctx=source.getContext('2d')!
  const map=new T.CanvasTexture(source)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=8
  ctx.textAlign='center';ctx.textBaseline='middle'
  return {ctx,map}
}
function label(group:T.Group,text:string,color:string,back:string,x:number,y:number,z:number,
               w:number,h:number,yaw:number) {
  const H=Math.min(560,Math.max(92,Math.round(1024*h/w)))
  const {ctx,map}=paint(1024,H)
  ctx.fillStyle=back
  ctx.fillRect(0,0,1024,H)
  ctx.fillStyle=color
  ctx.font='bold '+Math.min(H*.7,Math.floor(1470/text.length))+'px Arial, sans-serif'
  ctx.fillText(text,512,H*.51,975)
  if(H>355) {
    ctx.fillRect(100,H*.3,824,4)
    ctx.fillRect(100,H*.7,824,4)
  }
  const obj=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,toneMapped:false}))
  obj.rotation.y=yaw
  obj.position.set(x,y,z)
  group.add(obj)
}

// In this OSM model, sloped roofs represent individual bleacher sections.
// Resolve the lowest edge from roof:direction. Adjacent upper decks have
// different min_level and roof:levels so their undersides remain visible.
function bowl(group:T.Group) {
  const pos:number[]=[],colors:number[]=[],uv:number[]=[],ids:number[]=[]
  const floor=3.12
  for(const row of stadium.parts) {
    const [lo,hi,rise,dir,wall,roof,material,points]=row as
      [number,number,number,number,string,string,string,number[]]
    const poly:T.Vector2[]=[]
    const angle=dir*Math.PI/180
    const dx=-Math.sin(angle),dz=Math.cos(angle)
    const signed=(p:T.Vector2)=>dx*p.x+dz*p.y
    let min=Infinity,max=-Infinity
    for(let i=0;i<points.length;i+=2) {
      const p=new T.Vector2(points[i],points[i+1])
      min=Math.min(min,signed(p));max=Math.max(max,signed(p))
      poly.push(p)
    }
    if(poly.length<3)continue
    if(!T.ShapeUtils.isClockWise(poly))poly.reverse()
    const glass=material==='glass'
    const c=new T.Color(glass?0x37566c:wall||'#b5ada4')
    const seats=rise>0&&roof==='#c6c0c2'&&!material&&
      Math.abs(poly[0].x)<91&&poly[0].y<104&&signed(poly[0])>10
    const cap=new T.Color(seats?0xa6323b:roof||wall||'#b9b7b4')
    const base=lo===0?-3:floor*lo
    const top=(p:T.Vector2)=>floor*(hi+rise*(signed(p)-min)/Math.max(.01,max-min))
    const put=(p:T.Vector2,y:number,tint:T.Color,kind=0)=>{
      pos.push(p.x,y,p.y);colors.push(tint.r,tint.g,tint.b)
      uv.push(p.x*dz-p.y*dx,kind)
    }
    const n=pos.length/3
    for(const p of poly)put(p,top(p),cap,seats?1:0)
    for(const p of poly)put(p,base,c)
    const count=poly.length
    for(const [a,b,d] of T.ShapeUtils.triangulateShape(poly,[])) {
      ids.push(n+d,n+b,n+a)
      if(lo>0)ids.push(n+a+count,n+b+count,n+d+count)
    }
    for(let i=0;i<count;i++) {
      const a=poly[i],b=poly[(i+1)%count],k=pos.length/3,kind=glass?2:0
      put(a,base,c,kind);put(b,base,c,kind);put(b,top(b),c,kind);put(a,top(a),c,kind)
      ids.push(k,k+1,k+2,k,k+2,k+3)
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setIndex(ids)
  geometry.computeVertexNormals()
  const material=new T.MeshLambertMaterial({vertexColors:true})
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec4 stand;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nstand=vec4(uv,position.y,position.x);')
    shader.fragmentShader='varying vec4 stand;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',/* glsl */`
      #include <color_fragment>
      float line = stand.z/.39;
      float smoothness = 1.-smoothstep(.34,1.45,fwidth(line));
      float aisle = abs(fract(stand.x/14.8+.5)-.5);
      if(stand.y>.5 && stand.y<1.5) {
        float n = fract(sin(dot(floor(vec2(stand.x*1.94,line)),vec2(11.87,37.16)))*3549.);
        float nosing = smoothstep(.58,.88,fract(line));
        vec3 paint = mix(diffuseColor.rgb,vec3(.255,.191,.166),.24);
        paint *= .94+smoothness*(.83*(n-.5)-.56*nosing);
        float access = smoothstep(.051,.062,aisle)*smoothstep(.032,.052,abs(fract(stand.z/12.)-.5));
        diffuseColor.rgb = mix(vec3(.40,.395,.38)*(1.-.36*nosing*smoothness),paint,access);
      } else if(stand.y>1.5) {
        float lights = fract(stand.z/4.2);
        float vert = step(.945,fract(stand.x/2.65));
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.27,.35,.43),.28+.24*lights);
        diffuseColor.rgb *= 1.-.58*vert-.32*step(.84,lights);
        totalEmissiveRadiance+=vec3(.038,.078,.101)*smoothstep(.6,1.,lights);
      }
      `)
  }
  const mesh=new T.Mesh(geometry,material)
  mesh.receiveShadow=true
  mesh.castShadow=true
  group.add(mesh)
}

function field(group:T.Group) {
  // OSM 723550040. Mark the regulation 120 × 53 1/3 yd field in yards,
  // including ten-yard end zones, yard numerals and college hash marks.
  const {ctx,map}=paint(1024,2048)
  ctx.fillStyle='#264f32';ctx.fillRect(0,0,1024,2048)
  ctx.translate(512,1024)
  ctx.scale(14,14)
  const edge=80/3
  ctx.fillStyle='#e8e5da'
  ctx.fillRect(-edge-.96,-61,2*edge+1.92,122)
  for(let y=-50;y<50;y+=5) {
    ctx.fillStyle=y%10?'#356337':'#3d6d41'
    ctx.fillRect(-edge,y,2*edge,5)
  }
  for(const s of [-1,1]) {
    ctx.save()
    if(s===-1)ctx.rotate(Math.PI)
    ctx.fillStyle='#a51c30'
    ctx.fillRect(-edge,-60,2*edge,10)
    ctx.fillStyle='#fff7e5'
    ctx.font='900 8px Georgia, serif'
    ctx.fillText(s===1?'U T E S':'U T A H',0,-54.4,43)
    ctx.restore()
  }
  ctx.fillStyle='white'
  for(let y=-50;y<=50;y++) {
    if(y%5===0)ctx.fillRect(-edge,y-.066,2*edge,.132)
    else for(const u of [-edge+.55,-7.08,6.41,edge-1.22])ctx.fillRect(u,y-.053,.67,.106)
    if(y%10===0&&Math.abs(y)<50)for(const s of [-1,1]) {
      ctx.save();ctx.translate(18*s,y);ctx.rotate(-halfPi*s)
      ctx.font='bold 2.7px Arial'
      ctx.fillText(String(50-Math.abs(y)),0,0,4)
      ctx.restore()
    }
  }
  ctx.fillStyle='#9b2134'
  ctx.fillRect(-6.4,-2.42,12.8,4.84)
  ctx.font='900 3.1px Arial';ctx.fillStyle='white';ctx.fillText('UTAH',0,.16,10)
  const turf=new T.Mesh(new T.PlaneGeometry(1024*.9144/14,2048*.9144/14),
    new T.MeshLambertMaterial({map}))
  turf.rotation.x=-halfPi
  turf.position.y=.055
  turf.receiveShadow=true
  group.add(turf)
}

function riceEccles(ground:GroundHeight,obstacles:BuildingBounds[]) {
  const group=new T.Group()
  group.name='Rice-Eccles Stadium'
  const y=ground(sx,sz)
  group.position.set(sx,y,sz)
  bowl(group)
  field(group)
  const infield=stadium.exterior.map(([x,z])=>new T.Vector2(sx+x,sz+z))
  obstacles.push({minX:3213,maxX:3427,minZ:1839,maxZ:2072,maxY:y+50,footprint:infield})
  const {box,beam,post,finish,windows,lights}=kit(group)

  for(const s of [-1,1]) {
    // Uprights, crossbars and the recessed goose-neck posts.
    const z=54.864*s
    post(0xffde40,0,1.07,z+s*1.7,.136,2.12)
    beam(0xffde40,[0,2.1,z+s*1.7],[0,3.12,z],.203)
    box(0xffde40,0,3.12,z,5.78,.134,.134)
    for(const end of [-1,1])post(0xffde40,end*2.822,7.72,z,.075,9.22)
    box(red,0,.85,z+s*1.7,.45,1.59,.45)

    // Structure beneath each outer deck and suspended press box.
    for(let j=-4;j<=4;j++) {
      const x=s*86.7,z=j*12.64
      box(white,x,18,z,.62,20,.66)
      box(white,x,25.5,z,7.8,.7,.68)
      beam(white,[s*70,10.95,z],[s*89,26.1,z],.62)
      if(j===4)continue
      beam(white,[x,11,z],[x,26,z+12.64],.33)
      beam(white,[x,26,z],[x,11,z+12.64],.33)
      if(s===-1) {
        const a=-97.5+Math.abs(j)*.82
        box(white,a,20,z,.7,20.8,.74)
        beam(white,[a,10,z],[a,30.4,z+12.64],.45)
        beam(white,[a,30.4,z],[a,10,z+12.64],.45)
      }
    }
    // The exterior of the west tower has a curved, mullioned glass wall.
    const brick=0xab674e
    box(brick,-90.25,23.1,s*53.8,7.4,49,11.58)
    box(white,-90.25,47.76,s*53.8,7.86,.65,11.95)
    box(glass,-94.02,25.3,s*53.8,.16,41.9,1.75,0,windows)
    for(let j=0;j<13;j++)box(0x70828b,-94.14,5+j*3.23,s*53.8,.085,.13,1.8)
    for(let i=-2;i<=2;i++) {
      const x=83*s,z=i*24,h=s===1?38:52
      post(white,x,(h+26)/2,z,.215,h-26)
      box(iron,x,h,z,.72,2.2,13.85)
      for(let j=-6;j<=6;j++)for(const r of [-.48,.48])
        box(0xfffae8,x-s*.4,h+r,z+j*1.02,.22,.69,.89,0,lights)
    }
  }
  // Narrow white framing on the bowed western facade.
  for(let i=-16;i<=16;i++) {
    const z=i*2.74
    const x=-104.29+z*z*.0026
    box(0x70808d,x+.12,39.94,z,.47,15.26,.17)
    if(i===16)continue
    const u=z+2.74
    for(const h of [32.8,37.2,41.6,46.1])
      beam(0xb8c0c3,[x-.06,h,z],[-104.35+u*u*.0026,h,u],.27)
  }
  label(group,'RICE-ECCLES STADIUM','#ffffff','#942136',-104.66,39.54,-.8,34,4.3,-halfPi)
  label(group,'RICE-ECCLES STADIUM','#ffffff','#9d2035',-1,39.12,106.88,37.9,3.4,0)
  label(group,'SALT LAKE CITY','#fce9cc','#313845',-1,28.3,106.78,37.8,16.94,0)
  label(group,'UTAH  •  0    0  •  GUEST','#ffffff','#801931',-1,29,102.54,37.66,17.05,Math.PI)
  finish()
  return group
}

// The Olympic Cauldron Plaza is southwest of the stands. Cross-braced
// uprights carry a rising series of translucent, faceted glass fins.
function plaza(ground:GroundHeight,obstacles:BuildingBounds[]) {
  const x=3221,z=2033,y=ground(x,z)
  const group=new T.Group()
  group.name='Cauldron Plaza'
  group.position.set(x,y,z)
  const {box,post,beam,finish,windows}=kit(group)
  post(0x797b7b,0,-.49,0,9,1.4)
  post(0x425f6d,0,.235,0,7.5,.11)
  box(0x515659,0,2,0,4.5,4.2,4.5)
  box(0x80878a,0,4.14,0,4.75,.34,4.75)
  label(group,'SALT LAKE  2002','#faf4df','#323539',-2.26,3.11,0,4.3,1.35,-halfPi)
  label(group,'SALT LAKE  2002','#faf4df','#323539',0,3.11,2.26,4.3,1.35,0)
  const points:number[]=[]
  for(let j=0;j<4;j++) {
    const a=j*halfPi,b=a+halfPi
    const p=(angle:number,r:number,h:number):Point=>[Math.cos(angle)*r,h,Math.sin(angle)*r]
    for(let i=0;i<7;i++) {
      const h=4.3+i*3.12,r=.72+.016*i*i
      const u=p(a,r,h),v=p(a,r+.18,h+3.12)
      beam(iron,u,v,.16)
      beam(iron,u,p(b,r+.18,h+3.12),.132)
      const size=1.75+i*.36
      const outer=p(a+.42,size,h+3.72)
      const base=p(b,r+.11,h+1.45)
      points.push(...u,...v,...outer,...u,...outer,...base)
      beam(white,u,outer,.063);beam(white,outer,base,.065)
    }
  }
  post(0x8c9496,0,25.9,0,2.03,.6)
  box(0x757d83,0,26.11,0,3.21,.34,3.21,Math.PI/4,windows)
  const facets=new T.BufferGeometry()
  facets.setAttribute('position',new T.Float32BufferAttribute(points,3))
  facets.computeVertexNormals()
  const fins=new T.MeshStandardMaterial({metalness:.31,roughness:.17,
    color:0xa4d5e8,transparent:true,opacity:.7,depthWrite:false,side:T.DoubleSide})
  fins.forceSinglePass=true
  group.add(new T.Mesh(facets,fins))
  obstacles.push({minX:x-2.35,maxX:x+2.35,minZ:z-2.35,maxZ:z+2.35,maxY:y+26.4})
  finish()
  return group
}

function huntsman(ground:GroundHeight,obstacles:BuildingBounds[]) {
  const x=4175,z=1707,y=ground(x,z)
  const group=new T.Group()
  group.name='Jon M. Huntsman Center'
  group.position.set(x,y,z)
  const {box,beam,finish,windows}=kit(group)
  // The 127 m diameter shell rests on a circular drum. A shallow spherical
  // segment supports radial ribs and a raised cupola.
  const radius=63.48,height=17,base=11.4
  const r=(radius*radius+height*height)/(2*height)
  const theta=Math.asin(radius/r)
  const cap=new T.Mesh(new T.SphereGeometry(r,88,14,0,2*Math.PI,0,theta),
    new T.MeshStandardMaterial({color:0xc4c8ca,metalness:.46,roughness:.36}))
  cap.position.y=base+height-r
  cap.castShadow=true
  cap.receiveShadow=true
  group.add(cap)
  function drum(top:number,bottom:number,h:number,cy:number,color:number) {
    const shell=new T.Mesh(new T.CylinderGeometry(top,bottom,h,88),
      new T.MeshLambertMaterial({color}))
    shell.position.y=cy;shell.receiveShadow=true;shell.castShadow=true;group.add(shell)
  }
  drum(57,57,12,2.8,0x8b8276)
  drum(63,58,3.5,8.29,0xb5ada3)
  drum(63.6,63.6,1.39,10.74,0xb8b5b1)
  drum(4.7,5.7,.92,base+height+.35,0xacafb0)
  const footprint:T.Vector2[]=[]
  for(let i=0;i<88;i++) {
    const a=i*Math.PI/44,u=Math.sin(a),v=Math.cos(a)
    const point=(j:number):Point=>{
      const b=theta*j/10,d=r*Math.sin(b)
      return [d*u,base+height+r*(Math.cos(b)-1)+.08,d*v]
    }
    for(let j=1;j<=10;j++)beam(0x858a8c,point(j-1),point(j),.117)
    box(glass,56.97*u,3.17,56.97*v,3.96,6.53,.62,a,windows)
    box(0xbca58c,57.55*u,2.15,57.55*v,.74,9.84,1.82,a)
    box(0xd8c3a8,59.24*u,8.07,59.24*v,.41,2.67,3.3,a)
    if(i%22===0) {
      box(0xe4ded1,60*u,5.19,60*v,17.8,.61,6.65,a)
      box(red,62.69*u,8.96,62.69*v,23.4,2.06,.56,a)
      label(group,'JON M. HUNTSMAN CENTER','#fff3da','#912336',63*u,8.96,63*v,23,1.82,a)
    }
    footprint.push(new T.Vector2(x+u*58.53,z+v*58.53))
  }
  obstacles.push({minX:x-59,maxX:x+59,minZ:z-59,maxZ:z+59,maxY:y+29.5,footprint})
  finish()
  return group
}

function parkBuilding(ground:GroundHeight,obstacles:BuildingBounds[]) {
  const x=3326,z=1379,y=ground(3311,z)
  const group=new T.Group()
  group.name='John R. Park Building · Presidents Circle'
  group.position.set(x,y,z)
  const {box,post,finish,windows}=kit(group)
  const pale=0xe7d4b3,granite=0x9f9c92
  box(stone,0,7,0,22.48,19,66.4)
  box(granite,0,.77,0,22.77,5.04,66.48)
  box(pale,0,3.29,0,23.12,.4,66.61)
  box(pale,0,14.15,0,23.63,.61,66.99)
  box(pale,0,16.47,0,23.09,.49,66.94)
  box(0x7f6d5b,0,16.76,0,22.59,.31,65.89)
  box(stone,1.7,8.31,0,29.5,19.87,15.31)
  box(pale,1.7,18.35,0,30.12,.61,15.91)
  box(stone,1.7,18.89,0,29.6,.61,15.54)
  for(const s of [-1,1]) {
    box(stone,-1.4,7.66,s*30.66,23.16,19,6.65)
    box(granite,-1.4,.98,s*30.66,23.33,4.51,6.88)
    box(pale,-1.4,14.26,s*30.66,24.05,.72,7.31)
    box(pale,-1.4,17.31,s*30.66,23.69,.43,6.91)
    for(const d of [-1,1])for(const shift of [-.46,.46]) {
      const v=s*30.66+d*2.23+shift
      post(pale,-13.17,8.76,v,.391,10.62)
      post(white,-13.17,3.81,v,.476,.48)
      post(white,-13.17,13.66,v,.488,.46)
    }
    for(let i=0;i<8;i++) {
      const v=s*(8.91+2.46*i)
      for(const side of [-1,1])for(const [h,hh] of [[1.92,1.29],[5.56,2.39],[10.61,4.87]]) {
        const face=(h<3?11.47:11.35)*side
        box(glass,face,h,v,.25,hh,1.38,0,windows)
        box(pale,face,h-hh/2-.09,v,.39,.18,1.63)
        if(h>7){
          box(iron,face+.133*side,h,v,.056,hh,.055)
          for(let j=-2;j<=2;j++)box(iron,face+.15*side,h+.79*j,v,.046,.078,1.35)
        }
      }
    }
  }
  box(0x664830,-13.16,5.64,0,.4,4.18,3.44)
  for(const s of [-1,1]) {
    box(glass,-13.27,9.24,s*4.63,.22,5.87,2.04,0,windows)
    box(glass,-13.46,5.64,s*.76,.22,3.38,1.11,0,windows)
  }
  box(pale,-15.01,14.81,0,5.78,1.6,15.77)
  box(pale,-15.25,15.67,0,6.55,.31,16.88)
  for(const d of [-6.89,-5.53,-2,2,5.53,6.89]) {
    post(pale,-16.32,8.78,d,.51,10.24)
    for(const [v,r,h] of [[3.73,.69,.39],[4.04,.574,.23],[13.58,.63,.37],[13.84,.73,.24]])
      post(pale,-16.32,v,d,r,h)
  }
  const profile=new T.Shape()
  profile.moveTo(-8.6,0);profile.lineTo(0,3.69);profile.lineTo(8.6,0);profile.closePath()
  const gable=new T.Mesh(new T.ExtrudeGeometry(profile,{depth:6.4,bevelEnabled:false}),
    new T.MeshLambertMaterial({color:pale}))
  gable.position.set(-12.05,15.79,0);gable.rotation.y=-halfPi
  gable.castShadow=true
  group.add(gable)
  for(let i=-11;i<=11;i++)box(pale,-18.48,15.48,i*.71,.23,.28,.38)
  for(const s of [-1,1]) {
    const cap=new T.Mesh(new T.BoxGeometry(6.89,.53,9.89),new T.MeshLambertMaterial({color:stone}))
    cap.position.set(-15.36,17.72,s*4.35);cap.rotation.x=s*.405
    cap.castShadow=true;group.add(cap)
  }
  box(granite,-15.16,1,0,5.91,5.09,15.66)
  for(let i=0;i<22;i++) {
    const h=3.53-i*.174
    box(i%2?0xb4afa3:0xb6b3a8,-18.31-i*.335,h/2-1,0,.343,h+2,14.96)
  }
  obstacles.push({minX:x-25.6,maxX:x+16.71,minZ:z-7.8,maxZ:z+7.8,maxY:y+19.56})
  obstacles.push({minX:x-13.35,maxX:x+11.4,minZ:z-34.46,maxZ:z+34.48,maxY:y+17.58})
  finish()
  return group
}

import {landmark} from '../game/breakables'

export function createUtah(ground:GroundHeight,obstacles:BuildingBounds[]) {
  const group=new T.Group()
  group.name='University of Utah'
  group.add(westStadiumLot(ground,obstacles))
  for(const build of [riceEccles,plaza,huntsman,parkBuilding]){
    group.add(landmark(obstacles,()=>build(ground,obstacles)))
  }
  return group
}
