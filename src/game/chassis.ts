import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { Parts, material, type Point } from './geometry'

export const axle = 1.385
export const radius = .348

// One small linear height/albedo tile for all four tires. Roll it with the
// rubber, including the notches across the shoulders. Let mipmaps take out
// the fine sipes first when the wheel gets small on screen.
function tireRubber() {
  const size=256, pixels=new Uint8Array(size*size*4)
  const gap=(v:number)=>Math.abs(v-Math.round(v))
  const {smoothstep}=T.MathUtils
  for(let j=0;j<size;j++){
    const across=(j+.5)/size-.5
    const width=Math.abs(across)
    for(let i=0;i<size;i++){
      const along=(i+.5)/size
      const slot=along*7+(across<0?.46:0)
      const shoulder=gap(slot+width*1.94)
      const block=gap(slot-width*3.2-.25)
      const line=width<.054 ? 1 : width<.17 ? block : shoulder
      const cut=1-smoothstep(line,.045,.098)
      const fine=1-smoothstep(gap(slot+width*2.32+.36),.009,.034)
      const channel=1-smoothstep(Math.min(Math.abs(width-.054),Math.abs(width-.17)),.009,.016)
      const tread=(.9-.74*Math.max(channel,cut)-.24*fine)
      const flank=.58+.085*Math.cos(width*210)+.09*smoothstep(gap(along*45),.12,.32)
      const value=255*T.MathUtils.clamp(T.MathUtils.lerp(tread,flank,smoothstep(width,.304,.354)),.08,1)
      const k=(j*size+i)*4
      pixels[k]=pixels[k+1]=pixels[k+2]=value
      pixels[k+3]=255
    }
  }
  const map=new T.DataTexture(pixels,size,size)
  map.wrapS=T.RepeatWrapping
  map.repeat.x=8
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.anisotropy=4
  map.needsUpdate=true
  return new T.MeshStandardMaterial({name:'Tread',color:0x373a3e,roughness:.84,map,bumpMap:map,bumpScale:.004})
}

function rubber(p: Parts) {
  // True longitudinal channels with the texture running across the lips.
  // The third component is the distance across the *unrolled* tire.
  const section=[
    [0,radius,0],[.02,radius,.043],[.022,.34,.047],[.029,.34,.061],[.031,radius,.065],
    [.073,.347,.158],[.075,.339,.163],[.082,.339,.177],[.084,.347,.182],
    [.112,.344,.241],[.126,.34,.275],[.137,.329,.307],
    [.144,.314,.353],[.146,.296,.403],[.145,.284,.449],[.137,.267,.5],
  ]
  const profile=[...section.slice(1).reverse().map(([x,r,t])=>[-x,r,-t]),...section]
  const skin=new T.LatheGeometry(profile.map(([x,r])=>new T.Vector2(r,x)),56)
  const uv=skin.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setY(i,.5+profile[i%profile.length][2])
  p.add(skin.rotateZ(-Math.PI/2),tireRubber())
}

