import * as T from 'three'
import type { GroundHeight } from './terrain'

type District = {
  position:number[]
  face:number[]
  color:number[]
  index:number[]
}
export type BuildingBounds = {
  minX:number, maxX:number, minZ:number, maxZ:number, maxY:number
}

const palettes = [
  // Residential masonry, clapboard, garages, stone, glazed high-rises and mixed use
  [0xc6b8a3,0xb79579,0x945e48,0xd2c6ae,0xb9ad97,0xa36248,0xaab4b3,0xdbc4a2],
  [0xafa798,0x8d9386,0xccc3b8],
  [0xc6bfae,0xd6ccbc,0xddd7c8],
  [0x96a8b2,0x879ba9,0xb7c2c7,0xabafb2,0x99b3bb],
  [0x9b725f,0xa59e99,0xd6cbbe,0xceb5a4,0xb5acad,0xc8bcab,0xc4b7a5],
  [0x696968,0x695e55,0x575351,0x815648,0x6b675f,0x514e49],
].map(row=>row.map(v=>new T.Color(v)))

// Tile window bays in local wall space instead of stretching one texture over
// a block. UV.y is height in floors. UV.zw are total floor count and use class.
function facadeMaterial() {
  const m = new T.MeshLambertMaterial({vertexColors:true})
  m.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute vec4 faceData; varying vec4 vFace;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFace=faceData;')
    shader.fragmentShader = 'varying vec4 vFace;\n' + shader.fragmentShader.replace(
      '#include <color_fragment>', /* glsl */`
      #include <color_fragment>
      float useType = vFace.w;
      vec2 uv = vFace.xy;
      vec2 id = floor(uv);
      vec2 aa = clamp(fwidth(uv)*.65,vec2(.003),vec2(.38));
      vec2 st = fract(uv);
      vec2 edge = abs(st-.5);
      float fade = 1. - smoothstep(.12,.37,aa.x+aa.y);
      float seed = fract(sin(dot(mod(id,vec2(100.)),vec2(17.155,72.137)))*4123.71);
      vec3 paint = diffuseColor.rgb;
      if (useType > 4.5) {
        // Roof sheet seams
        paint *= 1. - fade*.19*step(.475,edge.y);
      } else {
        bool house = useType<.5;
        bool garage = useType>.5 && useType<1.5;
        bool civic = useType>1.5 && useType<2.5;
        bool tower = useType>2.5 && useType<3.5;
        vec2 size = tower ? vec2(.463,.386) : (house ? vec2(.192,.249) : vec2(.302,.301));
        if (civic) size = vec2(.238,.335);
        if (garage) size = vec2(.414,.386);
        vec2 windowMask = 1.-smoothstep(size-aa,size+aa,edge);
        float aperture = windowMask.x*windowMask.y*step(0.,uv.y);
        vec2 frameMask = 1.-smoothstep(size+.026-aa,size+.026+aa,edge);
        float frame = frameMask.x*frameMask.y*step(0.,uv.y);
        vec3 window = mix(vec3(.033,.047,.064),vec3(.15,.22,.286),seed);
        window += vec3(.11,.12,.13)*smoothstep(-.4,.27,-normalize(vViewPosition).y);
        window += .021*step(seed, .24) + .013*step(.60,st.y);
        window *= 1.-fade*.64*smoothstep(.33,.404,st.y-.5);
        if (garage) window = vec3(.35,.318,.278)*(1.-.27*fade*step(.89,fract(uv.y*9.)));
        float mullion = (1.-smoothstep(.007,.013+aa.x,edge.x)) +
                        (1.-smoothstep(.004,.011+aa.y,edge.y+.034));
        if (!garage) window *= 1.-.58*fade*min(1.,mullion);
        float row = smoothstep(.472-aa.y,.494+aa.y,edge.y);
        paint *= 1.-fade*(row*.27 + .15*step(.95,fract(uv.y*(house ? 18. : 5.))));
        paint = mix(paint,house ? vec3(.64,.609,.56) : vec3(.08,.08,.076),frame);
        paint = mix(paint,window,aperture);
        paint *= 1.-.41*smoothstep(.04,.2,-uv.y);
        paint *= .75+.25*smoothstep(0.,.45,uv.y);
        // Cornice, lintel, and the thin under-eave shadow.
        float top = vFace.z-uv.y;
        paint *= 1.-.45*(1.-smoothstep(.01,.13,top));
        if (top < .065) paint = mix(paint,vec3(.34,.32,.287),.67);
      }
      diffuseColor.rgb = paint;
      `)
  }
  return m
}

function vertex(batch:District, p:T.Vector2, height:number, color:T.Color, u:number,v:number, count:number, kind:number) {
  batch.position.push(p.x,height,p.y)
  batch.color.push(color.r,color.g,color.b)
  batch.face.push(u,v,count,kind)
}

