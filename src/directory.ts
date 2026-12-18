import {central,dataPath} from './regions'
import rail from './city/network.json'
import * as T from 'three'

export type Location = { x:number;z:number }
export type Destination=Location & {
  name:string;category:string;address?:string;shopY?:number;mall?:boolean;directory?:boolean;menu?:string;site?:string
}
type SearchData={places:Destination[]}
export async function fetchDirectory(){
  const r=await fetch(dataPath+'places.json')
  if(!r.ok)throw Error('Place data unavailable')
  const {places}=await r.json() as SearchData
  // Route to the street entrances instead of a point inside each bar.
  if(central)for(const place of places){
    if(place.name==='Beer Bar'){place.x=180.4;place.z=1362}
    if(place.name==='Fisher Brewing Company'){place.x=-1038.72;place.z=2813.25}
    if(place.name==='Bar-X'){place.x=161;place.z=1362}
  }
  if(central)places.push(
    {name:'City Creek East Parking',address:'State Street · Underground garage',category:'Buildings',mall:true,x:-34,z:1038.18},
    {name:'City Creek Skybridge',address:'Main Street · Pedestrian bridge',category:'Landmarks',mall:true,x:-197,z:1030.96})
  if(central)for(const [name,[x,z]] of Object.entries(rail.stations)){
    const lines=[...new Set(rail.services.filter(s=>s.stops.includes(name)).map(s=>s.line))].sort()
    places.push({name:name+' Station',x,z,category:'TRAX',address:'TRAX · '+lines.join(' / ')})
  }
  return places
}
const clean=(name:string)=>name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g,'')
export function searchPanel(data:Destination[],getPosition:()=>Location,onChoice:(p:Destination)=>void,isSaved:(p:Destination)=>boolean,navigate:()=>void){
  const search=document.querySelector<HTMLInputElement>('#find')!
  const category=document.querySelector<HTMLSelectElement>('#filter')!
  const list=document.querySelector<HTMLElement>('#matches')!
  const stops=document.querySelector<HTMLElement>('#stops')!
  const heading=document.querySelector<HTMLElement>('#resultTitle')!
  const entries=data.map(place=>({place,text:clean([place.name,place.address,place.mall?'City Creek':'',place.name==='Eccles Theater'?'Eccles Theatre':'',place.name==='Fisher Brewing Company'?'Fisher Brewery':'',place.name==='Delta Center'?'Utah Jazz Utah Mammoth basketball hockey':''].join(' '))}))
  const help=document.getElementById('searchHelp')!
  let active=-1
  function highlight(i:number){
    list.children[active]?.setAttribute('aria-selected','false')
    active=i
    const item=list.children[i]
    if(!item){search.removeAttribute('aria-activedescendant');return}
    item.setAttribute('aria-selected','true')
    search.setAttribute('aria-activedescendant',item.id)
    if(document.activeElement===search)item.scrollIntoView({block:'nearest'})
  }
  search.onkeydown=e=>{
    if(e.isComposing||e.metaKey||e.altKey||e.ctrlKey||list.hidden||!list.childElementCount)return
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault()
      const n=list.childElementCount
      highlight((active+(e.key==='ArrowDown'?1:-1)+n)%n)
    }else if(e.key==='Enter'&&!e.repeat&&active>=0){
      e.preventDefault()
      ;(list.children[active] as HTMLButtonElement).click()
      navigate()
    }
  }
  function results(){
    const terms=search.value.split(/\s+/).map(clean).filter(Boolean)
    const group=category.value
    const quick=!terms.length&&!group
    document.getElementById('quick')!.hidden=quick
    document.getElementById('areas')!.hidden=!quick
    document.getElementById('importTools')!.hidden=group!=='Saved'
    list.hidden=quick
    stops.hidden=!quick
    highlight(-1)
    list.replaceChildren()
    help.hidden=true
    search.setAttribute('aria-expanded',String(!quick))
    if(quick){heading.textContent='Fast travel';return}
    const p=getPosition()
    const dist=(q:Location)=>Math.hypot(q.x-p.x,q.z-p.z)
    const hits=entries.filter(({place,text})=>{
      if(group==='Saved'&&!isSaved(place))return false
      if(group==='City Creek'&&!place.mall)return false
      if(group==='Dining'&&!['Dining','Cafés','Bars'].includes(place.category))return false
      if(group&&group!=='Saved'&&group!=='City Creek'&&group!=='Dining'&&place.category!==group)return false
      return terms.every(word=>text.includes(word))
    }).map(v=>v.place)
    const query=terms.join('')
    const rank=(q:Destination)=>{
      const name=clean(q.name)
      const exact=name===query||query==='citycreek'&&name==='citycreekcenter'
      return (exact?-30000:query&&name.startsWith(query)?-16000:q.directory?-5000:0)+dist(q)
    }
    hits.sort((a,b)=>rank(a)-rank(b))
    heading.textContent=hits.length?hits.length+' places':'No matches'
    for(const [i,hit] of hits.entries()){
      const b=document.createElement('button')
      const name=document.createElement('strong'),sub=document.createElement('small')
      name.textContent=hit.name
      sub.textContent=(hit.directory?'City Creek dining':hit.address||hit.category)+' · '+Math.round(dist(hit))+' m'
      b.append(name,sub)
      b.id='place-'+i
      b.setAttribute('role','option')
      b.setAttribute('aria-selected','false')
      b.onclick=()=>{highlight(i);onChoice(hit)}
      list.append(b)
    }
    list.scrollTop=0
    if(hits.length){highlight(0);help.hidden=false}
  }
  document.getElementById('quick')!.onclick=()=>{
    search.value=category.value=''
    results()
    stops.querySelector('button')?.focus()
  }
  search.oninput=category.onchange=results
  return results
}