export function wheelAssembly() {
  const black=material(0x272a2f,.38,.35)
  const spoke=material(0x666e76,.33,.58)
  const rotor=material(0x888689,.48,.54)
  const rim=material(0xe5e9ee,.24,.56)
  const p=new Parts()
  const disc=(mat:T.Material,r:number,depth:number,x:number)=>
    p.add(new T.CylinderGeometry(r,r,depth,r>.15?48:24).rotateZ(Math.PI/2),mat,x)
  const ring=(mat:T.Material,r:number,thickness:number,x:number)=>
    p.add(new T.TorusGeometry(r,thickness,5,r>.22?48:r>.08?32:20).rotateY(Math.PI/2),mat,x)
  rubber(p)
  disc(black,.269,.134,.008)
  // Barrel, stepped machined bead, molded sidewall ridges.
  p.add(new T.CylinderGeometry(.259,.259,.094,52,1,true).rotateZ(Math.PI/2),black,.106)
  ring(spoke,.255,.013,.14)
  ring(rim,.264,.0038,.151)
  ring(black,.28,.0025,.145)
  ring(black,.313,.0016,.143)
  disc(rotor,.214,.014,.091)
  disc(black,.11,.024,.103)
  ring(spoke,.205,.002,.099)
  ring(spoke,.126,.0025,.1)
  for(let i=0;i<16;i++)for(let j=0;j<3;j++){
    const angle=i*Math.PI/8+j*.081,r=.197-.023*j
    p.add(new T.CircleGeometry(.005,6).rotateY(Math.PI/2),black,.099,r*Math.cos(angle),r*Math.sin(angle))
  }
  // Forged Y spokes. Each section specifies radius, offset from the
  // spoke axis, half width and axial depth. The bright bevels form a
  // continuous highlight out to the rim even under diffuse lighting.
  for(let i=0;i<5;i++){
    const angle=i*Math.PI*.4,cos=Math.cos(angle),sin=Math.sin(angle)
    const point=(x:number,r:number,t:number):Point=>[x,cos*r-sin*t,sin*r+cos*t]
    for(const sign of [-1,1]){
      const path=[
        [.051,.014,.017,.163],[.088,.015,.016,.17],[.135,.026,.013,.183],
        [.204,.052,.011,.179],[.25,.061,.015,.157]
      ]
      const rows=path.map(([r,t,w,x])=>{
        const mid=t*sign
        return [point(.133,r,mid-w),point(x-.006,r,mid-w),point(x,r,mid-w+.005),
          point(x,r,mid+w-.005),point(x-.006,r,mid+w),point(.133,r,mid+w)].reverse()
      })
      p.surface(spoke,rows.map(row=>row.slice(0,2)))
      p.surface(rim,rows.map(row=>row.slice(1,5)))
      p.surface(spoke,rows.map(row=>row.slice(4)))
    }
    // Recessed six-sided fasteners, not painted dots on the centre cap.
    const bolt=angle+Math.PI/5
    const y=.044*Math.cos(bolt),z=.044*Math.sin(bolt)
    p.add(new T.CylinderGeometry(.014,.014,.008,12).rotateZ(Math.PI/2),black,.165,y,z)
    p.add(new T.CylinderGeometry(.009,.009,.012,6).rotateZ(Math.PI/2),rim,.17,y,z)
  }
  disc(spoke,.067,.028,.149)
  disc(black,.033,.011,.165)
  ring(rim,.028,.002,.171)
  disc(spoke,.018,.009,.17)
  // Valve stem and paired balance marks make wheel rotation unambiguous.
  p.add(new T.CylinderGeometry(.006,.007,.031,8),black,.145,-.228)
  for(const a of [.61,.648])p.add(new T.BoxGeometry(.006,.012,.006).translate(.154,.255,0).rotateX(a),rim)
  return p.build()
}

export function wheelHubs() {
  const wheel = wheelAssembly()
  const pad=new Parts()
  const ceramic=material(0xe54a22),clip=material(0xb1b5b9),carbon=material(0x25282e)
  pad.box(ceramic,.037,.176,.084,.111,.01,.176,.014)
  for(const s of [-1,1]){
    pad.box(ceramic,.039,.051,.073,.111,.01+.052*s,.172,.009)
    pad.box(carbon,.004,.013,.042,.132,.01+.054*s,.171)
    pad.box(clip,.005,.016,.006,.133,.01+.054*s,.179)
  }
  pad.box(carbon,.003,.053,.04,.131,.01,.185)
  for(const s of [-1,1])pad.box(clip,.004,.005,.064,.133,.01+.016*s,.18)
  const caliper=pad.fabric(new T.MeshStandardMaterial({vertexColors:true,metalness:.26,roughness:.36}))
  caliper.name='Fixed brake caliper'
  const hubs = new T.Group()
  const wheels: T.Group[] = []
  for (const z of [-axle, axle]) for (const s of [-1, 1]) {
    const hub = new T.Group()
    const rolling = wheel.clone()
    rolling.name = 'Rolling tire'
    const brake=caliper.clone()
    hub.scale.x = s
    hub.position.set(s * .827, radius, z)
    hub.add(rolling, brake)
    hubs.add(hub)
    wheels.push(rolling)
  }
  return {
    hubs,
    fit(tire:number,spacing:number,track:number){
      for(const hub of hubs.children){
        const s=Math.sign(hub.position.x)
        hub.scale.set(s*tire,tire,tire)
        hub.position.set(s*track,radius*tire,Math.sign(hub.position.z)*spacing)
      }
    },
    update(distance: number, steer: number) {
      const spacing=Math.abs(hubs.children[0].position.z)
      const curvature = Math.tan(steer) / (2 * spacing)
      for (const wheel of wheels) {
        const hub = wheel.parent!
        // Ackermann geometry. The inner front wheel follows a tighter arc.
        const track = 1 - hub.position.x * curvature
        const lead = hub.position.z < 0 ? 2 * spacing * curvature : 0
        hub.rotation.y = -Math.atan2(lead, track)
        wheel.rotation.x -= distance * Math.hypot(track, lead) / (radius*hub.scale.y)
      }
    },
  }
}

