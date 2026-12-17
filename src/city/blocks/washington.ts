import * as T from 'three'
import type { Breakable } from '../../game/breakables'
import type { BuildingBounds } from '../buildings'
import type { GroundHeight } from '../terrain'
import { Panels } from './panels'
import street from './washington-street.json'

// Keep the perimeter lamps in streetLamps. The cast-iron park lights,
// sculpture studies and bronze details share a batch. The plaque and
// flowers use their own materials.
export function washingtonSquare(heightAt: GroundHeight, obstacles: BuildingBounds[], dusk: {value:number}) {
  const mesh = new Panels('bold 48px Georgia')
  // Each row is height, radius, colour of the segment above it and finish.
  function lathe(x:number, y:number, z:number, n:number, rows:number[][]) {
    const p = (i:number, [h,r]:number[]) =>
      [x + r * Math.sin(2*Math.PI*i/n), y + h, z + r * Math.cos(2*Math.PI*i/n)]
    for(let j=1;j<rows.length;j++){
      const a=rows[j-1], b=rows[j]
      for(let i=0;i<n;i++)mesh.face([p(i,a),p(i+1,a),p(i+1,b),p(i,b)],a[2],a[3])
    }
  }
  const iron = 0x28332f, rim = 0x39453d, light = 0xfff0d5
  const lamp = [
    [-.18,.295,iron],[.13,.295,rim],[.22,.214,iron],[.74,.165,rim],[.82,.187,iron],
    [.94,.094,iron],[3.32,.069,rim],[3.38,.104,iron],[3.54,.184,rim],[3.61,.19,light,4],
    [3.72,.265,light,4],[3.9,.283,light,4],[4.05,.195,light,4],[4.118,.095,rim],[4.21,.005],
  ]
  const pools=parkLights(heightAt,dusk)
  for(const [i,[x,z]] of street.pathLights.entries()){
    const y=heightAt(x,z), target:Breakable={kind:'fixture',pieces:[{mesh:pools,first:i,end:i+1}]}
    mesh.capture(target,()=>lathe(x,y,z,8,lamp))
    obstacles.push({minX:x-.21,maxX:x+.21,minZ:z-.21,maxZ:z+.21,maxY:y+4.21,target})
  }

  // The municipal description places the west monument on the flagpole
  // base. The separate OSM artwork node is 8.5 m to its northeast.
  const stone=0xb7a996, bronze=0x48544a, patina=0x566859
  function casting(a:number[],b:number[],r:number,end:number,color=bronze) {
    const u=new T.Vector3().fromArray(a), v=new T.Vector3().fromArray(b)
    const axis=v.clone().sub(u).normalize()
    const side=new T.Vector3(1,0,0).cross(axis).normalize()
    const normal=axis.clone().cross(side)
    const at=(p:T.Vector3,i:number,size:number)=>p.clone().addScaledVector(side,size*Math.cos(i*Math.PI/4))
      .addScaledVector(normal,size*Math.sin(i*Math.PI/4)).toArray()
    for(let i=0;i<8;i++)mesh.face([at(u,i,r),at(u,i+1,r),at(v,i+1,end),at(v,i,end)],color)
  }
  const [poleX,poleZ]=street.flags[2], base=heightAt(poleX,poleZ)
  for(const s of [-1,1]){
    const face=mesh.wall(new T.Vector2(poleX,poleZ-s*2),new T.Vector2(poleX,poleZ+s*2),base)
    face.band(.17,3.83,-.18,.36,.78,0x91877c)
    face.band(.26,3.74,.36,.49,.69,stone)
    face.band(1.21,2.79,.49,1.61,.53,0x93877a)
    face.band(1.12,2.88,1.61,1.74,.58,stone)
    face.band(1.53,2.47,.794,1.48,.543,bronze,.53)
    face.sign('School Children’s Monument',2,.66,1.37,.19,.546,'#43453e','#f8ddb1')
    // Two smaller figures on the flanking steps.
    const z=poleZ+s*1.24
    for(const side of [-1,1]){
      const a=poleX+side*.081,b=poleX+side*.161
      lathe(a,base,z,7,[[.49,.077,bronze],[.57,.058,patina],[.83,.065,patina],[1.15,.078,bronze],[1.17,.01]])
      lathe(a,base,z-s*.07,8,[[.49,.082,bronze],[.54,.085,bronze],[.591,.015]])
      const point=s<0&&side<0
      const elbow=[b,base+(point?1.625:1.294),z-s*(point?.191:.011)]
      casting([b,base+1.503,z],elbow,.076,.052,patina)
      casting(elbow,[b,base+(point?1.853:1.082),z-s*(point?.317:.072)],.054,.035)
    }
    lathe(poleX,base,z,10,[[.97,s>0?.229:.136,bronze],[1.19,.145,patina],[1.31,.123,patina],
      [1.51,.165,bronze],[1.565,.11,bronze],[1.602,.073,bronze],[1.65,.063,bronze]])
    lathe(poleX,base,z-s*.023,10,[[1.59,.065,bronze],[1.658,.099,patina],[1.758,.117,bronze],
      [1.841,.089,bronze],[1.87,.01]])
    lathe(poleX,base,z-s*.123,7,[[1.693,.029,bronze],[1.738,.039,bronze],[1.75,.01]])
  }
  obstacles.push({minX:poleX-.77,maxX:poleX+.77,minZ:poleZ-1.82,maxZ:poleZ+1.82,maxY:base+1.91})

  // Northeast corner. Original low-detail bronze studies, no scanned art.
  const [x,z]=street.art[1], y=heightAt(x,z)
  lathe(x,y,z,8,[[-.12,1.05,stone],[.22,1.05,0x877a6a],[.35,.84,stone],[1.1,.78,stone],[1.14,.01]])
  lathe(x,y,z,12,[[1.14,.52,bronze],[1.38,.56,patina],[2.38,.375,bronze],
    [2.84,.41,patina],[3.08,.476,bronze],[3.218,.334,bronze],[3.25,.145,bronze],[3.347,.157,bronze]])
  lathe(x,y,z-.05,12,[[3.285,.128,bronze],[3.412,.195,patina],[3.607,.201,bronze],
    [3.694,.154,bronze],[3.736,.062,bronze],[3.738,.01]])
  lathe(x,y,z-.244,7,[[3.446,.046,bronze],[3.528,.061,patina],[3.541,.01]])
  const face=mesh.wall(new T.Vector2(x+1,z),new T.Vector2(x-1,z),y)
  face.sign('May We Have Peace',1,.73,1.02,.21,.81,'#353d36','#efd9ab')
  for(const s of [-1,1]){
    const elbow=[x+s*.571,y+3.448,z-.186]
    casting([x+s*.318,y+3.013,z],elbow,.194,.119,patina)
    casting(elbow,[x+s*.311,y+3.994,z-.289],.131,.064)
    lathe(x+s*.312,y,z-.29,8,[[3.914,.071,bronze],[4.018,.099,patina],[4.112,.012]])
  }
  face.band(.25,1.75,3.99,4.05,.32,bronze,.24)
  obstacles.push({minX:x-.83,maxX:x+.83,minZ:z-.83,maxZ:z+.83,maxY:y+4.1})
  // Small carved stone surrounds at the mapped north relief sites.
  for(const [x] of street.art.slice(2)){
    const f=mesh.wall(new T.Vector2(x+1,1942.67),new T.Vector2(x-1,1942.67),heightAt(120,1984.5))
    // Small horn and frill motifs within the stone surround.
    f.band(.49,1.51,6.06,6.93,.37,stone)
    f.arch(1,6.51,.313,.078,.382,0xdbccb6,0x776955)
    f.panel(.687,1.313,6.21,6.51,.382,0x776955)
    f.band(.861,1.139,6.26,6.65,.491,0xd5c4aa,.385)
    for(const s of [-1,1]){
      f.band(1+s*.17-.05,1+s*.17+.05,6.44,6.67,.52,0xc9b69a,.39)
    }
  }

  const group=mesh.build(dusk)
  group.add(beds(heightAt),pools)
  group.name='Washington Square · park'
  return group
}