// Only show a few readable labels in the visible portion of the scene. Anchor
// them near the roof of a mapped building, or above a store at street level.
export function placeLabels(camera:T.PerspectiveCamera,data:Destination[],ground:(x:number,z:number)=>number,
  obstacles:{minX:number;minZ:number;maxX:number;maxZ:number;maxY?:number}[]){
  const canvas=document.querySelector<HTMLCanvasElement>('#labels')!
  const ctx=canvas.getContext('2d')!
  const v=new T.Vector3()
  const indexed=new Map<number,typeof obstacles>()
  for(const o of obstacles){
    if(o.maxY===undefined)continue
    for(let x=Math.floor(o.minX/100);x<=Math.floor(o.maxX/100);x++)
      for(let z=Math.floor(o.minZ/100);z<=Math.floor(o.maxZ/100);z++){
        const k=x*1024+z
        if(!indexed.has(k))indexed.set(k,[])
        indexed.get(k)!.push(o)
      }
  }
  const labels=data.map(d=>{
    const min=(d.shopY??ground(d.x,d.z))+4
    const buildings=indexed.get(Math.floor(d.x/100)*1024+Math.floor(d.z/100))??[]
    const roof=buildings.find(b=>b.minX<=d.x&&b.maxX>=d.x&&b.minZ<=d.z&&b.maxZ>=d.z)?.maxY
    const large=['Landmarks','Buildings','Hotels','Parks'].includes(d.category)
    return {d,large,y:large&&roof?Math.max(roof+3,min):min}
  })
  let enabled=true
  function toggle(){
    enabled=!enabled
    canvas.hidden=!enabled
    return enabled
  }
  function update(pos:Location,selected?:Location,drone=false){
    if(!enabled)return
    const w=innerWidth,h=innerHeight,ratio=Math.min(2,devicePixelRatio)
    if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio)){
      canvas.width=w*ratio;canvas.height=h*ratio
      ctx.setTransform(ratio,0,0,ratio,0,0)
    }
    ctx.clearRect(0,0,w,h)
    if(!drone&&pos.x>1864.8&&pos.x<1875.5&&pos.z>2549.5&&pos.z<2566.5)return
    const candidates:{x:number;y:number;label:string;rank:number;target:boolean}[]=[]
    for(const l of labels){
      const {d,large,y}=l
      const target=d===selected
      // Read the physical fascia inside the mall instead of projecting
      // labels from other levels through balconies and display windows.
      if(!target&&d.mall&&!large&&!drone&&pos.x> -409&&pos.x< -20&&pos.z>930&&pos.z<1100)continue
      const dist=Math.hypot(d.x-pos.x,d.z-pos.z)
      if(!target&&!drone&&Math.abs(pos.x+245)<18&&pos.z>920&&pos.z<1120&&!large&&dist>20)continue
      if(!target&&dist>(large?drone?450:155:drone?128:62))continue
      if(!target&&(dist<6||d.name==='State of Utah'||d.name==='Delta Center'&&!drone))continue
      v.set(d.x,y,d.z).project(camera)
      if(v.z>1||v.z<0||Math.abs(v.x)>.91||v.y>.7||v.y<-.3)continue
      const xx=(1+v.x)*w*.5,yy=(1-v.y)*h*.5
      candidates.push({x:xx,y:yy,label:d.name,rank:target?-1:dist*(.6+Math.abs(v.x)),target})
    }
    candidates.sort((a,b)=>a.rank-b.rank)
    ctx.font='600 13px Barlow'
    ctx.textBaseline='middle'
    const shown:{x:number,y:number,width:number}[]=[]
    for(const c of candidates) {
      const width=Math.min(ctx.measureText(c.label).width+19,205)
      const x=Math.max(8,Math.min(w-8-width,Math.round(c.x-width/2))),y=Math.round(c.y-28)
      if(shown.some(r=>Math.abs(r.y-y)<37&&r.x<x+width+10&&r.x+r.width>x-10))continue
      shown.push({x,y,width})
      ctx.fillStyle=c.target?'#ffda56':'#10171dd6'
      ctx.beginPath();ctx.roundRect(x,y,width,23,5);ctx.fill()
      ctx.beginPath();ctx.moveTo(c.x-5,y+22);ctx.lineTo(c.x,y+28);ctx.lineTo(c.x+5,y+22);ctx.fill()
      ctx.fillStyle=c.target?'#10171d':'white';ctx.fillText(c.label,x+9,y+12,width-18)
      if(shown.length>=(w<620?2:4))break
    }
  }
  return {update,toggle}
}
