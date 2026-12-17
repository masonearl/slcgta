import * as T from 'three'

export type Point=[number,number,number]
export const pi=Math.PI
export const stone=0xc9c6bc, pale=0xdedacf,lip=0xb9b7b1,reveal=0x726f66
export const warm=0xd1c6aa,lead=0x65625c,glass=0x696e69,gold=0xeeb739
export const finish={block:0,trim:1,pane:2,metal:3,copper:4,oak:5}
export const shifted=([x,y,z]:Point,dx:number,dy:number,dz:number):Point=>[x+dx,y+dy,z+dz]

// Local coordinates keep the procedural stone joints continuous across an
// entire elevation. The shell and nearby reliefs have independent indices.
export class Fabric {
  private positions:number[]=[]
  private colors:number[]=[]
  private surface:number[]=[]
  private ids:number[]=[]
  private tint=new T.Color()
  face(points:Point[],tint:number,kind=1) {
    const start=this.surface.length
    this.tint.setHex(tint)
    for(let i=0;i<points.length;i++){
      this.positions.push(...points[i])
      this.colors.push(this.tint.r,this.tint.g,this.tint.b)
      this.surface.push(kind)
      if(i>=2)this.ids.push(start,start+i-1,start+i)
    }
  }
  strip(a:Point[],b:Point[],color:number,kind=1) {
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length
      this.face([a[i],a[j],b[j],b[i]],color,kind)
    }
  }
  // Horizontal polygons with a half-angle start so square stages present
  // a flat face to the cardinal directions.
  ring(x:number,z:number,y:number,rx:number,rz:number,count=4):Point[] {
    const result:Point[]=[]
    const scale=1/Math.cos(pi/count)
    for(let i=0;i<count;i++){
      const a=(i+.5)*2*pi/count
      result.push([x+Math.sin(a)*rx*scale,y,z+Math.cos(a)*rz*scale])
    }
    return result
  }
  stage(x:number,z:number,lo:number,hi:number,w:number,d:number,color:number,kind=0,n=4,taper=1){
    const a=this.ring(x,z,lo,w/2,d/2,n),b=this.ring(x,z,hi,w*taper/2,d*taper/2,n)
    this.strip(a,b,color,kind)
    this.face(b,color,kind)
    this.face(a.reverse(),color,kind)
  }
  sphere(x:number,y:number,z:number,r:number,color:number,kind=1,n=10,h=r){
    let prev:Point[]=[]
    for(let i=0;i<=6;i++){
      const a=pi*(i/6-.5),radius=Math.max(.0005,r*Math.cos(a))*Math.cos(pi/n)
      const ring=this.ring(x,z,y+Math.sin(a)*h,radius,radius,n)
      if(i)this.strip(prev,ring,color,kind)
      prev=ring
    }
  }
  shaft(a:Point,b:Point,r:number,color:number,n=5,end=r,kind=1) {
    const tangent=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize()
    const u=new T.Vector3(0,1,0)
    if(Math.abs(tangent.y)>.92)u.set(0,0,1)
    u.cross(tangent).normalize()
    const v=tangent.clone().cross(u)
    const p:Point[]=[],q:Point[]=[]
    for(let i=0;i<n;i++){
      const d=u.clone().multiplyScalar(Math.cos(i*2*pi/n)).addScaledVector(v,Math.sin(i*2*pi/n))
      p.push(shifted(a,d.x*r,d.y*r,d.z*r))
      q.push(shifted(b,d.x*end,d.y*end,d.z*end))
    }
    this.strip(p,q,color,kind)
    this.face(q,color,kind)
    this.face(p.reverse(),color,kind)
  }
  mesh(mat:T.Material,cast:boolean) {
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    g.setAttribute('finish',new T.Float32BufferAttribute(this.surface,1))
    g.setIndex(this.ids)
    g.computeVertexNormals()
    const mesh=new T.Mesh(g,mat)
    mesh.castShadow=cast
    mesh.receiveShadow=true
    return mesh
  }
}

