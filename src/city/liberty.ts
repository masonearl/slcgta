import * as T from 'three'
import park from './liberty.json'
import {streetObstacles} from '../game/destruction'
import { createTrees } from './trees'
import type { GroundHeight } from './terrain'
import type { BuildingBounds } from './buildings'

// The local extract contains decimeter-precision coordinates, projected
// into the same X/Z axes as the roads. Paths end at the park boundary.
type Point = number[]
const mix = (a:Point,b:Point,t:number) => [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
const distance = (a:Point,b:Point) => Math.hypot(b[0]-a[0],b[1]-a[1])
const vector = ([x,z]:Point) => new T.Vector2(x,z)
const iron=0x344445,wood=0x915f35,stone=0xa3907c

// Paint once into the north-up base shared by the radar and the atlas.
export function drawLibertyPark(ctx:CanvasRenderingContext2D){
  ctx.save()
  function trace(line:Point[]){
    ctx.moveTo(line[0][0],line[0][1])
    for(let i=1;i<line.length;i++)ctx.lineTo(line[i][0],line[i][1])
  }
  ctx.fillStyle='#2f6984'
  for(const {outer,holes} of park.water){
    ctx.beginPath()
    trace(outer)
    for(const island of holes)trace(island)
    ctx.fill('evenodd')
  }
  ctx.fillStyle='#50766a'
  for(const pitch of park.pitches){
    ctx.beginPath();trace(pitch.points);ctx.fill()
  }
  ctx.lineWidth=3.1
  ctx.lineJoin=ctx.lineCap='round'
  ctx.strokeStyle='#869c91'
  ctx.beginPath()
  for(const path of park.paths)trace(path.points)
  ctx.stroke()
  ctx.restore()
}

export function libertyPark(heightAt:GroundHeight, obstacles:BuildingBounds[]) {
  const group=new T.Group()
  group.name='Liberty Park · lake, islands, promenade and Rice Terrace'
  const ground=(p:Point)=>heightAt(p[0],p[1])
  function surface() {
    const positions:number[]=[], colors:number[]=[]
    const tint=new T.Color()
    function vertex(p:Point,y:number,color:number){
      positions.push(p[0],y,p[1])
      tint.setHex(color)
      colors.push(tint.r,tint.g,tint.b)
    }
    function quad(a:Point,b:Point,c:Point,d:Point,raise:number,color:number){
      for(const p of [a,b,c,a,c,d])vertex(p,ground(p)+raise,color)
    }
    // Subdivide long triangles to follow the surveyed terrain. Using a
    // single plane causes the footpaths to disappear into the lake banks.
    function triangle(a:Point,b:Point,c:Point,raise:number,color:number){
      const ab=distance(a,b),bc=distance(b,c),ca=distance(c,a)
      if(Math.max(ab,bc,ca)<6){
        for(const p of [a,b,c])vertex(p,ground(p)+raise,color)
        return
      }
      if(bc>=ab&&bc>=ca){const m=mix(b,c,.5);triangle(a,b,m,raise,color);triangle(a,m,c,raise,color)}
      else if(ca>=ab){const m=mix(c,a,.5);triangle(b,c,m,raise,color);triangle(b,m,a,raise,color)}
      else{const m=mix(a,b,.5);triangle(c,a,m,raise,color);triangle(c,m,b,raise,color)}
    }
    function polygon(points:Point[],raise:number,color:number,holes:Point[][]=[]){
      const all=points.concat(...holes)
      const faces=T.ShapeUtils.triangulateShape(points.map(vector),holes.map(h=>h.map(vector)))
      for(const [a,b,c] of faces)triangle(all[a],all[b],all[c],raise,color)
    }
    function finish(m:T.Material){
      const geom=new T.BufferGeometry()
      geom.setAttribute('position',new T.Float32BufferAttribute(positions,3))
      geom.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      geom.computeVertexNormals()
      const mesh=new T.Mesh(geom,m)
      mesh.receiveShadow=true
      group.add(mesh)
    }
    return {vertex,quad,polygon,finish}
  }
  const land=surface(),water=surface()
  const transform=new T.Object3D()
  const boxes:{matrix:T.Matrix4,color:number}[]=[]
  function box(p:Point,y:number,w:number,h:number,d:number,color:number,yaw=0,pitch=0){
    transform.position.set(p[0],y,p[1])
    transform.scale.set(w,h,d)
    transform.rotation.set(pitch,yaw,0,'YXZ')
    transform.updateMatrix()
    boxes.push({matrix:transform.matrix.clone(),color})
  }
  function rail(a:Point,b:Point,y:number,width:number,height:number,color:number){
    const rise=ground(b)-ground(a),len=distance(a,b)
    box(mix(a,b,.5),(ground(a)+ground(b))*.5+y,width,height,Math.hypot(rise,len)+.018,color,
        Math.atan2(b[0]-a[0],b[1]-a[1]),-Math.atan2(rise,len))
  }
  function post(p:Point,half:number,h:number){
    obstacles.push({minX:p[0]-half,minZ:p[1]-half,maxX:p[0]+half,maxZ:p[1]+half,maxY:ground(p)+h})
  }
  const bridges=park.paths.filter(p=>p.material==='bridge')
  function onBridge(p:Point){
    for(const path of bridges){
      for(let i=1;i<path.points.length;i++){
        const a=path.points[i-1],b=path.points[i]
        const t=((p[0]-a[0])*(b[0]-a[0])+(p[1]-a[1])*(b[1]-a[1]))/(distance(a,b)**2)
        if(distance(mix(a,b,Math.max(0,Math.min(t,1))),p)<3.7)return true
      }
    }
    return false
  }
  for(const {outer,holes} of park.water){
    water.polygon(outer,.106,0x417d79,holes)
    for(const boundary of [outer,...holes]){
      for(let i=0;i<boundary.length;i++){
        const a=boundary[i],b=boundary[(i+1)%boundary.length]
        const n=Math.ceil(distance(a,b)/5)
        for(let j=0;j<n;j++){
          const p=mix(a,b,j/n),q=mix(a,b,(j+1)/n)
          if(onBridge(mix(p,q,.5)))continue
          rail(p,q,.102,.24,.27,stone)
          obstacles.push({minX:Math.min(p[0],q[0]),minZ:Math.min(p[1],q[1]),
            maxX:Math.max(p[0],q[0]),maxZ:Math.max(p[1],q[1]),
            maxY:Math.max(ground(p),ground(q))+1.08,footprint:[vector(p),vector(q)]})
        }
      }
    }
  }
  // The extract maps both islands without individual tree points. Keep
  // these inferred groves clear of the bridge and walking loop.
  const grove=[[1262,3844],[1269,3841],[1274,3847],[1281,3853],[1281,3841],[1287,3837],
    [1291,3854],[1297,3848],[1301,3839],[1303,3857],[1311,3860],[1317,3853],[1314,3842],
    [1322,3759],[1326,3771],[1325,3787],[1332,3789],[1340,3789],[1357,3787],[1353,3770],
    [1356,3762],[1347,3753],[1338,3746],[1331,3746]]
  const islandTrees=createTrees(grove.flatMap(([x,z])=>[x*10,z*10]),heightAt)
  group.add(islandTrees)
  for(const b of streetObstacles(islandTrees,new T.Group(),heightAt))obstacles.push({...b,maxY:b.maxY!})
  const finishes:Record<string,number>={walk:0xc0b8a7,trail:0x987957,cycleway:0x686863,
    bridge:0xd2c2aa,service:0x858582}
  for(const {material,width,points} of park.paths){
    const bridge=material==='bridge'
    const half=width*.5
    const rise=bridge?.23:material==='service'?.033:material==='cycleway'?.049:.064
    // Shared join normals close cracks and keep every bend at path width.
    const edges=points.map((p,i)=>{
      const before=points[i-1]??p,after=points[i+1]??p
      const a=Math.max(.001,distance(before,p)),b=Math.max(.001,distance(p,after))
      const x=(p[0]-before[0])/a+(after[0]-p[0])/b
      const z=(p[1]-before[1])/a+(after[1]-p[1])/b
      const w=half/Math.max(.1,Math.hypot(x,z))
      return [[p[0]-w*z,p[1]+w*x],[p[0]+w*z,p[1]-w*x]]
    })
    for(let i=1;i<points.length;i++){
      const [a,b]=edges[i-1],[c,d]=edges[i]
      const steps=Math.ceil(distance(points[i-1],points[i])/(bridge?2.2:3.7))
      for(let j=0;j<steps;j++){
        const e=mix(a,c,j/steps),f=mix(b,d,j/steps),g=mix(a,c,(j+1)/steps),h=mix(b,d,(j+1)/steps)
        land.quad(e,f,h,g,rise,finishes[material])
        if(bridge){
          for(const [start,end] of [[e,g],[f,h]]){
            box(start,ground(start)+.72,.11,1.47,.11,iron)
            for(const y of [.61,1.08,1.41])rail(start,end,y,.083,.075,iron)
            post(start,.08,1.4)
          }
        }
      }
    }
  }
  for(const {points,kind} of park.gardens){
    if(kind==='swimming_pool')water.polygon(points,.128,0x399da9)
    else land.polygon(points,.04,kind==='garden'?0x5a7738:0xbc8860)
  }
  for(const {kind,points} of park.pitches){
    if(points.length!==4)continue
    const [a,b,c,d]=points
    const tennis=kind==='tennis',basket=kind==='basketball'
    land.polygon(points,.056,tennis?0x41756f:basket?0xa16d57:0xc7b38f)
    const strip=(s:Point,t:Point)=>rail(s,t,.079,.088,.021,0xebe7d8)
    for(let j=0;j<4;j++)strip(points[j],points[(j+1)%4])
    if(!tennis&&!basket&&!kind.includes('volleyball'))continue
    const [l,r]=distance(a,b)>distance(a,d)?[mix(a,b,.5),mix(d,c,.5)]:[mix(a,d,.5),mix(b,c,.5)]
    if(!basket){
      const h=tennis?1.04:2.44
      for(const p of [l,r])box(p,ground(p)+h*.5,.086,h,.086,iron)
      rail(l,r,h,.064,.058,0xf3ebdb)
      for(let k=1;k<=5;k++)rail(l,r,h-.143*k,.028,.031,iron)
    }else{
      strip(l,r)
      for(const p of [mix(a,d,.5),mix(b,c,.5)]){
        box(p,ground(p)+1.74,.16,3.5,.16,iron)
        box(p,ground(p)+3.34,1.8,1.14,.11,0xe5dfd5)
      }
    }
    if(tennis){
      for(const f of [.126,.874])strip(mix(a,d,f),mix(b,c,f))
      for(const f of [.235,.765])strip(mix(a,b,f),mix(d,c,f))
      strip(mix(mix(a,d,.5),mix(b,c,.5),.235),mix(mix(a,d,.5),mix(b,c,.5),.765))
    }
  }

  // Rice Terrace is an open picnic shelter. Only its supports, and not
  // the full OSM roof rectangle, should block the player.
  const site=[1334,3202.15],angle=.355
  const local=(x:number,z:number)=>[site[0]+x*Math.cos(angle)-z*Math.sin(angle),site[1]+z*Math.cos(angle)+x*Math.sin(angle)]
  const base=ground(site)
  const corners=[local(-7.34,-7.34),local(7.34,-7.34),local(7.34,7.34),local(-7.34,7.34)]
  land.polygon(corners,.075,0xc2b8a7)
  for(let i=0;i<4;i++){
    const a=corners[i],b=corners[(i+1)%4]
    for(let n=0;n<3;n++){
      const p=mix(a,b,n/3)
      box(p,base+1.56,.32,3.91,.32,wood,-angle)
      box(p,ground(p)+.54,.63,1.23,.63,stone,-angle)
      post(p,.31,3.81)
    }
    const edge=mix(a,b,.5)
    box(edge,base+3.56,14.9,.43,.33,wood,-angle+i*Math.PI/2)
    land.vertex(a,base+3.77,0x365a52)
    land.vertex(b,base+3.77,0x365a52)
    land.vertex(site,base+6.61,0x486c61)
  }
  for(const x of [-4,0,4])for(const z of [-3.65,0,3.65]){
    box(local(x,z),base+.86,2.46,.088,.74,wood,-angle)
    for(const side of [-1,1]){
      box(local(x+.86*side,z),base+.39,.16,.89,1.64,iron,-angle)
      box(local(x,z+.78*side),base+.51,2.46,.074,.32,wood,-angle)
    }
  }
  const paving=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,polygonOffset:true,
    polygonOffsetFactor:-1,polygonOffsetUnits:-2})
  land.finish(paving)
  // Small overlapping ripples break up the environment reflection. The
  // viewing direction supplies parallax even when the game clock is paused.
  const lake=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.19,metalness:.32,envMapIntensity:1.64})
  lake.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 p=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
      float fade=1.-smoothstep(.09,.55,length(fwidth(p.xz)));
      float crest=p.z*8.4+sin(p.x*2.76)+sin(p.z*2.12+p.x*1.02);
      float wave=sin(crest)*.05 + sin(p.x*2.91+p.z*10.25)*.022;
      vec3 n=normalize(vec3(.036*sin(p.x*6.7+p.z*.69)*fade,1.,wave*fade));
      normal=normalize(mat3(viewMatrix)*n);`)
  }
  water.finish(lake)
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),boxes.length)
  boxes.forEach(({matrix,color},i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,new T.Color(color))})
  mesh.castShadow=mesh.receiveShadow=true
  mesh.computeBoundingSphere()
  group.add(mesh)
  return group
}
