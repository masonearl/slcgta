import * as T from 'three'

type Point=[number,number,number]
const {PI,sin,cos}=Math
const {lerp,smoothstep}=T.MathUtils

// Keep the rigged hair for mass, then layer tapered locks over the silhouette
// nearby. Guides are in head-local millimetres (+Z forward). No per-frame
// mesh rebuilds or individual strand draw calls.
const shades:Record<string,number>={
  Rowan:0x633718, June:0x44241d, Piper:0x493228, Avery:0x311e1c,
  Nico:0x4a2d21, Reed:0x5d544f, Driver:0x321f1a, Miles:0x241b1a
}
const cache=new Map<string,T.BufferGeometry>()
// Both the underlying skinned hair and the contour strands use the same
// head-space displacement. The scalp stays pinned as the tips trail a turn.
const movement=/* glsl */`
  uniform vec3 response;
  uniform vec4 motion;
  uniform float bend;
  vec3 sway(vec3 p){
    float tail=smoothstep(12.,221.,-p.y);
    float loose=smoothstep(93.,131.,length(p-vec3(0.,57.,-5.)));
    float weight=tail*bend+loose*2.3;
    float lag=1.+.14*sin(p.x*.076+p.y*.017);
    return weight*lag*vec3(response.z,.28*motion.z,-.43*motion.z);
  }
`
function lengthOfCut(style:string){
  return style==='Rowan'?17:style==='Piper'?26:style==='June'?34:0
}

function strands(style:string,response:T.Vector3,motion:T.Vector4) {
  const coiled=style==='Avery'||style==='Miles'
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:coiled?.84:.58})
  mat.onBeforeCompile=shader=>{
    const varying='varying vec2 fibers; varying vec3 strandDir;\n'
    shader.uniforms.response={value:response}
    shader.uniforms.motion={value:motion}
    shader.uniforms.bend={value:lengthOfCut(style)}
    shader.vertexShader=varying+movement+'attribute vec3 flow;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      fibers=uv;
      strandDir=normalMatrix*flow;
      transformed+=.001*sway(1000.*position);
    `)
    shader.fragmentShader=varying+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float u=fibers.x;
      float grain=sin(u*7.1)+.51*sin(u*12.3+fibers.y*3.);
      float detail=1.-smoothstep(.11,.93,fwidth(u));
      diffuseColor.rgb*=1.+.29*detail*grain;
    `).replace('#include <opaque_fragment>',`
      // Narrow longitudinal highlight, shaded with the incident light.
      vec3 direction=normalize(strandDir);
      float sweep=dot(direction,normalize(vViewPosition)+vec3(.23,.42,.0));
      outgoingLight*=1.+.29*exp(-sweep*sweep*22.);
      #include <opaque_fragment>
    `)
  }
  return mat
}

const center=new T.Vector3(0,57,-5)

// Sample the outer shell once per style. Deposit radii on a coarse lattice
// of directions so the guide curves follow the actual cut, without picking
// up every fold or hole in the alpha-tested hair cards.
function surface(geometry:T.BufferGeometry,matrix:T.Matrix4) {
  const points=geometry.getAttribute('position')
  const radii=new Float32Array(25**3)
  const n=new T.Vector3()
  const index=(x:number,y:number,z:number)=>x+25*(y+25*z)
  for(let i=0;i<points.count;i++){
    n.fromBufferAttribute(points,i).applyMatrix4(matrix).sub(center)
    const r=n.length()
    if(r>156||r<58)continue
    n.multiplyScalar(10/r).addScalar(12)
    const a=Math.round(n.x),b=Math.round(n.y),c=Math.round(n.z)
    for(let x=a-2;x<=a+2;x++)for(let y=b-2;y<=b+2;y++)for(let z=c-2;z<=c+2;z++){
      const j=index(x,y,z)
      const dist=(x-n.x)**2+(y-n.y)**2+(z-n.z)**2
      radii[j]=Math.max(radii[j],r-1.9*dist)
    }
  }
  return (p:T.Vector3)=>{
    n.subVectors(p,center)
    const r=n.length()
    n.multiplyScalar(10/r).addScalar(12)
    const x=Math.floor(n.x),y=Math.floor(n.y),z=Math.floor(n.z)
    const i=index(x,y,z)
    const row=(j:number)=>lerp(radii[j],radii[j+1],n.x-x)
    const plane=(j:number)=>lerp(row(j),row(j+25),n.y-y)
    const depth=lerp(plane(i),plane(i+625),n.z-z)
    return depth<55?0:T.MathUtils.clamp(depth-r,-13,24)
  }
}

