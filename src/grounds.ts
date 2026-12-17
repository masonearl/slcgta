import * as T from 'three'

type Point = [number, number]
import type {Obstacle} from './game/collision'
import type {Breakable} from './game/breakables'
type Batch = {
  geom: T.BufferGeometry
  mat: T.Material
  matrices:T.Matrix4[]
  colors:T.Color[]
  cast: boolean
}
const Y = new T.Vector3(0,1,0)
const PI = Math.PI

// A seeded set of small branching sprays. Their cutout cards are distributed
// through 3D tree crowns, with branch tubes continuing into the leaves.
function spray(random:()=>number) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  function twig(x:number, y:number, angle:number, length:number, depth:number) {
    const x2 = x+Math.sin(angle)*length, y2 = y-Math.cos(angle)*length
    ctx.lineWidth = depth*.74
    ctx.strokeStyle = 'rgb(72,62,49)'
    ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x2,y2); ctx.stroke()
    if (depth > 0) {
      for(let i=-1;i<=1;i++) twig(x2,y2,angle+i*(.6+random()*.36)+(random()-.5)*.4,length*(.59+random()*.18),depth-1)
    } else {
      for(let j=0;j<13;j++) {
        const shade = Math.round(146+random()*108)
        ctx.fillStyle = 'rgb('+shade+','+shade+','+Math.floor(shade*.94)+')'
        ctx.beginPath()
        ctx.ellipse(x2+(random()-.5)*36,y2+(random()-.5)*30,2+random()*3,4+random()*4,angle+(random()-.5)*3,0,2*PI)
        ctx.fill()
      }
    }
  }
  twig(128,245,0,61,4)
  const tex = new T.CanvasTexture(canvas)
  tex.anisotropy = 2
  return tex
}

function paving(random:()=>number) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')!
  const image = ctx.createImageData(512,512)
  for(let y=0;y<512;y++) for(let x=0;x<512;x++) {
    const k = 4*(x+y*512)
    const c = 239+(random()-.5)*32 - (x%128 === 0 || y%128 === 0 ? 68 : 0)
    image.data[k] = image.data[k+1] = image.data[k+2] = c
    image.data[k+3] = 255
  }
  ctx.putImageData(image,0,0)
  const tex = new T.CanvasTexture(canvas)
  tex.anisotropy = 8
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  return tex
}

