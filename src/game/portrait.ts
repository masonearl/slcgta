import {addLocks,comb} from './hair'
import * as T from 'three'

// Measurements in mm from the eye line to the lip seam, then freckle
// density and beard strength. The player and the base commuter share a rig.
const features: Record<string, [number,number,number]> = {
  Rowan:[63,.78,0], Miles:[74,.08,.34], June:[64,.16,0], Reed:[71,.46,.94],
  Avery:[65,.38,0], Nico:[71,.28,.75], Piper:[64,.32,0], Driver:[73,.17,.72]
}

function eyes(mat:T.MeshStandardMaterial) {
  mat.roughness=.27
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      // The two eyes occupy opposite corners of the MakeHuman UV atlas.
      vec2 uv=vMapUv-(vMapUv.x>vMapUv.y ? vec2(.705,.296) : vec2(.293,.701));
      float r=length(uv);
      float iris=1.-smoothstep(.116,.131,r);
      float lid=mix(.32,.75,smoothstep(-.072,.059,uv.y));
      vec3 tint=diffuseColor.rgb;
      tint=mix(vec3(dot(tint,vec3(.25,.6,.15))),tint,.68);
      tint*=mix(vec3(.57,.54,.51),vec3(.91),iris)*lid;
      tint*=1.-.55*(1.-smoothstep(.002,.018,abs(r-.111)));
      tint=mix(vec3(.004,.003,.003),tint,smoothstep(.047,.060,r));
      float light=1.-smoothstep(.009,.023,distance(uv,vec2(-.031,-.041)));
      light+=.18*(1.-smoothstep(.004,.015,distance(uv,vec2(.042,.06))));
      diffuseColor.rgb=tint+vec3(.74,.83,.93)*light;
    `)
  }
}

// Deform the skin in bind space before the rig animates it. Restrict the
// displacement to the front of the face, leaving the eye sockets in place.
const pose=/* glsl */`
  vec3 p=(headFromBind*vec4(position,1.)).xyz;
  p.y-=profile.x;
  vFace=p;
  vec3 offset=vec3(0.);
  float x=abs(p.x);
  float arch=motion.y*2.6+sign(p.x)*motion.x*1.12;
  #ifdef BROW
    float lift=1.-smoothstep(12.,41.,x);
    offset.y=(profile.w>0.?1.:3.6)*lift-.68+arch;
    offset.z=.65*lift;
  #else
    vec2 above=vec2((x-30.)/25.,(p.y-16.)/10.);
    offset.y=arch*exp(-dot(above,above))*smoothstep(53.,80.,p.z);
    if (p.y<0. && p.y> -123. && p.z>40.) {
      float smile=(.46+response.x*.95+.24*sign(p.x)*motion.x)*(1.-response.y)-.26*response.y;
      vec2 d=vec2(x-25.,p.y+profile.y);
      float corner=exp(-dot(d*d,vec2(.0046,.0032)));
      float cheek=exp(-dot((d-vec2(10.,32.))*(d-vec2(10.,32.)),vec2(.0025,.002)));
      offset=vec3(sign(p.x)*2.45,4.05+.38*sign(p.x),-1.6)*corner;
      offset+=vec3(0.,2.26,1.73)*cheek;
      offset*=smile*smoothstep(40.,78.,p.z);
      // Round the lips with the jaw opening. Keep the corners anchored.
      float speak=motion.w*exp(-.0016*x*x-.005*d.y*d.y)*smoothstep(70.,88.,p.z);
      offset+=speak*vec3(-.12*p.x,.08*d.y,2.65);
    }
  #endif
  transformed+=bindFromHead*offset;
`

const complexion=/* glsl */`
  vec3 p=vFace;
  float x=abs(p.x);
  float front=smoothstep(38.,82.,p.z)*smoothstep(-130.,-96.,p.y);
  float mouth=p.y+profile.y;
  float lips=front*(1.-smoothstep(.63,1.13,length(vec2(x/27.,mouth/11.))));
  float cheek=spot(vec2(x-38.,p.y+26.)/vec2(26.,19.));
  float nose=spot(vec2(x,p.y+35.)/vec2(14.,18.));
  float tZone=spot(vec2(x,p.y-16.)/vec2(27.,31.));
  float resolution=1.-smoothstep(.68,2.4,length(fwidth(p)));
  float grain=skinHash(floor(p*1.42))-.5;
  vec3 skin=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.23,.64,.13))),.078);
  // Warmer, more translucent skin on the ears, cheekbones and nose.
  float flush=front*(.82*cheek+.56*nose)+smoothstep(66.,81.,x)*spot(vec2(p.z,p.y+24.)/vec2(31.,39.));
  skin*=1.+flush*vec3(.079,-.126,-.086)+lips*vec3(.045,-.042,-.01);
  skin*=1.+resolution*grain*.09;
  // A slight fold at the outside of the eye rises with the cheek.
  float crease=p.y+7.5-.012*(x-34.)*(x-34.);
  float fold=spot(vec2((x-46.)/10.,crease/1.2));
  skin*=1.-.17*fold*front*resolution*response.x;
  // Preserve shadow detail in the eye sockets under the overhead sun.
  float socket=spot(vec2(x-30.,p.y)/vec2(22.,16.));
  skin+=front*socket*vec3(.013,.008,.005);
  // Scatter small, uneven marks in the skin's rest frame, filtered at distance.
  vec2 cell=p.xy*.245;
  float f=skinHash(vec3(floor(cell),13.));
  vec2 drift=vec2(fract(f*13.),fract(f*37.))*.65+.175;
  float mark=1.-smoothstep(.047,.24,length(fract(cell)-drift));
  skin*=1.-mark*step(1.-profile.z*.5,f)*front*(cheek+.64*nose)*resolution*.5;
  if(profile.w>0.){
    float jaw=smoothstep(-143.,-102.,p.y)*(1.-smoothstep(-10.,8.,mouth-.87*max(0.,x-20.)));
    float upper=spot(vec2(x-11.,mouth-11.+.23*max(0.,x-11.))/vec2(16.,7.));
    float beard=smoothstep(-8.,48.,p.z)*(1.-lips)*max(jaw,upper*1.12);
    skin*=1.-profile.w*beard*(.53+.59*resolution*grain);
  }
  if(cropped) {
    float line=4.+47.*smoothstep(24.,102.,p.z)-21.*smoothstep(43.,95.,-p.z);
    float fade=smoothstep(-12.,16.,p.y-line+grain*3.);
    float fleck=skinHash(floor(p*.58));
    skin=mix(skin,vec3(.014,.009,.008)*(1.+resolution*(fleck-.5)),fade);
  }
  diffuseColor.rgb=skin;
