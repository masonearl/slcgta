import * as T from 'three'
import { Parts, material, type Point } from './geometry'

const { lerp, smoothstep } = T.MathUtils

// Original fictional motor-patrol graphics. All four views use one cutout
// sheet. The same sheet supplies a little retroreflective fill after dark.
function graphics() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const g = canvas.getContext('2d')!
  const navy = '#071932', gold = '#ffb72b', blue = '#175fb3', ice = '#eef9ff'
  function panel(path: string, color: string) {
    g.fillStyle = color
    g.fill(new Path2D(path))
  }
  function label(text: string, x: number, y: number, width: number, height: number, color: string) {
    g.save()
    g.font = '900 180px Arial, sans-serif'
    g.textBaseline = 'alphabetic'
    const metric = g.measureText(text)
    g.translate(x, y)
    g.transform(width / metric.width, 0, -.137, height / (metric.actualBoundingBoxAscent || 130), 0, 0)
    g.fillStyle = color
    g.fillText(text, 0, 0)
    g.restore()
  }
  g.fillStyle = navy
  g.fillRect(4, 4, 1016, 260)
  panel('M4 4H1020V228H4Z', ice)
  panel('M4 202H830L1020 128V179L837 240H4Z', blue)
  panel('M4 212H868L1020 155V165L875 222H4Z', gold)
  panel('M4 14H1020V25H4Z', gold)
  panel('M4 28H1020V33H4Z', navy)
  // A mountain silhouette, deliberately independent of any agency seal.
  panel('M34 93 122 45 202 93 187 149 112 194 46 150Z', navy)
  panel('M48 97 121 55 190 96 179 143 113 182 56 144Z', gold)
  panel('M55 100 121 64 181 100 173 137 113 173 64 140Z', blue)
  panel('M62 136 108 81 126 107 142 95 177 135 150 120 142 129 109 101 96 122 98 113Z', ice)
  panel('M66 137 109 110 156 140 112 168Z', navy)
  label('POLICE', 208, 181, 762, 127, navy)
  label('M E T R O    P A T R O L', 234, 256, 474, 23, ice)

  label('POLICE', 18, 453, 668, 158, ice)
  panel('M12 472H706L695 488H4Z', gold)
  label('27', 745, 477, 241, 171, ice)
  const sheet = new T.CanvasTexture(canvas)
  sheet.colorSpace = T.SRGBColorSpace
  sheet.anisotropy = 4
  return sheet
}

function markings() {
  const xyz: number[] = [], uv: number[] = [], indices: number[] = []
  type Patch = [number, number, number, number]
  const doors: Patch = [4,4,1016,260], police: Patch = [1,280,721,217], unit: Patch = [732,291,289,203]
  function grid([x,y,w,h]: Patch, us: number[], vs: number[], point: (u:number,v:number) => Point) {
    for (let i = 0; i < vs.length; i++) for (let j = 0; j < us.length; j++) {
      const k = xyz.length / 3, n = us.length
      xyz.push(...point(us[j], vs[i]))
      uv.push((x+w*us[j])/1024, 1-(y+h*vs[i])/512)
      if (i && j) indices.push(k-n-1,k-n,k,k-n-1,k,k-1)
    }
  }
  // Match the straight facets between the sill, shoulder and waistline of
  // bodywork(0), including the center door cut and the flare at each axle.
  const endWidth = .917 * (1 - .033 * smoothstep(.394, .08, .71))
  for (const side of [-1,1]) {
    const seam = .5 - side * .229 / 1.884
    const us = [.006, .5, seam-.003, seam+.003, .994].sort((a,b)=>a-b)
    const split = us.indexOf(seam+.003)
    for (const section of [us.slice(0,split),us.slice(split)]) {
      grid(doors, section, [0,.098,1], (u,v) => {
        const z = -side * (u-.5) * 1.884
        const w = lerp(.917*.967, endWidth, Math.abs(z)/.951)
        const y = .734 - v*.478
        const scale = y < .687 ? lerp(.987,1,(y-.251)/.436) : lerp(1,.994,(y-.687)/.124)
        return [side * (w*scale + .005), y, z]
      })
    }
  }
  // Follow the sedan's actual hood cross sections to the windshield.
  const hood = [-1.39,-1.345-.378*Math.cos(3*Math.PI/7),
    -1.345-.378*Math.cos(2*Math.PI/7),-1.345-.378*Math.cos(Math.PI/7),-1.723,-1.739,-1.938]
  grid(police,[0,.5,1],hood.map(z=>(-1.39-z)/.548),(u,v)=>{
    const z = -1.39-.548*v, x = (.5-u)*1.336
    const y = .914 - .199*smoothstep(-z,1.271,2.207)
    return [x,y+.031-.021*Math.abs(x),z]
  })
  grid(police,[0,1],[0,1],(u,v)=>[(u-.5)*.638,.915-.159*v,2.224])
  grid(police,[0,.5,1],[0,.25,.6,1],(u,v)=>{
    const x=(u-.5)*1.082,z=1.769+.356*v
    return [x,.946+.017*smoothstep(z,1.557,2.207)-.021*Math.abs(x),z]
  })
  grid(unit,[0,.5,1],[0,.8,1],(u,v)=>{
    const x=(u-.5)*.614,z=.456+.424*v
    const rise=z<.795?lerp(1.427,1.438,(z+.153)/.948):lerp(1.438,1.389,(z-.795)/.215)
    return [x,rise+.031-.04*Math.abs(x),z]
  })
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const sheet = typeof document === 'undefined' ? null : graphics()
  const coat = new T.MeshStandardMaterial({
    map: sheet, side:T.DoubleSide, alphaTest:.44, roughness:.43,
    emissive:0xffffff, emissiveMap:sheet, emissiveIntensity:.43,
  })
  return new T.Mesh(geo,coat)
}