export function cabin(p: Parts, trim: T.Material) {
  const leather = material(0x282429, .634, .035)
  const welt = material(0x9f4525, .6)
  const aluminum = material(0x9d9ea5, .27, .72)
  const screen = new T.MeshStandardMaterial({ color: 0x19232b, emissive: 0x143651, roughness: .21 })
  // Dashboard, center console and rear parcel shelf cover the body tub.
  p.box(trim, 1.52, .188, 1.944, 0, .594, -.041, .052)
  p.box(leather, 1.438, .195, .604, 0, .752, -.682, .082)
  p.box(trim, 1.452, .095, .984, 0, .812, 1.225, .04)
  p.box(trim, .248, .21, 1.235, 0, .692, -.032, .044)
  p.box(trim, .31, .184, .044, 0, .877, -.469, .014)
  p.box(screen, .279, .155, .02, 0, .88, -.45, .008)
  p.oval(trim, .23, .1, .172, -.372, .847, -.496)
  p.box(trim, .192, .052, .045, 0, 1.166, -.348, .019)
  p.line(trim, .009, [[0, 1.169, -.358], [0, 1.242, -.269]], 1)
  for (const s of [-1, 1]) {
    const x = .372 * s
    // Bucket seats with piping, bolsters and head restraints.
    p.add(new RoundedBoxGeometry(.474, .578, .156, 2, .073).rotateX(.192), leather, x, .756, .364)
    p.box(trim, .259, .208, .158, x, 1.105, .445, .063)
    for (const side of [-1, 1]) {
      p.box(aluminum, .021, .164, .021, x + .069 * side, 1, .433)
      p.oval(leather, .064, .242, .118, x + .206 * side, .838, .317)
      p.line(welt, .003, [[x + .207 * side, .714, .211], [x + .216 * side, .931, .212],
        [x + .163 * side, 1.018, .276], [x + .109 * side, 1.025, .355]], 9)
    }
    p.box(leather, .1, .252, 1.573, s * .735, .681, .071, .04)
    const belt: Point[] = [[s * .642, 1.032, .352], [s * .648, .793, .241], [s * .624, .632, .207]]
    p.line(trim, .021, belt)
  }
  // Position matches the driver's grip in the seated clip.
  const wheel = new Parts()
  wheel.add(new T.TorusGeometry(.163, .016, 8, 32), leather)
  wheel.oval(trim, .059, .054, .025, 0, 0, 0)
  wheel.box(aluminum, .309, .023, .015, 0, -.008, 0, .007)
  wheel.box(aluminum, .027, .136, .013, 0, -.09, 0, .006)
  const steering = wheel.fabric(new T.MeshStandardMaterial({ vertexColors: true, metalness: .24, roughness: .49 }))
  steering.position.set(-.372, .82, -.231)
  steering.rotation.x = -.31
  return steering
}
