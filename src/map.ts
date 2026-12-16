type Position={x:number,z:number}
export const places = [
  {title:'Utah State Capitol',x:1.5,z:191,yaw:-.305,cameraYaw:-.008},
  {title:'Temple Square',x:-377,z:662,yaw:Math.PI*1.5},
  {title:'Delta Center',x:-976,z:1063,yaw:Math.PI},
  {title:'Pioneer Park',x:-962,z:1709,yaw:0},
  {title:'Washington Square',x:5,z:1982,yaw:0},
  {title:'The Avenues',x:520,z:257,yaw:Math.PI*.5}
]
export function area({x,z}:Position) {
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

export function mapView(roads:number[][][], names:string[], paths:number[][][], image:HTMLImageElement) {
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
  let pin:Position|undefined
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
  function drawSmall(p:Position,yaw:number,bearing:number,car?:Position) {
    const g=small.getContext('2d')!
    const rad=small.width/2, zoom=rad/276
    g.fillStyle='#1d252d';g.fillRect(0,0,rad*2,rad*2)
    g.save()
    g.translate(rad,rad)
    g.rotate(-bearing)
    g.drawImage(base,(extent.left-p.x)*zoom,(extent.top-p.z)*zoom,extent.width*zoom,extent.height*zoom)
    if(car) marker(g,(car.x-p.x)*zoom,(car.z-p.z)*zoom,10,'#fc7842')
    if(pin){
      const dx=pin.x-p.x,dz=pin.z-p.z
      const f=Math.min(zoom,(rad-18)/Math.hypot(dx,dz))
      g.setLineDash([6,6]);g.strokeStyle='#f9d258';g.lineWidth=3
      g.beginPath();g.moveTo(0,0);g.lineTo(dx*f,dz*f);g.stroke();g.setLineDash([])
      marker(g,dx*f,dz*f,11,'#ffda56')
    }
    g.restore()
    player(g,rad,rad,yaw-bearing,21)
    const a=rad-23
    const x=rad-a*Math.sin(bearing),y=rad-a*Math.cos(bearing)
    marker(g,x,y,20,'#15191e')
    g.fillStyle='white';g.font='700 24px Barlow';g.textAlign='center';g.textBaseline='middle';g.fillText('N',x,y)
  }
  function drawLarge(p:Position,yaw:number) {
    const g=full.getContext('2d')!
    const w=full.width,h=full.height
    const x=(v:number)=>(v-extent.left)/extent.width*w
    const y=(v:number)=>(v-extent.top)/extent.height*h
    g.drawImage(aerial?image:base,0,0,w,h)
    if(aerial){g.fillStyle='#050d1844';g.fillRect(0,0,w,h)}
    g.textBaseline='middle';g.font='600 25px Barlow'
    for(const place of places) {
      const left=x(place.x),top=y(place.z)
      marker(g,left,top,9,'white')
      g.lineWidth=5;g.strokeStyle='#161b20';g.fillStyle='white'
      g.strokeText(place.title,left+17,top-7);g.fillText(place.title,left+17,top-7)
    }
    if(pin) marker(g,x(pin.x),y(pin.z),13,'#ffda56')
    player(g,x(p.x),y(p.z),yaw,21)
  }
  function placePin(event:MouseEvent) {
    const rect=full.getBoundingClientRect()
    const x=(event.clientX-rect.left)/rect.width*extent.width+extent.left
    const z=(event.clientY-rect.top)/rect.height*extent.height+extent.top
    pin={x:Math.max(-2120,Math.min(2120,x)),z:Math.max(-1620,Math.min(3070,z))}
  }
  return {
    drawSmall,drawLarge,street,placePin,
    toggle(){aerial=!aerial;return aerial},
    waypoint(){return pin},
    clear(){pin=undefined},
  }
}