function hardware() {
  const p = new Parts()
  const graphite = material(0x151b24), alloy = material(0x98a0aa), white = material(0xe6edf3)
  const gold = material(0xffb820)
  // Roof feet, lightbar extrusion, center speaker and left/right take-down lights.
  p.box(graphite,1.237,.052,.279,0,1.496,.23,.021)
  p.box(graphite,1.199,.028,.254,0,1.589,.23,.013)
  p.box(alloy,.288,.078,.239,0,1.546,.23,.013)
  for (let i=-2;i<=2;i++)p.box(graphite,.123,.007,.25,0,1.548+i*.013,.23)
  for (const side of [-1,1]) {
    p.box(graphite,.138,.067,.19,side*.525,1.46,.23,.011)
    p.box(alloy,.092,.023,.219,side*.525,1.461,.23)
    p.box(white,.049,.045,.252,side*.11,1.548,.23,.007)
    // Vertical bumper guards and a recessed grille light on each side.
    p.box(graphite,.063,.529,.097,side*.354,.462,-2.282,.023)
    p.box(graphite,.047,.111,.153,side*.354,.344,-2.258)
    p.box(graphite,.228,.088,.054,side*.186,.516,-2.245,.011)
    p.box(graphite,.231,.066,.041,side*.455,.386,2.222,.01)
    p.box(white,.114,.012,.017,side*.538,.334,2.225)
    p.box(graphite,.052,.031,.082,side*.601,.946,1.856,.009)
    p.line(graphite,.006,[[side*.601,.959,1.856],[side*.608,1.466,1.943]],1)
    for(let i=0;i<5;i++) {
      const x = side * (.294 + .094*i)
      p.surface(i%2 ? white : gold, [
        [[x,.596,2.212],[x+side*.051,.596,2.212]],
        [[x+side*.061,.49,2.212],[x+side*.112,.49,2.212]],
      ])
    }
  }
  p.box(graphite,.756,.045,.046,0,.673,-2.294,.013)
  p.box(graphite,.719,.063,.052,0,.335,-2.295,.013)
  // Flush spotlight at the driver's A-pillar.
  p.line(graphite,.017,[[-.787,1.045,-.783],[-.901,1.126,-.719]],1)
  p.oval(graphite,.069,.068,.064,-.905,1.15,-.714)
  p.add(new T.CylinderGeometry(.057,.057,.019,16).rotateX(Math.PI/2),alloy,-.905,1.15,-.759)
  return p.fabric(new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.46,metalness:.29})).children[0] as T.Mesh
}

// Only the lamp intensities change. Cruisers share geometry, atlas and
// reflectors without introducing point lights or extra shadow passes.
function kit() {
  const p = new Parts()
  for (const side of [-1,1]) {
    const lens = material(side < 0 ? 0x77010c : 0x021b72,.31,.132)
    lens.emissive.setHex(side < 0 ? 0xff1021 : 0x0c55ff)
    lens.toneMapped = false
    for (let i=0;i<5;i++)p.box(lens,.087,.067,.248,side*(.191+.092*i),1.551,.23)
    for (const depth of [-1,1])p.box(lens,.436,.01,.032,side*.376,1.599,.23+.081*depth)
    p.box(lens,.18,.049,.037,side*.186,.517,-2.269)
    p.box(lens,.171,.039,.023,side*.456,.386,2.246)
  }
  return [hardware(), markings(), ...p.build().children] as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>[]
}
let shared: ReturnType<typeof kit> | undefined

// A soft glow immediately around the lenses. Tiny camera-facing quads
// share a single draw call, with depth testing to hide the far side.
function halos() {
  const geometry = new T.BufferGeometry()
  const xyz:number[]=[], uv:number[]=[], sign:number[]=[]
  for (const side of [-1,1]) for (const depth of [-1,1]) {
    for (const x of [.246,.49]) for (const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]) {
      xyz.push(side*x,1.56,.23+depth*.134)
      uv.push(u,v)
      sign.push(side)
    }
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setAttribute('side',new T.Float32BufferAttribute(sign,1))
  const mat = new T.ShaderMaterial({
    transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    uniforms:{ wave:{value:0} },
    vertexShader:`
      attribute float side;
      varying vec2 lens;
      varying float hand;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position,1.);
        mv.xy += uv * vec2(.323,.212);
        gl_Position = projectionMatrix * mv;
        lens = uv;
        hand = side;
      }`,
    fragmentShader:`
      uniform float wave;
      varying vec2 lens;
      varying float hand;
      void main() {
        vec3 c = hand < 0. ? vec3(1.,.02,.05) : vec3(.025,.24,1.);
        float glow = pow(max(0.,1.-length(lens)),2.3);
        gl_FragColor = vec4(c,glow*(.22-.19*hand*wave));
      }`,
  })
  return new T.Mesh(geometry,mat)
}

export function policeTrim() {
  const group = new T.Group()
  group.name = 'Patrol markings'
  const [body, decals, red, blue] = (shared ??= kit()).map(mesh => mesh.clone())
  red.material = red.material.clone()
  blue.material = blue.material.clone()
  const glow = halos()
  const steady = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
  group.add(body,decals,red,blue,glow)
  for (const o of group.children) o.castShadow=false
  // A slow, continuous crossfade, with no blackout or hard-edged pulses.
  function update(elapsed:number) {
    const wave = steady ? 0 : Math.cos(elapsed * Math.PI * 1.36)
    red.material.emissiveIntensity = 1.06 + wave * .963
    blue.material.emissiveIntensity = 1.06 - wave * .963
    glow.material.uniforms.wave.value = wave
  }
  update(0)
  return {group,update}
}
