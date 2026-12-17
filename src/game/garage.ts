import * as T from 'three'
import { Parts, material, type Point } from './geometry'

// Body coordinates are relative to the driver's seat. Lift the shared cabin
// with the shell, leaving the contact patches on the same ground plane.
export const models = {
  sport:    { name:'Canyon · Sport coupe', lift:0, tire:1, axle:1.385, width:.99, length:2.325, power:1 },
  electric: { name:'Ion · Electric sedan', lift:.06, tire:1, axle:1.46, width:.98, length:2.39, power:1.17 },
  pickup:   { name:'Ridge · Pickup', lift:.355, tire:1.19, axle:1.63, width:1.04, length:2.69, power:.79 },
  trail:    { name:'Summit · 4×4', lift:.32, tire:1.17, axle:1.455, width:1.025, length:2.47, power:.72 },
}
export type Model=keyof typeof models

function cargoRack(p:Parts,y:number,trim:T.Material,dark:T.Material,metal:T.Material,lamp:T.Material) {
  // Slatted floor, raised side rails, tie-downs and a recessed LED bar.
  const corners:Point[]=[[-.663,0,-.314],[.663,0,-.314],[.732,0,-.232],[.732,0,1.847],
    [.654,0,1.929],[-.654,0,1.929],[-.732,0,1.847],[-.732,0,-.232],[-.663,0,-.314]]
  for(const h of [.101,.216]){
    const rail=corners.map(([x,,z]):Point=>[x,y+h,z])
    for(let i=1;i<rail.length;i++)p.line(trim,.023,[rail[i-1],rail[i]],1)
  }
  for(let i=-4;i<=4;i++)p.box(dark,.064,.032,2.189,.145*i,y+.107,.807)
  for(const s of [-1,1]){
    for(const z of [-.18,.259,1.406,1.799]){
      p.box(trim,.032,.126,.075,s*.73,y+.154,z,.009)
      p.box(metal,.012,.026,.031,s*.751,y+.15,z,.004)
    }
    for(const z of [.125,1.577])p.box(dark,.068,.086,.163,s*.615,y+.061,z,.019)
  }
  for(const z of [-.18,.377,1.238,1.823])p.box(trim,1.449,.042,.059,0,y+.099,z,.013)
  p.box(trim,1.322,.125,.091,0,y+.152,-.322,.022)
  p.box(dark,1.261,.084,.022,0,y+.152,-.367,.009)
  for(let i=-9;i<=9;i++)p.box(lamp,.047,.043,.016,i*.064,y+.15,-.384)
}

function spareWheel(p:Parts,back:number,dark:T.Material,trim:T.Material,metal:T.Material) {
  // Rear carrier with exposed tread blocks, two rim lips and five lug nuts.
  const cx=.115, cy=.634
  const disk=(mat:T.Material,r:number,d:number,offset:number)=>{
    p.add(new T.CylinderGeometry(r,r,d,36).rotateX(Math.PI/2),mat,cx,cy,back+offset)
  }
  p.box(dark,.463,.444,.091,cx,cy,back+.062,.043)
  disk(trim,.367,.123,.079)
  p.add(new T.TorusGeometry(.307,.068,12,44),trim,cx,cy,back+.098)
  disk(dark,.26,.067,.113)
  for(const r of [.245,.23])p.add(new T.TorusGeometry(r,.008,6,32),metal,cx,cy,back+.149)
  for(let i=0;i<40;i++){
    const a=2*Math.PI*i/40,x=Math.cos(a),y=Math.sin(a)
    p.box(trim,.029,.043,.16,cx+x*.37,cy+y*.37,back+.074,0,a)
    p.box(dark,.033,.037,.021,cx+x*.349,cy+y*.349,back+.153,0,a)
  }
  disk(metal,.074,.017,.157)
  disk(trim,.051,.016,.169)
  for(let i=0;i<5;i++){
    const a=2*Math.PI*i/5,x=Math.cos(a),y=Math.sin(a)
    for(const side of [-1,1]){
      p.box(metal,.191,.026,.015,cx+x*.14-y*.032*side,cy+y*.14+x*.032*side,back+.156,.005,a+side*.299)
    }
    p.add(new T.CylinderGeometry(.008,.008,.016,6).rotateX(Math.PI/2),metal,cx+x*.059,cy+y*.059,back+.17)
  }
}