// One soft pool per light, tilted to match local grade. The same instance
// belongs to the struck pole, so a fallen light cannot illuminate the path.
function parkLights(heightAt:GroundHeight,dusk:{value:number}){
  const material=new T.ShaderMaterial({
    uniforms:{dusk},
    vertexShader:`
      uniform float dusk;
      varying vec2 tex;
      varying float strength;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){
        tex=uv-.5;
        vec4 p=instanceMatrix*vec4(position,1.);
        strength=dusk*smoothstep(.94,.99,instanceMatrix[1].y)
          *(1.-smoothstep(60.,220.,distance(cameraPosition,p.xyz)));
        gl_Position=projectionMatrix*modelViewMatrix*p;
        #include <logdepthbuf_vertex>
        if(strength<=.001) gl_Position=vec4(2.,2.,2.,1.);
      }`,
    fragmentShader:`
      varying vec2 tex;
      varying float strength;
      #include <logdepthbuf_pars_fragment>
      void main(){
        #include <logdepthbuf_fragment>
        float falloff=max(0.,1.-4.*dot(tex,tex));
        gl_FragColor=vec4(1.,.817,.592,.207*strength*falloff*falloff);
      }`,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  })
  const plane=new T.PlaneGeometry(10,10).rotateX(-Math.PI/2)
  const lights=new T.InstancedMesh(plane,material,street.pathLights.length)
  const post=new T.Object3D()
  for(const [i,[x,z]] of street.pathLights.entries()){
    post.position.set(x,heightAt(x,z)+.096,z)
    post.rotation.set(Math.atan((heightAt(x,z-3)-heightAt(x,z+3))/6),0,
      Math.atan((heightAt(x+3,z)-heightAt(x-3,z))/6))
    post.updateMatrix()
    lights.setMatrixAt(i,post.matrix)
  }
  return lights
}

