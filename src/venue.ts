import type {WebGLRenderer} from 'three'
import type {createArena} from './arena'
import type {Sport} from './arena/shared'
import {clock} from './arena/shared'
import type {createGame} from './game'

import {atTickets,across,depth} from './city/arena-entry'

const get=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
export function venue(game:ReturnType<typeof createGame>,resume:()=>void,audio:(intensity:number)=>void) {
  const doors=get('doors')
  const tickets=get<HTMLDialogElement>('tickets')
  const box=get<HTMLDialogElement>('arenaHud')
  const info=get('venueStatus')
  const seat=get('seat')
  const score=get('venueScore')
  const time=get('venueClock')
  const title=get('team')
  let match:ReturnType<typeof createArena>|undefined
  let seatIndex=0, pending=0, previous=0, cheer=0

  function nearby(){
    const {position:p,mode}=game.state
    return mode!=='drone'&&p.x>=-1220&&p.x<=-921&&p.z>=843&&p.z<=1140
  }
  let atGate=false
  function refresh(hasPad:boolean) {
    doors.hidden=!nearby()
    const {position:p,mode}=game.state
    const gate=mode==='walk'&&atTickets(p.x,p.z)
    if(gate&&!atGate&&!tickets.open&&!box.open)open()
    atGate=gate
    if(!doors.hidden){
      const door=get('doorLabel')
      const inside=mode==='walk'&&depth(p.x,p.z)>-85.5&&depth(p.x,p.z)<-71&&Math.abs(across(p.x,p.z))<8.6
      const text=inside?'Choose a game · Atrium':mode==='walk'?'Game night · Door 5 · '+Math.round(Math.hypot(across(p.x,p.z),depth(p.x,p.z)+85.5))+' m':'Delta Center · Game night'
      if(door.textContent!==text)door.textContent=text
      const key=get('doorKey'),label=hasPad?'→':'E'
      if(key.textContent!==label)key.textContent=label
    }
  }
  function open(){
    resume()
    info.textContent='Choose a simulated exhibition. Change seats at any time.'
    tickets.showModal()
    get('jazz').focus()
  }
  function change(){
    if(!match)return
    match.changeSeat()
    seatIndex=(seatIndex+1)%4
    seat.textContent='Change seat · '+(seatIndex+1)+'/4'
  }
  function leave(){
    pending++
    tickets.close()
    box.close()
    get('hud').hidden=false
    match?.dispose()
    match=undefined
    resume()
  }
  async function enter(sport:Sport) {
    const id=++pending
    info.textContent='Opening the arena…'
    try{
      const module=await import('./arena')
      if(id!==pending||!tickets.open)return
      match=module.createArena(sport)
      title.textContent=sport==='basketball'?'Utah Jazz':'Utah Mammoth'
      box.dataset.sport=sport
      tickets.close()
      get('hud').hidden=true
      seatIndex=previous=cheer=0
      seat.textContent='Change seat · 1/4'
      box.showModal()
      seat.focus()
    }catch(e){
      console.error(e)
      info.textContent='The arena failed to load. Check your connection and try again.'
    }
  }
  function render(renderer:WebGLRenderer,dt:number) {
    if(!match)return false
    match.update(dt,innerWidth/innerHeight)
    const {home,away,seconds}=match.score
    if(home+away!==previous){
      previous=home+away
      cheer=1
    }
    cheer=Math.max(0,cheer-dt*.37)
    audio(cheer)
    const points=home+'  –  '+away
    if(score.textContent!==points)score.textContent=points
    const ticker=clock(seconds)
    if(time.textContent!==ticker)time.textContent=ticker
    renderer.render(match.scene,match.camera)
    return true
  }
  doors.onclick=open
  get('jazz').onclick=()=>enter('basketball')
  get('mammoth').onclick=()=>enter('hockey')
  seat.onclick=change
  get('exitArena').onclick=get('closeTickets').onclick=leave
  for(const dialog of [tickets,box]){
    dialog.addEventListener('cancel',e=>{e.preventDefault();leave()})
  }
  return {nearby,refresh,open,render,change,get active(){return !!match},get paused(){return tickets.open||box.open}}
}