export function coachwork(p:Parts,style:Exclude<Model,'sport'>,paint:T.Material,glass:T.Material,
    trim:T.Material,lamp:T.Material,tails:T.Material,reverse:T.Material,plate:T.Material){
  const {lift,tire,axle,width,length}=models[style]
  const ev=style==='electric', truck=style==='pickup', trail=style==='trail'
  const w=width-.065, front=-length+.09, back=length-(trail?.184:.09)
  const arch=tire*.348+.068, hub=tire*.348-lift, sill=ev?.112:-.036
  const belt=ev?.839:truck?.89:.865, roof=ev?1.404:1.515
  const dark=material(0x0d1217,.34,.35), metal=material(0x939a9c,.265,.78)
  const amber=new T.MeshStandardMaterial({color:0xd57911,emissive:0xeb790a,emissiveIntensity:.43})
  dark.side=metal.side=T.DoubleSide
  const shade=material(0x17232d,.18,.42)
  shade.side=T.DoubleSide
  const beltAt=(z:number)=>ev?belt+.027*z-.144*Math.max(0,-z-1.21)**1.7-.123*Math.max(0,z-1.9)**1.5:belt-.046*Math.max(0,-z-1.4)
  const widthAt=(z:number)=>w+.025*Math.cos((Math.abs(z)-axle)*2.4)-(ev?.21:.14)*Math.max(0,Math.abs(z)-length+.59)**2
  const cap=ev?1.03:truck?.84:2.075
  const wind=ev?-1.292:-.976, header=ev?-.183:-.505, rear=truck?1.045:ev?2.01:back-.05
  const upper=ev?.68:.776
  const {lerp,smoothstep}=T.MathUtils
  // A continuous rake across windshield, panoramic roof and liftback. The
  // same edge drives the side glass, weather seals and the roof sections.
  function crown(z:number) {
    const ahead=z<.382
    const t=ahead?(.382-z)/(.382-wind):(z-.382)/(rear-.382)
    return lerp(roof-.03,beltAt(ahead?wind:rear),t*t*(ahead?1.095-.095*t:1.37-.37*t))
  }
  const shoulder=(z:number)=>widthAt(z)*.914
  const roofX=(z:number)=>ev?lerp(shoulder(z),upper,(crown(z)-beltAt(z))/.516):upper
  const roofY=(z:number)=>ev?crown(z):roof-.039
  const canopy=[wind,header,cap,rear]
  for(const [a,b] of [[wind,header],[header,cap],[cap,rear]]){
    for(let i=1;i<12;i++)canopy.push(lerp(a,b,i/12))
  }
  canopy.sort((a,b)=>a-b)
  p.box(trim,1.513,.24,length*2-.27,0,sill+.077,0,.07)
  // Model both wheel cutouts in the longitudinal sections, not dark discs
  // painted over the side panels. Place the inner liners behind the tires.
  const zs=[front,back,wind,rear,header,cap]
  for(let i=1;i<49;i++)zs.push(front+(back-front)*i/49)
  for(const end of [-axle,axle]){
    zs.push(end-arch-.008,end+arch+.008)
    for(let i=0;i<=24;i++)zs.push(end+arch*Math.cos(Math.PI*i/24))
  }
  zs.sort((a,b)=>a-b)
  for(const s of [-1,1]){
    const outer=(z:number)=>s*widthAt(z)
    p.surface(paint,zs.map((z):Point[]=>{
      const x=outer(z),y=beltAt(z)
      const d=Math.abs(Math.abs(z)-axle)
      const low=d>arch+.001?sill:hub+Math.sqrt(Math.max(0,arch*arch-d*d))
      const span=Math.max(.001,y-low)
      return [[x*.898,low,z],[x*.967,low+.011,z],[x*.991,low+span*.189,z],
        [x*.997,low+span*.397,z],[x,low+span*.729,z],[x*.993,y-Math.min(.117,span*.183),z],
        [x*.982,y-Math.min(.059,span*.128),z],[x*.958,y-Math.min(.022,span*.05),z],[x*.914,y,z]]
    }))
    for(const axleZ of [-axle,axle]){
      const lip:Point[]=Array.from({length:25},(_,i)=>{
        const a=i*Math.PI/24,z=axleZ+arch*Math.cos(a)
        return [outer(z),hub+arch*Math.sin(a),z]
      })
      const hem=sill+(ev?.039:.016)
      lip.unshift([lip[0][0],hem,lip[0][2]+.019])
      lip.push([lip.at(-1)![0],hem,lip.at(-1)![2]-.019])
      p.line(ev?paint:trim,ev?.016:truck?.046:.059,lip,36)
      p.surface(trim,lip.map(([x,y,z]):Point[]=>[[x,y,z],[s*.637,y,z]]))
      if(!ev) {
        const fender = lip.map(([x,y,z]):Point=>[x+s*.028,y+(y-hub)*.081,z+(z-axleZ)*.081])
        p.line(truck?paint:dark,truck?.038:.033,fender,36)
        for(let i=3;i<=23;i+=4){
          const [x,y,z]=fender[i]
          if(trail)p.add(new T.CylinderGeometry(.012,.012,.009,6).rotateZ(Math.PI/2),metal,x+s*.033,y,z)
        }
        p.box(trim,.253,.205,.037,s*(w-.088),sill-.039,axleZ+arch+.056,.012)
      }
    }
    p.box(trim,.115,.089,2*(axle-arch),s*w,sill+.029,0,.027)
    if(!ev){
      const step=2*(axle-arch)-.064
      p.box(metal,.155,.039,step,s*(w+.034),sill-.018,0,.017)
      p.box(trim,.157,.027,step-.038,s*(w+.034),sill+.009,0,.011)
      for(let i=-6;i<=6;i++)p.box(dark,.064,.009,.017,s*(w+.061),sill+.025,i*.134)
      p.box(dark,.044,.143,step+.092,s*(w-.012),sill+.138,0,.016)
      p.box(truck?metal:paint,.028,.013,step-.07,s*(w+.011),sill+.137,0)
    }
    const base=(z:number):Point=>[s*shoulder(z),beltAt(z),z]
    const high=(z:number):Point=>[s*roofX(z),roofY(z),z]
    const mid=ev?.39:.38
    const glassEdge=[base(wind),high(header),high(cap),base(rear)]
    if(ev){
      p.surface(glass,canopy.map(z=>[base(z),high(z)]))
      p.line(dark,.031,canopy.map(high),48)
      p.line(paint,.042,canopy.filter(z=>z>=cap).map(high),18)
      p.line(metal,.007,canopy.map(z=>[s*(roofX(z)+.029),roofY(z)+.009,z]),48)
      const pillar=(z:number):Point=>[s*(roofX(z)+.011),roofY(z),z]
      p.surface(dark,[[base(1.322),base(1.422)],[pillar(1.089),pillar(1.171)]])
    }else{
      p.surface(glass,[[base(wind),base(mid),base(rear)],[high(header),high(mid),high(cap)]])
      for(let i=0;i<3;i++)p.line(paint,i===2?.062:.044,[glassEdge[i],glassEdge[i+1]],1)
      p.line(trim,.018,[[s*.812,roof-.083,header],[s*.812,roof-.083,cap]],1)
    }
    p.line(dark,.022,canopy.map(base),40)
    p.line(metal,.006,canopy.map(z=>[s*(shoulder(z)+.02),beltAt(z)+.01,z]),40)
    for(const z of (trail?[mid,1.332]:[mid])){
      const column=(h:number):Point=>[s*lerp(shoulder(z)+.014,roofX(z)+.021,h),lerp(beltAt(z),roofY(z),h),z]
      p.surface(dark,[0,1].map(h=>[-1,1].map((i):Point=>[column(h)[0],column(h)[1],z+i*.064-h*.033])))
      p.line(trim,.017,[column(0),column(1)],1)
    }
    const end=ev?1.289:truck?.983:1.349
    for(const z of [ev?-.949:wind+.154,mid,end]){
      const overWheel=z+arch>axle
      const floor=overWheel?hub+Math.sqrt(Math.max(0,(arch+.022)**2-(z-axle)**2)):sill+.112
      const y=beltAt(z), x=outer(z)
      const crease:Point[]=[[x*.919,y+.002,z],[x*.982,y-.046,z],[x*.997,y-.092,z]]
      if(overWheel)crease.push([x,floor,z])
      else crease.push([x*1.002,y-.201,z],[x*1.002,(y+floor)*.5,z],[x*.995,floor,z])
      p.line(dark,.005,crease,11)
    }
    for(const z of [mid-.203,end-.202]){
      p.box(trim,.03,ev?.032:.046,.19,outer(z),beltAt(z)-.146,z,.014)
      p.box(ev?metal:paint,.032,ev?.016:.028,.153,outer(z)*1.013,beltAt(z)-.142,z,.008)
    }
    p.line(trim,.029,[base(wind+.17),[s*(w+.102),belt+.071,wind+.244]],3)
    p.box(ev?paint:trim,.219,ev?.105:.144,.162,s*(w+.098),belt+.09,wind+.249,.047)
    p.box(metal,.171,.079,.019,s*(w+.1),belt+.09,wind+.329,.008)
    p.box(trim,.185,.018,.021,s*(w+.101),belt+.082,wind+.168,.006)
    p.box(lamp,.136,.009,.014,s*(w+.121),belt+.082,wind+.155,.004)
    // Cowl seam, side crease, fender marker and quarter panel below the lamp.
    const hood=zs.filter(z=>z<=wind)
    p.line(dark,.004,hood.map(z=>[outer(z)*.754,beltAt(z)+.009,z]),27)
    p.line(paint,ev?.008:.016,hood.map(z=>[outer(z)*.622,beltAt(z)+.018,z]),27)
    p.line(paint,.008,zs.filter(z=>Math.abs(z)<axle+.259).map(z=>[outer(z)*.991,beltAt(z)-.071,z]),43)
    p.box(amber,.023,.028,.171,outer(front+.256),beltAt(front+.256)-.143,front+.256,.006)
    if(!ev){
      const z=-axle+arch+.119
      p.box(dark,.029,.122,.219,outer(z),beltAt(z)-.186,z,.014)
      for(let i=-1;i<=1;i++)p.box(truck?metal:trim,.032,.018,.178,outer(z)+s*.011,beltAt(z)-.184+i*.029,z)
      for(const h of [.376,.674]){
        if(trail)for(const hinge of [mid+.028,-.789])p.box(trim,.038,.052,.106,outer(hinge),h,hinge,.012)
      }
    }
    if(!ev){
      p.box(trim,.061,.075,cap-header-.09,s*.68,roof+.071,(cap+header)/2,.025)
      for(const z of [header+.109,cap-.109])p.box(trim,.085,.076,.156,s*.68,roof+.022,z,.02)
    }
  }
  const cross=(z:number,y:number,x:number,rise:number):Point[]=>[-1,-.91,-.72,0,.72,.91,1].map(k=>[x*k,y+rise*(1-k*k),z])
  const deck=(z:number)=>cross(z,beltAt(z),shoulder(z),.032)
  const top=(z:number)=>cross(z,roof-.039,upper,.066)
  p.surface(paint,zs.filter(z=>z<=wind).map(deck))
  if(ev) {
    const topAt=(z:number)=>cross(z,crown(z),roofX(z),.032+.039*smoothstep(crown(z),belt,roof))
    p.surface(glass,canopy.filter(z=>z<=header).map(topAt))
    p.surface(shade,canopy.filter(z=>z>=header&&z<=cap).map(topAt))
    p.surface(glass,canopy.filter(z=>z>=cap).map(topAt))
    for(const z of [wind,header,cap,rear])p.line(trim,.017,topAt(z))
  } else {
    p.surface(glass,[deck(wind),cross((wind+header)/2,(roof+beltAt(wind))*.5,(upper+widthAt(wind)*.918)/2,.059),top(header)])
    p.surface(paint,[top(header),top(cap)])
    p.surface(glass,[top(cap),deck(rear)])
    p.line(trim,.026,deck(wind))
    p.line(trim,.027,top(cap))
    p.line(paint,.027,top(header))
  }
  // Wipers parked just above the windshield base.
  for(const x of [-.293,.337]){
    const y=beltAt(wind)+.073
    p.line(dark,.009,[[x-.219,y-.022,wind+.011],[x+.132,y+.013,wind+.051]],1)
    p.line(trim,.014,[[x-.272,y+.018,wind+.04],[x+.253,y+.045,wind+.063]],1)
  }
  if(!truck)p.surface(paint,zs.filter(z=>z>=rear).map(deck))
  if(truck){
    // Open lined bed, capped rails, rear cab bulkhead and fluted load floor.
    p.box(paint,1.82,.72,.115,0,.52,rear,.039)
    p.box(trim,1.72,.13,1.49,0,.372,1.841,.042)
    for(let i=-7;i<=7;i++)p.box(dark,.071,.05,1.39,i*.105,.448,1.82)
    for(const s of [-1,1]){
      p.box(trim,.152,.484,1.495,s*.829,.667,1.832,.032)
      p.box(trim,.192,.064,1.584,s*.872,.906,1.815,.027)
      p.box(dark,.302,.233,.98,s*.681,.495,axle,.091)
      p.box(metal,.027,.036,1.339,s*.746,.813,1.819,.008)
      for(const z of [1.259,2.427]){
        p.box(metal,.127,.029,.069,s*.858,.936,z,.009)
        p.box(dark,.089,.019,.036,s*.858,.954,z,.007)
      }
      p.line(trim,.009,[[s*.701,belt-.04,rear+.009],[s*.765,belt-.084,rear+.056],
        [s*.959,belt-.112,rear+.066],[s*.973,sill+.053,rear+.066]],9)
      p.line(trim,.012,[[s*.227,belt+.049,rear+.012],[s*.221,roof-.073,cap+.03]],1)
    }
    p.box(trim,1.75,.514,.132,0,.659,back-.05,.032)
    p.box(tails,.34,.049,.037,0,roof-.052,cap+.032,.014)
    p.box(trim,.466,.025,.041,0,roof-.074,cap+.026,.009)
    p.box(trim,.466,.025,.041,0,belt+.056,rear+.008,.009)
  }else{
    for(const s of [-1,1])p.box(trim,.285,.236,.151,.416*s,1.075,1.223,.06)
    p.box(trim,1.319,.448,.239,0,.788,1.31,.104)
    if(trail){
      p.box(paint,1.61,.059,.195,0,roof,cap+.052,.026)
      p.box(tails,.622,.021,.029,0,roof-.044,cap+.063,.007)
      p.box(trim,1.604,.081,.085,0,belt+.013,rear-.009,.018)
      p.line(trim,.013,[[0,belt+.037,rear+.006],[.201,belt+.122,rear-.017],[.466,belt+.134,rear-.018]],5)
      cargoRack(p,roof,trim,dark,metal,lamp)
      spareWheel(p,back,dark,trim,metal)
    }else{
      const lip=(z:number)=>cross(z,beltAt(back)+.031,.832,.021)
      p.surface(trim,[lip(back-.127),lip(back+.067)])
      p.line(trim,.016,lip(back+.067),24)
      p.box(trim,.571,.039,.033,0,crown(cap)+.027,cap+.06,.011)
      p.box(tails,.534,.016,.027,0,crown(cap)+.033,cap+.076,.007)
    }
  }
  // Front mask and lighting.
  const nose=beltAt(front)
  p.box(paint,w*1.922,nose-sill,.294,0,(nose+sill)/2,front+.119,.089)
  p.box(trim,w*1.96,.122,.216,0,sill+.065,front+.036,.05)
  p.box(dark,ev?1.35:1.213,ev?.135:.406,.063,0,ev?.279:nose-.255,front-.038,.03)
  if(!ev){
    if(truck){
      for(let i=-2;i<=2;i++)p.box(metal,1.14,.031,.033,0,nose-.247+i*.073,front-.073,.009)
      p.box(metal,1.174,.035,.038,0,nose-.448,front-.069,.01)
      for(let i=-4;i<=4;i++)p.box(trim,.013,.308,.017,i*.117,nose-.247,front-.069)
    }else{
      for(let i=-4;i<=4;i++)p.box(trim,.05,.343,.038,i*.129,nose-.251,front-.071,.016)
      for(let i=-2;i<=2;i++)p.box(trim,1.114,.014,.02,0,nose-.251+i*.066,front-.063)
    }
    p.box(trim,1.934,.206,.158,0,.161,front+.001,.046)
    p.box(truck?metal:dark,1.136,.129,.052,0,.167,front-.058,.019)
    p.box(dark,.64,.075,.018,0,.174,front-.087,.023)
    p.box(metal,.905,.126,.172,0,.011,front+.022,.031)
    for(let i=-2;i<=2;i++)p.box(dark,.056,.054,.012,i*.139,.013,front-.065,.009)
    for(const x of [-.41,0,.41])p.box(amber,.069,.024,.021,x,nose-.081,front-.078,.008)
  }else{
    for(let i=-1;i<=1;i++)p.box(trim,1.248,.017,.022,0,.287+i*.037,front-.064,.005)
    p.line(trim,.008,[[-.799,nose-.046,front-.049],[-.218,nose-.071,front-.038],[.218,nose-.071,front-.038],[.799,nose-.046,front-.049]],12)
  }
  // The same small two-peak emblem sits on each nose and tailgate.
  const badge=(x:number,y:number,z:number)=>{
    p.line(metal,.009,[[x-.077,y-.018,z],[x-.029,y+.025,z],[x+.023,y-.018,z]],2)
    p.line(metal,.009,[[x-.012,y-.014,z],[x+.026,y+.018,z],[x+.077,y-.017,z]],2)
  }
  badge(0,ev?nose-.128:nose-.24,front-.002-(ev?.03:.089))
  for(const s of [-1,1]){
    if(ev){
      p.box(trim,.493,.082,.077,s*.573,nose-.058,front-.026,.033,s*.099)
      p.box(lamp,.423,.022,.022,s*.57,nose-.045,front-.07,.009,s*.099)
      p.line(lamp,.014,[[s*.763,nose-.023,front-.076],[s*.861,nose+.006,front+.026],[s*.906,.622,front+.244]],10)
      p.box(trim,.128,.193,.049,s*.763,.316,front-.025,.023,s*-.27)
      p.box(lamp,.092,.016,.016,s*.754,.368,front-.052,.008)
      for(let i=0;i<4;i++)p.box(lamp,.036,.014,.014,s*(.554+i*.052),nose-.072+i*.005,front-.068,.004)
    }else{
      p.box(dark,.236,.096,.028,s*.734,.166,front-.072,.026)
      p.box(lamp,.146,.044,.016,s*.734,.166,front-.087,.012)
      p.box(trim,.393,.224,.216,s*.799,.158,front+.061,.044)
      p.box(amber,.051,.037,.111,s*.99,.195,front+.071,.011)
      p.add(new T.TorusGeometry(.042,.011,6,16).scale(.721,1,1),metal,s*.492,.106,front-.086)
      p.box(trim,.369,.384,.066,s*.763,nose-.239,front-.043,.031)
      if(truck){
        for(const y of [nose-.085,nose-.368])p.box(lamp,.288,.04,.032,s*.761,y,front-.08,.016)
        p.box(lamp,.041,.303,.032,s*.884,nose-.224,front-.08,.016)
        p.box(amber,.201,.052,.022,s*.728,nose-.224,front-.081,.015)
      }else{
        for(const [r,m] of [[.151,metal],[.138,dark],[.111,shade],[.063,lamp]] as const)
          p.add(new T.CylinderGeometry(r,r,.018,32).rotateX(Math.PI/2),m,s*.748,nose-.225,front-.094+r*.096)
        p.add(new T.TorusGeometry(.111,.012,8,32),lamp,s*.748,nose-.225,front-.091)
        p.box(amber,.04,.233,.033,s*.908,nose-.234,front-.082,.014)
      }
    }
  }
  // Tailgate stamping, valance, plate recess, running & reversing lights.
  p.box(paint,1.905*w,beltAt(back)-sill,.163,0,(beltAt(back)+sill)/2,back-.042,.063)
  p.box(trim,w*1.957,.157,.21,0,sill+.09,back-.016,.054)
  p.box(ev?trim:metal,1.61,.04,.126,0,sill+.155,back+.033,.015)
  const plateX=trail?-.494:0,plateY=trail?.466:.419
  p.box(trim,trail?.441:.511,.229,.054,plateX,plateY,back+.028,.026)
  p.box(plate,.392,.182,.013,plateX,plateY,back+.061)
  const releaseX=trail?-.505:0
  p.box(trim,ev?1.73:trail?.295:.422,ev?.087:.08,.042,releaseX,belt-.122,back+.039,.021)
  if(ev)p.box(tails,1.676,.021,.014,0,belt-.109,back+.066,.006)
  if(!ev)p.box(metal,trail?.199:.328,.019,.012,releaseX,belt-.13,back+.068,.005)
  badge(releaseX,ev?.614:.637,back+.044)
  if(ev){
    p.box(dark,1.231,.062,.142,0,sill+.032,back+.027,.02)
    for(let i=-3;i<=3;i++)p.box(trim,.024,.074,.198,i*.147,sill+.019,back-.002,.008)
  }else{
    p.box(trim,1.921,.149,.176,0,.129,back+.001,.041)
    p.box(truck?metal:dark,1.587,.069,.094,0,.152,back+.057,.017)
    p.box(trim,.221,.15,.232,0,.018,back+.006,.033)
    p.box(metal,.093,.083,.056,0,.015,back+.098,.008)
    p.box(dark,.071,.056,.029,0,.015,back+.113,.005)
    p.box(dark,1.365,.016,.017,0,.227,back+.037,.006)
    if(truck){
      p.box(trim,1.616,.061,.142,0,.912,back-.026,.019)
      p.box(dark,.834,.016,.023,0,.691,back+.043,.003)
      p.box(metal,.619,.008,.029,0,.682,back+.042)
    }
  }
  for(const s of [-1,1]){
    const x=s*(w-.124)
    if(ev){
      p.line(trim,.026,[[s*.493,belt-.151,back+.056],[x,belt-.146,back+.062],[s*.876,belt-.129,back-.017],[s*.929,belt-.113,back-.329]])
      p.line(tails,.019,[[s*.493,belt-.151,back+.069],[x,belt-.146,back+.073],[s*.886,belt-.129,back-.017],[s*.942,belt-.113,back-.329]])
      p.box(reverse,.157,.016,.015,s*.652,.641,back+.046)
      p.line(dark,.005,[[s*.734,.656,back+.043],[s*.665,.471,back+.043],[s*.588,.383,back+.043],[s*.293,.36,back+.043],[0,.36,back+.043]])
    }else{
      p.box(trim,.014,.651,.014,s*.662,.549,back+.039,.004)
      p.box(dark,.241,.021,.043,s*.795,.245,back+.037,.006)
      p.box(trim,.268,.066,.118,s*.807,.066,back+.037,.016)
      for(const z of [0,.051])p.box(dark,.188,.013,.018,s*.797,.211,back+z)
      if(truck){
        p.box(paint,.35,.213,.041,s*.465,.458,back+.029,.017)
        p.box(metal,.168,.031,.014,s*.512,.379,back+.056,.004)
        for(const dx of [-.034,0,.034])p.box(trim,.014,.019,.005,s*.512+dx,.38,back+.065)
      }else{
        for(const y of [.359,.768])p.box(trim,.182,.042,.053,s*.622,y,back+.058,.011)
      }
      p.box(dark,.236,.507,.084,x,.567,back+.02,.032)
      for(const dx of [-.068,.068])p.box(tails,.038,.385,.023,x+dx,.57,back+.069,.01)
      for(const y of [.389,.752])p.box(tails,.143,.041,.023,x,y,back+.069,.012)
      p.box(reverse,.101,.061,.023,x,.549,back+.069,.014)
      p.box(amber,.079,.069,.021,x,.651,back+.069,.009)
    }
    p.box(tails,.149,.029,.022,s*.724,ev?sill+.085:.144,back+(ev?.086:.109),.01)
  }
}
