import * as T from 'three'

export type Ortho = {
  texture: T.Texture
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}
export type GroundHeight = (x:number,z:number)=>number

function noiseMap() {
  let seed = 73526
  const pixels = new Uint8Array(256 * 256)
  for (let i = 0; i < pixels.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    pixels[i] = seed >>> 24
  }
  const texture = new T.DataTexture(pixels, 256, 256, T.RedFormat)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.generateMipmaps = true
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.magFilter = T.LinearFilter
  texture.needsUpdate = true
  return texture
}

// All color math is in linear space. Preserve Three's lighting, shadow, fog,
// color management and tone mapping paths by replacing only the base paint.
function surface(streets:T.Texture, ranges:T.Texture, valley:T.Texture, shadows:T.Texture, ortho?:Ortho) {
  const aerial = { value:1 }
  const grain = noiseMap()
  const aggregate = new T.TextureLoader().load('/asphalt.webp')
  aggregate.wrapS=aggregate.wrapT=T.RepeatWrapping
  aggregate.anisotropy=8
  const mat = new T.MeshLambertMaterial()
  mat.onBeforeCompile = (shader) => {
    const rect = ortho
      ? new T.Vector4(ortho.minX, ortho.maxZ, ortho.maxX-ortho.minX, ortho.minZ-ortho.maxZ)
      : new T.Vector4(0,0,1,1)
    shader.uniforms.cityMap = {value: ortho?.texture ?? null}
    shader.uniforms.cityRect = {value: rect}
    shader.uniforms.streetField = {value: streets}
    shader.uniforms.ranges = {value: ranges}
    shader.uniforms.valley = {value:valley}
    shader.uniforms.aerial = aerial
    shader.uniforms.shadeMap = {value:shadows}
    shader.uniforms.aggregate = {value:aggregate}
    shader.uniforms.grain = {value:grain}
    shader.vertexShader = 'varying vec3 vGround;\nvarying vec3 vSlope;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround = position; vSlope = normal;')
    const groundShader = /* glsl */`
      uniform sampler2D cityMap, streetField, grain, aggregate, ranges, valley, shadeMap;
      uniform float aerial;
      uniform vec4 cityRect;
      varying vec3 vGround, vSlope;

      float noiseAt(vec2 uv) { return texture2D(grain, uv).r - .5; }
      float paint(float d, float w, float aa) {
        return (1. - smoothstep(w-aa,w+aa,abs(d))) * min(1., w / aa);
      }
      vec3 landscape() {
        vec2 p = vGround.xz;
        float h = vGround.y;
        float r = length(cameraPosition-vGround);
        // Rock outcrops and banded snow, with more cover on north-facing slopes.
        float n0 = noiseAt(p/4500.);
        float n1 = noiseAt(p/680.);
        float crags = noiseAt(p/58000.) * 2. + n0 * .54 + n1*.25;
        vec3 hillside = mix(vec3(.19,.205,.104), vec3(.131,.195,.106), smoothstep(10.,490.,h));
        hillside = mix(hillside,vec3(.135,.141,.134),smoothstep(340.,1100.,h+crags*205.));
        hillside = mix(hillside,vec3(.38,.345,.308),smoothstep(.12,.42,1.-vSlope.y+crags*.18));
        hillside *= 1. + crags*.4;
        float snow = h - 1150. - vSlope.z*350. + crags*250.;
        hillside = mix(hillside,vec3(.89,.92,.955),smoothstep(-70.,180.,snow));
        vec2 rangeUV = .5+p/vec2(73728.,-73728.);
        vec3 detail = texture2D(ranges,rangeUV).rgb;
        hillside = mix(hillside,detail,.82);
        vec2 valleyUV = .5+p/vec2(49152.,-49152.);
        float fadeRange = (1. - smoothstep(16500.,24200.,max(abs(p.x),abs(p.y)))) *
                          (1.-smoothstep(400.,1450.,h)*.75);
        hillside = mix(hillside,texture2D(valley,valleyUV).rgb*.84,aerial*fadeRange);
        vec2 uv = (p-cityRect.xy)/cityRect.zw;
        vec2 edge = min(uv,1.-uv)*abs(cityRect.zw);
        float photoWeight = smoothstep(0.,100.,min(edge.x,edge.y));
        vec3 photo = texture2D(cityMap,uv).rgb;
        vec2 roadUV = (p-vec2(-2304.,3328.))/vec2(4608.,-5120.);
        vec2 border = min(roadUV,1.-roadUV)*vec2(4608.,5120.);
        float inMap = smoothstep(0.,20.,min(border.x,border.y));
        // Fine grass fibres, broad patches of dry grass and faint mowing stripes.
        float fleck = noiseAt(p/5.);
        float blade = noiseAt(p/vec2(1.8,5.2)+n0*.027);
        float patches = noiseAt(p/95.);
        float stripe = sin(p.x*1.62+p.y*.15);
        float campus = max(length(vec2(p.x,max(0.,p.y)))-145.,-p.y-156.);
        float land = smoothstep(0.,25.,campus);
        vec3 lawn = vec3(.171,.25,.073) *
            (1. + .42*fleck + .56*blade + .2*patches + .3*n0 + .13*n1 + .028*stripe);
        vec3 city = mix(lawn, mix(lawn, photo*.75, .2+.80*smoothstep(10.,265.,r)), land);
        vec3 base = mix(hillside,city,max(photoWeight*aerial,inMap*(1.-land)));
        base = mix(vec3(.236,.299,.209),base,aerial+(1.-aerial)*(1.-inMap));

        // Signed distances from asphalt edge and two-way centerline, plus
        // junction setback in metres. Texture coordinates are north-up.
        vec3 streets = (texture2D(streetField,roadUV).rgb*255.-128.)/16.;
        float e = streets.r;
        float c = abs(streets.g);
        float j = streets.b;
        float aa = clamp(length(fwidth(p))*.42,.012,2.);
        vec3 asphalt = vec3(.069,.073,.077) * (1.+.44*fleck+.2*patches+.1*n1);
        asphalt *= 1. - .14*paint(e-1.25,.31,aa) - .1*paint(e-2.8,.32,aa);
        float fade = smoothstep(-.1,1.1,j);
        float yellow = paint(c-.146,.065,aa) * fade * smoothstep(.5,1.,e);
        float shoulder = paint(e-.67,.067,aa) * fade;
        float dashes = smoothstep(.04,.10,fract((p.x+p.y)*.102)) *
                         (1.-smoothstep(.41,.48,fract((p.x+p.y)*.102)));
        float lane = paint(c-3.38,.074,aa) * smoothstep(2.,2.8,e) * fade * dashes;
        float stopLine = paint(j-2.4,.19,aa) * step(.65,e) * step(1.05,c) * (1.-step(7.6,c));
        float crossing = (1.-smoothstep(1.16-aa,1.16+aa,abs(j-.36))) *
                         (1.-smoothstep(.21-aa,.21+aa,abs(fract(c*.95)-.5))) *
                         step(.98,e) * (1.-smoothstep(.14,.32,aa)) * (1.-step(7.6,c));
        asphalt = mix(asphalt,vec3(.74,.51,.079),yellow);
        asphalt = mix(asphalt,vec3(.73,.715,.653),min(1.,shoulder+lane+stopLine+crossing));
        vec2 pavementUV = p*.193+vec2(patches*.005,n1*.05);
        vec3 grit=texture2D(aggregate,pavementUV).rgb;
        float wear=texture2D(aggregate,p.yx/17.3).r;
        asphalt*=clamp(pow(grit*2.34,vec3(1.68))*(wear+.56),.28,1.88);
        vec3 walk = vec3(.302,.277,.245)*(1.+.29*fleck+.15*patches);
        float seams = .75 * min(1.,paint(e+2.25,.02,aa)+paint(e+.27,.025,aa));
        walk *= 1.-seams-.43*paint(e-.05,.06,aa);
        vec3 street = mix(walk,asphalt,smoothstep(-aa,aa,e));
        float contact = texture2D(shadeMap,roadUV).r;
        base *= mix(1.,contact,inMap*aerial);
        vec3 result=mix(base, street, inMap*smoothstep(-2.4-aa,-2.4+aa,e));
        if(aerial<.5){
          // Survey view uses the actual street field, with 256 m development tiles.
          vec2 coord=p/256.;
          vec2 dist=abs(fract(coord-.5)-.5)/max(fwidth(coord),vec2(.00001));
          float grid=1.-smoothstep(.45,1.45,min(dist.x,dist.y));
          result=mix(result,vec3(.87,.97,1.),grid*inMap*.65);
        }
        return result;
      }
    `
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + groundShader)
      .replace('#include <map_fragment>', 'diffuseColor.rgb = landscape();')
  }
  return {mat, setAerial:(enabled:boolean) => { aerial.value=enabled ? 1 : 0 }}
}

