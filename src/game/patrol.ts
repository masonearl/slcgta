import type {Lane, Vehicle} from './traffic'
import type {createGame} from '../game'

type Point={x:number,z:number}
type State=ReturnType<typeof createGame>['state']
export type SearchArea=Point & {
  radius:number, elapsed:number, remaining:number, spotted:boolean, distance:number,
  units:Vehicle[]
}
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
const reportDelay=2.4

// Work backwards along legal exits from the street nearest the report.
// Store the next turn toward the scene on each approach, including one-ways.
function approaches(lanes:Lane[],origin:Point) {
  const turns=new Map<Lane,Lane>()
  const cost=new Map<Lane,number>()
  const incoming=new Map<string,Lane[]>()
  let nearest=Infinity
  for(const lane of lanes){
    const t=Math.max(0,Math.min(lane.length,(origin.x-lane.x)*lane.dx+(origin.z-lane.z)*lane.dz))
    const d=Math.hypot(lane.x+lane.dx*t-origin.x,lane.z+lane.dz*t-origin.z)
    if(d>360)continue
    const list=incoming.get(lane.to)??[]
    list.push(lane)
    incoming.set(lane.to,list)
    nearest=Math.min(nearest,d)
  }
  const queue:Lane[]=[]
  for(const list of incoming.values())for(const lane of list){
    const t=Math.max(0,Math.min(lane.length,(origin.x-lane.x)*lane.dx+(origin.z-lane.z)*lane.dz))
    if(Math.hypot(lane.x+lane.dx*t-origin.x,lane.z+lane.dz*t-origin.z)>nearest+4)continue
    cost.set(lane,t)
    queue.push(lane)
  }
  for(let i=0;i<queue.length;i++){
    const lane=queue[i],d=cost.get(lane)!
    if(d>310)continue
    for(const prev of incoming.get(lane.from)??[]){
      const length=d+prev.length
      if(!prev.exits.includes(lane)||length>=(cost.get(prev)??Infinity))continue
      cost.set(prev,length)
      turns.set(prev,lane)
      queue.push(prev)
    }
  }
  return {turns,cost}
}

export function patrol(lanes:Lane[],cars:Vehicle[],place:(lane:Lane,progress:number,index:number)=>Vehicle) {
  let area:SearchArea|undefined, sightTimer=0
  let routes:ReturnType<typeof approaches>|undefined
  let clearSight:(x:number,z:number)=>boolean
  function release(){
    if(!area)return
    // Cruisers finish their current street and rejoin ordinary traffic.
    for(const unit of area.units){
      unit.patrol=undefined
      unit.cruise=.94
    }
    area=routes=undefined
  }
  function report(origin:Point,canSee:typeof clearSight){
    release()
    area={x:origin.x,z:origin.z,radius:148,elapsed:0,remaining:40,spotted:false,distance:Infinity,units:[]}
    clearSight=canSee
    sightTimer=0
  }
  function dispatch(a:SearchArea,state:State) {
    routes=approaches(lanes,a)
    for(const range of [76,118]){
      let best:Vehicle|undefined, score=Infinity
      for(const [lane,length] of routes.cost){
        if(lane.length<9)continue
        const progress=Math.max(4,Math.min(lane.length-4,length-range))
        const diff=Math.abs(length-progress-range)
        if(diff>=score)continue
        const car=place(lane,progress,a.units.length)
        const d=distance(car,a)
        if(d<38||d>185||distance(car,state.position)<31||distance(car,state.carPosition)<16)continue
        if(a.units.some(other=>distance(car,other)<42))continue
        if(cars.some(other=>Math.abs(car.x-other.x)<10&&distance(car,other)<10))continue
        score=diff
        best=car
      }
      if(best){
        // Reassign a distant civilian slot so repeated reports cannot grow
        // the city simulation indefinitely.
        const spare=cars.findIndex(car=>car.cruise&&!car.drift&&car.patrol===undefined&&distance(car,state.position)>555)
        if(spare>=0)cars[spare]=best
        else cars.push(best)
        best.next=turn(best.lane)??best.next
        a.units.push(best)
      }
    }
  }
  function turn(lane:Lane){
    if(!area)return
    const target=routes?.turns.get(lane)
    if(target)return target
    // Once at the scene, circle the adjoining blocks.
    let best=Infinity,choice:Lane|undefined
    for(const exit of lane.exits){
      const score=Math.hypot(exit.x+exit.dx*exit.length-area.x,exit.z+exit.dz*exit.length-area.z)
      if(score<best){choice=exit;best=score}
    }
    return choice
  }
  function update(dt:number,state:State){
    const a=area
    if(!a)return
    a.elapsed+=dt
    if(a.elapsed<reportDelay)return
    if(!routes)dispatch(a,state)
    const outside=distance(a,state.position)>a.radius
    a.distance=Infinity
    for(const unit of a.units)a.distance=Math.min(a.distance,distance(unit,state.position))
    sightTimer-=dt
    if(sightTimer<=0){
      sightTimer=.17
      a.spotted=!outside&&state.mode!=='drone'&&!state.interior&&a.units.some(unit=>
        distance(unit,state.position)<50&&clearSight(unit.x,unit.z))
    }
    if(a.spotted)a.remaining=Math.max(15,a.remaining)
    else a.remaining-=dt*(outside?4:1)
    if(a.remaining<=0)release()
  }
  return {report,update,turn,get area(){return area}}
}
