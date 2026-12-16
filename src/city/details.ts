import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { GroundHeight } from './terrain'

export function streetLamps(points:number[],heightAt:GroundHeight) {
  const group = new T.Group()
  const stem = new T.CylinderGeometry(.067,.119,8.2,6,1,true).translate(0,4.1,0)
  const foot = new T.CylinderGeometry(.21,.25,.65,6).translate(0,.27,0)
  const arm = new T.CylinderGeometry(.046,.072,2.48,6,1,true)
    .rotateZ(-1.34).translate(1.14,8.27,0)
  const fixture = new T.BoxGeometry(.97,.16,.44).translate(2.62,8.51,0)
  const geometry=mergeGeometries([stem,foot,arm,fixture])
  const metal=new T.MeshLambertMaterial({color:0x555450})
  const poles=new T.InstancedMesh(geometry,metal,points.length/4)
  const bulbs=new T.InstancedMesh(new T.BoxGeometry(.8,.058,.38).translate(2.62,8.4,0),
    new T.MeshLambertMaterial({color:0xefeadd,emissive:0xffcf84,emissiveIntensity:.34}),points.length/4)
  // Soft additive pools aligned with the grade below the individual lamps.
  const pixels=new Uint8Array(64*64)
  for(let i=0;i<pixels.length;i++){
    const x=(i%64+.5)/32-1,y=(Math.floor(i/64)+.5)/32-1
    pixels[i]=Math.round(255*Math.max(0,1-x*x-y*y)**3)
  }
  const map=new T.DataTexture(pixels,64,64,T.RedFormat)
  map.magFilter=map.minFilter=T.LinearFilter
  map.needsUpdate=true
  const material=new T.ShaderMaterial({
    uniforms:{spot:{value:map}},
    vertexShader:`
      varying vec2 tex;
      varying float intensity;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){
        tex=uv;
        vec4 p=instanceMatrix*vec4(position,1.);
        intensity=1.-smoothstep(75.,340.,distance(p.xyz,cameraPosition));
        gl_Position=projectionMatrix*modelViewMatrix*p;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      varying vec2 tex;
      varying float intensity;
      uniform sampler2D spot;
      #include <logdepthbuf_pars_fragment>
      void main(){
        #include <logdepthbuf_fragment>
        gl_FragColor=vec4(.99,.729,.41,.26*intensity*texture2D(spot,tex).r);
      }`,
    transparent:true,blending:T.AdditiveBlending,depthWrite:false
  })
  const pools=new T.InstancedMesh(new T.PlaneGeometry(14,14).rotateX(-Math.PI/2),material,points.length/4)
  pools.visible=false
  const post = new T.Object3D()
  for(let i=0;i<points.length;i+=4) {
    const x=points[i]*.1, z=points[i+1]*.1
    post.position.set(x,heightAt(x,z)-.12,z)
    post.rotation.set(0,-Math.atan2(points[i+3],points[i+2]),0)
    post.updateMatrix()
    poles.setMatrixAt(i/4,post.matrix)
    bulbs.setMatrixAt(i/4,post.matrix)
    const px=x+Math.cos(post.rotation.y)*3.5,pz=z-Math.sin(post.rotation.y)*3.5
    post.position.set(px,heightAt(px,pz)+.092,pz)
    post.rotation.set(Math.atan((heightAt(px,pz-4)-heightAt(px,pz+4))/8),0,
      Math.atan((heightAt(px+4,pz)-heightAt(px-4,pz))/8))
    post.updateMatrix()
    pools.setMatrixAt(i/4,post.matrix)
  }
  group.name='Street lighting'
  group.add(poles,bulbs,pools)
  return {group,setNight(on:boolean){
    bulbs.material.emissiveIntensity=on?3.4:.34
    pools.visible=on
  }}
}

// Coarse architectural cues for the downtown skyline. The building shells
// and lower sections come from OSM, the six spires are visual approximations.
export function templeSpires(heightAt:GroundHeight) {
  const group = new T.Group()
  const stone:T.BufferGeometry[] = []
  const roof:T.BufferGeometry[] = []
  const ornaments:T.BufferGeometry[] = []
  for(const side of [-1,1]) {
    for(const i of [-1,0,1]) {
      const x=-312+side*23.1, z=777+i*13.4
      const top=64-(side<0 ? 2.8 : 0)-Math.abs(i)*8
      const podium=top-17
      stone.push(new T.BoxGeometry(8.65,podium-26,8.65).translate(x,(26+podium)/2,z))
      for(const h of [32,podium-4,podium]) {
        stone.push(new T.BoxGeometry(9.45,.72,9.45).translate(x,h,z))
      }
      for(const u of [-3.94,3.94]) for(const v of [-3.94,3.94]) {
        stone.push(new T.CylinderGeometry(.74,.83,podium-25,8).translate(x+u,(podium+27)/2,z+v))
        roof.push(new T.ConeGeometry(.86,3.8,8).translate(x+u,podium+2.82,z+v))
      }
      roof.push(new T.CylinderGeometry(3.55,4.05,3.45,8).translate(x,podium+1.85,z))
      roof.push(new T.ConeGeometry(3.72,13.75,8).translate(x,top-6.875,z))
      ornaments.push(new T.SphereGeometry(.52,8,6).translate(x,top,z))
    }
  }
  for(const side of [-1,1]) for(let i=-2;i<=2;i++) {
    const x=-312+i*7.55, z=777+side*14.9
    stone.push(new T.BoxGeometry(1.6,33,1.8).translate(x,16.5,z))
    roof.push(new T.ConeGeometry(1.06,3.34,4).translate(x,34.67,z))
  }
  const add = (pieces:T.BufferGeometry[], color:number) => {
    const mesh=new T.Mesh(mergeGeometries(pieces),new T.MeshLambertMaterial({color}))
    mesh.castShadow=mesh.receiveShadow=true
    group.add(mesh)
  }
  add(stone,0xcfc9bf)
  add(roof,0xbfbfb9)
  add(ornaments,0xe8b245)
  group.name='Salt Lake Temple · spires'
  group.position.y=heightAt(-312,777)
  return group
}
