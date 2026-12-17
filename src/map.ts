import {central,district,limits,middle} from './regions'
import rail from './city/network.json'
import {avenueCorners,avenueGrid,compactStreet} from './city/streetscape/avenues'
import {drawLibertyPark} from './city/liberty'
import {across,depth} from './city/arena-entry'
import {directions} from './routes'
import type {Destination} from './directory'
import type {SearchArea} from './game/patrol'
type Position={x:number,z:number}
export const places = central ? [
  {title:'Utah State Capitol',x:1.5,z:191,yaw:-.305,cameraYaw:-.008},
  {title:'City Creek Center',x:-9,z:1040,yaw:-Math.PI*.5},
  {title:'Temple Square',x:-377,z:662,yaw:Math.PI*1.5},
  {title:'Delta Center',x:-991.5,z:920.7,yaw:-2.355},
  {title:'TRAX · City Center',x:-232.9,z:1066.7,yaw:-Math.PI*.5,cameraYaw:-1.37},
  {title:'Pioneer Park',x:-962,z:1709,yaw:0},
  {title:'Washington Square',x:5,z:1982,yaw:Math.PI/2},
  {title:'Main Library',x:348,z:2008,yaw:-.52},
  {title:'Astra Tower',x:-42,z:1381,yaw:0},
  {title:'Liberty Park',x:1196.9,z:3149,yaw:Math.PI},
  {title:'University of Utah',x:3144,z:1943.5,yaw:Math.PI/2},
  {title:'Social Hall',x:-8.8,z:1011,yaw:Math.PI,cameraYaw:2.22},
  {title:'Eagle Gate',x:2.1,z:916,yaw:0},
  {title:'Memory Grove',x:220,z:343,yaw:0},
  {title:'Beer Bar',x:188,z:1375,yaw:-Math.PI/2,cameraYaw:-.99},
  {title:'Fisher Brewing Co.',x:-1019,z:2825,yaw:-Math.PI/2,cameraYaw:-.817},
  {title:'Tulie Bakery',x:1871.71,z:2585,yaw:0},
  {title:'The Avenues',x:520,z:257,yaw:Math.PI*.5}
] : district.stops
export function area({x,z}:Position) {
  if(district.key==='holladay'&&x>6850&&z>12850)return 'Mount Olympus'
  if(!central)return district.name
  if(x>-494&&x<22&&z>887&&z<1149)return 'City Creek'
  if(x>-1190&&x<-954&&z>907&&z<1127)return 'Delta Center'
  if(x>1560&&x<2150&&z>2450&&z<3390)return '9th & 9th'
  if(x>971&&x<1424&&z>3078&&z<3964)return 'Liberty Park'
  if(x>245&&x<470&&z>1886&&z<2090)return 'Library Square'
  if(x>3000&&z>-660&&z<2250)return 'University of Utah'
  if(x>360&&z<895&&z>-1450)return 'The Avenues'
  if(z<505&&x>170) return x<400?'Memory Grove':'The Avenues'
  if(z<520&&x>-825) return z<-750?'Ensign Peak':'Capitol Hill'
  if(z<610) return 'Marmalade'
  if(x< -610&&x> -1510&&z>2260&&z<3240)return 'Granary District'
  if(z>2160) return 'Central City'
  if(x<-1330) return 'The Gateway'
  if(x<-890&&z>1590) return 'Pioneer Park'
  if(x>730) return 'Central City'
  if(x<-150&&x>-660&&z<900) return 'Temple Square'
  return 'Downtown'
}

