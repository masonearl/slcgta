import * as T from 'three'

// Sky lighting is a photographic reference, not a live weather feed.
// Values are art-directed to keep the street and façade legible at each time.
export const times = [
  {name:'Afternoon',clock:'4:15 PM',color:0xffe3bf,from:[-195,245,171],power:3.02,fill:1.46,environment:.53,haze:0xb6c9dd,sky:0xffffff,horizon:0xd4deef},
  {name:'Golden hour',clock:'7:45 PM',color:0xffb166,from:[-280,94,96],power:3.24,fill:1.05,environment:.41,haze:0xebb797,sky:0xffaf92,horizon:0xffc38f},
  {name:'Twilight',clock:'9:05 PM',color:0xafd2ff,from:[119,132,185],power:.45,fill:.47,environment:.18,haze:0x515777,sky:0x545584,horizon:0xc18e9b},
  {name:'Morning',clock:'8:30 AM',color:0xffdfa2,from:[260,144,113],power:3.16,fill:1.32,environment:.47,haze:0xb6d3e5,sky:0xfff1ed,horizon:0xfbe3cd},
]
export function lightCity(scene:T.Scene, sky:T.Texture, renderer:T.WebGLRenderer,mobile=false) {
  sky.colorSpace=T.SRGBColorSpace
  sky.mapping=T.EquirectangularReflectionMapping
  sky.wrapS=T.RepeatWrapping
  // Keep a small specular probe, using the full-size image on the dome.
  const probe = new T.PMREMGenerator(renderer)
  const preview=document.createElement('canvas')
  preview.width=mobile?512:1024
  preview.height=preview.width/2
  preview.getContext('2d')!.drawImage(sky.image as HTMLImageElement,0,0,preview.width,preview.height)
  const small=new T.CanvasTexture(preview)
  small.mapping=T.EquirectangularReflectionMapping
  small.colorSpace=T.SRGBColorSpace
  const env = probe.fromEquirectangular(small)
  small.dispose()
  scene.environment=env.texture
  probe.dispose()
  const globe = new T.Mesh(new T.SphereGeometry(40000,48,24),new T.ShaderMaterial({
    uniforms: {sky:{value:sky},tint:{value:new T.Color()},horizon:{value:new T.Color()},lightDir:{value:new T.Vector3()}},
    depthWrite:false,side:T.BackSide,
    vertexShader:`
    varying vec3 vDirection;
    #include <common>
    #include <logdepthbuf_pars_vertex>
    void main() {
      vDirection = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      #include <logdepthbuf_vertex>
    }`,
    fragmentShader:`
    varying vec3 vDirection;
    uniform sampler2D sky;
    uniform vec3 tint, horizon, lightDir;
    #include <common>
    #include <logdepthbuf_pars_fragment>
    void main(){
      #include <logdepthbuf_fragment>
      vec3 d=normalize(vDirection);
      float lon=atan(d.z,d.x);
      float lat=asin(max(0.,d.y));
      vec2 st=vec2(fract((lon-atan(lightDir.z,lightDir.x))*.15915494+.875),.617+lat*.238);
      // Longitude wraps around at the dome seam. Sampling with wrapped UV
      // gradients avoids bright/dark dotted lines from the coarsest mip.
      vec2 ux=dFdx(st),uy=dFdy(st);
      ux.x-=floor(ux.x+.5);uy.x-=floor(uy.x+.5);
      vec3 tex=textureGrad(sky,st,ux,uy).rgb;
      vec3 clouds=pow(tex,vec3(1.27,1.09,1.0))*vec3(.86,1.02,1.16);
      vec3 outColor=mix(horizon,clouds*tint,smoothstep(-.02,.28,lat));
      outColor+=pow(max(dot(d,lightDir),0.),48.)*vec3(.65,.45,.21);
      gl_FragColor=vec4(outColor,1.);
      #include <colorspace_fragment>
    }`
  }))
  globe.renderOrder=-100
  globe.frustumCulled=false
  scene.add(globe)
  const sun = new T.DirectionalLight()
  sun.castShadow=true
  sun.shadow.mapSize.setScalar(mobile||innerWidth<740?1024:2048)
  sun.shadow.normalBias=.10
  sun.shadow.bias=-.00018
  sun.shadow.radius=2
  Object.assign(sun.shadow.camera,{left:-152,right:152,bottom:-152,top:152,near:1,far:770})
  sun.shadow.camera.updateProjectionMatrix()
  const fill = new T.HemisphereLight(0xe0efff,0xbda78f,1)
  scene.add(sun,sun.target,fill)
  scene.fog=new T.FogExp2(0xbed3e4,.000073)
  const dir = new T.Vector3()
  function setTime(index:number) {
    const time=times[index]
    sun.color.set(time.color)
    sun.intensity=time.power
    fill.intensity=time.fill
    dir.fromArray(time.from)
    scene.environmentIntensity=time.environment
    globe.material.uniforms.tint.value.set(time.sky)
    globe.material.uniforms.horizon.value.set(time.horizon)
    globe.material.uniforms.lightDir.value.copy(dir).normalize()
    scene.fog!.color.set(time.haze)
    scene.environmentRotation.y=Math.atan2(dir.z,dir.x)-.75*Math.PI
    renderer.shadowMap.needsUpdate = true
  }
  function update(camera:T.Camera) {
    globe.position.copy(camera.position)
  }
  function shadowCenter(position:T.Vector3){
    // Quantize the light's origin so the detail doesn't swim at low speeds.
    const center=sun.target.position
    center.set(Math.round(position.x/8)*8,Math.round(position.y/8)*8,Math.round(position.z/8)*8)
    if(Math.abs(center.x)<85&&center.z>-75&&center.z<190&&center.y<84) center.set(0,12,72)
    sun.position.copy(center).add(dir)
  }
  setTime(0)
  return {setTime,update,shadowCenter}
}