// A local horizontal coordinate always increases to the viewer's right.
// Depth projects outward normal to the wall. Negative extents form reveals.
export class Elevation {
  constructor(readonly shell:Fabric,readonly relief:Fabric,
    readonly x:number,readonly z:number,readonly nx:number,readonly nz:number){}
  at(u:number,y:number,d=0):Point {
    return [this.x+this.nz*u+this.nx*d,y,this.z-this.nx*u+this.nz*d]
  }
  flat(u:number,y:number,w:number,h:number,d:number,color:number,kind=1,buffer=this.shell){
    const l=u-w*.5,r=u+w*.5
    buffer.face([this.at(l,y,d),this.at(r,y,d),this.at(r,y+h,d),this.at(l,y+h,d)],color,kind)
  }
  block(u:number,y:number,w:number,h:number,d:number,color:number,back=0,kind=1,buffer=this.shell){
    const a=this.at(u,y,(d+back)/2)
    const depth=d-back
    buffer.stage(a[0],a[2],y,y+h,this.nx?depth:w,this.nx?w:depth,color,kind)
  }
  stroke(u:number,y:number,v:number,t:number,width:number,d:number,color:number,buffer=this.relief) {
    const scale=width*.5/Math.hypot(v-u,t-y)
    const x=(t-y)*scale,h=(u-v)*scale
    buffer.face([this.at(u+x,y+h,d),this.at(v+x,t+h,d),this.at(v-x,t-h,d),this.at(u-x,y-h,d)],color)
  }
  // A bevel between two elliptical rings, with independently set inner
  // and outer depths. A half ring is the archivolt of an arched window.
  oval(u:number,y:number,rx:number,ry:number,border:number,d:number,outer:number,
       color:number,half=false,kind=1,buffer=this.shell,steps=half?12:20) {
    const angle=(half?pi:pi*2)/steps
    const pt=(i:number,t:number,p:number)=>this.at(u+(rx+t)*Math.cos(i*angle),y+(ry+t)*Math.sin(i*angle),p)
    for(let i=0;i<steps;i++){
      if(rx===0&&ry===0){
        buffer.face([this.at(u,y,d),pt(i,border,outer),pt(i+1,border,outer)],color,kind)
      }else buffer.face([pt(i,0,d),pt(i,border,outer),pt(i+1,border,outer),pt(i+1,0,d)],color,kind)
    }
  }
  disk(u:number,y:number,rx:number,ry:number,d:number,color:number,half=false,kind=1,buffer=this.shell) {
    const n=half?12:20
    const face:Point[]=[]
    for(let i=0;i<(half?n+1:n);i++){
      const a=i*(half?pi:2*pi)/n
      face.push(this.at(u+Math.cos(a)*rx,y+Math.sin(a)*ry,d))
    }
    buffer.face(face,color,kind)
  }
}