// Four plant palettes on a single alpha-tested sheet. Generate tapered
// blades and flower stalks locally so the small beds need one draw call.
function plantTexture(random:()=>number){
  const page=document.createElement('canvas')
  page.width=768
  page.height=192
  const c=page.getContext('2d')!
  const flowers=['#f7c964','#d990ac','#b2a5f2','#fff5c4']
  for(let tile=0;tile<4;tile++){
    c.save()
    c.translate(96+tile*192,189)
    for(let j=0;j<194;j++){
      const blossom=random()<.19
      const u=random()*2-1, x=u*(blossom?67:89)
      const h=(blossom?121+58*random():33+101*random())*(1-.47*u*u)
      const width=blossom?1.45:3+random()*6, root=x*.38
      c.fillStyle=['#425e35','#47602d','#5c7639','#799149','#899c5d'][(random()*5)|0]
      c.beginPath()
      c.moveTo(root-width,0)
      c.quadraticCurveTo(.65*x,-h*.77,x,-h)
      c.quadraticCurveTo(.65*x+width,-h*.73,root+width,0)
      c.fill()
      if(!blossom)continue
      c.fillStyle=flowers[tile]
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3
        c.beginPath()
        c.arc(x+3.5*Math.sin(a),-h+3.5*Math.cos(a),2.7,0,Math.PI*2)
        c.fill()
      }
      c.fillStyle='#bc7c2d'
      c.fillRect(x-2,-h-2,4,4)
    }
    c.restore()
  }
  const map=new T.CanvasTexture(page)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=2
  return map
}

function beds(heightAt:GroundHeight){
  let seed=1894
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const pos:number[]=[],uv:number[]=[],index:number[]=[]
  for(const bed of street.gardens){
    const xs=bed.map(p=>p[0]), zs=bed.map(p=>p[1])
    const right=Math.max(...xs), bottom=Math.max(...zs)
    for(let u=Math.min(...xs);u<right;u+=.55)for(let v=Math.min(...zs);v<bottom;v+=.55){
      const x=u+.41*random(),z=v+.41*random()
      let inside=false
      for(let j=1;j<bed.length;j++){
        const [a,b]=bed[j-1],[c,d]=bed[j]
        if((b>z)!==(d>z)&&x<a+(z-b)*(c-a)/(d-b))inside=!inside
      }
      if(!inside)continue
      const y=heightAt(x,z)-.08,h=.37+.5*random(),r=.28+.24*random()
      const palette=(Math.floor(x/3)+Math.floor(z/3))%4
      const angle=Math.PI*random()
      for(const a of [angle,angle+Math.PI/2]){
        const dx=r*Math.cos(a),dz=r*Math.sin(a),i=pos.length/3
        pos.push(x-dx,y,z-dz,x+dx,y,z+dz,x+dx,y+h,z+dz,x-dx,y+h,z-dz)
        const left=(palette+.01)/4,right=(palette+.99)/4
        uv.push(left,0,right,0,right,1,left,1)
        index.push(i,i+1,i+2,i,i+2,i+3)
      }
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  const flowers=new T.Mesh(geometry,new T.MeshLambertMaterial({
    map:plantTexture(random),side:T.DoubleSide,alphaTest:.38,
  }))
  flowers.receiveShadow=true
  return flowers
}
