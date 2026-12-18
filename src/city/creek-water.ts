import * as T from 'three'
import type {GroundHeight} from './terrain'

// Neighbouring reaches share vertices. An overlapping series of flat boxes
// left dark lines across the stream at almost every metre.
export function creekWater(ground:GroundHeight){
  const positions:number[]=[],uv:number[]=[],indices:number[]=[]
  function reach(path:T.Vector3[],width:number){
    let arc=0
    for(let i=0;i<path.length;i++){
      const p=path[i],a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)]
      const dx=b.x-a.x,dz=b.z-a.z
      const v=positions.length/3
      arc+=p.distanceTo(a)
      const r=width*(.495+.036*Math.sin(arc*1.46))/Math.hypot(dx,dz)
      for(const s of [-1,1]){
        const x=p.x+s*r*dz,z=p.z-s*r*dx
        positions.push(x,ground(x,z)+.146,z)
        uv.push(s,arc)
      }
      if(i)indices.push(v-2,v,v-1,v-1,v,v+1)
    }
  }
  function mesh(){
    const shape=new T.BufferGeometry()
    shape.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    shape.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    shape.setIndex(indices)
    shape.computeVertexNormals()
    const water=new T.MeshStandardMaterial({roughness:.2,metalness:.12,color:0x316361,side:T.DoubleSide})
    const time={value:0}
    water.onBeforeCompile=shader=>{
      shader.uniforms.rippleTime=time
      const decl='varying vec2 channel;\n'
      shader.vertexShader=decl+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nchannel=uv;')
      shader.fragmentShader=decl+'uniform float rippleTime;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float x=channel.x,t=channel.y;
        float wave=sin(3.8*x+9.*t+1.83*rippleTime+.86*sin(7.*x-.9*rippleTime));
        float ripple=cos(8.1*x-16.*t-2.45*rippleTime+1.1*wave);
        float detail=1.-smoothstep(.09,.37,fwidth(t));
        float shallow=smoothstep(.42,1.,abs(x));
        float glint=pow(max(0.,.53*wave+.47*ripple),6.);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.154,.186,.103),shallow);
        diffuseColor.rgb*=1.+.19*sin(2.9*t+x)+detail*(.18*wave+.088*ripple);
        diffuseColor.rgb+=detail*vec3(.23,.29,.32)*glint;
      `).replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        normal=normalize(normal+.072*detail*vec3(wave,ripple,-wave));
      `)
    }
    const surface=new T.Mesh(shape,water)
    surface.name='City Creek water'
    surface.receiveShadow=true
    surface.onBeforeRender=()=>{time.value=performance.now()*.001}
    return surface
  }
  return {reach,mesh}
}