export function granite(dusk:{value:number}){
  const size=128,pixels=new Uint8Array(size*size)
  let seed=1893
  for(let i=0;i<pixels.length;i++){
    seed=Math.imul(seed,1664525)+1013904223|0
    pixels[i]=seed>>>24
  }
  const grain=new T.DataTexture(pixels,size,size,T.RedFormat)
  grain.wrapS=grain.wrapT=T.RepeatWrapping
  grain.magFilter=T.LinearFilter
  grain.minFilter=T.LinearMipmapLinearFilter
  grain.generateMipmaps=true
  grain.needsUpdate=true
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  mat.onBeforeCompile=s=>{
    s.uniforms.grainStone={value:grain}
    s.uniforms.lantern=dusk
    const varying='varying vec3 atStone; varying vec3 wallNormal; varying float reliefKind;\n'
    s.vertexShader='attribute float finish;\n'+varying+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\natStone=position;wallNormal=normal;reliefKind=finish;')
    s.fragmentShader='uniform sampler2D grainStone; uniform float lantern;\n'+varying+s.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
      vec3 vertical=abs(normalize(wallNormal));
      vec2 uv=vertical.y>.75?atStone.xz:vec2(vertical.x>vertical.z?atStone.z:atStone.x,atStone.y);
      vec2 pixel=fwidth(uv);
      float speckle=texture2D(grainStone,uv*1.71).r-.5;
      float veining=texture2D(grainStone,uv*.043).r-.5;
      if(reliefKind<1.5){
        if(reliefKind<.5){
          vec2 course=uv*vec2(.897,1.972);
          course.x+=mod(floor(course.y),2.)*.5;
          float tint=fract(sin(dot(floor(course),vec2(73.14,44.125)))*4419.6);
          vec2 line=abs(fract(course+.5)-.5);
          vec2 joint=1.-smoothstep(vec2(.001),vec2(.016)+pixel*1.6,line);
          float mortar=max(joint.x,joint.y)*(1.-smoothstep(.03,.2,pixel.y));
          // Warm and cool blocks, with a highlight on the upper arris.
          float chamfer=(1.-smoothstep(.01,.038+pixel.y,fract(course.y)))*(1.-smoothstep(.045,.19,pixel.y));
          diffuseColor.rgb*=mix(vec3(.93,.94,.96),vec3(1.06,1.04,1.01),tint)*(.988-.31*mortar+.126*chamfer);
          // Occlusion below projecting cornices and down the returns at
          // either side of the nine nave buttresses. This remains visible
          // beyond the short shadow map used for street traffic.
          float y=atStone.y;
          float cap=y<3.04?3.04:(y<15.455?15.455:(y<27.88?27.88:100.));
          float cornice=1.-smoothstep(.0,.51,cap-y);
          vec2 a=abs(atStone.xz);
          float cavity=0.;
          if(a.x<18.62&&a.y>14.8&&a.y<14.95){
            float d=abs(fract(atStone.x/4.574875+.5)-.5)*4.574875;
            cavity=1.-smoothstep(.48,1.26,d);
          }else if(a.y>17.9&&a.y<18.06){
            cavity=smoothstep(2.2,2.99,abs(a.x-23.016));
          }else if(a.x>27.41&&a.x<28.09&&a.y<18.){
            float d=a.y>8.?abs(a.y-13.498):a.y-.36;
            cavity=smoothstep(2.03,3.14,d);
          }else if(a.x>23.3&&a.x<25.&&a.y>4.9&&a.y<8.99){
            cavity=.27+.65*smoothstep(.74,1.86,abs(a.y-6.966));
          }
          float footing=1.-smoothstep(-.41,1.76,y);
          diffuseColor.rgb*=(1.-.29*cornice)*(1.-.39*cavity)*(1.-.28*footing);
        }
        float fleck=texture2D(grainStone,uv*3.18).r;
        diffuseColor.rgb*=1.+.32*speckle+.106*veining-.205*(1.-smoothstep(.12,.285,fleck));
        float light=.44+.56*pow(.5+.5*cos(1.357*uv.x),3.);
        totalEmissiveRadiance+=lantern*diffuseColor.rgb*vec3(.37,.33,.27)*light;
      }else if(reliefKind<2.5){
        vec2 lead=abs(fract(vec2(uv.x+uv.y,uv.x-uv.y)*3.91)-.5);
        float bars=(1.-smoothstep(.014,.073+pixel.x,min(lead.x,lead.y)))*(1.-smoothstep(.034,.16,pixel.x));
        float lightBand=.84+.16*cos(floor(uv.y*1.514)*.752);
        diffuseColor.rgb*=(.81-.32*bars)*lightBand;
        totalEmissiveRadiance+=mix(vec3(.106,.105,.093),vec3(.98,.68,.334),lantern)*(1.-.43*bars)*lightBand;
      }else if(reliefKind<3.5){
        float light=pow(abs(dot(normalize(wallNormal),vec3(-.36,.6,.71))),4.);
        totalEmissiveRadiance+=vec3(.99,.59,.11)*(.14+.53*light+.51*lantern);
      }else if(reliefKind<4.5){
        diffuseColor.rgb*=.94+.12*speckle;
      }else{
        diffuseColor.rgb*=.89+.11*sin(uv.x*68.+speckle);
      }`)
  }
  return mat
}