function locks(style:string,fit:(p:T.Vector3)=>number){
  let seed=2137
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const jitter=()=>rand()*2-1
  const flowDir:number[]=[],positions:number[]=[],normals:number[]=[],colors:number[]=[],uv:number[]=[],indices:number[]=[]
  const base=new T.Color(shades[style])
  const side=new T.Vector3(),normal=new T.Vector3(),direction=new T.Vector3()
  function strip(path:T.Vector3[],radius:number,gain:number){
    const tone=base.clone().multiplyScalar(gain)
    const start=rand()*80
    for(let i=0;i<path.length;i++){
      const p=path[i],t=i/(path.length-1)
      const v=positions.length/3
      const width=radius*(.042+.958*smoothstep(t,0,.21))*(1-.99*t**2)
      direction.subVectors(path[Math.min(path.length-1,i+1)],path[Math.max(0,i-1)]).normalize()
      normal.subVectors(p,center).normalize()
      side.crossVectors(direction,normal).normalize()
      const light=(.6+.48*sin(2.45*t))
      for(const k of [-1,1]){
        positions.push((p.x+side.x*k*width)*.001,(p.y+side.y*k*width)*.001,(p.z+side.z*k*width)*.001)
        normals.push(normal.x+.21*k*side.x,normal.y+.21*k*side.y,normal.z+.21*k*side.z)
        flowDir.push(direction.x,direction.y,direction.z)
        colors.push(tone.r*light,tone.g*light,tone.b*light)
        uv.push(start+k*radius,t)
      }
      if(i)indices.push(v-2,v-1,v,v,v-1,v+1)
    }
  }

  // Interpolate between part, temple and crown guides. A small proportion
  // are fine loose strands with extra lift instead of solid ribbon widths.
  function flow(count:number,radius:number,a:Point[],b:Point[],mirror=1){
    for(let i=0;i<count;i++){
      const u=(i+rand())/count, fine=i%4===0
      const lift=rand()*(fine?4:3.3),phase=rand()*PI*2
      const guide=a.map(([x,y,z],j)=>{
        const t=j/(a.length-1)
        const p=new T.Vector3(lerp(x,b[j][0],u)*mirror,lerp(y,b[j][1],u),lerp(z,b[j][2],u))
        p.x+=sin(phase+t*PI*2)*(1+3*t)
        p.y+=jitter()*(1+5*t)
        if(style==='Rowan'&&j<2)p.x*=.86
        return p
      })
      const curve=new T.CatmullRomCurve3(guide)
      const path=curve.getPoints(3*a.length)
      for(let j=0;j<path.length;j++){
        const t=j/(path.length-1),p=path[j]
        normal.subVectors(p,center).normalize()
        const raise=lift*sin(PI*t)+.67*sin(phase+t*8)
        const correction=fit(p)
        // Turn the ends in behind the temples, where the head narrows.
        const temple=smoothstep(Math.abs(p.x),58,80)*(1-smoothstep(p.y,40,118))
        const gap=(style==='Rowan'?1:.58)-(style==='Rowan'?4:6.3)*temple
        p.addScaledVector(normal,correction+gap+raise-8*t**6-5*(1-t)**6)
      }
      strip(path,radius*(fine?.14:.34+rand()*.48),.59+rand()**2*1.03)
    }
  }

  // A continuous, dimpled underlayer fills the spaces between ringlets.
  // Each outer curl grows from this same surface, including at the temples.
  const edgeAt=(front:number)=>-.81+.51*smoothstep(front,-.96,0)+.55*smoothstep(front,.05,.94)
  function crown(a:number,y:number){
    const r=Math.sqrt(Math.max(0,1-y*y))
    const x=r*cos(a),z=r*sin(a)
    const puff=sin(21*x+6*z)*cos(18*y+7*x)+.63*sin(34*z+13*y)*sin(22*x+15*y)
    const radius=1.+.041*puff+.035*sin(6*x-3*z)*cos(5*y)
    return new T.Vector3(100*x*radius,72+111*y*radius,-4+116*z*radius)
  }
  function undercoat(){
    const cols=78,rows=26
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const a=2*PI*i/cols
      const edge=edgeAt(sin(a))+.034*sin(23*a)+.023*sin(37*a)
      const y=Math.sin(lerp(Math.asin(edge),PI/2,j/rows))
      const p=crown(a,y),v=positions.length/3
      const tone=base.clone().multiplyScalar(.28+.35*rand())
      normal.subVectors(p,center).normalize()
      if(j===0)p.addScaledVector(normal,-28)
      positions.push(p.x*.001,p.y*.001,p.z*.001)
      normals.push(normal.x,normal.y,normal.z)
      colors.push(tone.r,tone.g,tone.b)
      flowDir.push(-sin(a),.4,cos(a))
      uv.push(i,j)
      if(j&&i)indices.push(v-cols-2,v-1,v,v-cols-2,v,v-cols-1)
    }
  }
  function curls(short:boolean){
    // Evenly spread roots around the crown, fading the cut at the temples.
    if(!short)undercoat()
    const count=short?1460:944
    const across=new T.Vector3(),up=new T.Vector3()
    for(let i=0;i<count;i++){
      const y=1-(i+.5)/count*(short?1.17:1.76)
      const a=i*2.39996, r=Math.sqrt(1-y*y)
      const x=r*cos(a),z=r*sin(a)
      const edge=short?-.05+.50*smoothstep(z,.28,1):edgeAt(sin(a))
      if(y<edge+jitter()*.035)continue
      const n=new T.Vector3(x,y,z)
      const root=short?new T.Vector3(75*x,62+y*90,9+z*100)
        :crown(a,y)
      if(short)root.addScaledVector(n,fit(root))
      const fade=smoothstep(y-edge,-.07,.45)
      const size=short?(1.8+rand()*1.5)*(.64+.36*fade):(2.7+rand()*3.1)
      const height=short?3+fade*(2+rand()*4):5+rand()*8
      across.set(z,0,-x).normalize()
      up.crossVectors(n,across)
      const path=[]
      const spin=jitter()*PI
      const steps=short?6:9
      for(let k=0;k<=steps;k++){
        const t=k/steps
        const theta=spin+(5+3*fade)*t
        const p=root.clone().addScaledVector(n,-2+height*sin(t*2.75))
          .addScaledVector(up,size*(.77*sin(theta)-2.3*t))
          .addScaledVector(across,size*cos(theta))
        path.push(p)
      }
      strip(path,size*(.31+.34*rand()),.38+1.02*rand()**2)
    }
  }

  if(style==='Miles'||style==='Avery')curls(style==='Miles')
  if(style==='Rowan'){
    for(const s of [-1,1]){
      flow(73,2.36,[[1,89,91],[25,104,96],[47,85,92],[59,44,80],[68,6,70],[64,-33,54],[76,-93,15]],
        [[1,145,12],[32,148,6],[69,116,0],[88,75,-8],[100,20,-14],[95,-44,-27],[85,-88,-66]],s)
      flow(38,2.7,[[0,145,19],[36,142,-9],[73,91,-48],[95,20,-37],[92,-58,-69]],
        [[0,145,8],[4,129,-51],[5,80,-96],[4,10,-104],[6,-62,-106]],s)
      flow(12,.92,[[21,91,92],[48,65,87],[60,19,79],[59,-30,55],[74,-79,22]],
        [[50,80,80],[66,51,82],[78,6,63],[68,-19,62],[83,-51,27]],s)
    }
  }
  if(style==='June'){
    for(const s of [-1,1]){
      flow(74,1.96,[[0,103,79],[2,122,72],[4,145,26],[3,136,-45],[5,100,-84],[2,68,-101]],
        [[61,65,48],[73,62,32],[77,52,-5],[66,50,-53],[44,50,-79],[5,61,-95]],s)
      flow(15,.64,[[41,92,75],[57,79,68],[62,61,58],[65,29,49],[69,7,23]],
        [[54,71,60],[67,74,50],[74,59,45],[72,36,39],[70,22,28]],s)
      flow(22,1.35,[[8,60,-93],[16,77,-117],[20,38,-135],[16,-9,-138]],
        [[2,64,-104],[4,80,-124],[6,39,-133],[2,-3,-145]],s)
    }
  }
  if(style==='Piper'){
    flow(84,2.54,[[53,95,66],[24,68,104],[-21,52,117],[-56,25,101],[-79,6,81],[-85,-24,36]],
      [[36,136,28],[25,158,43],[-23,148,58],[-61,123,67],[-84,96,53],[-97,43,31]])
    for(const s of [-1,1])flow(58,3.17,[[54,89,62],[70,64,76],[84,19,59],[81,-19,20],[36,-50,-88]],
      [[7,143,46],[65,132,7],[99,73,-28],[79,15,-78],[28,-42,-105]],s)
  }
  if(style==='Reed'){
    flow(94,1.8,[[-51,99,77],[-61,123,91],[-63,141,69],[-58,140,23],[-69,108,-28],[-69,55,-61]],
      [[50,108,74],[48,115,95],[36,140,85],[24,154,38],[40,144,-4],[42,116,-69]])
  }
  if(style==='Nico'){
    flow(97,2.85,[[60,125,27],[71,119,61],[68,100,84],[60,75,80],[65,59,45]],
      [[-55,123,32],[-70,115,64],[-77,100,77],[-83,80,65],[-80,63,22]])
    flow(72,2.16,[[56,140,18],[67,119,57],[64,94,88],[51,82,86],[48,75,86]],
      [[-24,155,15],[-41,140,78],[-56,108,95],[-68,86,88],[-76,71,69]])
  }
  if(style==='Driver'){
    flow(104,2.85,[[-60,74,80],[-68,92,101],[-58,126,102],[-37,151,79],[-35,158,21],[-56,119,-35]],
      [[47,81,90],[60,100,98],[75,111,75],[80,111,28],[80,80,-18],[61,56,-66]])
    flow(55,1.94,[[-32,74,106],[-31,91,121],[-12,131,114],[11,167,67],[15,159,-15]],
      [[-64,65,80],[-75,105,78],[-69,128,69],[-51,150,32],[-60,117,-41]])
  }

  if(['Reed','Nico','Driver','Piper'].includes(style)){
    for(const s of [-1,1])flow(43,2.2,[[55,112,62],[70,95,50],[81,70,26],[76,45,-9],[65,21,-43]],
      [[0,154,8],[3,138,-56],[2,98,-92],[4,43,-102],[5,-9,-85]],s)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('flow',new T.Float32BufferAttribute(flowDir,3))
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setIndex(indices)
  return geometry
}

