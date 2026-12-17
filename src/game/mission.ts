import * as T from 'three'
import type {createGame} from '../game'
import type {Destination,Location} from '../directory'
import type {createCargo} from './cargo'

export const reel:Destination={name:'Film reel · Capitol Hill',category:'Landmarks',x:-12.1,z:153.5}
export const delivery:Destination={name:'Delta Center plaza',category:'Landmarks',x:-989.5,z:920.7}
const gap=(a:Location,b:Location)=>Math.hypot(a.x-b.x,a.z-b.z)
const record='slcgta.opening-night.v1'
type Driver=Pick<ReturnType<typeof createGame>['state'],'mode'|'speed'|'carPosition'|'position'|'nearCar'>
const displayTime=(seconds:number)=>Math.floor(seconds/60)+':'+String(Math.floor(seconds)%60).padStart(2,'0')

// Keep the temporary parcel separate from persistent items. Cancelling or
// loading another area always frees it, including when both bags are full.
export function courier(state:Driver){
  let stage:'pickup'|'carry'|'drive'|'done'='pickup'
  let time=0,driven=0,lastX=NaN,lastZ=NaN
  const parked=()=>gap(state.carPosition,delivery)<=35
  const ready=()=>parked()&&driven>=20
  function prompt(){
    if(state.mode==='drone')return ''
    const walking=state.mode==='walk'
    if(stage==='pickup'&&walking&&gap(state.position,reel)<3)return 'Pick up film reel'
    if(stage==='carry'&&(state.nearCar||!walking))return 'Store film reel in trunk'
    if(stage==='drive'&&walking&&ready()&&gap(state.position,delivery)<4)return 'Deliver film reel'
    return ''
  }
  function advance(){
    if(!prompt())return false
    stage=stage==='pickup'?'carry':stage==='carry'?'drive':'done'
    return true
  }
  function update(dt:number){
    if(stage==='done')return
    time+=dt
    // Require a little actual driving. A map jump itself adds no mileage.
    const {x,z}=state.carPosition
    if(stage==='drive'&&state.mode==='drive'&&state.speed>.1){
      const d=Math.hypot(x-lastX,z-lastZ)
      if(d<.5+dt*(state.speed+4))driven+=d
    }
    lastX=x;lastZ=z
  }
  function instruction(){
    if(state.mode==='drone')return 'Return from drone view'
    if(prompt())return prompt()
    const walking=state.mode==='walk'
    if(stage==='pickup'){
      if(gap(state.position,reel)>75)return 'Head to Capitol Hill'
      return walking?'Walk to the mint marker':'Exit your car on Capitol Hill'
    }
    if(stage==='carry')return 'Bring the reel to your car'
    if(!ready()){
      if(walking)return 'Get in your car'
      if(parked())return 'Drive '+Math.ceil(20-driven)+' more m near the plaza'
      return 'Drive to Delta Center'
    }
    return walking?'Walk to the plaza marker':'Park here and exit your car'
  }
  function target():Destination {
    if(stage==='pickup')return reel
    if(stage==='carry'||(stage==='drive'&&state.mode==='walk'&&!ready())){
      const {x,z}=state.carPosition
      return {name:'Your car',category:'Landmarks',x,z}
    }
    return delivery
  }
  return {prompt,advance,update,instruction,target,get stage(){return stage},get time(){return time},
    get slot(){return stage==='carry'?'bag' as const:stage==='drive'?'trunk' as const:null}}
}

export function missionStats(raw:string|null){
  try{
    const v=JSON.parse(raw??'null')
    if(Number.isSafeInteger(v?.runs)&&v.runs>0&&v.runs<=1e6&&Number.isFinite(v.best)&&v.best>0&&v.best<1e8)
      return {runs:v.runs as number,best:v.best as number}
  }catch{}
  return {runs:0,best:0}
}

function beacon(){
  const group=new T.Group()
  group.name='Opening Night · film can and delivery marker'
  const mint=new T.MeshBasicMaterial({color:0x6cf4d8,toneMapped:false})
  const arrow=new T.Mesh(new T.ConeGeometry(.28,.38,4).rotateX(Math.PI),mint)
  const ring=new T.Mesh(new T.RingGeometry(.91,1,48).rotateX(-Math.PI/2),mint)
  const can=new T.Group()
  const part=(radius:number,y:number,h:number,color:number)=>{
    const body=new T.Mesh(new T.CylinderGeometry(radius,radius,h,36),new T.MeshStandardMaterial({color,metalness:.4,roughness:.52}))
    body.position.y=y
    can.add(body)
  }
  part(.28,.112,.14,0x57626b)
  part(.29,.184,.058,0xb4c8ca)
  part(.234,.214,.008,0x223847)
  part(.095,.221,.01,0x79ead2)
  group.add(arrow,ring,can)
  group.visible=false
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  function show(job:ReturnType<typeof courier>|undefined,pos:Location,ground:(x:number,z:number)=>number){
    const goal=job?.target()
    const distance=goal?gap(goal,pos):Infinity
    group.visible=distance<220
    if(!group.visible||!goal||!job)return
    const toCar=goal!==reel&&goal!==delivery
    group.position.set(goal.x,ground(goal.x,goal.z),goal.z)
    can.visible=goal===reel
    ring.visible=!toCar
    ring.position.y=goal===delivery ? .23 : .10
    ring.scale.setScalar(goal===reel?1:2.75)
    const scale=1+Math.min(4,distance*.042)
    arrow.scale.setScalar(scale)
    arrow.position.y=(toCar?2:1.78)+scale*.4+(reduced?0:Math.sin(job.time*3)*.12)
  }
  return {group,show}
}