export function mapView(roads:number[][][], names:string[], radii:number[], paths:number[][][], image:HTMLImageElement,arrival:(p:Destination)=>Destination) {
  const base=document.createElement('canvas')
  const small=document.querySelector<HTMLCanvasElement>('#radar')!
  const full=document.querySelector<HTMLCanvasElement>('#atlas')!
  const extent=district
  full.width=1500;full.height=1200
  const scale=.5
  base.width=extent.width*scale
  base.height=extent.height*scale
  const ctx=base.getContext('2d')!
  ctx.fillStyle='#222830'
  ctx.fillRect(0,0,base.width,base.height)
  ctx.save()
  ctx.scale(scale,scale)
  ctx.translate(-extent.left,-extent.top)
  ctx.fillStyle='#324540'
  ctx.beginPath()
  ctx.moveTo(-149,-130)
  ctx.lineTo(130,-137)
  ctx.lineTo(150,4)
  ctx.lineTo(118,147)
  ctx.lineTo(-215,150)
  ctx.closePath()
  ctx.fill()
  for (const [x,z,w,h] of [[-1195,1637,210,212],[47,1890,172,175],[-455,677,197,207],[237,-185,88,440],[971,3078,453,886]]) ctx.fillRect(x,z,w,h)
  if(central)drawLibertyPark(ctx)
  const segments:{x:number,z:number,dx:number,dz:number,name:string}[]=[]
  const corners=avenueCorners(roads,names,radii)
  const arterial=/^(?:[1-9]\d?00 (?:South|East|West|North)|State Street|Main Street|(?:North|South|West) Temple)$/
  const anchorsByRoad=new Map<string,{x:number,z:number,angle:number}[]>()
  function makePath(segmentsList:number[][][]) {
    ctx.beginPath()
    for(const line of segmentsList){
      if(!line.length) continue
      ctx.moveTo(line[0][0],line[0][1])
      for(let i=1;i<line.length;i++) ctx.lineTo(line[i][0],line[i][1])
    }
    ctx.lineCap='round'
    ctx.lineJoin='round'
  }
  makePath(paths);ctx.strokeStyle='#89998c';ctx.lineWidth=4;ctx.stroke()
  makePath(roads);ctx.strokeStyle='#131b24';ctx.lineWidth=19;ctx.stroke()
  ctx.strokeStyle='#879098';ctx.lineWidth=12;ctx.stroke()
  const major=/Columbus Street|East Capitol Boulevard|University Street|Foothill Drive/
  makePath(roads.filter((_,i)=>major.test(names[i])||arterial.test(names[i])))
  ctx.strokeStyle='#dce0dd';ctx.lineWidth=11;ctx.stroke()
  const railWays:Record<string,number[][]>=rail.ways
  if(central)for(const service of rail.services){
    makePath(service.ways.map(id=>railWays[id]))
    ctx.strokeStyle=service.line===701?'#5ba1fa':service.line===703?'#ed586f':'#47c691'
    ctx.lineWidth=3.7
    ctx.stroke()
  }
  for(const [i,line] of roads.entries()) {
    if(!names[i]) continue
    for(let j=1;j<line.length;j++){
      const [x,z]=line[j-1]
      const dx=line[j][0]-x,dz=line[j][1]-z,name=names[i]
      segments.push({x,z,dx,dz,name})
      if(avenueGrid.test(name)||arterial.test(name)){
        if(!anchorsByRoad.has(name))anchorsByRoad.set(name,[])
        // Multiple anchors per block retain labels as either end is
        // clipped by the viewport, even on the winding upper avenues.
        const samples=Math.ceil(Math.hypot(dx,dz)/60)
        for(let k=0;k<samples;k++){
          const t=(k+.5)/samples
          anchorsByRoad.get(name)!.push({x:x+dx*t,z:z+dz*t,angle:Math.atan2(dz,dx)})
        }
      }
    }
  }
  ctx.fillStyle='#afbdba'
  ctx.fillRect(-62,-26,124,52)
  ctx.fillRect(-15,-32,30,70)
  ctx.fillStyle='#62706f'
  for(const x of [-86,50]) ctx.fillRect(x,-111,36,73)
  ctx.fillRect(-42,-159,84,36)
  ctx.restore()

  function street(p:Position) {
    if(Math.abs(across(p.x,p.z))<14){
      const d=depth(p.x,p.z)
      if(d> -85.5&&d< -71)return 'America First Atrium'
      if(d> -129&&d<= -85.5)return 'Door 5 · Northeast Plaza'
    }
    if(p.x>0&&p.z<920){
      for(const {x,z,a,b} of corners){
        if((p.x-x)**2+(p.z-z)**2<14**2)return compactStreet(a.name)+' & '+compactStreet(b.name)
      }
    }
    let name='', nearest=34*34
    for(const seg of segments) {
      const x=p.x-seg.x,z=p.z-seg.z
      const t=Math.min(1,Math.max(0,(x*seg.dx+z*seg.dz)/(seg.dx*seg.dx+seg.dz*seg.dz||1)))
      const d=(x-t*seg.dx)**2+(z-t*seg.dz)**2
      if(d<nearest){nearest=d;name=seg.name}
    }
    return name || (Math.abs(p.x)<150&&p.z<155&&p.z>-150?'Utah State Capitol':'Salt Lake City')
  }
  let source:Destination|undefined
  let pin:(Position & Partial<Destination>)|undefined
  const route=directions(roads,names,radii)
  let journey:ReturnType<typeof route>,lastPin:typeof pin,origin={x:Infinity,z:Infinity}
  function guide(p:Position,drive=true){
    if(!drive||!pin)return
    if(lastPin!==pin||Math.hypot(p.x-origin.x,p.z-origin.z)>4){
      lastPin=pin;origin={x:p.x,z:p.z}
      journey=route(p,pin)
    }
    return journey
  }
  function roadLine(g:CanvasRenderingContext2D,p:Position,dest:Position,x:(v:number)=>number,y:(v:number)=>number,
    path?:Position[]){
    g.save()
    g.lineCap='round'
    g.lineJoin='round'
    g.strokeStyle='#ffdb52'
    const connector=(a:Position,b:Position)=>{
      g.lineWidth=3;g.setLineDash([5,7]);g.beginPath()
      g.moveTo(x(a.x),y(a.z));g.lineTo(x(b.x),y(b.z));g.stroke()
    }
    if(path?.length){
      g.beginPath()
      for(const point of path)g.lineTo(x(point.x),y(point.z))
      g.lineWidth=12;g.strokeStyle='#181e25';g.stroke()
      g.lineWidth=7;g.strokeStyle='#ffdb52';g.stroke()
      connector(p,path[0])
      connector(path[path.length-1],dest)
    }else connector(p,dest)
    g.restore()
  }
  let zoom=1
  let center={...middle}
  const canvasPoint=(event:MouseEvent)=>{
    const rect=full.getBoundingClientRect()
    return {x:center.x+(event.clientX-rect.left-rect.width/2)*extent.width/rect.width/zoom,
      z:center.z+(event.clientY-rect.top-rect.height/2)*extent.height/rect.height/zoom}
  }
  const bound=()=>{
    const hx=extent.width/2/zoom,hz=extent.height/2/zoom
    center.x=Math.min(extent.left+extent.width-hx,Math.max(extent.left+hx,center.x))
    center.z=Math.min(extent.top+extent.height-hz,Math.max(extent.top+hz,center.z))
  }
  const frame=(point:Position,level:number)=>{
    zoom=Math.max(1,Math.min(16,level))
    center={x:point.x,z:point.z}
    bound()
  }
  let dragging:Position|undefined, moved=false
  let aerial=false
  const player=(g:CanvasRenderingContext2D,x:number,z:number,angle:number,size:number)=>{
    g.save()
    g.translate(x,z)
    g.rotate(angle)
    g.scale(size,size)
    g.fillStyle='#ffda56'
    g.strokeStyle='#101317'
    g.lineWidth=.17
    g.lineJoin='round'
    g.beginPath()
    g.moveTo(0,-1.2)
    g.lineTo(.84,.97)
    g.lineTo(0,.62)
    g.lineTo(-.84,.97)
    g.closePath()
    g.stroke();g.fill()
    g.restore()
  }
  function marker(g:CanvasRenderingContext2D,x:number,y:number,r:number,color:string) {
    g.beginPath();g.arc(x,y,r,0,Math.PI*2)
    g.fillStyle=color;g.fill();g.lineWidth=r*.35;g.strokeStyle='#191e24';g.stroke()
  }
  type Box={x:number,y:number,w:number,h:number}
  function gridLabels(g:CanvasRenderingContext2D,x:(p:number)=>number,y:(p:number)=>number,
    avoid:Box[],mini=false,bearing=0){
    const w=g.canvas.width,h=g.canvas.height
    g.save()
    g.font=mini?'700 23px Barlow':'700 25px Barlow'
    g.textAlign='center';g.textBaseline='middle';g.lineJoin='round'
    g.strokeStyle='#111b22';g.lineWidth=mini?6:5;g.fillStyle='#eef5f4'
    let count=0
    for(const [name,anchors] of anchorsByRoad){
      const local=avenueGrid.test(name)
      if(mini&&!local)continue
      const letter=name.endsWith(' Street')||name.endsWith('Temple')&&name.startsWith('West')||/ (?:West|East)$/.test(name)
      if(!mini&&local&&zoom<1.55&&(letter?name.charCodeAt(0):parseInt(name))%3!==0)continue
      if(!mini&&!local&&zoom<1.55&&parseInt(name)<900&&parseInt(name)%200!==0)continue
      const text=mini&&!letter?name.split(' ')[0]:compactStreet(name).replace(/^(\d+) ([NSEW]).*$/,'$1 $2')
      const width=mini?27:g.measureText(text).width/2+6
      let best=Infinity,chosen:Box|undefined,angle=0
      for(const anchor of anchors){
        const px=x(anchor.x),py=y(anchor.z)
        if(mini){
          const d=px*px+py*py
          if(d>117**2||d<51**2)continue
        }else if(px<19||px>w-19||py<19||py>h-19)continue
        const c=Math.abs(Math.cos(anchor.angle)),s=Math.abs(Math.sin(anchor.angle))
        const hw=width*c+17*s,hh=width*s+17*c
        if(!mini&&(px<hw||px>w-hw||py<hh||py>h-hh))continue
        if(avoid.some(b=>Math.abs(px-b.x)<hw+b.w&&Math.abs(py-b.y)<hh+b.h))continue
        const score=mini?Math.abs(px*px+py*py-87**2):letter?Math.abs(py-h*.77):Math.abs(px-w*.26)
        if(score<best){best=score;chosen={x:px,y:py,w:hw,h:hh};angle=anchor.angle}
      }
      if(!chosen)continue
      avoid.push(chosen)
      g.save()
      g.translate(chosen.x,chosen.y)
      const upright=angle-bearing
      if(Math.abs(Math.cos(upright))<.08?Math.sin(upright)>0:Math.cos(upright)<0)angle+=Math.PI
      g.rotate(angle)
      g.strokeText(text,0,0);g.fillText(text,0,0)
      g.restore()
      if(mini&&++count>=6)break
    }
    g.restore()
  }
  function drawSmall(p:Position,yaw:number,bearing:number,car?:Position,gate?:Position,driving=true,search?:SearchArea) {
    const g=small.getContext('2d')!
    const rad=small.width/2, zoom=rad/276
    g.fillStyle='#1d252d';g.fillRect(0,0,rad*2,rad*2)
    g.save()
    g.translate(rad,rad)
    g.rotate(-bearing)
    g.drawImage(base,(extent.left-p.x)*zoom,(extent.top-p.z)*zoom,extent.width*zoom,extent.height*zoom)
    if(p.x>-200&&p.z<1150&&p.z>-1550)gridLabels(g,v=>(v-p.x)*zoom,v=>(v-p.z)*zoom,[],true,bearing)
    if(search){
      g.beginPath()
      g.arc((search.x-p.x)*zoom,(search.z-p.z)*zoom,search.radius*zoom,0,Math.PI*2)
      g.fillStyle=search.spotted?'#ff36463d':'#ff744d2e'
      g.fill()
      g.strokeStyle=search.spotted?'#ff5461':'#ff9866'
      g.lineWidth=3
      g.stroke()
      for(const unit of search.units)marker(g,(unit.x-p.x)*zoom,(unit.z-p.z)*zoom,10,'#54baff')
    }
    if(car) marker(g,(car.x-p.x)*zoom,(car.z-p.z)*zoom,10,'#fc7842')
    const dest=gate??pin
    if(dest){
      const dx=dest.x-p.x,dz=dest.z-p.z
      const f=Math.min(zoom,(rad-18)/Math.hypot(dx,dz))
      roadLine(g,p,dest,v=>(v-p.x)*zoom,v=>(v-p.z)*zoom,gate?undefined:guide(p,driving)?.points)
      marker(g,dx*f,dz*f,11,'#ffda56')
    }
    g.restore()
    player(g,rad,rad,yaw-bearing,21)
    const a=rad-23
    const x=rad-a*Math.sin(bearing),y=rad-a*Math.cos(bearing)
    marker(g,x,y,20,'#15191e')
    g.fillStyle='white';g.font='700 24px Barlow';g.textAlign='center';g.textBaseline='middle';g.fillText('N',x,y)
  }
  function drawLarge(p:Position,yaw:number,driving=true) {
    const g=full.getContext('2d')!
    const w=full.width,h=full.height
    const x=(v:number)=>(v-center.x)/extent.width*w*zoom+w/2
    const y=(v:number)=>(v-center.z)/extent.height*h*zoom+h/2
    g.drawImage(aerial?image:base,x(extent.left),y(extent.top),w*zoom,h*zoom)
    if(aerial){g.fillStyle='#050d1844';g.fillRect(0,0,w,h)}
    if(pin)roadLine(g,p,pin,x,y,guide(p,driving)?.points)
    const reserved:Box[]=[{x:55,y:133,w:55,h:133},{x:x(p.x),y:y(p.z),w:28,h:28}]
    for(const place of places)reserved.push({x:x(place.x)+65,y:y(place.z),w:104,h:28})
    if(pin)reserved.push({x:x(pin.x),y:y(pin.z),w:pin.name?170:26,h:pin.name?73:26})
    gridLabels(g,x,y,reserved)
    g.textBaseline='middle';g.lineJoin='round'
    function label(txt:string,px:number,py:number,vertical=false,large=false){
      g.save();g.translate(px,py)
      if(vertical)g.rotate(-Math.PI/2)
      g.textAlign='center';g.lineWidth=5;g.strokeStyle='#10151a'
      g.font=large?'700 27px Barlow':'600 23px Barlow'
      g.fillStyle=large?'#ffffff':'#d6dce0'
      g.strokeText(txt,0,0);g.fillText(txt,0,0)
      g.restore()
    }
    if(zoom>=1.7){
      const sorted=segments.filter(s=>Math.abs(x(s.x)-w/2)<w*.65&&Math.abs(y(s.z)-h/2)<h*.65)
        .sort((a,b)=>Math.hypot(b.dx,b.dz)-Math.hypot(a.dx,a.dz))
      const used:{x:number;y:number;vertical:boolean}[]=[]
      const named=new Set<string>()
      for(const s of sorted){
        if(named.has(s.name)||anchorsByRoad.has(s.name))continue
        const px=x(s.x+s.dx*.5),py=y(s.z+s.dz*.5),v=Math.abs(s.dz)>Math.abs(s.dx)
        if(px<80||py<85||px>w-66||py>h-155||Math.hypot(s.dx,s.dz)*zoom<210)continue
        if(reserved.some(q=>Math.abs(q.x-px)<q.w+(v?18:88)&&Math.abs(q.y-py)<q.h+(v?88:18)))continue
        if(used.some(q=>Math.abs(q.x-px)<(v&&q.vertical?35:167)&&Math.abs(q.y-py)<(!v&&!q.vertical?35:167)))continue
        label(s.name,px,py,v);named.add(s.name);used.push({x:px,y:py,vertical:v})
      }
    }
    if(central&&zoom>=2.3){
      for(const [name,[a,b]] of Object.entries(rail.stations)){
        const px=x(a),py=y(b)
        if(px<0||py<0||px>w||py>h)continue
        marker(g,px,py,10,'#6de3cc')
        if(zoom>=3.5&&pin?.name!==name+' Station')label(name,px,py+35)
      }
    }
    for(const place of places) {
      if(pin?.name===place.title||place.title.startsWith('TRAX'))continue
      if(zoom<2.3 && ['Eagle Gate','Memory Grove','Main Library','Astra Tower','Tulie Bakery'].includes(place.title))continue
      const left=x(place.x),top=y(place.z)
      if(left<0||left>w||top<0||top>h)continue
      marker(g,left,top,9,'white')

      const side=left>w-170||place.title==='Temple Square'||place.title==='Utah State Capitol'?-1:1
      g.font='700 25px Barlow'
      label(place.title,left+side*(g.measureText(place.title).width/2+17),top+(place.title==='Temple Square'?-27:place.title==='City Creek Center'?26:-9),false,true)
    }
    if(pin){
      const a=x(pin.x),b=y(pin.z)
      marker(g,a,b,13,'#ffda56')
      if(pin.name){
        g.font='700 27px Barlow'
        const half=g.measureText(pin.name).width/2+12
        label(pin.name,Math.max(half,Math.min(w-half,a)),b<70?b+48:b-49,false,true)
      }
    }
    player(g,x(p.x),y(p.z),yaw,21)
  }
  function install(redraw:()=>void){
    full.onpointerdown=e=>{
      dragging=canvasPoint(e);moved=false;full.setPointerCapture(e.pointerId)
    }
    full.onpointermove=e=>{
      if(!dragging)return
      const point=canvasPoint(e)
      if(Math.hypot(point.x-dragging.x,point.z-dragging.z)*zoom>24)moved=true
      if(!moved)return
      center.x+=dragging.x-point.x;center.z+=dragging.z-point.z
      bound();redraw()
    }
    full.onlostpointercapture=()=>{dragging=undefined}
    full.onclick=e=>{
      if(moved)return
      const point=canvasPoint(e)
      source=undefined
      pin={x:Math.max(limits.minX,Math.min(limits.maxX,point.x)),z:Math.max(limits.minZ,Math.min(limits.maxZ,point.z))}
      redraw()
    }
    full.onwheel=e=>{
      e.preventDefault()
      const anchor=canvasPoint(e)
      const target=Math.max(1,Math.min(16,zoom*Math.exp(-e.deltaY*.0027)))
      frame({x:anchor.x+(center.x-anchor.x)*zoom/target,z:anchor.z+(center.z-anchor.z)*zoom/target},target)
      redraw()
    }
    document.querySelector<HTMLButtonElement>('#zoomIn')!.onclick=()=>{frame(center,zoom*1.75);redraw()}
    document.querySelector<HTMLButtonElement>('#zoomOut')!.onclick=()=>{frame(center,zoom/1.75);redraw()}
  }
  return {
    drawSmall,drawLarge,street,install,guide,
    selected(){return source},
    choose(p:Destination,focus=true){source=p;pin=arrival(p);if(focus)frame(pin,5)},
    overview(){frame({...middle},1)},
    toggle(){aerial=!aerial;return aerial},
    waypoint(){return pin},
    clear(){source=undefined;pin=undefined;frame({...middle},1)},
  }
}