export function addLocks(head:T.Object3D,style:string,shell:T.BufferGeometry,matrix:T.Matrix4,response:T.Vector3,motion:T.Vector4){
  if(!Object.hasOwn(shades,style))return
  let geometry=cache.get(style)
  if(!geometry)cache.set(style,geometry=locks(style,surface(shell,matrix)))
  const detail=new T.Mesh(geometry,strands(style,response,motion))
  const lod=new T.LOD()
  lod.name='Hair detail'
  lod.addLevel(detail,0)
  lod.addLevel(new T.Group(),9,.12)
  head.add(lod)
}

export function comb(mat:T.MeshStandardMaterial,style:string,matrix:T.Matrix4,response:T.Vector3,motion:T.Vector4){
  const color=shades[style]
  if(!color)return
  mat.roughness=style==='Avery'?.91:.65
  mat.alphaTest=style==='Avery'?.08:.29
  const shade=new T.Color(color)
  const swing=lengthOfCut(style)
  mat.onBeforeCompile=shader=>{
    shader.uniforms.shade={value:shade}
    shader.uniforms.parted={value:style==='Rowan'}
    shader.uniforms.coiled={value:style==='Avery'}
    shader.uniforms.headFromBind={value:matrix}
    shader.uniforms.response={value:response}
    shader.uniforms.bend={value:swing}
    shader.uniforms.motion={value:motion}
    shader.uniforms.fromHead={value:new T.Matrix3().setFromMatrix4(matrix).invert()}
    const varying='varying vec3 vLock;\n'
    shader.vertexShader=varying+movement+`
      uniform mat4 headFromBind;
      uniform mat3 fromHead;
      uniform bool coiled;
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vLock=(headFromBind*vec4(position,1.)).xyz;
      if(coiled)transformed-=fromHead*((vLock-vec3(0.,62.,0.))*.081);
      transformed+=fromHead*sway(vLock);
    `)
    shader.fragmentShader=varying+'uniform vec3 shade; uniform bool coiled,parted;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float luma=dot(diffuseColor.rgb,vec3(.29,.58,.13));
      // Arc-length around the crown gives a combed direction even at UV
      // seams. Use a broader pattern on short curls and damp fine detail
      // as the projected footprint grows.
      float a=atan(vLock.x,vLock.z+.001);
      float w=sin(8.*a+.017*vLock.y);
      float fiber=mix(75.*a,vLock.x+.34*vLock.z,smoothstep(82.,174.,-vLock.y));
      fiber+=2.7*w+1.74*sin(.037*vLock.y+3.*a);
      if(parted){
        float side=abs(vLock.x);
        fiber=mix(vLock.y+side*.56+sin(vLock.x*.08)*2.1,side+.3*vLock.z,smoothstep(24.,97.,side));
        fiber=mix(fiber,vLock.x+vLock.z*.35+3.*w,1.-smoothstep(-9.,59.,vLock.z));
      }
      float detail=1.-smoothstep(.48,3.4,fwidth(fiber));
      float fade=1.-smoothstep(3.,16.,fwidth(fiber));
      float fine=sin(2.28*fiber)+.48*sin(3.96*fiber+4.*w);
      float locks=sin(.54*fiber+w)+.67*sin(.24*fiber+3.*w);
      float strand=1.+detail*.18*fine+fade*.106*locks;
      if(coiled)strand=.63+.16*sin(.92*fiber)*sin(vLock.y);
      diffuseColor.rgb=shade*clamp(.58+7.*luma,.61,1.46)*strand;
    `)
  }
}