export function createTerrain(data:ArrayBuffer, streets:T.Texture, ranges:T.Texture, valley:T.Texture, shadows:T.Texture, ortho?:Ortho) {
  const [nx, nz] = new Uint16Array(data,0,2)
  const xs = new Float32Array(data,4,nx)
  const zs = new Float32Array(data,4+4*nx,nz)
  const heights = new Int16Array(data,4+4*(nx+nz))
  if (heights.length !== nx*nz) throw Error('Unexpected terrain dimensions')

  // Same diagonal as the rendering mesh, so the wheels touch the surface even
  // on the steep parts of Capitol Hill. The inner grid has fixed 16 m spacing.
  const firstX = xs.indexOf(-2304)
  const firstZ = zs.indexOf(-1792)
  const heightAt: GroundHeight = (x,z) => {
    const u = T.MathUtils.clamp((x+2304)/16,0,288)
    const v = T.MathUtils.clamp((z+1792)/16,0,320)
    const col = Math.min(287,Math.floor(u)), row = Math.min(319,Math.floor(v))
    const i = (row+firstZ)*nx+col+firstX
    const fx = u-col, fz = v-row
    const a = heights[i], b = heights[i+1], c = heights[i+nx], d = heights[i+nx+1]
    return .1 * (fx+fz <= 1 ? a+(b-a)*fx+(c-a)*fz : d+(c-d)*(1-fx)+(b-d)*(1-fz))
  }
  const positions = new Float32Array(3*nx*nz)
  const normals = new Float32Array(3*nx*nz)
  for (let j=0; j<nz; j++) for(let i=0; i<nx; i++) {
    const k = j*nx+i
    const l = Math.max(0,i-1), r = Math.min(nx-1,i+1)
    const t = Math.max(0,j-1), b = Math.min(nz-1,j+1)
    const dx = .1*(heights[j*nx+r]-heights[j*nx+l])/(xs[r]-xs[l])
    const dz = .1*(heights[b*nx+i]-heights[t*nx+i])/(zs[b]-zs[t])
    const inv = 1/Math.hypot(1,dx,dz)
    positions[3*k] = xs[i]
    positions[3*k+1] = heights[k] * .1
    positions[3*k+2] = zs[j]
    normals[3*k] = -dx*inv
    normals[3*k+1] = inv
    normals[3*k+2] = -dz*inv
  }
  const land = new T.Group()
  land.name = 'Salt Lake Valley · USGS 3DEP'
  const {mat,setAerial} = surface(streets,ranges,valley,shadows,ortho)
  const pos = new T.BufferAttribute(positions,3)
  const norm = new T.BufferAttribute(normals,3)
  // Share vertex attributes between independently culled patches.
  const splitX = [0,90,162,234,306,378,nx-1]
  const splitZ = [0,90,170,250,330,410,nz-1]
  for(let a=1; a<splitX.length; a++) for(let b=1; b<splitZ.length; b++) {
    const geom = new T.BufferGeometry()
    const loX = splitX[a-1], hiX = splitX[a], loZ = splitZ[b-1], hiZ = splitZ[b]
    const indices = new Uint32Array((hiX-loX)*(hiZ-loZ)*6)
    let n=0, low=Infinity, high=-Infinity
    for(let j=loZ; j<=hiZ; j++) for (let i=loX; i<=hiX; i++) {
      const k = j*nx+i
      low = Math.min(low, heights[k])
      high = Math.max(high, heights[k])
      if (i === hiX || j === hiZ) continue
      indices[n++] = k; indices[n++] = k+nx; indices[n++] = k+1
      indices[n++] = k+1; indices[n++] = k+nx; indices[n++] = k+nx+1
    }
    geom.setAttribute('position',pos)
    geom.setAttribute('normal',norm)
    geom.setIndex(new T.BufferAttribute(indices,1))
    geom.boundingBox = new T.Box3(new T.Vector3(xs[loX],low*.1,zs[loZ]),new T.Vector3(xs[hiX],high*.1,zs[hiZ]))
    geom.boundingSphere = geom.boundingBox.getBoundingSphere(new T.Sphere())
    const mesh = new T.Mesh(geom,mat)
    mesh.receiveShadow = true
    land.add(mesh)
  }
  return { land, heightAt, setAerial }
}
