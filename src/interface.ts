import {nearestDoor,type Door} from './city/retail'
import {boutique} from './city/boutique'
import {makeRoom,roomNames,type RoomId} from './city/interiors'
import {models,type Model} from './game/garage'
import {createMission} from './game/mission'
import {createCargo} from './game/cargo'
import type {createTraffic} from './game/traffic'
import type {TrafficIncident} from './game/incidents'
import {dining} from './dining'
import {canSave,privateList,matchSaved} from './favorites'
import {central,district,regions,olympusDrive,olympusDestination} from './regions'
import {
  createIcons, createElement, Sun, Sunrise, Sunset, Moon, VolumeX, Volume2,
  Maximize, Menu, Map as MapIcon, MapPin, Plane, LogOut, LogIn, RotateCcw, Camera, X, ArrowDown, CarFront,
} from 'lucide'
import type {createGame, GameInput} from './game'
import {times} from './lighting'
import {places,area,type mapView} from './map'
import {searchPanel,type Destination} from './directory'
import type {sprint} from './sprint'
import type {survey} from './survey'
import {controller} from './controller'
import {venue} from './venue'
import {audio} from './sound'

const el=<E extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as E
const button=(id:string)=>el<HTMLButtonElement>(id)
const select=(id:string)=>el<HTMLSelectElement>(id)
const frame=el<HTMLCanvasElement>('world')
const heading=el<HTMLCanvasElement>('compass').getContext('2d')!
const letters=['N','NE','E','SE','S','SW','W','NW']
const gps=(n:number)=>n.toFixed(5)
const distance=(n:number)=>n>1000?(n/1000).toFixed(2)+' km':Math.round(n)+' m'

function compass(yaw:number,pin:number|undefined) {
  const g=heading
  const deg=yaw*180/Math.PI
  g.clearRect(0,0,620,90)
  g.textAlign='center';g.textBaseline='middle'
  for(let i=Math.floor(deg/5)-14;i<deg/5+15;i++) {
    const x=310+(5*i-deg)*4.65
    const a=i%9===0
    g.globalAlpha=Math.min(1,Math.max(0,1.6-Math.abs(x-310)/188))
    g.fillStyle=i%72===0?'#ffda56':'white'
    if(a) {
      g.font='700 29px Barlow'
      g.fillText(letters[(i/9%8+8)%8],x,23)
    }
    g.fillRect(x-(a?2:1),46,a?4:2,a?18:i%3===0?12:7)
  }
  g.globalAlpha=1
  g.fillStyle='white'
  g.beginPath();g.moveTo(302,86);g.lineTo(318,86);g.lineTo(310,74);g.fill()
  if(pin!==undefined) {
    const angle=Math.atan2(Math.sin(pin-yaw),Math.cos(pin-yaw))
    const x=310+Math.min(290,Math.max(-290,angle*266.4))
    g.fillStyle='#ffda56';g.beginPath();g.arc(x,52,10,0,Math.PI*2);g.fill()
  }
}