`

function skin(mat:T.MeshStandardMaterial, matrix:T.Matrix4, profile:T.Vector4, response:T.Vector3, motion:T.Vector4, cropped:boolean) {
  const brow=mat.name==='Eyebrows'
  if(brow){
    mat.transparent=true
    mat.depthWrite=false
    mat.alphaTest=.035
    mat.opacity=.65
  }
  mat.roughness=brow?.86:.656
  mat.customProgramCacheKey=()=>brow?'portrait-brow':'portrait-skin'
  mat.onBeforeCompile=shader=>{
    shader.uniforms.headFromBind={value:matrix}
    shader.uniforms.bindFromHead={value:new T.Matrix3().setFromMatrix4(matrix).invert()}
    shader.uniforms.cropped={value:cropped}
    shader.uniforms.profile={value:profile}
    shader.uniforms.response={value:response}
    shader.uniforms.motion={value:motion}
    const common='uniform vec4 profile,motion; varying vec3 vFace;\n'
    shader.vertexShader=(brow?'#define BROW\n':'')+common+`
      uniform vec3 response;
      uniform mat4 headFromBind;
      uniform mat3 bindFromHead;
    `+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+pose)
    if(brow)return
    shader.fragmentShader=common+`
      uniform vec3 response;
      uniform bool cropped;
      float spot(vec2 d){return exp(-dot(d,d));}
      float skinHash(vec3 v){
        v=fract(v*vec3(.1031,.1030,.0973));
        v+=dot(v,v.yzx+33.33);
        return fract((v.x+v.y)*v.z);
      }
    `+shader.fragmentShader
      .replace('#include <map_fragment>','#include <map_fragment>\n'+complexion)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor+=.085*grain*resolution-.048*lips-.082*front*(nose+tZone);
      `)
      .replace('#include <opaque_fragment>',`
        float rim=1.-max(0.,dot(normal,normalize(vViewPosition)));
        outgoingLight+=skin*vec3(.081,.05,.043)*rim*rim;
        // The inner seam of the lips receives almost no sky light.
        outgoingLight*=1.-.32*lips*spot(vec2(mouth*.44,0.));
        #include <opaque_fragment>
      `)
  }
}

export function styleHead(model:T.Object3D,response:T.Vector3,motion=new T.Vector4(0,0,0,0)){
  const head=model.getObjectByName('Head')
  if(!head)return
  const eye=model.getObjectByName('LeftEye')
  const [mouth,freckles,beard]=features[model.name]??[73,.12,0]
  const profile=new T.Vector4(eye?eye.position.y*1000:38,mouth,freckles,beard)
  let shell:{geometry:T.BufferGeometry,matrix:T.Matrix4}|undefined
  model.traverse(obj=>{
    if(!(obj instanceof T.SkinnedMesh))return
    const mat=obj.material as T.MeshStandardMaterial
    if(mat.name==='Eyes')eyes(mat)
    if(mat.name==='Eyelashes'){
      mat.transparent=true
      mat.depthWrite=false
      mat.alphaTest=.04
      mat.opacity=.46
    }
    if(mat.name!=='Skin'&&mat.name!=='Eyebrows'&&mat.name!=='Hair')return
    const index=obj.skeleton.bones.indexOf(head as T.Bone)
    if(index<0)return
    const matrix=new T.Matrix4().makeScale(1000,1000,1000)
      .multiply(obj.skeleton.boneInverses[index]).multiply(obj.bindMatrix)
    if(mat.name==='Hair'||(model.name==='Miles'&&mat.name==='Skin'))shell={geometry:obj.geometry,matrix}
    if(mat.name==='Hair')comb(mat,model.name,matrix,response,motion)
    else skin(mat,matrix,profile,response,motion,model.name==='Miles')
  })
  if(shell)addLocks(head,model.name,shell.geometry,shell.matrix,response,motion)
}
