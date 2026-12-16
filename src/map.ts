import rail from './city/network.json'
import {directions} from './routes'
import type {Destination} from './directory'
type Position={x:number,z:number}
export const places = [
  {title:'Utah State Capitol',x:1.5,z:191,yaw:-.305,cameraYaw:-.008},
  {title:'City Creek Center',x:-9,z:1040,yaw:-Math.PI*.5},
  {title:'Temple Square',x:-377,z:662,yaw:Math.PI*1.5},
  {title:'Delta Center',x:-991.5,z:920.7,yaw:-2.355},
  {title:'TRAX · City Center',x:-232.9,z:1066.7,yaw:-Math.PI*.5,cameraYaw:-1.37},
  {title:'Pioneer Park',x:-962,z:1709,yaw:0},
  {title:'Washington Square',x:5,z:1982,yaw:0},
  {title:'The Avenues',x:520,z:257,yaw:Math.PI*.5}
]
export function area({x,z}:Position) {
  if(x>-494&&x<22&&z>887&&z<1149)return 'City Creek'
  if(x>-1190&&x<-954&&z>907&&z<1127)return 'Delta Center'
  if(z<505&&x>230) return x<400?'Memory Grove':'The Avenues'
  if(z<520&&x>-825) return z<-750?'Ensign Peak':'Capitol Hill'
  if(z<610) return 'Marmalade'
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
  const extent={left:-2304,top:-1792,width:4608,height:5120}
  const scale=.625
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
  for (const [x,z,w,h] of [[-1195,1637,210,212],[47,1890,172,175],[-455,677,197,207],[237,-185,88,440]]) ctx.fillRect(x,z,w,h)
  const segments:{x:number,z:number,dx:number,dz:number,name:string}[]=[]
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
  const major=/State Street|North Temple|South Temple|Columbus Street|[1-6]00 (?:West|East|North|South)|East Capitol Boulevard/
  makePath(roads.filter((_,i)=>major.test(names[i])))
  ctx.strokeStyle='#dce0dd';ctx.lineWidth=11;ctx.stroke()
  const railWays:Record<string,number[][]>=rail.ways
  for(const service of rail.services){
    makePath(service.ways.map(id=>railWays[id]))
    ctx.strokeStyle=service.line===701?'#5ba1fa':service.line===703?'#ed586f':'#47c691'
    ctx.lineWidth=3.7
    ctx.stroke()
  }
  for(const [i,line] of roads.entries()) {
    if(!names[i]) continue
    for(let j=1;j<line.length;j++){
      const [x,z]=line[j-1]
      segments.push({x,z,dx:line[j][0]-x,dz:line[j][1]-z,name:names[i]})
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
  let center={x:0,z:768}
  const canvasPoint=(event:MouseEvent)=>{
    const rect=full.getBoundingClientRect()
    return {x:center.x+(event.clientX-rect.left-rect.width/2)*extent.width/rect.width/zoom,
      z:center.z+(event.clientY-rect.top-rect.height/2)*extent.height/rect.height/zoom}
  }
  const bound=()=>{
    const hx=extent.width/2/zoom,hz=extent.height/2/zoom
    center.x=Math.min(2304-hx,Math.max(-2304+hx,center.x))
    center.z=Math.min(3328-hz,Math.max(-1792+hz,center.z))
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
  function drawSmall(p:Position,yaw:number,bearing:number,car?:Position,gate?:Position,driving=true) {
    const g=small.getContext('2d')!
    const rad=small.width/2, zoom=rad/276
    g.fillStyle='#1d252d';g.fillRect(0,0,rad*2,rad*2)
    g.save()
    g.translate(rad,rad)
    g.rotate(-bearing)
    g.drawImage(base,(extent.left-p.x)*zoom,(extent.top-p.z)*zoom,extent.width*zoom,extent.height*zoom)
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
    // The address grid originates at Main and South Temple. Use mapped
    // road positions for labeling, never a regularized replacement street.
    const step=zoom<1.95?2:1
    for(let j=-6;j<=8;j+=step){
      const east=j>0
      const north=j<0
      const col=x(-244+j*241.5),row=y(896+j*241.5)
      const street=j===0?'Main St':j===1?'State St':j===-1?'West Temple':Math.abs(j)*100+(east?' E':' W')
      const cross=j===0?'South Temple':j===-1?'North Temple':Math.abs(j)*100+(north?' N':' S')
      const bottom=Math.min(h-75,y(2750))
      if(bottom>y(850)&&col>0&&col<w)label(street,col,bottom,true)
      if(row>0&&row<h&&row<y(3100)&&j>=-3&&x(-90)>0&&(!pin||Math.abs(row-y(pin.z)+49)>52||x(pin.x)>385))label(cross,Math.max(105,x(-1450)),row)
    }
    if(zoom>=1.7){
      const sorted=segments.filter(s=>Math.abs(x(s.x)-w/2)<w*.65&&Math.abs(y(s.z)-h/2)<h*.65)
        .sort((a,b)=>Math.hypot(b.dx,b.dz)-Math.hypot(a.dx,a.dz))
      const used:{x:number;y:number;vertical:boolean}[]=[]
      const named=new Set<string>()
      for(const s of sorted){
        if(named.has(s.name))continue
        const px=x(s.x+s.dx*.5),py=y(s.z+s.dz*.5),v=Math.abs(s.dz)>Math.abs(s.dx)
        if(px<80||py<85||px>w-66||py>h-155||Math.hypot(s.dx,s.dz)*zoom<210)continue
        if(used.some(q=>Math.abs(q.x-px)<(v&&q.vertical?35:167)&&Math.abs(q.y-py)<(!v&&!q.vertical?35:167)))continue
        label(s.name,px,py,v);named.add(s.name);used.push({x:px,y:py,vertical:v})
      }
    }
    if(zoom>=2.3){
      for(const [name,[a,b]] of Object.entries(rail.stations)){
        const px=x(a),py=y(b)
        if(px<0||py<0||px>w||py>h)continue
        marker(g,px,py,10,'#6de3cc')
        if(zoom>=3.5&&pin?.name!==name+' Station')label(name,px,py+35)
      }
    }
    for(const place of places) {
      if(pin?.name===place.title||place.title.startsWith('TRAX'))continue
      const left=x(place.x),top=y(place.z)
      marker(g,left,top,9,'white')

      const side=place.title==='Temple Square'||place.title==='Utah State Capitol'?-1:1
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
      pin={x:Math.max(-2120,Math.min(2120,point.x)),z:Math.max(-1620,Math.min(3070,point.z))}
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
    choose(p:Destination){source=p;pin=arrival(p);frame(pin,5)},
    overview(){frame({x:0,z:768},1)},
    toggle(){aerial=!aerial;return aerial},
    waypoint(){return pin},
    clear(){source=undefined;pin=undefined;frame({x:0,z:768},1)},
  }
}