// Gently pitched hip roofs on four-sided houses. More elaborate footprints
// retain their original perimeter and use a triangulated planar roof.
function roof(batch:District, pts:T.Vector2[], y:number, color:T.Color, rise:number) {
  const start = batch.position.length/3
  const put = (p:T.Vector2, h:number)=>vertex(batch,p,h,color,p.x/2,p.y/2,0,5)
  if (rise > 0) {
    let [a,b,c,d] = pts
    if (a.distanceTo(b) > b.distanceTo(c)) [a,b,c,d] = [b,c,d,a]
    const ab = a.clone().lerp(b,.5), cd = c.clone().lerp(d,.5)
    const ridge = Math.min(.43,.45*a.distanceTo(b)/Math.max(1,ab.distanceTo(cd)))
    const points = [a,b,c,d,ab.clone().lerp(cd,ridge),cd.clone().lerp(ab,ridge)]
    for (const [i,j,k] of [[0,1,4],[1,2,5],[1,5,4],[2,3,5],[3,0,4],[3,4,5]]) {
      const n=batch.position.length/3
      for(const p of [i,j,k]) put(points[p],y+(p>3 ? rise : 0))
      batch.index.push(n,n+1,n+2)
    }
  } else {
    for (const pt of pts) put(pt,y)
    for(const [a,b,c] of T.ShapeUtils.triangulateShape(pts,[])) {
      batch.index.push(start+c,start+b,start+a)
    }
  }
}

export function createBuildings(features:number[][], heightAt:GroundHeight) {
  const group = new T.Group()
  group.name = 'OSM · Capitol Hill and downtown'
  const obstacles: BuildingBounds[] = []
  const tiles = new Map<number,District>()
  const material = facadeMaterial()
  let randomState = 0x5fd1205
  const random = () => ((randomState = (Math.imul(randomState,1664525)+1013904223)>>>0)/4294967296)
  const tint = (k:number) => palettes[k][Math.floor(random()*palettes[k].length)]
  const civicRoof = new T.Color(0x606665)
  const paleRoof = new T.Color(0xaaa59f)

  for(const feature of features) {
    const [decimeters,stories,kind] = feature
    const pts:T.Vector2[] = []
    let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity, high=-Infinity, low=Infinity
    for(let i=3; i<feature.length; i+=2) {
      const x=feature[i]/10, z=feature[i+1]/10, y=heightAt(x,z)
      pts.push(new T.Vector2(x,z))
      minX=Math.min(minX,x); maxX=Math.max(maxX,x)
      minZ=Math.min(minZ,z); maxZ=Math.max(maxZ,z)
      high=Math.max(high,y); low=Math.min(low,y)
    }
    if (pts.length<3) continue
    if (!T.ShapeUtils.isClockWise(pts)) pts.reverse()
    const cx=(minX+maxX)/2, cz=(minZ+maxZ)/2
    const tile = Math.floor(cx/768) + 32*Math.floor(cz/768)
    let batch = tiles.get(tile)
    if(!batch) {
      batch={position:[],face:[],color:[],index:[]}
      tiles.set(tile,batch)
    }
    const area = (maxX-minX)*(maxZ-minZ)
    const floors = stories || (decimeters ? Math.max(1,Math.round(decimeters/35)) :
      kind===1 ? 1 : kind===0 ? (random()>.55 ? 2 : 1) : area>1200 ? 4 : 2)
    const rise = kind===0 && pts.length===4 && area<650
      ? T.MathUtils.clamp(.175*Math.min(maxX-minX,maxZ-minZ),.9,2.4) : 0
    const h = decimeters/10 || floors * (kind===2 ? 4.38 : kind===0 ? 3.13 : 3.6) + .38 + rise
    const bottom = low-2.5
    const ground = (low+high)*.5
    const top = Math.max(ground+h, high+1.2+rise)
    const eaves = top-rise
    const floorHeight = Math.max(.5,(eaves-ground)/floors)
    const color = tint(kind)
    const cap = kind===0 || kind===1 ? tint(5) : kind===2 ? civicRoof : paleRoof
    for(let i=0; i<pts.length; i++) {
      const a=pts[i], b=pts[(i+1)%pts.length]
      const n=batch.position.length/3
      const bays = Math.max(1, Math.round(a.distanceTo(b)/(kind===1 ? 5.5 : kind===3 ? 2.3 : 3.25)))
      const y0=(bottom-ground)/floorHeight
      vertex(batch,a,bottom,color,0,y0,floors,kind)
      vertex(batch,b,bottom,color,bays,y0,floors,kind)
      vertex(batch,b,eaves,color,bays,floors,floors,kind)
      vertex(batch,a,eaves,color,0,floors,floors,kind)
      batch.index.push(n,n+1,n+2, n,n+2,n+3)
    }
    roof(batch,pts,eaves,cap,rise)
    obstacles.push({minX,maxX,minZ,maxZ,maxY:top})
  }

  for(const tile of tiles.values()) {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(tile.position,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(tile.color,3))
    geometry.setAttribute('faceData',new T.Float32BufferAttribute(tile.face,4))
    geometry.setIndex(tile.index)
    geometry.computeVertexNormals()
    geometry.computeBoundingSphere()
    const buildings = new T.Mesh(geometry,material)
    buildings.castShadow=true
    buildings.receiveShadow=true
    group.add(buildings)
  }
  return { group, obstacles }
}