type Game=ReturnType<typeof createGame>
export function controls(game:Game,map:ReturnType<typeof mapView>,setTime:(i:number)=>void,quality:(key:string)=>void,points:Destination[],names:()=>boolean,run:ReturnType<typeof sprint>,grid:ReturnType<typeof survey>,ground:(x:number,z:number)=>number,traffic:ReturnType<typeof createTraffic>,storefronts:Door[]=[]){
  createIcons({icons:{Sun,VolumeX,Maximize,Menu,Map:MapIcon,MapPin,Plane,LogOut,RotateCcw,Camera,X}})
  const sound=audio()
  const state=game.state
  const keys=new Set<string>()
  const menu=el<HTMLDialogElement>('settings')
  const atlas=el<HTMLDialogElement>('cityMap')
  const hud=el('hud')
  const pad=el('pad')
  const arena=venue(game,resume,sound.crowd)
  const saved=privateList()
  const food=dining(game,points,resume)
  const paused=()=>cargo.opened||food.active||arena.paused||menu.open||atlas.open||document.hidden
  let currentTime=0, mode='',soundOn=false
  let lastLanding=0
  let toastTimer=0,previousRoad=-1
  let pointer=-1,stick=-1,stickX=0,stickY=0,lookX=0,lookY=0,zoom=0,startX=0,startY=0
  let photo=false
  const bars=Array.from({length:20},()=>el('rpm').appendChild(document.createElement('i')))
  const say=(text:string)=>{
    el('notice').textContent=text
    clearTimeout(toastTimer)
    toastTimer=window.setTimeout(()=>{el('notice').textContent=''},2100)
  }
  const cargo=createCargo(game,ground,say)
  const mission=createMission(game,cargo,destination=>{
    if(!destination){map.clear();return}
    run.cancel()
    grid.leave()
    map.choose(destination,false)
  },say)
  document.addEventListener('cargoopen',clear)
  let lastHorn=-Infinity
  function incident(event:TrafficIncident){
    const range=Math.hypot(state.position.x-event.x,state.position.z-event.z)
    if(event.type==='pedestrian'){
      if(event.strength>=4)say('Pedestrian collision')
    }else if(event.type==='horn'){
      if(range>55||performance.now()-lastHorn<2700)return
      sound.trafficHorn(range)
      if(range<24&&!el('notice').textContent)say('Beep beep! · Traffic is backing up')
      lastHorn=performance.now()
    }else if(range<140||event.type==='dispatch'){
      say(event.type==='exit'?'Driver getting out':event.type==='call'?'Driver calling police':'Police dispatch · Crash reported')
    }
  }
  const releaseStick=()=>{
    stick=-1;stickX=stickY=0
    pad.firstElementChild!.removeAttribute('style')
  }
  function clear() {
    keys.clear();pointer=-1;lookX=lookY=zoom=0;releaseStick()
    sound.update(state.mode,0,0,false,true,false)
  }
  function resume(){
    cargo.close()
    if(menu.open)menu.close()
    if(atlas.open)atlas.close()
    frame.focus({preventScroll:true})
    clear()
  }
  function renderMap() {
    const choice=map.selected()
    button('savePlace').hidden=!choice||!canSave(choice)
    button('savePlace').textContent=choice&&saved.has(choice)?'Unsave':'Save'
    button('showMenu').hidden=!choice||!['Dining','Bars','Cafés'].includes(choice.category)
    const dest=map.waypoint()
    const track=map.guide(state.position,state.mode==='drive')
    el('clearPin').hidden=el('navigate').hidden=!dest
    el('pinText').textContent=dest?
      (dest.name||'Waypoint')+' · '+distance(track?.length??Math.hypot(dest.x-state.position.x,dest.z-state.position.z))+(track?' by road · ':' away · ')+gps(40.77743235-dest.z/111049.61)+'° N, '+gps(111.88821725-dest.x/84417.566)+'° W':
      'Select a spot on the map to set a waypoint.'
    map.drawLarge(state.position,state.yaw,state.mode==='drive')
  }
  function openMap() {
    if(atlas.open){resume();return}
    resume();atlas.showModal();search();renderMap()
  }
  function openMenu(){
    if(paused()){resume();return}
    clear();menu.showModal()
  }
  function time(i:number){
    currentTime=i
    select('sunlight').value=String(i)
    setTime(i)
    const b=button('time')
    b.replaceChildren(createElement([Sun,Sunset,Moon,Sunrise][i]),document.createElement('span'))
    b.lastElementChild!.textContent=times[i].clock
    b.title=times[i].name+' · Change time of day (T)'
    if((i===2)!==state.lights){
      game.toggleLights(i===2)
      button('lights').setAttribute('aria-pressed',String(state.lights))
      button('lights').textContent=state.lights?'On':'Off'
    }
    if(!paused())say(times[i].name)
  }
  function toggleAudio(){
    soundOn=sound.toggle()
    const b=button('sound')
    b.replaceChildren(createElement(soundOn?Volume2:VolumeX))
    b.setAttribute('aria-pressed',String(soundOn))
    b.title=(soundOn?'Mute':'Enable')+' sound (N)'
  }
  function reset(){
    run.cancel();grid.leave()
    game.reset()
    resume();say(state.mode==='walk'?'Back on foot · car parked nearby':'Vehicle respawned')
  }
  function headlights(){
    const active=game.toggleLights()
    button('lights').setAttribute('aria-pressed',String(active))
    button('lights').textContent=active?'On':'Off'
    if(!paused()) say('Headlights '+(active?'on':'off'))
  }
  function capture(){
    photo=!photo
    hud.hidden=photo
    resume()
  }
  const use=()=>{
    if(state.mode==='drone')game.toggleDrone()
    else if(state.airborne)say('Wait for landing')
    else if(state.mode==='walk'&&traffic.board(game)){
      vehicle.value=state.model
      for(const item of el('paints').children){
        const hex=paints[item.getAttribute('aria-label')??'']
        item.setAttribute('aria-pressed',String(parseInt(hex?.slice(1),16)===state.color))
      }
      modes()
      say(traffic.search?.elapsed===0?'Vehicle theft reported':'Vehicle reclaimed')
    }
    else if(!game.interact())say(state.mode==='walk'?'Move closer to a stopped car':'No room to exit')
  }
  document.querySelectorAll<HTMLButtonElement>('[data-close]').forEach(b=>b.onclick=resume)
  for(const popup of [menu,atlas]){
    popup.addEventListener('cancel',e=>{e.preventDefault();resume()})
    popup.onclick=e=>{
      const r=popup.getBoundingClientRect()
      if(e.target===popup&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))resume()
    }
  }
  const toggleSurvey=()=>{
    mission.cancel()
    run.cancel()
    grid.toggle(map.waypoint()??state.position)
    resume()
  }
  const toggleRace=()=>{
    if(!central){say('Travel to Salt Lake City for the Capitol Sprint');return}
    mission.cancel()
    grid.leave()
    if(run.target)run.cancel()
    else{map.clear();run.start()}
    resume()
  }
  button('gameNight').onclick=()=>{
    mission.cancel();grid.leave();run.cancel();map.clear()
    if(!arena.nearby())game.reset(places.find(p=>p.title==='Delta Center'))
    arena.open()
  }
  button('survey').onclick=toggleSurvey
  button('startSprint').onclick=toggleRace
  button('cancelRace').onclick=run.cancel
  button('openMenu').onclick=openMenu
  button('time').onclick=()=>time((currentTime+1)%times.length)
  button('sound').onclick=toggleAudio
  button('lights').onclick=headlights
  button('view').onclick=capture
  button('openCity').onclick=button('map').onclick=button('travel').onclick=openMap
  button('return').onclick=reset
  button('layer').onclick=()=>{
    button('layer').textContent=map.toggle()?'Streets':'Aerial'
    renderMap()
  }
  button('overview').onclick=()=>{map.overview();renderMap()}
  map.install(renderMap)
  const navigate=()=>{resume();say(map.waypoint()?.name||'Waypoint set')}
  const search=searchPanel(points,()=>state.position,p=>{map.choose(p);renderMap()},saved.has,navigate)
  function findPlace(){
    if(photo)capture()
    select('filter').value=''
    if(!atlas.open)openMap()
    else search()
    const field=el<HTMLInputElement>('find')
    field.focus()
    field.select()
  }
  button('savePlace').onclick=()=>{
    const p=map.selected()
    if(p){
      const kept=saved.toggle(p)
      search();renderMap()
      if(!kept)el('pinText').textContent='Storage unavailable. Saved for this visit only.'
    }
  }
  button('showMenu').onclick=()=>food.open(map.selected())
  const files=el<HTMLInputElement>('savedFile')
  button('importPlaces').onclick=()=>files.click()
  files.onchange=async()=>{
    const unique=new Set<Destination>()
    let failed=0
    for(const f of Array.from(files.files??[])){
      try{
        if(f.size>10_000_000){failed++;continue}
        for(const p of matchSaved(await f.text(),points))unique.add(p)
      }catch{failed++}
    }
    const kept=saved.add([...unique])
    files.value=''
    el('importMessage').textContent=unique.size+' public matches in this area. '+(kept?'Saved on this browser.':'Session only.')+(failed?' Check file format and 10 MB limit.':'')
    search()
  }
  button('navigate').onclick=navigate
  const toggleNames=()=>{
    const enabled=names()
    button('names').setAttribute('aria-pressed',String(enabled))
    button('names').textContent=enabled?'On':'Off'
    if(!paused())say(enabled?'Place names on':'Place names off')
  }
  button('names').onclick=toggleNames
  button('clearPin').onclick=()=>{map.clear();renderMap()}
  if(!document.fullscreenEnabled)button('expand').hidden=true
  button('expand').onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    }catch{say('Fullscreen unavailable')}
  }
  el<HTMLAnchorElement>('blockAtlas').href='/blocks/#'+(district.key||'central')
  el('map-title').textContent=district.name
  const cityButton=button('openCity')
  cityButton.querySelector('span')!.textContent=district.name
  cityButton.setAttribute('aria-label',`Open ${district.name} map`)
  if(!central){
    button('gameNight').hidden=button('startSprint').hidden=true
    for(const option of select('filter').options)if(['TRAX','City Creek'].includes(option.value))option.hidden=true
  }
  for(const region of regions){
    if(region===district)continue
    const b=document.createElement('button')
    b.textContent=region.name
    b.title='Travel to '+region.name
    b.onclick=()=>location.assign(region.key?'/?area='+region.key:'/')
    el('areas').append(b)
  }
  if(district.key!=='holladay'){
    const b=document.createElement('button')
    b.textContent='Mount Olympus'
    b.title='Start on 4500 South with directions to the Mount Olympus trailhead'
    b.onclick=()=>location.assign('/?area=holladay&view=olympus')
    el('areas').append(b)
  }
  places.forEach(place=>{
    const b=document.createElement('button')
    b.append(createElement(MapPin),place.title)
    b.onclick=()=>{
      mission.cancel();grid.leave();run.cancel();map.clear();game.reset(place)
      if(place===olympusDrive)map.choose(olympusDestination,false)
      resume()
      say(place.title)
    }
    el('stops').append(b)
  })
  for(const [i,t] of times.entries()) select('sunlight').add(new Option(t.name,String(i)))
  select('sunlight').onchange=()=>time(+select('sunlight').value)
  select('detail').onchange=()=>quality(select('detail').value)
  const vehicle=select('vehicle')
  for(const [key,spec] of Object.entries(models))vehicle.add(new Option(spec.name,key))
  const paints:Record<string,string>={Vermilion:'#ef411a',Graphite:'#34333a',Alpine:'#e8e9ec',Lagoon:'#1373a3',Honey:'#ebaa1a',Sage:'#92b6a1'}
  if(mission.completed)paints['Wasatch Violet']='#814ecf'
  const starPaint='Starlight'
  try{if(localStorage.getItem('slcgta.stars')==='1')paints[starPaint]='#63d5df'}catch{}
  let paint='Vermilion'
  try{
    const saved=JSON.parse(localStorage.getItem('slcgta.garage')??'{}')
    if(typeof saved?.model==='string'&&Object.hasOwn(models,saved.model))game.setVehicle(saved.model)
    if(typeof saved?.paint==='string'&&Object.hasOwn(paints,saved.paint))paint=saved.paint
  }catch{}
  game.setColor(paints[paint])
  vehicle.value=state.model
  function saveGarage(){
    try{localStorage.setItem('slcgta.garage',JSON.stringify({model:state.model,paint}))}catch{}
  }
  vehicle.onchange=()=>{
    game.setVehicle(vehicle.value as Model)
    saveGarage()
  }
  function addPaint(name:string,color:string){
    const b=document.createElement('button')
    b.title=name
    b.setAttribute('aria-label',name)
    b.setAttribute('aria-pressed',String(name===paint))
    b.style.backgroundColor=color
    b.onclick=()=>{
      for(const item of el('paints').children)item.setAttribute('aria-pressed',String(item===b))
      paint=name
      game.setColor(color)
      saveGarage()
    }
    el('paints').append(b)
  }
  for(const [name,color] of Object.entries(paints))addPaint(name,color)
  document.addEventListener('missioncomplete',()=>{
    if(!paints['Wasatch Violet'])addPaint('Wasatch Violet',paints['Wasatch Violet']='#814ecf')
  })
  const rooms=new Map<RoomId,ReturnType<typeof makeRoom>>()
  const doors=storefronts.filter(s=>s.retail)
  const shopDoor=()=>state.mode==='walk'&&!state.interior&&!grid.active?nearestDoor(doors,state.position):undefined
  const shopping=()=>!!state.interior?.products
  function exitShop(){
    game.changeInterior()
    previousRoad=-1
    clear()
    visit.hidden=true
    say('Back in City Creek')
  }
  const visit=button('visit')
  const unlock=()=>{
    if(!paints[starPaint])addPaint(starPaint,paints[starPaint]='#63d5df')
    try{localStorage.setItem('slcgta.stars','1')}catch{}
    say('Star Vault complete · Starlight paint unlocked')
  }
  function doorway():RoomId|undefined{
    if(!central||state.interior||state.mode==='drone'||state.airborne||grid.active)return
    const {x,z}=state.position
    if(state.mode==='drive'){
      if(x>=-55&&x<=-20&&Math.abs(z-1038.18)<4.3)return 'parking'
    }else{
      if(x>=-233&&x<=-222&&z>=1208&&z<=1242)return 'eccles'
      if(Math.abs(x+312)>=23&&Math.abs(x+312)<=33.6&&Math.abs(Math.abs(z-777.17)-6.966)<2.34)return 'stars'
    }
  }
  function enter(){
    const door=shopDoor()
    if(door){
      game.changeInterior(boutique(door))
      say(door.name+' · Browse the store or open the shop')
    }else if(state.interior?.products){
      const {name}=state.interior
      cargo.shop(name,state.interior.products,exitShop)
      return true
    }else if(state.interior){
      if(state.interior===rooms.get('parking')&&state.mode==='walk'){
        say('Return to your car to exit the garage')
        return true
      }
      game.changeInterior()
      say('Back outside')
    }else{
      const id=doorway()
      if(!id)return false
      if(!rooms.has(id))rooms.set(id,makeRoom(id,ground,unlock))
      game.changeInterior(rooms.get(id))
      say(id==='stars'?'Find the three floating crystals':roomNames[id])
    }
    previousRoad=-1
    clear()
    visit.hidden=true
    return true
  }
  visit.onclick=()=>!shopDoor()&&traffic.vehicleAction(game)?use():enter()
  const padControl=controller({
    menu:()=>{if(photo)capture();else openMenu()},map:openMap,use,center:()=>game.recenter(),
    fly:()=>game.toggleDrone(),reset,lights:headlights,action:()=>enter()||cargo.action()?undefined:food.nearby?food.open():arena.nearby()?arena.open():openMap,seat:arena.change,
    horn:()=>{if(!soundOn)toggleAudio()}
  },say)
  const commands:Record<string,()=>void>={
    KeyK:()=>{
      const setting=select('detail')
      setting.value=setting.value==='low'?'auto':'low'
      quality(setting.value)
      say(setting.value==='low'?'Performance graphics':'Adaptive graphics')
    },
    KeyX:()=>{if(!cargo.action()){if(state.mode==='drive')cargo.toggle();else say('Move closer to an item or your car')}},
    KeyI:cargo.toggle,
    KeyG:toggleSurvey,KeyJ:toggleRace,KeyB:toggleNames,KeyF:use,KeyV:game.toggleDrone,KeyR:reset,KeyC:game.recenter,KeyN:toggleAudio,KeyL:headlights,
    KeyT:()=>time((currentTime+1)%times.length),KeyP:capture,Slash:openMenu
  }
  window.addEventListener('keydown',e=>{
    if((e.metaKey||e.ctrlKey)&&!e.altKey&&!e.shiftKey&&e.code==='KeyF'&&!e.isComposing&&
        !food.active&&!arena.paused&&!cargo.opened){
      e.preventDefault()
      if(!e.repeat)findPlace()
      return
    }
    if(e.ctrlKey||e.altKey||e.metaKey)return
    if(cargo.opened){if(e.code==='KeyI'&&!e.repeat)cargo.close();return}
    if(food.active)return
    if(arena.paused){
      if(e.code==='KeyC'&&!e.repeat)arena.change()
      if(e.code==='KeyN'&&!e.repeat)toggleAudio()
      return
    }
    if(e.code==='Escape'){
      if(photo)capture()
      else if(!paused()){e.preventDefault();openMenu()}
      return
    }
    if(e.target instanceof HTMLInputElement)return
    if(e.code==='KeyM'&&!e.repeat&&!photo){openMap();return}
    if(paused())return
    if(e.code==='Space'&&e.target instanceof HTMLButtonElement&&e.target.matches(':focus-visible'))return
    if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault()
    if(e.repeat)return
    if(e.code==='KeyE'&&!photo&&enter())return
    if(e.code==='KeyE'&&food.nearby&&!photo){food.open();return}
    if(e.code==='KeyE'&&arena.nearby()&&!photo){arena.open();return}
    if(e.code==='KeyH'&&!soundOn)toggleAudio()
    keys.add(e.code)
    commands[e.code]?.()
  })
  window.addEventListener('keyup',e=>keys.delete(e.code))
  window.addEventListener('blur',clear)
  document.addEventListener('visibilitychange',clear)
  frame.onpointerdown=e=>{
    if(pointer!==-1)return
    pointer=e.pointerId;startX=e.clientX;startY=e.clientY
    frame.setPointerCapture(pointer)
  }
  frame.onpointermove=e=>{
    if(e.pointerId!==pointer)return
    lookX+=e.clientX-startX;lookY+=e.clientY-startY
    startX=e.clientX;startY=e.clientY
  }
  frame.onlostpointercapture=()=>{pointer=-1}
  frame.ondblclick=()=>{if(photo)capture();else game.recenter()}
  frame.onwheel=e=>{e.preventDefault();zoom+=e.deltaY*(e.deltaMode===1?16:1)}
  pad.onpointerdown=e=>{
    stick=e.pointerId
    pad.setPointerCapture(stick)
    moveStick(e)
  }
  function moveStick(e:PointerEvent) {
    if(e.pointerId!==stick)return
    const r=pad.getBoundingClientRect()
    const x=e.clientX-(r.left+r.width*.5),y=e.clientY-(r.top+r.height*.5)
    const n=Math.max(Math.hypot(x,y),35)
    stickX=x/n;stickY=y/n
    ;(pad.firstElementChild as HTMLElement).style.transform='translate('+stickX*35+'px,'+stickY*35+'px)'
  }
  pad.onpointermove=moveStick
  pad.onlostpointercapture=releaseStick
  button('fly').onclick=game.toggleDrone
  button('use').onclick=use
  for(const id of ['boost','step']){
    const b=button(id)
    b.onpointerdown=e=>{keys.add(id);b.setPointerCapture(e.pointerId)}
    b.onlostpointercapture=()=>keys.delete(id)
  }
  function modes(){
    const car=state.mode==='drive', drone=state.mode==='drone'
    const b=button('use')
    b.setAttribute('aria-label',car?'Exit car':drone?'Descend':'Enter car')
    b.replaceChildren(createElement(car?LogOut:drone?ArrowDown:LogIn))
    b.onclick=drone?null:use
    b.onpointerdown=drone?e=>{keys.add('down');b.setPointerCapture(e.pointerId)}:null
    b.onlostpointercapture=()=>keys.delete('down')
    button('fly').hidden=!!state.interior
    button('fly').replaceChildren(createElement(drone?CarFront:Plane))
    button('boost').textContent=car?'Brake':drone?'Rise':'Jump'
    button('step').hidden=car
    button('step').textContent=drone?'Fast':'Run'
    const ps=padControl.dualSense
    const indoor=!!state.interior
    const garage=indoor&&state.interior===rooms.get('parking')
    button('use').hidden=indoor&&!garage
    const hints=indoor?
      [[padControl.connected?(car?(ps?'R2/L2':'RT/LT'):'LS'):'WASD',car?'Drive':'Walk'],
        ...(garage?[[padControl.connected?(ps?'△':'Y'):'F',car?'Exit car':'Enter car']]:[]),
        ...(!garage||car?[[padControl.connected?'→':'E',shopping()?'Shop':'Exit to street']]:[]),
        [padControl.connected?'Menu':'Esc','Menu']]:
      padControl.connected?
      [[car?(ps?'R2/L2':'RT/LT'):'LS',car?'Drive':drone?'Fly':'Walk'],[ps?'△':'Y',car?'Exit':'Enter'],['↑','Drone'],[ps?'Options':'Menu','Controls']]:
      car?[['WASD','Drive'],['F','Exit'],['V','Fly'],['M','Map'],['Esc','Menu']]:
      drone?[['WASD','Fly'],['E/Q','Altitude'],['V','Return'],['M','Map'],['Esc','Menu']]:
      [['WASD','Walk'],['Shift','Run'],['F','Enter'],['V','Fly'],['Esc','Menu']]
    el('hints').replaceChildren(...hints.map(([key,label])=>{
      const item=document.createElement('span'),kbd=document.createElement('kbd')
      kbd.textContent=key;item.append(kbd,label)
      return item
    }))
    el('speedo').hidden=!car
    if(mode&&!mode.startsWith(state.mode)) say(drone?'Drone · Drag to look around':car?'Driving':'On foot')
    mode=state.mode+String(padControl.connected)+String(!!state.interior)
  }
  const down=(...codes:string[])=>Number(codes.some(key=>keys.has(key)))
  function input(dt:number):Required<GameInput> {
    const raw=padControl.input
    const pressed=down('Space','boost')>0
    const walking=state.mode==='walk',arrows=down('ArrowRight')-down('ArrowLeft')
    if(walking)lookX+=arrows*dt*525
    const result={
      forward:(state.mode==='drive'&&down('KeyS','ArrowDown')?-1:
        down('KeyW','ArrowUp')-down('KeyS','ArrowDown')-stickY+raw.forward),
      right:down('KeyD')-down('KeyA')+(walking?0:arrows)+stickX+raw.right,
      up:down('KeyE','Space','boost')-down('KeyQ','down')+raw.up,
      sprint:!!down('ShiftLeft','ShiftRight','step')||raw.sprint,brake:pressed||raw.brake,jump:pressed||raw.jump,lookX:lookX+raw.lookX,lookY:lookY+raw.lookY,zoom
    }
    lookX=lookY=zoom=0
    sound.update(state.mode,state.speed,result.forward,!!down('KeyH')||raw.horn,paused(),state.sliding,state.model==='electric',state.interior?Infinity:traffic.search?.distance)
    return result
  }
  function refresh(now:number) {
    cargo.setPad(padControl.connected)
    grid.refresh()
    arena.refresh(padControl.connected)
    food.refresh(padControl.connected)
    if(mode!==state.mode+String(padControl.connected)+String(!!state.interior))modes()
    const {position:p,speed,yaw,cameraYaw}=state
    if(state.interior&&state.interior===rooms.get('parking')&&state.mode==='drive'&&p.x>-62&&Math.abs(p.z-1038)<4.4)enter()
    if(photo)return
    const room=doorway()
    const key=padControl.connected?'→':'E'
    const door=shopDoor()
    const prompt=door?'Enter '+door.name:shopping()?'Shop · '+state.interior!.name:state.interior?state.interior===rooms.get('parking')&&state.mode==='walk'?'Return to car to exit':'Exit to street':
      room==='stars'?'Open the Star Vault':room?'Enter '+roomNames[room]:''
    const action=door?undefined:traffic.vehicleAction(game)
    const control=padControl.connected?(padControl.dualSense?'△':'Y'):'F'
    const caption=action?control+' · '+action:key+' · '+prompt
    if(visit.textContent!==caption)visit.textContent=caption
    visit.hidden=!prompt&&!action
    const alert=el('pursuit'),search=traffic.search
    if(search){
      const outside=Math.hypot(search.x-p.x,search.z-p.z)>search.radius
      const status=search.elapsed<2.4?'Theft reported':search.spotted?'Police in sight':outside?'Losing police':'Police searching'
      if(alert.textContent!==status)alert.textContent=status
      alert.classList.toggle('spotted',search.spotted)
      alert.style.setProperty('--time',Math.round(search.remaining*2.5)+'%')
      alert.hidden=false
    }else if(!alert.hidden){
      alert.hidden=true
      say('Police search ended')
    }
    const pin=map.waypoint()
    const d=pin?Math.hypot(pin.x-p.x,pin.z-p.z):0
    if(!state.interior&&pin&&d<10&&!grid.active&&!mission.active){say('Waypoint reached');map.clear()}
    if(now>previousRoad+300||previousRoad<0){
      el('district').textContent=area(p)
      el('road').textContent=state.interior?.name??(room==='parking'?'State Street · City Creek East':map.street(p))
      const route=map.guide(p,state.mode==='drive')
      el('waypoint').textContent=pin?'◆ '+(pin.name?pin.name+' · ':'')+distance(route?.length??d):''
      el('turn').textContent=state.interior?'':route?.turn??''
      previousRoad=now
    }
    if(state.landings!==lastLanding){
      lastLanding=state.landings
      say('Jump · '+Math.round(state.jumpDistance*3.28084)+' ft')
    }
    const displaySpeed=Math.round(speed*2.23694)
    el('speed').textContent=String(displaySpeed)
    el('gear').textContent=state.drifting&&speed>3?(state.steering<0?'↜':'↝'):state.reverse?'R':'D'
    const level=displaySpeed?2+18*(speed%14)/14:2
    bars.forEach((item,i)=>item.classList.toggle('on',i<level))
    map.drawSmall(p,yaw,cameraYaw,state.mode==='drive'||grid.active?undefined:state.carPosition,run.target,state.mode==='drive',search)
    const dest=run.target??pin
    compass(cameraYaw,dest?Math.atan2(dest.x-p.x,p.z-dest.z):undefined)
  }
  return {input,refresh,paused,arena,cargo,mission,incident,poll:(dt:number)=>padControl.poll(dt,state.mode),
    crash:(strength:number)=>{padControl.rumble(strength);sound.crash(strength)}}
}
