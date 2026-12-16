import * as T from 'three'
import type {createGame} from './game'

// Downhill on State Street, past City Creek, then west on South Temple.
// The last sector finishes outside the Delta Center, by 300 West.
export const course=[
  {x:-2,z:391,turn:'Continue on State St'},
  {x:-9,z:640,turn:'Continue on State St'},
  {x:-9,z:828,turn:'Turn right at South Temple'},
  {x:-92,z:891,turn:'Go west on South Temple'},
  {x:-477,z:890,turn:'Continue past West Temple'},
  {x:-725,z:890,turn:'Continue past 200 West'},
  {x:-916,z:888,turn:'Finish at Delta Center'},
  {x:-1080,z:888,turn:'Finish'}
]
const clock=(t:number)=>{
  const hundredths=Math.round(t*100)
  return Math.floor(hundredths/6000)+':'+(hundredths%6000/100).toFixed(2).padStart(5,'0')
}
const record='slcgta.capitol-sprint.v1'
export function sprint(scene:T.Scene,ground:(x:number,z:number)=>number,game:ReturnType<typeof createGame>){
  const gate=new T.Group()
  gate.visible=false
  scene.add(gate)
  const title=document.querySelector<HTMLElement>('#raceTitle')!
  const sub=document.querySelector<HTMLElement>('#raceDetail')!
  const container=document.querySelector<HTMLElement>('#race')!
  const action=document.querySelector<HTMLButtonElement>('#startSprint')!
  const panel=document.querySelector<HTMLElement>('#raceTime')!
  const primary=new T.MeshBasicMaterial({color:0xffda48,transparent:true,opacity:.87,depthWrite:false})
  const glow=new T.MeshBasicMaterial({color:0xffd850,transparent:true,opacity:.13,depthWrite:false})
  for(const side of [-1,1]){
    const post=new T.Mesh(new T.CylinderGeometry(.083,.17,7,12),primary)
    post.position.set(6.5*side,3,0)
    gate.add(post)
    const flare=new T.Mesh(new T.BoxGeometry(.72,6.8,.55),glow)
    flare.position.copy(post.position);gate.add(flare)
  }
  const banner=new T.Mesh(new T.BoxGeometry(13,.18,.15),primary)
  banner.position.y=6.48
  gate.add(banner)
  const line=new T.Mesh(new T.BoxGeometry(13,.075,.63),primary)
  line.position.y=.115
  gate.add(line)
  let gateIndex=-1,timer=0,started=false,best=0
  try {best=Number(localStorage.getItem(record))||0}catch{}
  function showGate(){
    const target=course[gateIndex]
    const west=gateIndex>2
    gate.position.set(target.x,ground(target.x,target.z),target.z)
    gate.rotation.y=west?Math.PI/2:0
    primary.color.set(gateIndex===course.length-1?0x6affbd:0xffda48)
    title.textContent='Capitol Sprint · '+(gateIndex+1)+' / '+course.length
  }
  function start(){
    timer=0;gateIndex=0;started=false
    game.reset({x:-2,z:225,yaw:Math.PI})
    gate.visible=true
    container.hidden=false
    action.textContent='End sprint'
    showGate()
  }
  function cancel(){
    gateIndex=-1;gate.visible=false;container.hidden=true
    action.textContent='Capitol Sprint'
  }
  function tick(dt:number){
    if(gateIndex<0)return
    const state=game.state
    if(state.mode!=='drive'){cancel();return}
    if(state.speed>.1)started=true
    if(started)timer+=dt
    const target=course[gateIndex]
    const dx=target.x-state.position.x,dz=target.z-state.position.z
    const d=Math.hypot(dx,dz)
    const ahead=gateIndex<3?dz:-dx
    const lateral=gateIndex<3?dx:dz
    if(Math.abs(ahead)<4&&Math.abs(lateral)<8){
      gateIndex++
      if(gateIndex===course.length){
        const won=!best||timer<best
        if(won){
          best=timer
          try {localStorage.setItem(record,String(best))}catch{}
        }
        cancel();container.hidden=false
        title.textContent=won?'New best time':'Sprint complete'
        panel.textContent=clock(timer)
        sub.textContent='Personal best · '+clock(best)
        return
      }
      showGate()
    }
    panel.textContent=clock(timer)
    const angle=Math.atan2(dx,-dz)-state.yaw
    const arrow=['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(angle/(Math.PI*.25))%8+8)%8]
    sub.textContent=started?arrow+' '+Math.round(d)+' m · '+(gateIndex?course[gateIndex-1].turn:'Drive south on State St'):
      'Accelerate to start'+(best?' · Best '+clock(best):'')
  }
  return {start,tick,cancel,get target(){return course[gateIndex]}}
}