export function createMission(game:ReturnType<typeof createGame>,cargo:ReturnType<typeof createCargo>,
    guide:(p:Destination|null)=>void,say:(msg:string)=>void){
  const {state}=game
  const central=!cargo.area
  const settings=document.querySelector<HTMLDialogElement>('#settings')!
  const open=document.querySelector<HTMLButtonElement>('#openInventory')!
  const option=document.createElement('button')
  option.id='startMission'
  option.hidden=!central
  open.after(option)
  const box=document.createElement('aside')
  box.id='mission'
  box.hidden=true
  const route=document.createElement('button')
  const title=document.createElement('b'),distance=document.createElement('small'),detail=document.createElement('span')
  route.append(title,distance,detail)
  const dismiss=document.createElement('button')
  dismiss.textContent='×'
  box.append(route,dismiss)
  document.getElementById('notice')!.before(box)
  let raw=null
  try{raw=localStorage.getItem(record)}catch{}
  const stats=missionStats(raw)
  let job:ReturnType<typeof courier>|undefined
  let remaining=0,intro=false
  const marker=beacon()
  cargo.group.add(marker.group)
  function menu(){
    option.textContent=job?'Cancel mission · Opening Night':stats.runs?'Replay Opening Night · Best '+displayTime(stats.best):'Start mission · Opening Night'
    option.title='Carry a film reel from Capitol Hill to Delta Center to unlock Wasatch Violet paint.'
  }
  function restoreFocus(){
    settings.close()
    document.getElementById('world')?.focus({preventScroll:true})
  }
  function cancel(){
    if(job){job=undefined;cargo.assign();guide(null)}
    box.hidden=true
    marker.group.visible=false
    remaining=0
    intro=gap(state.position,reel)<18
    menu()
  }
  function complete(seconds:number){
    const best=!stats.runs||seconds<stats.best
    stats.runs++
    if(best)stats.best=seconds
    let saved=true
    try{localStorage.setItem(record,JSON.stringify(stats))}catch{saved=false}
    document.dispatchEvent(new Event('missioncomplete'))
    cancel()
    box.hidden=false
    remaining=10
    route.title='Replay Opening Night'
    title.textContent='Mission complete'
    distance.textContent=(best?'Best ':'')+displayTime(seconds)
    detail.textContent=(stats.runs===1?'Wasatch Violet unlocked':stats.runs+' deliveries')+' · Replay'
    dismiss.setAttribute('aria-label','Dismiss mission result')
    say(saved?'Wasatch Violet · Select under Paint':'Reward available this session')
  }
  function action(){
    if(!job?.advance())return
    if(job.stage==='done'){complete(job.time);return}
    guide(job.target())
    say(job.stage==='carry'?'Film reel · Backpack':'Film reel · Trunk')
    update(0)
  }
  function start(){
    if(!central||job)return
    restoreFocus()
    intro=false
    remaining=0
    job=courier(state)
    cargo.assign({name:'Film reel',get slot(){return job?.slot??null},prompt:()=>job?.prompt()??'',action})
    guide(job.target())
    menu()
    route.title='Show mission route'
    dismiss.setAttribute('aria-label','Cancel mission')
    box.hidden=false
    update(0)
  }
  function update(dt:number){
    if(remaining>0){
      remaining-=dt
      if(remaining<=0)box.hidden=true
      return
    }
    if(!job){
      // An unobtrusive invitation at the pickup itself. Free-roam driving
      // and the opening shot stay clear until the player leaves the car.
      if(central&&!stats.runs&&state.mode==='walk'&&cargo.group.visible&&gap(state.position,reel)<18){
        if(!intro){
          intro=true
          box.hidden=false
          title.textContent='Opening Night'
          detail.textContent='Deliver a film reel to Delta Center'
          distance.textContent='Start ›'
          route.title='Start mission'
          dismiss.setAttribute('aria-label','Dismiss mission invitation')
        }
      }else if(intro){intro=false;box.hidden=true}
      return
    }
    job.update(dt)
    marker.show(job,state.position,cargo.ground)
    const goal=job.target(),dx=goal.x-state.position.x,dz=goal.z-state.position.z
    const dist=Math.hypot(dx,dz)
    const dir=Math.atan2(dx,-dz)-state.cameraYaw
    const arrow=['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(dir*4/Math.PI)+8)%8]
    const step=job.stage==='pickup'?1:job.stage==='carry'?2:goal===delivery&&dist<35?4:3
    const phase='Opening Night · '+step+'/4'
    const range=arrow+' '+(dist<1000?Math.round(dist)+' m':(dist/1000).toFixed(1)+' km')
    const next=job.instruction()
    if(title.textContent!==phase)title.textContent=phase
    if(distance.textContent!==range)distance.textContent=range
    if(detail.textContent!==next)detail.textContent=next
  }
  option.onclick=()=>{if(job){restoreFocus();cancel()}else start()}
  dismiss.onclick=()=>{if(intro)box.hidden=true;else cancel()}
  route.onclick=()=>{if(job)guide(job.target());else start()}
  menu()
  return {start,cancel,update,get active(){return !!job},get completed(){return stats.runs>0}}
}
