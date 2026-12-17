import {templeSpires} from './details'
import {fisherBrewing} from './fisher'
import {landmark,gap} from '../game/breakables'
import type {Obstacle} from '../game/collision'
import {exchangeBlock} from './blocks/exchange'
import {cityCentreBlock} from './blocks/city-centre'
import {gallivanBlock} from './blocks/gallivan'
import {edisonBlock} from './blocks/edison'
import {regentBlock} from './blocks/regent'
import {bennettBlock} from './blocks/bennett'
import {cityCreekEast} from './blocks/city-creek-east'
import {socialHallBlock} from './blocks/social-hall'
import {tulie} from './tulie'
import {churchOffice,OFFICE_HEIGHT} from './church-office'
import {astraTower,ASTRA_HEIGHT} from './astra'
import {libertyPark} from './liberty'
import {central} from '../regions'
import * as T from 'three'
import type { GroundHeight } from './terrain'
import {washingtonSquare} from './blocks/washington'
import {countyAccess,countyBuilding,isCountyPart} from './county'
import { mainLibrary } from './library'
import { deltaCenter } from './delta'

type District = {
  position:number[]
  face:number[]
  color:number[]
  index:number[]
  spans:{first:number,end:number,box:BuildingBounds,raised:boolean}[]
}
export type BuildingBounds = Obstacle & {maxY:number}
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
function facadeMaterial(dusk:{value:number}) {
  const m = new T.MeshLambertMaterial({vertexColors:true})
  m.onBeforeCompile = shader => {
    shader.uniforms.dusk=dusk
    shader.vertexShader = 'attribute vec4 faceData; varying vec4 vFace; varying vec3 buildingPoint;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFace=faceData; buildingPoint=position;')
    shader.fragmentShader = 'uniform float dusk; varying vec3 buildingPoint; varying vec4 vFace;\n' + shader.fragmentShader.replace(
      '#include <color_fragment>', /* glsl */`
      #include <color_fragment>
      float useType = floor(vFace.w+.01);
      float style = fract(vFace.w);
      vec2 uv = vFace.xy;
      vec2 id = floor(uv);
      vec2 aa = clamp(fwidth(uv)*.65,vec2(.003),vec2(.38));
      vec2 st = fract(uv);
      vec2 edge = abs(st-.5);
      float fade = 1. - smoothstep(.12,.37,aa.x+aa.y);
      float seed = fract(sin(dot(mod(id,vec2(100.)),vec2(17.155,72.137)))*4123.71);
      vec3 paint = diffuseColor.rgb;
      // Use the viewing ray for recessed glazing and reflections. No extra
      // passes per building, including at night.
      vec3 ray=normalize(buildingPoint-cameraPosition);
      vec3 wall=normalize(cross(dFdx(buildingPoint),dFdy(buildingPoint)));
      vec3 mirrored=reflect(ray,wall);
      float facing=max(.15,abs(dot(ray,wall)));
      float raking=pow(1.-facing,3.);
      float sheen=clamp(.27+mirrored.y*.74,.0,.8);
      vec2 inset=vec2(dot(ray,vec3(wall.z,0.,-wall.x)),ray.y)/facing;
      vec2 inside=st+clamp(inset,-2.,2.)*.047;
      vec2 fine=uv*vec2(9.,29.);
      fine.x+=mod(floor(fine.y),2.)*.5;
      vec2 mortar=1.-smoothstep(vec2(.0),vec2(.047,.092),abs(fract(fine)-.5));
      float brickFade=1.-smoothstep(.09,.46,aa.y*29.);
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
        if (house) size=vec2(.142+.126*style, .225+.042*style);
        if (!house&&!garage&&!tower&&!civic) {
          if (style<.2) size = vec2(.175,.335);
          else if(style<.4) size=vec2(.414,.231);
          else if(style<.62) size=vec2(.26,.32);
          else size=vec2(.354,.292);
          if (uv.y<1. && style>.42)size=vec2(.436,.374);
        }
        if (tower) {
          size.x=style<.24?.286:style<.43?.381:.463;
          size.y=style>.65?.46:.36;
        }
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
                        (1.-smoothstep(.004,.011+aa.y,abs(st.y-.537)));
        if (!garage) window *= 1.-.58*fade*min(1.,mullion);
        if (tower) {
          float elevation=uv.y/vFace.z;
          window *= .55+elevation*.64;
          window += vec3(.038,.085,.105)*smoothstep(.27,.8,elevation);
          window += .1*(smoothstep(.3,.34,st.y)-smoothstep(.4,.44,st.y))*fade;
        }
        float glass=aperture*min(1.,1.-.94*min(1.,mullion)*fade);
        if(!garage) {
          // Lintels, side reveals and recessed blinds behind the outer pane.
          vec2 lining=smoothstep(size-.016-aa,size+aa,abs(inside-.5));
          float reveal=max(lining.x,lining.y);
          float shades=smoothstep(.68-seed*.37,.71-seed*.37,inside.y)*step(.45,seed);
          float blind=shades*(.87+.13*step(.47,fract(inside.y*31.)));
          window=mix(window*.71,vec3(.45,.416,.367),blind*fade*.41);
          window*=1.-fade*reveal*.7;
          vec3 reflection=mix(vec3(.02,.032,.046),vec3(.32,.515,.71),sheen);
          float glow=pow(max(0.,dot(mirrored,vec3(-.539,.69,.482))),23.);
          totalEmissiveRadiance+=glass*(reflection*(.17+.38*raking)+glow*vec3(.45,.32,.24))*(1.-.88*dusk);
          float lit=step(tower?.63:.56,seed)*dusk*glass;
          vec3 warm=mix(vec3(.82,.44,.167),vec3(.87,.737,.482),fract(seed*68.));
          totalEmissiveRadiance+=warm*lit*(.4+.6*inside.y)*(1.-reveal*.89*fade)*(1.-.7*blind);
        }
        if(house||useType>3.5){
          float joint=.06*min(1.,mortar.x+mortar.y);
          paint*=1.-joint*brickFade;
          paint*=1.-.093*brickFade*step(.93,fract(sin(dot(floor(fine),vec2(22.,5.8)))*345.));
        }
        float row = smoothstep(.472-aa.y,.494+aa.y,edge.y);
        paint *= 1.-fade*(row*.27 + .15*step(.95,fract(uv.y*(house ? 18. : 5.))));
        // Shadow under the sill and weather streaks below the jambs.
        float below=size.y+st.y-.5;
        float recess=1.-smoothstep(.0,.052+aa.y,abs(below+.04));
        paint*=1.-fade*(1.-smoothstep(size.x,size.x+.046,edge.x))*.39*recess;
        if(!house&&!garage&&!tower) {
          float seam=1.-smoothstep(.48,.5,abs(fract(uv.x*2.)-.5));
          paint*=.91+.09*seam;
          paint*=1.-.28*step(.965,fract(uv.y*5.))*fade;
        }
        if (house&&style>.5) {
          float course=fract(uv.y*12.);
          paint*=1.-fade*(.17*step(.92,course)+.032*course);
          if(style>.68 && edge.x>size.x && edge.x<size.x+.092 && edge.y<size.y+.04)
             paint*=vec3(.24,.30,.32);
        }
        if(useType>3.5){
          float bottomFloor=1.-smoothstep(.94,1.,uv.y);
          paint*=mix(vec3(1.),style>.5?vec3(.3,.33,.35):vec3(.74,.69,.63),bottomFloor);
          paint*=1.-.32*fade*step(.93,fract(uv.y))*step(.3,style);
          if(style>.65)paint*=1.-.21*fade*step(.46,edge.x);
          if(style<.2)paint*=vec3(.85,.69,.57);
        }
        if(tower && style>.52)paint*=vec3(.43,.55,.66);
        paint = mix(paint,house ? vec3(.64,.609,.56) : vec3(.08,.08,.076),frame);
        paint = mix(paint,window,aperture);
        if (id.x==1. && uv.y<.71 && uv.y>-.08 && house && edge.x<.181) {
          paint = edge.x>.155 ? vec3(.65,.585,.507) : vec3(.086,.058,.038);
          if (edge.x<.109 && st.y>.35 && st.y<.62) paint = window;
        }
        paint *= 1.-.41*smoothstep(.04,.2,-uv.y);
        paint *= .75+.25*smoothstep(0.,.45,uv.y);
        // Cornice, lintel, and the thin under-eave shadow.
        float top = vFace.z-uv.y;
        paint *= 1.-.45*(1.-smoothstep(.01,.13,top));
        if (top < .065) paint = mix(paint,vec3(.32,.30,.274),.86);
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

// Split nonrectangular cottages along the long axis. Clipping each already
// triangulated roof preserves concave courtyards and projecting bay windows.
function gable(batch:District,pts:T.Vector2[],eaves:number,rise:number,wall:T.Color,cap:T.Color,
               cx:number,cz:number,dx:number,dz:number) {
  const signed = dx>dz ? (p:T.Vector2)=>(p.y-cz)*2/dz : (p:T.Vector2)=>(p.x-cx)*2/dx
  const high = (p:T.Vector2)=>eaves+rise*(1-Math.abs(signed(p)))
  const intersection = (a:T.Vector2,b:T.Vector2)=>a.clone().lerp(b,signed(a)/(signed(a)-signed(b)))
  for(const [a,b,c] of T.ShapeUtils.triangulateShape(pts,[])) {
    const ring = [pts[c],pts[b],pts[a]]
    for(const sign of [-1,1]) {
      const start=batch.position.length/3
      for(let i=0;i<3;i++) {
        const p=ring[i],q=ring[(i+1)%3]
        if(sign*signed(p)>=0) vertex(batch,p,high(p),cap,p.x,p.y,0,5)
        if(signed(p)*signed(q)<0) {
          const cut=intersection(p,q)
          vertex(batch,cut,eaves+rise,cap,cut.x,cut.y,0,5)
        }
      }
      const count=batch.position.length/3-start
      for(let i=2;i<count;i++) batch.index.push(start,start+i-1,start+i)
    }
  }
  for(let i=0;i<pts.length;i++) {
    const p=pts[i],q=pts[(i+1)%pts.length]
    const cut=signed(p)*signed(q)<0
    if (!cut && Math.max(high(p),high(q))<eaves+.005) continue
    const n=batch.position.length/3
    vertex(batch,p,eaves,wall,0,0,0,5)
    vertex(batch,q,eaves,wall,1,0,0,5)
    vertex(batch,q,high(q),wall,1,1,0,5)
    if(cut) vertex(batch,intersection(p,q),eaves+rise,wall,.5,1,0,5)
    vertex(batch,p,high(p),wall,0,1,0,5)
    batch.index.push(n,n+1,n+2,n,n+2,n+3)
    if(cut) batch.index.push(n,n+3,n+4)
  }
}

export function createBuildings(features:number[][], heightAt:GroundHeight,
  wallColors:Record<number,string>={}, partBases:Record<number,number>={}) {
  const group = new T.Group()
  group.name = 'OSM · Capitol Hill and downtown'
  const obstacles: BuildingBounds[] = []
  const tiles = new Map<number,District>()
  const dusk={value:0}
  const material = facadeMaterial(dusk)
  let randomState = 0x5fd1205
  const random = () => ((randomState = (Math.imul(randomState,1664525)+1013904223)>>>0)/4294967296)
  const tint = (k:number) => palettes[k][Math.floor(random()*palettes[k].length)]
  const civicRoof = new T.Color(0x606665)
  const paleRoof = new T.Color(0x9b9894)

  const county=central?countyAccess(heightAt):undefined
  const exchange=central?exchangeBlock(heightAt):undefined
  const centre=central?cityCentreBlock(heightAt):undefined
  const gallivan=central?gallivanBlock(heightAt):undefined
  const edison=central?edisonBlock(heightAt):undefined
  const regent=central?regentBlock(heightAt):undefined
  const bennett=central?bennettBlock(heightAt):undefined
  const east=central?cityCreekEast(heightAt):undefined
  const block=central?socialHallBlock(heightAt):undefined
  let temple:BuildingBounds|undefined
  const officeParts:BuildingBounds[]=[]
  let office:Obstacle['target']
  const astra=central?astraTower(heightAt):undefined
  if(astra&&county)group.add(landmark(obstacles,()=>fisherBrewing(heightAt,obstacles,dusk)),landmark(obstacles,()=>tulie(heightAt,obstacles)),astra,libertyPark(heightAt,obstacles),
    landmark(obstacles,()=>mainLibrary(heightAt,obstacles,dusk)),landmark(obstacles,()=>countyBuilding(heightAt,obstacles,dusk,county)),
    washingtonSquare(heightAt,obstacles,dusk))
  for(const [offset,feature] of features.entries()) {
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
    if(central&&Math.abs(minX+340)<.2&&Math.abs(maxX+284)<.2&&Math.abs(minZ-759.1)<.2&&Math.abs(maxZ-795.5)<.2){
      const object=templeSpires(heightAt,dusk)
      group.add(object)
      temple={minX,maxX,minZ,maxZ,maxY:heightAt(-312,777)+68.2,footprint:pts,target:{kind:'building',object}}
      obstacles.push(temple)
      continue
    }
    // Replace both Fisher volumes without depending on feature ordering.
    if(central&&((Math.abs(minX+1046.8)<.2&&Math.abs(maxX+1022.2)<.2&&Math.abs(minZ-2788.2)<.2&&Math.abs(maxZ-2809.9)<.2)||
      (Math.abs(minX+1018.2)<.2&&Math.abs(maxX+988.6)<.2&&Math.abs(minZ-2797.9)<.2&&Math.abs(maxZ-2809.8)<.2)))continue
    if(Math.abs(cx-1334)<1 && Math.abs(cz-3202.15)<1)continue
    // One shared target for the four surveyed Office Building volumes.
    if(central&&minX>=-169.2&&maxX<=-24.7&&minZ>=685.5&&maxZ<=751.2&&
        (decimeters===190||decimeters===1280||decimeters===1100)){
      if(!office){
        const object=churchOffice(heightAt)
        group.add(object)
        office={kind:'building',object,members:officeParts}
      }
      const maxY=office.object!.position.y+(decimeters===1280?OFFICE_HEIGHT:decimeters*.1)
      const part={minX,maxX,minZ,maxZ,maxY,footprint:pts,target:office}
      officeParts.push(part)
      obstacles.push(part)
      continue
    }
    if(astra&&minX>=-72.6 && maxX<=-22.5 && minZ>=1305.3 && maxZ<=1360.7 && decimeters>=280){
      if(decimeters===280)obstacles.push({minX,maxX,minZ,maxZ,maxY:astra.position.y+ASTRA_HEIGHT,footprint:pts,target:{kind:'building',object:astra}})
      continue
    }
    if(Math.abs(cx-1870.15)<.18&&Math.abs(cz-2557.95)<.2)continue
    if(county&&isCountyPart(minX,minZ,maxX,maxZ))continue
    if(minX>270 && maxX<381 && minZ>1890 && maxZ<2034)continue
    if(Math.abs(cx-4175)<2 && Math.abs(cz-1707)<2 && maxX-minX>118)continue
    if(Math.abs(cx-3328)<2 && Math.abs(cz-1379)<2 && maxZ-minZ>65)continue
    // Recognize the surveyed arena by envelope, independent of feature order.
    if (Math.abs(cx+1083.65)<4 && Math.abs(cz-1013.2)<4 &&
        Math.abs(maxX-minX-170.3)<5 && Math.abs(maxZ-minZ-169)<5) {
      group.add(landmark(obstacles,()=>deltaCenter(heightAt,pts,obstacles,features,dusk)))
      continue
    }
    const tile = Math.floor(cx/768) + 32*Math.floor(cz/768)
    let batch = tiles.get(tile)
    if(!batch) {
      batch={position:[],face:[],color:[],index:[],spans:[]}
      tiles.set(tile,batch)
    }
    const first=batch.position.length/3
    const area = (maxX-minX)*(maxZ-minZ)
    const floors = stories || (decimeters ? Math.max(1,Math.round(decimeters/35)) :
      kind===1 ? 1 : kind===0 ? (random()>.55 ? 2 : 1) : area>1200 ? 4 : 2)
    const rise = kind===0 && floors<=3 && (pts.length===4 || cx*cx+cz*cz<1150*1150) && area<650
      ? T.MathUtils.clamp(.175*Math.min(maxX-minX,maxZ-minZ),.9,2.4) : 0
    const h = decimeters/10 || floors * (kind===2 ? 4.38 : kind===0 ? 3.13 : 3.6) + .38 + rise
    const ground = (low+high)*.5
    const bottom = partBases[offset] ? ground+partBases[offset]-.45 : low-2.5
    const top = Math.max(ground+h, high+1.2+rise)
    const arts=regent?.model(pts,minX,minZ,maxX,maxZ)
      ||edison?.model(pts,minX,minZ,maxX,maxZ)
      ||exchange?.model(pts,minX,minZ,maxX,maxZ)
      ||centre?.model(pts,minX,minZ,maxX,maxZ)
      ||gallivan?.model(pts,minX,minZ,maxX,maxZ)
    if(arts){
      const {maxY,target,rings}=arts
      if(!arts.raised){
        roof(batch,arts.roofPts,arts.roofY,paleRoof,0)
        const box={minX,maxX,minZ,maxZ,maxY,footprint:pts,target}
        batch.spans.push({first,end:batch.position.length/3,box,raised:false})
        if(rings.length===1&&rings[0]===pts&&!target.members)obstacles.push(box)
        else{
          const members=rings.map(footprint=>{
            const xs=footprint.map(p=>p.x),zs=footprint.map(p=>p.y)
            return {minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs),maxY,footprint,target}
          })
          ;(target.members??=[]).push(...members)
          obstacles.push(...members)
        }
      }
      continue
    }
    const surveyed=block?.model(pts,minX,minZ,maxX,maxZ,ground,top)||east?.model(pts,minX,minZ,maxX,maxZ)
      ||bennett?.model(pts,minX,minZ,maxX,maxZ,ground,top)
    if(surveyed){
      roof(batch,'roofPts' in surveyed ? surveyed.roofPts as T.Vector2[] : pts,surveyed.roofY,paleRoof,0)
      const box:BuildingBounds={minX,maxX,minZ,maxZ,maxY:surveyed.maxY,footprint:pts,target:{kind:'building'}}
      obstacles.push(box)
      batch.spans.push({first,end:batch.position.length/3,box,raised:false})
      continue
    }
    const eaves = top-rise
    const floorHeight = Math.max(.5,(eaves-ground)/floors)
    const color = wallColors[offset] ? new T.Color(wallColors[offset]) : tint(kind)
    const facade=kind+.08+((offset*157)%9)*.09
    const cap = kind===0 || kind===1 ? tint(5) : kind===2 ? civicRoof : paleRoof
    for(let i=0; i<pts.length; i++) {
      const a=pts[i], b=pts[(i+1)%pts.length]
      const n=batch.position.length/3
      const bays = Math.max(1, Math.round(a.distanceTo(b)/(kind===1 ? 5.5 : kind===3 ? 2.3 : 3.25)))
      const y0=(bottom-ground)/floorHeight
      vertex(batch,a,bottom,color,0,y0,floors,facade)
      vertex(batch,b,bottom,color,bays,y0,floors,facade)
      vertex(batch,b,eaves,color,bays,floors,floors,facade)
      vertex(batch,a,eaves,color,0,floors,floors,facade)
      batch.index.push(n,n+1,n+2, n,n+2,n+3)
    }
    if (rise>0 && pts.length!==4) gable(batch,pts,eaves,rise,color,cap,cx,cz,maxX-minX,maxZ-minZ)
    else roof(batch,pts,eaves,cap,rise)
    // The collision grid now resolves concave polygons exactly, including
    // Richards Street. Keep a single wall/roof span for each outline.
    const box={minX,maxX,minZ,maxZ,maxY:top,footprint:pts,
      residential:kind===0&&floors<=3&&area<650&&!partBases[offset]&&top-ground<=12}
    batch.spans.push({first,end:batch.position.length/3,box,raised:!!partBases[offset]})
    if(!partBases[offset])obstacles.push(box)
  }

  if(exchange)group.add(exchange.build(dusk,obstacles))
  if(centre)group.add(centre.build(dusk,obstacles))
  if(gallivan)group.add(gallivan.build(dusk,obstacles))
  if(edison)group.add(edison.build(dusk,obstacles))
  if(regent)group.add(regent.build(dusk))
  for(const layer of [block,east,bennett])if(layer){
    const model=layer.build(dusk)
    group.add(model)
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
    for(const span of tile.spans){
      const {first,end,raised,box}=span
      const parent=raised?tile.spans.find(other=>!other.raised&&
        gap(other.box,(box.minX+box.maxX)/2,(box.minZ+box.maxZ)/2)<.25)?.box:box
      if(!parent)continue
      const target=parent.target??={kind:'building'}
      ;(target.pieces??=[]).push({mesh:buildings,first,end})
    }
    buildings.castShadow=true
    buildings.receiveShadow=true
    group.add(buildings)
  }
  return { group, obstacles, dusk, temple, countySteps:county?.walkHeight, exchangeSteps:exchange?.walkHeight }
}
