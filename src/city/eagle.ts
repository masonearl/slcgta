import * as T from 'three'
import type { GroundHeight } from './terrain'
import type { BuildingBounds } from './buildings'

// State Street, just north of South Temple. © OpenStreetMap contributors,
// https://www.openstreetmap.org/node/376253778 (ODbL, read 2026-12-16).
// 40.7695991 N, 111.8882673 W, projected in the same frame as slc.json.
// Supports follow the game road curbs, leaving a 23.83 m clear span. The
// roughly 6.1 m spread of the wings follows the modern sculpture. Vertical
// clearance, post spacing and arch curvature are visual estimates for the
// game. No photographs are bundled. Historical and visual references
// https://utahhistoricalmarkers.org/c/slc/the-eagle-gate-monument/
// https://en.wikipedia.org/wiki/Eagle_Gate
const centerX=-4.23,centerZ=869.88
type P=[number,number,number]

export function createEagleGate(ground:GroundHeight,obstacles:BuildingBounds[]) {
  const base=ground(centerX,centerZ)
  const group=new T.Group()
  group.position.set(centerX,base,centerZ)
  group.name='Eagle Gate Monument'
  // A single draw call. Faceted folds keep the highlight along the steel
  // edges readable from both directions on State Street.
  const positions:number[]=[],colors:number[]=[]
  const bronze=0x393838,edge=0x665f51,soffit=0x262729,patina=0x394143
  const stone=0x85827b,bright=0x887356,shadow=0x22252a
  const rgb=new T.Color()
  function tri(a:P,b:P,c:P,tint:number) {
    positions.push(...a,...b,...c)
    rgb.setHex(tint)
    for(let i=0;i<3;i++)colors.push(rgb.r,rgb.g,rgb.b)
  }
  function strip(prev:P[],now:P[],tones:number[]) {
    for(let i=0;i<prev.length;i++) {
      const j=(i+1)%prev.length,tint=tones[i%tones.length]
      tri(prev[i],prev[j],now[j],tint)
      tri(prev[i],now[j],now[i],tint)
    }
  }
  function cap(ring:P[],tint:number) {
    for(let j=2;j<ring.length;j++)tri(ring[0],ring[j-1],ring[j],tint)
  }
  // Lathed bases, crown mouldings and the tiered beehive.
  function turn(x:number,z:number,profile:number[][],n=24) {
    let last:P[]=[]
    for(const [y,r,tint] of profile) {
      const ring:P[]=[]
      for(let i=0;i<n;i++) {
        const a=2*Math.PI*(i+.5)/n
        ring.push([x+r*Math.cos(a),y,z+r*Math.sin(a)])
      }
      if(last.length)strip(last,ring,[tint])
      else cap(ring,tint)
      last=ring
    }
    cap(last,profile.at(-1)![2])
  }
  // Each arm uses the same chamfered section, bent toward the centre.
  for(const x of [-13.38,11.97])for(const z of [-4.32,4.32]) {
    const px=centerX+x,pz=centerZ+z,foot=ground(px,pz)-base
    const length=Math.hypot(x,z),u=x/length,v=z/length
    const vertex=(d:number,y:number,w:number):P=>[u*d-v*w,y,v*d+u*w]
    const ring=(d:number,y:number,r:number,s:number,tilt:number)=>{
      const cut=.056
      return [[-r+cut,s],[r-cut,s],[r,s-cut],[r,-s+cut],
        [r-cut,-s],[-r+cut,-s],[-r,-s+cut],[-r,s-cut]]
        .map(([w,t])=>vertex(d+t*tilt,y+t,w))
    }
    const bands=[patina,edge,bronze,edge,soffit,edge,bronze,edge]
    turn(x,z,[[foot-.47,.76,stone],[foot+.32,.76,stone],
      [foot+.37,.71,stone],[foot+.405,.66,shadow],[foot+.43,.63,edge],
      [foot+.53,.59,patina],[foot+.62,.47,bronze]])
    let last=ring(length,6.28,.31,.56,1)
    const lower:P[]=[]
    for(const p of last) {
      const d=p[0]*u+p[2]*v,w=-p[0]*v+p[2]*u
      lower.push(vertex(length+.49*(d-length),foot+.49,w*.79))
    }
    strip(lower,last,bands)
    for(let i=1;i<=36;i++) {
      const t=i/36
      const curve=6.28-.44*t+3.55*t*t*t
      const next=ring(length-(length-.39)*t,curve,.31-.095*t,
        .56-.14*t,Math.max(0,1-6*t))
      strip(last,next,i%9===0?[patina,edge,0x363538,edge,soffit,edge,0x363538,edge]:bands)
      last=next
    }
    // The overhead monument does not block the route through the gate.
    obstacles.push({minX:px-.72,maxX:px+.72,minZ:pz-.72,maxZ:pz+.72,maxY:base+6.84})
  }

  // Square keystone with an inset five-point star on each face.
  turn(0,0,[[8.35,.67,bronze],[8.47,.82,patina],[9.84,1,bronze],
    [9.9,1.07,edge],[10,1.07,bronze],[10.04,.95,edge],[10.14,.95,bronze],
    [10.19,1.02,edge],[10.24,1.02,patina],[10.27,.91,bronze]],4)
  for(let side=0;side<4;side++) {
    const angle=side*Math.PI/2,u=Math.cos(angle),v=Math.sin(angle)
    const face=(w:number,h:number,f:number):P=>[w*u+v*f,9.2+h,-w*v+u*f]
    const star:P[]=[]
    for(let i=0;i<10;i++) {
      const a=i*Math.PI/5,r=i%2?.18:.425
      const h=r*Math.cos(a)
      star.push(face(r*Math.sin(a),h,.67+h*.093))
    }
    for(let i=0;i<10;i++)tri(star[i],star[(i+1)%10],face(0,0,.866),i%2?bright:edge)
  }
  turn(0,0,[[10.26,.61,shadow],[10.34,.61,edge],[10.41,.54,bronze]])
  for(let i=0;i<8;i++) {
    const y=10.39+i*.098,r=.526-.0048*i*i
    turn(0,0,[[y,r-.035,bronze],[y+.035,r,edge],[y+.07,r,bronze],[y+.113,r-.052,patina]])
  }

  // Original bronze eagle. Long axis runs north-south, head to the south.
  // Build the body and individual flight feathers as oriented tapered forms.
  const a=new T.Vector3(),b=new T.Vector3(),axis=new T.Vector3()
  const side=new T.Vector3(),up=new T.Vector3(),worldUp=new T.Vector3(0,1,0)
  function sculpt(from:P,to:P,width:number,height:number,tint:number,taper=0) {
    a.set(...from);b.set(...to)
    axis.subVectors(b,a).normalize()
    side.crossVectors(worldUp,axis).normalize()
    up.crossVectors(axis,side)
    let prev:P[]=[]
    for(let j=0;j<=6;j++) {
      const angle=j*Math.PI/6,t=.5-.5*Math.cos(angle)
      const r=Math.max(.001,Math.sin(angle))*(1+taper*(.5-t))
      const ring:P[]=[]
      for(let i=0;i<10;i++) {
        const d=i*Math.PI/5,s=r*Math.cos(d)*width,h=r*Math.sin(d)*height
        ring.push([a.x+(b.x-a.x)*t+s*side.x+h*up.x,a.y+(b.y-a.y)*t+h*up.y,
          a.z+(b.z-a.z)*t+s*side.z+h*up.z])
      }
      if(j)strip(prev,ring,[tint])
      prev=ring
    }
  }
  sculpt([0,11.39,-.98],[0,11.94,.91],.36,.355,bronze,-.3)
  sculpt([0,11.83,.37],[0,12.05,1.21],.215,.236,edge,.25)
  sculpt([0,12.04,.91],[0,11.96,1.47],.128,.133,bright,.93)
  sculpt([0,12.02,1.34],[0,11.81,1.465],.067,.075,edge,.76)
  for(let i=-4;i<=4;i++)
    sculpt([i*.023,11.52,-.49],[i*.092,11.18,-1.57+.012*i*i],.095,.048,i%2?bronze:patina)
  for(const sign of [-1,1]) {
    sculpt([.165*sign,11.48,.02],[.174*sign,11.08,.155],.093,.086,edge)
    sculpt([.128*sign,12.084,1.025],[.191*sign,12.085,1.026],.036,.037,shadow)
    sculpt([.045*sign,11.74,.27],[1.63*sign,12.39,.345],.407,.154,patina)
    sculpt([1.06*sign,12.24,.41],[2.67*sign,12.23,.06],.248,.108,bronze)
    for(let i=0;i<18;i++) {
      const t=i/17,x=.28+1.92*t
      const h=11.935+.49*Math.sin(2.01*t)
      const reach=.2+.72*t*t
      const shade=[bronze,patina,0x444445][i%3]
      sculpt([sign*x,h,.31-t*.16],
        [sign*(x+reach),h-.26-.12*t,-.58+.45*t*t+.18*t**7],.14,.056,shade,.36)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  const mesh=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
  mesh.castShadow=true
  mesh.receiveShadow=true
  group.add(mesh)
  return group
}
