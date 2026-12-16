// A directed road graph for the in-game GPS. Negative radii indicate OSM
// one-way segments. Coordinates are projected metres from the Capitol.
type Point = {x:number,z:number}
type Junction = Point & {incoming:Edge[], cost:number, next?:Step}
type Edge = {from:Junction,to:Junction,dx:number,dz:number,length:number,name:string}
type Step = Point & {road:string,after?:Step}
const dist=(p:Point,q:Point)=>Math.hypot(p.x-q.x,p.z-q.z)
function projection(p:Point,s:Edge) {
  const {from,dx,dz,length}=s
  const along=Math.max(0,Math.min(length,(p.x-from.x)*dx+(p.z-from.z)*dz))
  const x=from.x+along*dx,z=from.z+along*dz
  return {x,z,along,gap:Math.hypot(x-p.x,z-p.z)}
}

export function directions(roads:number[][][],names:string[],radii:number[]) {
  const nodes=new Map<string,Junction>()
  const edges:Edge[]=[]
  function junction([x,z]:number[]){
    const id=x+','+z
    let j=nodes.get(id)
    if(!j)nodes.set(id,j={x,z,incoming:[],cost:Infinity})
    return j
  }
  function link(from:Junction,to:Junction,name:string){
    const length=dist(from,to)
    if(length<.08)return
    const edge={from,to,dx:(to.x-from.x)/length,dz:(to.z-from.z)/length,length,name}
    to.incoming.push(edge)
    edges.push(edge)
  }
  roads.forEach((path,i)=>{
    const name=names[i]
    if(!name&&radii[i]!==-4.1)return
    for(let j=1;j<path.length;j++){
      const a=junction(path[j-1]),b=junction(path[j])
      link(a,b,name)
      if(radii[i]>=0)link(b,a,name)
    }
  })
  let target:Point|undefined
  let legs=new Map<Edge,ReturnType<typeof projection>>()
  // Search backwards once per pin. All subsequent player positions share
  // the solution, including after a missed turn.
  function solve(end:Point){
    target=end
    legs=new Map()
    for(const node of nodes.values()){node.cost=Infinity;node.next=undefined}
    const open=new Set<Junction>()
    let best=Infinity
    for(const seg of edges){
      const foot=projection(end,seg)
      if(foot.gap>185)continue
      best=Math.min(best,foot.gap)
      legs.set(seg,foot)
    }
    for(const [seg,q] of legs){
      if(q.gap>best+17){legs.delete(seg);continue}
      const cost=q.along+q.gap*3
      if(cost>=seg.from.cost)continue
      seg.from.cost=cost
      seg.from.next={x:q.x,z:q.z,road:seg.name}
      open.add(seg.from)
    }
    while(open.size){
      let current:Junction|undefined
      for(const n of open)if(!current||n.cost<current.cost)current=n
      if(!current)break
      open.delete(current)
      for(const edge of current.incoming){
        const cost=current.cost+edge.length
        if(cost>=edge.from.cost)continue
        edge.from.cost=cost
        edge.from.next={x:current.x,z:current.z,road:edge.name,after:current.next}
        open.add(edge.from)
      }
    }
  }
  function route(start:Point,end:Point) {
    if(end!==target)solve(end)
    let cost=Infinity, path:Step|undefined
    for(const e of edges){
      if(Math.max(e.from.x,e.to.x)<start.x-60||Math.min(e.from.x,e.to.x)>start.x+60||
        Math.max(e.from.z,e.to.z)<start.z-60||Math.min(e.from.z,e.to.z)>start.z+60)continue
      const p=projection(start,e)
      if(p.gap>60)continue
      const direct=legs.get(e)
      const last=direct&&direct.along>=p.along?direct:undefined
      const length=last?last.along+3*last.gap:e.length+e.to.cost
      const value=length-p.along+p.gap*12
      if(value>=cost)continue
      cost=value
      const q=last??e.to
      path={x:p.x,z:p.z,road:'',after:{x:q.x,z:q.z,road:e.name,after:last?undefined:e.to.next}}
    }
    if(!path)return
    const points:Point[]=[]
    let along=0, turn='',current='',previous=path
    for(let step:Step|undefined=path;step;step=step.after){
      points.push(step)
      const gap=dist(previous,step)
      if(gap<.02)continue
      if(!turn&&step.road&&current&&step.road!==current&&points.length>2){
        const prev=points[points.length-3]
        const cross=(previous.x-prev.x)*(step.z-previous.z)-(previous.z-prev.z)*(step.x-previous.x)
        const symbol=Math.abs(cross)<.2*gap*dist(previous,prev)?'↑':cross>0?'→':'←'
        turn=symbol+' '+step.road+' · '+Math.round(along)+' m'
      }
      current=step.road||current
      previous=step
      along+=gap
    }
    const tail=dist(previous,end)
    const length=dist(start,path)+along+tail
    if(!turn&&tail>15)turn=along<28?'Continue on foot':'Park in '+Math.round(along)+' m'
    return {points,turn,length}
  }
  return route
}
