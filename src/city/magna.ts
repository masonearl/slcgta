import * as T from 'three'

// OSM way 33408468, in the same local projection as scripts/geo.py.
// USGS 3DEP ground elevations at the smelter and the Capitol, respectively.
export const stackSite = {
  x:(-112.19808881+111.88821725)*84417.566,
  z:(40.77743235-40.72161359)*111049.61,
  y:1322.1-1381.7,
  height:1215*.3048,
}

// At 27 km the top of a 40-foot flue covers less than a third of a
// pixel. Preserve the vertical projection, taper, bearing and depth test,
// giving the shaft a minimum horizontal stroke and retaining some contrast
// through the scene haze. No sprite, camera-relative placement or overlay.
export function magnaStack(){
  const {x,y,z,height}=stackSite
  const material=new T.MeshLambertMaterial({color:0x84786f})
  // 1,200 feet of tapered concrete plus the projecting 15-foot flue.
  const rim=height/2-15*.3048
  const geom=new T.LatheGeometry([
    new T.Vector2(62*.3048,-height/2),new T.Vector2(20*.3048,rim),
    new T.Vector2(17*.3048,rim),new T.Vector2(17*.3048,height/2),
  ],32)
  const mesh=new T.Mesh(geom,material)
  mesh.name='Kennecott Garfield Smelter Stack'
  mesh.position.set(x,y+height/2,z)
  const viewport={value:new T.Vector2(1280,720)}
  mesh.onBeforeRender=renderer=>{renderer.getDrawingBufferSize(viewport.value)}
  material.onBeforeCompile=shader=>{
    shader.uniforms.resolutionPx=viewport
    shader.vertexShader='uniform vec2 resolutionPx;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float d=max(0.,-(modelViewMatrix*vec4(0.,position.y,0.,1.)).z);
      float minRadius=d*1.8/(resolutionPx.y*projectionMatrix[1][1]);
      transformed.xz*=max(1.,minRadius/max(length(position.xz),.01));
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',`
      #ifdef FOG_EXP2
        float haze=.40*fogDensity*vFogDepth;
        gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,1.-exp(-haze*haze));
      #endif
    `)
  }
  return mesh
}
