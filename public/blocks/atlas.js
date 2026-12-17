// © OpenStreetMap contributors, ODbL 1.0. The full index is loaded only here.
const $=id=>document.getElementById(id)
const canvas=$('map'),ctx=canvas.getContext('2d')
const extents={central:[-2304,-1792,7680,6144],sugar:[1280,4352,3200,2560],
  millcreek:[1536,7168,3200,2560],holladay:[3200,10240,5280,4224]}
let database,region,queue,selection,map,rows=[],focus,overview=false,photo=false
let paths=[],houses=[],hover=-1,request=0
function hash(area,id){history.replaceState(null,'','#'+area+'/'+id)}
function path(coords){
  const shape=new Path2D()
  for(const [x,z] of coords)shape.lineTo(x,z)
  shape.closePath()
  return shape
}
const pack=flat=>Array.from({length:flat.length/2},(_,i)=>[flat[i*2]/10,flat[i*2+1]/10])
function bounds(ring){
  const a=ring.map(p=>p[0]),b=ring.map(p=>p[1])
  const x=Math.min(...a),z=Math.min(...b)
  return [x,z,Math.max(...a)-x,Math.max(...b)-z]
}
function draw(){
  if(!map||!selection)return
  const d=Math.min(2,devicePixelRatio),w=canvas.clientWidth,h=canvas.clientHeight
  canvas.width=w*d;canvas.height=h*d
  const [x,z,width,height]=overview?extents[region]:bounds(selection.ring)
  const zoom=Math.min(w/(width||1),h/(height||1))*(overview?.94:.72)
  const left=w/2-(x+width/2)*zoom,top=h/2-(z+height/2)*zoom
  ctx.setTransform(d*zoom,0,0,d*zoom,d*left,d*top)
  if(photo&&map.image.naturalWidth){
    ctx.globalAlpha=.83
    ctx.drawImage(map.image,...extents[region])
    ctx.globalAlpha=1
  }
  const rect=[-left/zoom,-top/zoom,(w-left)/zoom,(h-top)/zoom]
  const visible=([a,b,c,e])=>a<rect[2]&&a+c>rect[0]&&b<rect[3]&&b+e>rect[1]
  ctx.lineWidth=.85/zoom
  for(const entry of paths){
    if(!visible(entry.bounds))continue
    const active=entry.block===selection
    ctx.fillStyle=active?'#eaa45b34':entry.block.review?'#7be4ce66':photo?'#0000':'#233039'
    ctx.fill(entry.path)
    ctx.strokeStyle=active?'#ffc784':'#455861'
    ctx.stroke(entry.path)
  }
  if(!overview){
    for(const house of houses){
      if(!visible(house.bounds))continue
      const active=focus.has(house.id)
      ctx.fillStyle=house.id===hover?'#fff0c8':active?photo?'#fdb46839':'#c68d5d':photo?'#10151c22':'#36464e'
      ctx.strokeStyle=active?'#ffd5a5':photo?'#afc4cc80':'#4a6069'
      ctx.fill(house.path)
      ctx.stroke(house.path)
    }
    for(const road of map.lines){
      if(!visible(road.bounds))continue
      ctx.lineWidth=Math.max(1.4,road.radius*2)
      ctx.strokeStyle=photo?'#202d3570':'#10161a'
      ctx.stroke(road.path)
    }
  }
  ctx.setTransform(d,0,0,d,0,0)
  ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.font='600 12px system-ui'
  if(overview){
    ctx.strokeStyle='#ffcc91';ctx.lineWidth=2
    ctx.beginPath()
    const [sx,sz,sw,sh]=bounds(selection.ring)
    ctx.arc(left+(sx+sw/2)*zoom,top+(sz+sh/2)*zoom,10,0,2*Math.PI)
    ctx.stroke()
  }else{
    const stamps=[]
    const outlined=selection.buildings.map(i=>houses[i])
    for(const record of selection.models??[]){
      const house=outlined.find(o=>o.key===record.parts[0][0])
      if(!house)continue
      const [bx,bz,bw,bh]=house.bounds
      const selected=hover===house.id
      const label=record.name.replace(' at City Creek','').replace(' Museum','')
      const x0=left+(bx+bw/2)*zoom,y0=top+(bz+bh/2)*zoom
      const size=ctx.measureText(label).width+10
      if(!selected&&(size>bw*zoom+27||stamps.some(([px,py,sw])=>Math.abs(px-x0)<(size+sw)*.5+2&&Math.abs(py-y0)<20)))continue
      ctx.fillStyle=selected?'#14191e':'#201a17da'
      ctx.fillRect(x0-size/2,y0-9,size,18)
      ctx.fillStyle='#fff4dd'
      ctx.fillText(label,x0,y0)
      stamps.push([x0,y0,size])
    }
    // Place each border name on its longest visible edge.
    const labels=new Map()
    for(const road of map.lines){
      if(!selection.streets.includes(road.name)||!visible(road.bounds))continue
      for(let i=1;i<road.points.length;i++){
        const [x0,z0]=road.points[i-1],[x1,z1]=road.points[i]
        const px=(x0+x1)/2,pz=(z0+z1)/2,dist=Math.hypot(x1-x0,z1-z0)
        if(px<x-16||px>x+width+16||pz<z-16||pz>z+height+16)continue
        if(dist>(labels.get(road.name)?.dist??0))
          labels.set(road.name,{px,pz,dist,angle:Math.atan2(z1-z0,x1-x0)})
      }
    }
    for(const [name,{px,pz,angle}] of labels){
      ctx.save();ctx.translate(left+px*zoom,top+pz*zoom)
      ctx.rotate(Math.abs(angle)>Math.PI/2?angle+Math.PI:angle)
      ctx.strokeStyle='#0b1319';ctx.lineWidth=3;ctx.strokeText(name,0,0)
      ctx.fillStyle='#f5f0de';ctx.fillText(name,0,0)
      ctx.restore()
    }
  }
  canvas.onclick=e=>{
    const u=(e.offsetX-left)/zoom,v=(e.offsetY-top)/zoom
    if(!overview){
      const hit=selection.buildings.slice().reverse().find(i=>ctx.isPointInPath(houses[i].path,u*d,v*d))
      if(hit!==undefined){highlight(hit);return}
    }
    const entry=paths.find(o=>ctx.isPointInPath(o.path,u*d,v*d))
    if(entry){$('find').value='';overview=false;filter(entry.block)}
  }
  $('zoom').textContent=overview?'Block view':'District view'
}
function highlight(id){
  hover=id===hover?-1:id
  for(const item of $('items').children)item.setAttribute('aria-pressed',+item.dataset.id===hover)
  draw()
}
function select(block){
  if(!block)return
  selection=block;focus=new Set(block.buildings);hover=-1
  hash(region,block.id)
  $('blocks').value=block.id
  const index=rows.indexOf(block)
  $('prev').disabled=index<1;$('next').disabled=index+1>=rows.length
  const position=queue.indexOf(block)+1
  $('pos').textContent='BLOCK '+position+' / '+queue.length
  $('name').textContent=block.review?.title??'Block '+position
  $('roads').textContent=block.streets.join(' · ')
  $('tag').textContent=block.review?.status??'Queued'
  $('stats').textContent=block.buildings.length+' outlines and parts · '+block.buildings.filter(i=>block.profiles?.[houses[i].key]||map.lidar.has(i)).length+' lidar heights'
  $('notes').textContent=block.review?.notes??'Street boundaries and footprints generated from map data. Street-level details await review.'
  $('views').replaceChildren()
  for(const [key,name] of Object.entries(block.review?.views??{})){
    const link=document.createElement('a')
    link.className='link';link.textContent=name+' ↗';link.href='/?view='+encodeURIComponent(key)
    $('views').append(link)
  }
  const names=new Map(block.models?.flatMap(b=>b.parts.map(([box])=>[box,b.name]))??[])
  $('items').replaceChildren()
  for(const id of block.buildings){
    const house=houses[id],button=document.createElement('button'),span=document.createElement('span')
    button.textContent=names.get(house.key)??'Outline '+id
    button.dataset.id=id;button.setAttribute('aria-pressed','false')
    const heights=block.profiles?.[house.key]
    if(heights?.length){
      const low=Math.min(...heights).toFixed(1),high=Math.max(...heights).toFixed(1)
      span.textContent=(low===high?low:low+'–'+high)+' m · lidar'
      button.title='Median roof samples above the local curb, in metres'
    }else span.textContent=house.height?(house.height/10)+' m'+(map.lidar.has(id)?' · lidar':''):'Estimated'
    button.append(span)
    button.onclick=()=>{overview=false;highlight(id)}
    $('items').append(button)
  }
  draw()
}
function filter(preferred){
  const terms=$('find').value.toLowerCase().trim().split(/\s+/)
  rows=queue.filter(b=>{
    const name=[b.id,b.review?.title,...b.streets,...(b.models??[]).map(m=>m.name)].join(' ').toLowerCase()
    return terms.every(t=>name.includes(t))
  })
  $('blocks').replaceChildren(...rows.map(b=>new Option((queue.indexOf(b)+1)+' · '+(b.review?.title??b.streets.join(' / ')),b.id)))
  if(!rows.length){
    $('blocks').add(new Option('No matches',''))
    $('prev').disabled=$('next').disabled=true
    return
  }
  select(rows.includes(preferred)?preferred:rows[0])
}
async function read(url){
  const r=await fetch(url)
  if(!r.ok)throw new Error('Could not load '+url)
  return r.json()
}
async function load(area,id){
  const thisRequest=++request
  const base=area==='central'?'/geo/':'/geo/'+area+'/'
  const data=await read(base+'slc.json')
  if(thisRequest!==request)return
  region=area;queue=database[area].blocks
  const image=new Image()
  map={image,lidar:new Set(data.lidarBuildings),lines:data.roads.map((flat,i)=>{
    const points=pack(flat),line=new Path2D()
    for(const p of points)line.lineTo(...p)
    return {points,path:line,bounds:bounds(points),radius:Math.abs(data.roadRadii[i]),name:data.roadNames[i]}
  })}
  image.onload=draw;image.src=region==='central'?'/ortho.webp':base+'ortho.webp'
  paths=queue.map(block=>({block,path:path(block.ring),bounds:bounds(block.ring)}))
  houses=data.buildings.map(([height,,, ...coords],id)=>{
    const ring=pack(coords),box=bounds(ring),[x,z,w,h]=box
    const key=[x,z,x+w,z+h].map(v=>Math.round(v*10)).join(',')
    return {id,key,height,bounds:box,path:path(ring)}
  })
  $('area').value=area
  $('count').textContent=queue.length+' candidate blocks · '+queue.filter(b=>b.review).length+' started'
  $('gap').textContent=database[area].unassigned.length.toLocaleString()+' outlines or parts outside closed blocks are tracked separately.'
  $('find').value=''
  filter(queue.find(b=>b.id===id))
}
try{
  database=await read('/blocks/data.json')
  const [area,id]=location.hash.slice(1).split('/')
  await load(Object.hasOwn(extents,area)?area:'central',id)
  $('find').oninput=()=>filter(selection)
  $('blocks').onchange=()=>select(rows.find(b=>b.id===$('blocks').value))
  $('area').onchange=()=>load($('area').value)
  $('prev').onclick=()=>select(rows[rows.indexOf(selection)-1])
  $('next').onclick=()=>select(rows[rows.indexOf(selection)+1])
  $('zoom').onclick=()=>{overview=!overview;draw()}
  $('layer').onclick=()=>{photo=!photo;$('layer').textContent=photo?'Streets':'Aerial';draw()}
  new ResizeObserver(draw).observe(canvas)
}catch(error){$('pos').textContent='MAP UNAVAILABLE';$('notes').textContent=error.message}