export function createGrounds() {
  const group = new T.Group()
  group.name = 'Capitol Hill • memorial walk and plazas'
  const obstacles: Obstacle[] = []
  const paths: number[][][] = []
  let seed = 1931
  const random = () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const batches:Batch[] = []
  const solid = new T.MeshStandardMaterial({roughness:.85})
  const foliage = new T.MeshLambertMaterial({map:spray(random),alphaTest:.34,side:T.DoubleSide})
  // Leaves transmit sunlight even when seen against the sun.
  foliage.emissive.setRGB(.023,.024,.009)
  const batch = (geom:T.BufferGeometry,mat:T.Material=solid,cast=true) => {
    const b:Batch = {geom,mat,matrices:[],colors:[],cast}
    batches.push(b)
    return b
  }
  const box=batch(new T.BoxGeometry())
  const cylinder=batch(new T.CylinderGeometry(1,1,1,16))
  const sphere=batch(new T.SphereGeometry(1,10,7))
  const branch=batch(new T.CylinderGeometry(.64,1,1,6))
  const leaves=batch(new T.PlaneGeometry(1,1),foliage)
  const bulbs=batch(new T.SphereGeometry(1,12,10),new T.MeshStandardMaterial({color:0xffffff, emissive:0xffc679, emissiveIntensity:.1}))
  const stone = 0xbdb4a7, dark = 0x343530, sand = 0xd2c7b2
  const object = new T.Object3D()
  function put(b:Batch, c:number|T.Color, x:number,y:number,z:number, sx:number,sy:number,sz:number, yaw=0, pitch=0, roll=0) {
    object.position.set(x,y,z)
    object.rotation.set(pitch,yaw,roll,'YXZ')
    object.scale.set(sx,sy,sz)
    object.updateMatrix()
    b.matrices.push(object.matrix.clone())
    b.colors.push(new T.Color(c))
  }
  function block(x:number,z:number,w:number,d:number) {
    obstacles.push({minX:x-w*.5,maxX:x+w*.5,minZ:z-d*.5,maxZ:z+d*.5})
  }
  const slab = batch(new T.BoxGeometry(1,1,1),solid,false)
  function plaza(x:number,z:number,w:number,d:number,y=.024,c=0xcfc4b2) {
    put(slab,c,x,y-.12,z,w,.24,d)
  }
  // Continuous textured strips at mapped path centerlines. Arc length is
  // used as a UV coordinate to keep the concrete joints spaced in meters.
  const position:number[]=[], uv:number[]=[], indices:number[]=[], colors:number[]=[]
  function strip(points:Point[], width:number, tint=0xd7ceba, height=.04, mark=true) {
    if(mark) paths.push(points)
    const curve=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,height,z)))
    const count=Math.max(2,Math.ceil(curve.getLength()/2))
    const pts=curve.getSpacedPoints(count)
    const color=new T.Color(tint)
    let distance=0
    for(let i=0;i<=count;i++){
      const p=pts[i]
      if(i) distance+=p.distanceTo(pts[i-1])
      const dir=pts[Math.min(count,i+1)].clone().sub(pts[Math.max(0,i-1)]).normalize()
      const n=position.length/3
      for(const s of [-.5,.5]) {
        position.push(p.x+dir.z*width*s,p.y,p.z-dir.x*width*s)
        uv.push((s+.5)*width/6,distance/6)
        colors.push(color.r,color.g,color.b)
      }
      if (i) indices.push(n-2,n,n-1,n,n+1,n-1)
    }
  }

  // South lawn, paired paths, and the east and west wings. Layout fitted
  // to OSM centerlines and the USDA 2024 natural-color orthophoto.
  plaza(0,49,78,33)
  plaza(0,62,29,16,.03)
  plaza(0,138,35,10,.03)
  plaza(0,147,46,9,.032)
  strip([[-150,153],[-45,153],[0,153],[47,153],[117,153]],3,0xc5bfb2,.025)
  strip([[0,133],[0,153]],24,0xd7cfbd,.043)
  strip([[-39,54],[39,54]],10)
  for(const s of [-1,1]){
    plaza(s*49,29,58,10)
    plaza(s*73,0,27,67)
    plaza(s*74,26,8,8,.035,0x778440)
    plaza(s*74,-26,8,8,.035,0x778440)
    strip([[s*10,65],[s*10,138]],6,0xdcd1bd,.057)
    strip([[s*38,54],[s*49,55],[s*65,60],[s*77,61],[s*89,57],[s*98,49],[s*103,37],[s*103,20],[s*102,3],[s*99,-20],[s*99,-53],[s*101,-95],[s*101,-119]],5.5)
    strip([[s*40,54],[s*58,58],[s*76,68],[s*88,82],[s*100,101]],3,0xcfc3ae,.048)
    strip([[s*16,141],[s*47,136],[s*78,121],[s*102,100],[s*123,72],[s*138,35],[s*143,0],[s*138,-41],[s*128,-74],[s*116,-96]],3.8,0xcfc3ae,.05)
    strip([[s*63,0],[s*104,0],[s*146,0]],10,0xc8bca9,.061)
    // Access roads on either side of the state office buildings.
    strip([[s*103,0],[s*103,-49],[s*101,-87],[s*103,-112],[s*112,-122],[s*144,-124]],7.8,0x88857e,.027)
    for(const x of [26,44,63]) {
      put(box,stone,x*s,.22,49,1.5,.45,1.5)
      put(cylinder,dark,x*s,.68,49,.23,1,.23)
    }
  }
  strip([[102,102],[125,104],[140,104]],3)
  // South approach. Light granite roundel, radial seams and yellow outer
  // ring in the middle of the State St / 300 North roundabout.
  const disc=batch(new T.CylinderGeometry(1,1,1,80),solid,false)
  for(const [radius,y,color] of [[7.39,.009,0x393738],[7.26,.014,0xe7b33f],[7.05,.018,0xbfb7aa],
    [5.97,.022,0xaaa090],[5.88,.026,0xcec5b8],[3.95,.030,0x928978],[3.89,.034,0xb1a593]]){
    put(disc,color,-.1,y-.05,164.1,radius,.1,radius)
  }
  for(let i=0;i<24;i++){
    const a=i*PI/12
    put(slab,0x736c62,-.1+5.5*Math.sin(a),.026,164.1+5.5*Math.cos(a),.017,.009,3.1,a)
  }
  // South terrace, lettering, granite piers, stainless steel bollards.
  for(let j=0;j<6;j++){
    const z=146.8-j*.43, y=.148*(j+1)
    put(box,0xccc3b4,0,y/2,z,14,y,.44)
    put(box,0xe0d7ca,0,y,z+.205,14,.025,.063)
  }
  put(box,0xc2b4a0,0,.43,141.22,14,.89,6.47)
  put(box,0xd2c3af,0,1.55,139,13.6,1.42,1.2)
  put(box,0xe3d7c6,0,2.28,139,13.87,.11,1.32)
  obstacles.push({minX:-6.92,maxX:6.92,minZ:138.38,maxZ:139.65,maxY:2.33})
  const face=document.createElement('canvas')
  face.width=1536;face.height=128
  const ctx=face.getContext('2d')!
  ctx.fillStyle='#3e3429';ctx.font='bold 96px Times New Roman';ctx.textAlign='center'
  ctx.fillText('S T A T E   O F   U T A H',768,99,1450)
  const legend=new T.CanvasTexture(face)
  legend.colorSpace=T.SRGBColorSpace
  const tablet=new T.Mesh(new T.PlaneGeometry(12.54,1.04),new T.MeshStandardMaterial({map:legend,transparent:true,depthWrite:false}))
  tablet.position.set(0,1.62,139.606)
  group.add(tablet)
  for(const side of [-1,1]){
    for(const x of [6.72,3.61]){
      const z=145.66
      put(box,dark,x*side,1.51,z,.062,.061,3.1,0,.316)
      for(const dz of [-1.14,1.14]){
        put(cylinder,dark,x*side,1.04-dz*.32,z+dz,.036,.96,.036)
      }
      obstacles.push({minX:x*side-.046,maxX:x*side+.046,minZ:144.35,maxZ:147,maxY:1.95})
    }
    for(const x of [13.7,21.35]){
      put(box,stone,x*side,.76,143.1,.95,1.52,6.9)
      put(box,sand,x*side,1.55,143.1,1.05,.11,7)
      obstacles.push({minX:x*side-.48,maxX:x*side+.48,minZ:139.65,maxZ:146.55,maxY:1.6})
    }
  }
  for(let i=-10;i<=10;i++){
    const x=i*1.92,z=148.8-.003*x*x
    put(cylinder,0x575651,x,.46,z,.134,.92,.134)
    for(const y of [.14,.78,.925])put(cylinder,0xa19c92,x,y,z,.146,.043,.146)
    obstacles.push({minX:x-.135,maxX:x+.135,minZ:z-.135,maxZ:z+.135,maxY:.948})
  }
  function terrace(x:number,z:number){
    if(Math.abs(x)>7||z<138||z>147.02)return 0
    return Math.min(.895,Math.ceil((147.02-z)/.43)*.148)
  }
  // North garden and oval reflecting pool
  plaza(0,-74,96,94)
  for(const s of [-1,1]) {
    for (const t of [-1,1]) plaza(s*32,-74+t*23,26,34,.044,0x758449)
    strip([[s*46,-74],[s*18,-74],[s*9,-74]],5.6)
    strip([[s*35,-112],[s*23,-92],[s*8,-80]],4)
    strip([[s*35,-35],[s*23,-55],[s*8,-68]],4)
  }
  put(cylinder,0x83786c,0,.02,-74,11,.56,18)
  const pool=batch(new T.CylinderGeometry(1,1,1,48),new T.MeshStandardMaterial({color:0x486e77,metalness:.32,roughness:.15}),false)
  put(pool,0xffffff,0,.22,-74,10,.22,17)
  block(0,-74,18,30)
  // Circular beds and low bronze commemorative plinth
  put(cylinder,sand,0,0,103,10,.133,10)
  put(cylinder,0x6b8235,0,.04,103,5.7,.09,5.7)
  put(cylinder,stone,0,.19,103,1.67,.32,1.67)
  put(cylinder,0x9d9286,0,.72,103,1,1.2,1)
  put(cylinder,dark,0,1.4,103,.8,.22,.8)
  put(sphere,0x615440,0,1.87,103,.51,.58,.51)
  block(0,103,3.2,3.2)
  for(const z of [84,121]) {
    plaza(0,z,10,16,.059,0x554135)
    for(let j=0;j<48;j++){
      const x=(random()-.5)*9, dz=z+(random()-.5)*15
      put(sphere,0x455724,x,.3,dz,.6,.42,.55)
      put(sphere,j%3?0xecc147:0xf9ede2,x,.63,dz,.31,.14,.3)
    }
  }
  // Centennial plaza east of the central lawn
  put(cylinder,sand,107,-.04,103,18,.22,17)
  put(cylinder,0x7a7749,107,.06,103,13,.08,12)
  put(cylinder,stone,107,.22,103,5,.52,5)
  put(cylinder,dark,107,1,103,1.6,1.6,1.6)
  put(branch,0x65594a,107,3.1,103,.63,3.4,.63)
  block(107,103,6,6)

  // Capitol trees are made of many independent branch and leaf instances.
  // Bind all of a tree's ranges to one trunk before starting the next tree.
  const spans:{batch:Batch,target:Breakable,first:number,end:number}[]=[]
  function fixture(kind:Breakable['kind']){
    const start=batches.map(b=>b.matrices.length)
    return ()=>{
      const target:Breakable={kind}
      obstacles.at(-1)!.target=target
      batches.forEach((batch,i)=>{
        if(start[i]<batch.matrices.length)spans.push({batch,target,first:start[i],end:batch.matrices.length})
      })
    }
  }
  function lamp(x:number,z:number) {
    const finish=fixture('lamp')
    block(x,z,.34,.34)
    put(cylinder,dark,x,.23,z,.245,.46,.245)
    put(branch,dark,x,.78,z,.168,.75,.168)
    put(cylinder,dark,x,2.13,z,.081,2.9,.081)
    put(cylinder,dark,x,3.6,z,.14,.2,.14)
    put(cylinder,dark,x,3.74,z,.24,.12,.24)
    put(bulbs,0xfff1d1,x,4.05,z,.273,.34,.273)
    put(cylinder,dark,x,4.37,z,.122,.06,.122)
    finish()
  }
  function bench(x:number,z:number,s:number) {
    const finish=fixture('fixture')
    obstacles.push({minX:x-.28,maxX:x+.28,minZ:z-1.17,maxZ:z+1.17,maxY:1})
    for(const dz of [-.9,.9]) {
      put(box,dark,x,.26,z+dz,.47,.48,.075)
      put(box,dark,x+.25*s,.64,z+dz,.07,.72,.075,0,0,-s*.13)
    }
    for(let i=-2;i<=2;i++) put(box,0x694b32,x+i*.109,.53,z,.098,.06,2.34)
    for(let i=0;i<3;i++) put(box,0x73563e,x+(.245+i*.015)*s,.7+i*.12,z,.055,.099,2.34)
    finish()
  }
  for(const s of [-1,1]) {
    for(const z of [50,71,93,113,135,150]) lamp((z===50?23:z===150?21:14)*s,z)
    for(const z of [80,122]) bench(s*13.8,z,s)
    for(const x of [35,57,82]) lamp(s*x, x===35?63:68)
    for(const z of [-41,-62,-85,-108]) lamp(14*s,z)
  }
  const paver = new T.BufferGeometry()
  paver.setAttribute('position',new T.Float32BufferAttribute(position,3))
  paver.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  paver.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  paver.setIndex(indices)
  paver.computeVertexNormals()
  const walkway = new T.Mesh(paver,new T.MeshStandardMaterial({vertexColors:true, map:paving(random),side:T.DoubleSide, roughness:.94}))
  walkway.receiveShadow=true
  group.add(walkway)

  function limb(p:T.Vector3,q:T.Vector3,r:number) {
    const d=q.clone().sub(p)
    const mid=p.clone().lerp(q,.5)
    const rot=new T.Quaternion().setFromUnitVectors(Y,d.clone().normalize())
    branch.matrices.push(new T.Matrix4().compose(mid,rot,new T.Vector3(r,d.length()+.065,r)))
    branch.colors.push(new T.Color(0x4b3b30).multiplyScalar(.64+random()*.6))
  }
  function tree(x:number,z:number,h:number,bloom:boolean) {
    const finish=fixture('tree')
    const base=new T.Vector3(x,0,z)
    const top=new T.Vector3(x+(random()-.5)*h*.095,h*.33,z+(random()-.5)*.65)
    limb(base,top,.032*h)
    const green=new T.Color().setHSL(.188+random()*.066,.34+random()*.18,.105+random()*.06)
    const pink=new T.Color(random()>.5?0xf8c8c4:0xf8dedc)
    const phase=random()*6.28
    for(let j=0;j<7;j++) {
      const a=phase+j*2.4, span=j===0?.055:.14+random()*.129
      const q=top.clone().add(new T.Vector3(Math.cos(a)*h*span, (.14+random()*.13)*h,Math.sin(a)*h*span))
      limb(top,q,h*.015)
      for (let k=0;k<3;k++){
        const b=a+(k-1)*1.2
        const v=q.clone().add(new T.Vector3(Math.cos(b)*.118*h, (j===0?.27:.045+random()*.17)*h,Math.sin(b)*.118*h))
        limb(q,v,.009*h)
        for(let i=0;i<9;i++){
          const c=b+i*2.4
          const dy=random()*.26-.095
          const col=(bloom&&random()>.13?pink:green).clone().multiplyScalar((.4+random()*.42+dy*1.7)*(j===0?1.33:1))
          put(leaves,col,v.x+h*.13*Math.cos(c),v.y+dy*h,v.z+h*.13*Math.sin(c),
              h*(.24+random()*.12),h*(.265+random()*.13),1,-c,random()*1.7-.65,random()*3.6-1.8)
        }
      }
    }
    block(x,z,h*.053,h*.053)
    finish()
  }
  for(const side of [-1,1]) {
    // Two rows of Yoshino cherries along Memorial Walkway, keeping the
    // axis between State Street and the dome open.
    for(let i=0;i<24;i++) for(const offset of [-5.2,5]) {
      const a=.177+i*.093+(offset<0?.026:0)
      const r=144+offset+random()*1.2
      tree(side*r*Math.sin(a),r*Math.cos(a),5.5+random()*2.8, true)
    }
    for(const p of [[55,39],[65,40],[84,44],[92,34],[96,19],[94,-19],[36,-63],[36,-87],[27,-43],[29,-105],[118,34],[124,18],[119,51]]){
      tree(p[0]*side,p[1],8+random()*5,false)
    }
    for(let i=0;i<6;i++) tree((26+i*14)*side,148+random()*2,7+random()*4,false)
  }
  for(const b of batches){
    const mesh = new T.InstancedMesh(b.geom,b.mat,b.matrices.length)
    for(const {batch,target,first,end} of spans){
      if(batch!==b)continue
      const pieces=target.pieces??=[]
      pieces.push({mesh,first,end})
    }
    b.matrices.forEach((m,i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,b.colors[i])})
    mesh.castShadow=b.cast
    mesh.receiveShadow=true
    group.add(mesh)
  }
  return {group,obstacles,paths,terrace,lamps:bulbs.mat as T.MeshStandardMaterial}
}
