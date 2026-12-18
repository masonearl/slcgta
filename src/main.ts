import {destruction,streetObstacles} from './game/destruction'
import type {Breakable} from './game/breakables'
import {stadiumParked} from './city/utah/parking'
import {parked} from './city/blocks/centre-parking'
import {streetView} from './city/blocks/views'
import {shopFloor} from './city/tulie'
import {central,limits,district,dataPath,olympusDrive,olympusLot,wasatch,olympusDestination,foothills} from './regions'
import * as T from 'three'
import {pixelRatio,adaptiveResolution} from './performance'
import {createRail} from './city/trax'
import {sprint} from './sprint'
import {survey} from './survey'
import {createStreetscape} from './city/streetscape'
import {fetchDirectory,placeLabels} from './directory'
import {approach} from './arrival'
import {atriumFloor,east,south} from './city/arena-entry'
import {plazaLift} from './city/delta'
import {roadEffects} from './game/effects'
import type {PedestrianHit} from './game/pedestrianImpact'
import {createTraffic} from './game/traffic'
import { createCapitol, capitolFloor } from './capitol'
import { createGrounds } from './grounds'
import { createCity } from './city'
import { createGame, type World } from './game'
import { controls } from './interface'
import { mapView, places } from './map'
import {carReflections} from './reflections'
import { lightCity } from './lighting'

const canvas = document.querySelector<HTMLCanvasElement>('#world')!
const loading = document.querySelector<HTMLElement>('#loading')!
const start = document.querySelector<HTMLElement>('#start')!
function errorScreen(reason:string) {
  start.hidden=false
  loading.textContent=reason
  document.querySelector<HTMLElement>('.loader')!.hidden=true
  const retry=document.querySelector<HTMLButtonElement>('#retry')!
  retry.hidden=false
  retry.onclick=()=>location.reload()
}
async function boot() {
  // Test the shorter side so that landscape starts use the same budget.
  const mobile=matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints>0&&Math.min(innerWidth,innerHeight)<900
  const options:WebGLContextAttributes={antialias:!mobile,alpha:false,powerPreference:mobile?'default':'high-performance'}
  if (!canvas.getContext('webgl2',options)) {
    errorScreen('WebGL 2 is unavailable. Enable hardware acceleration and reload.')
    return
  }
  const renderer = new T.WebGLRenderer({canvas,...options,logarithmicDepthBuffer:true})
  canvas.addEventListener('webglcontextlost',()=>errorScreen('Graphics context lost. Reload to restart.'))
  renderer.outputColorSpace=T.SRGBColorSpace
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1
  renderer.shadowMap.type=T.PCFShadowMap
  const camera = new T.PerspectiveCamera(61,innerWidth/innerHeight,.12,49000)
  const scene = new T.Scene()
  const pixels=()=>pixelRatio(detail,innerWidth,innerHeight,devicePixelRatio)
  let detail='auto'
  try{detail=localStorage.getItem('slcgta.graphics')||'auto'}catch{}
  if(!['auto','high','low'].includes(detail))detail='auto'
  let scale=pixels(),budget=adaptiveResolution()
  function resize(){
    renderer.setDrawingBufferSize(innerWidth,innerHeight,scale)
    camera.aspect=innerWidth/innerHeight
    camera.updateProjectionMatrix()
    renderer.shadowMap.needsUpdate=true
  }
  function quality(value:string) {
    detail=value
    budget=adaptiveResolution()
    scale=pixels()
    renderer.shadowMap.enabled=detail==='high'||!mobile&&detail!=='low'
    resize()
    try{localStorage.setItem('slcgta.graphics',value)}catch{}
  }
  quality(detail)
  document.querySelector<HTMLSelectElement>('#detail')!.value=detail
  window.addEventListener('resize',()=>{scale=pixels();resize()})
  const loader=new T.TextureLoader()
  const directory=fetchDirectory()
  const sky=loader.loadAsync(mobile?'/mobile/sky.webp':'/sky.webp')
  const orthoPromise=loader.loadAsync(central?(mobile?'/mobile/ortho.webp':'/ortho.webp'):dataPath+'ortho.webp')
  const cityPromise=createCity(orthoPromise.then(texture=>{
    texture.colorSpace=T.SRGBColorSpace
    texture.anisotropy=4
    return {texture,minX:district.left,maxX:district.left+district.width,minZ:district.top,maxZ:district.top+district.height}
  }),mobile)
  loading.textContent='Building Salt Lake City'
  // Let WebKit paint the progress screen between expensive scene builders.
  const breathe=()=>new Promise<void>(done=>setTimeout(done,16))
  if(mobile)await breathe()
  const capitol=createCapitol()
  const campus=createGrounds()
  const [city,clouds,points,ortho]=await Promise.all([cityPromise,sky,directory,orthoPromise])
  if(mobile)await breathe()
  const light=lightCity(scene,clouds,renderer,mobile)
  scene.add(city.group)
  if(central)scene.add(campus.group,capitol)
  const street=createStreetscape(city.roads,city.roadNames,city.roadRadii,city.heightAt,city.furniture)
  scene.add(street.group)
  // OSM points include upper-floor and interior tenant locations. Guide
  // players to the matching street-level sign when one is available.
  for(const p of points){
    if(p.name==='Rouser'&&p.x< -1200){p.x=-1236;p.z=930}
    if(p.name==='Counterpart'&&p.x< -1200){p.x=-1227;p.z=915}
    if(!p.mall)continue
    const door=city.storefronts.find(s=>s.name===p.name)
    if(door){p.x=door.x;p.z=door.z;p.shopY=door.y}
  }
  const labels=placeLabels(camera,points,city.heightAt,city.obstacles)
  const fixtures=streetObstacles(city.trees,city.lamps,city.heightAt)
  const capitolTarget:Breakable={kind:'building',object:capitol}
  const lobbyLevel=city.heightAt(east(0,-85),south(0,-85))
  const world:World={
    bounds:limits,carry:city.carry,
    heightAt:(x,z)=>Math.abs(x)<16&&z>=21&&z<=48 ? capitolFloor(x,z):atriumFloor(x,z,city.heightAt(x,z)+plazaLift(x,z),lobbyLevel),
    walkHeightAt:(x,z,previousY)=>z>740&&x>-500?shopFloor(x,z,city.walkHeightAt(x,z,previousY),city.heightAt):world.heightAt(x,z)+campus.terrace(x,z),
    obstacles:[
      {minX:-247.23,maxX:-242.17,minZ:1021.75,maxZ:1109.25,vehiclesOnly:true,maxY:city.heightAt(-245,1065)+4},
      ...[1058,1093].map(z=>({minX:-245.12,maxX:-244.28,minZ:z-2.1,maxZ:z+2.1,maxY:city.heightAt(-245,z)+1})),
      ...city.obstacles,...street.obstacles,...fixtures,...(central?campus.obstacles:[]),
      ...(central?[
      ...[-7,0,7].map(x=>({minX:x-1.1,maxX:x+1.1,minZ:59,maxZ:61,maxY:x===0?25:3.39})),
      {minX:-62.1,maxX:62.1,minZ:-27.1,maxZ:27.1,maxY:25},
      {minX:-18,maxX:18,minZ:-37,maxZ:-27,maxY:21},
      {minX:-66,maxX:66,minZ:-11.3,maxZ:11.3,maxY:24},
      ...Array.from({length:8},(_,i)=>{
        const x=(i-3.5)*4.2672
        return {minX:x-.7,maxX:x+.7,minZ:29.84,maxZ:31.2,maxY:21}
      }),
      ].map(box=>({...box,target:capitolTarget})):[])
    ]
  }
  capitolTarget.members=world.obstacles.filter(b=>b.target===capitolTarget)
  let walkers:ReturnType<typeof import('./game/pedestrians').pedestrians>|undefined
  const sidewalk=new T.Group()
  scene.add(sidewalk)
  const view=new URLSearchParams(location.search).get('view')
  const startPoint=central?streetView():district.key==='holladay'?
    (view==='olympus'?olympusDrive:view==='foothills'?foothills:view==='wasatch'?wasatch:view==='trailhead'?olympusLot:undefined):undefined
  const game=createGame(scene,camera,world,startPoint??places[0],(source,clips)=>{
    traffic.setDriver(source,clips)
    void import('./game/pedestrians').then(({pedestrians})=>{
      walkers=pedestrians(game,world,source,clips,personHit)
      sidewalk.add(walkers.group)
      traffic.setPedestrians(walkers.group)
    }).catch(error=>console.warn('Pedestrians unavailable',error))
  })
  const rail=createRail(world)
  if(central)scene.add(rail.group)
  const effects=roadEffects(game,world)
  scene.add(effects.group)
  const traffic=createTraffic(scene,world,city.roads,city.roadNames,city.roadRadii,street.signals,central?[...parked,...stadiumParked]:[])
  traffic.setBarrierSolver(game.pushOut)
  if(central)traffic.setTrains(rail.occupied)
  const reflections=carReflections(renderer,scene,game)
  const map=mapView(city.roads,city.roadNames,city.roadRadii,campus.paths,ortho.image as HTMLImageElement,p=>approach(p,game,world))
  if(startPoint===olympusDrive)map.choose(olympusDestination,false)
  const run=sprint(scene,city.heightAt,game)
  const grid=survey(game,city,[capitol,campus.group,traffic.group,street.group,effects.group,sidewalk,rail.group])
  const ui=controls(game,map,i=>{
    light.setTime(i)
    city.night(i===2)
    reflections.invalidate()
    campus.lamps.emissiveIntensity=i===2?2.2:.1
  },quality,points,labels.toggle,run,grid,world.heightAt,traffic,city.storefronts)
  let personImpact=0
  function personHit(hit:PedestrianHit){
    game.applyImpact(hit.spin)
    personImpact=Math.max(personImpact,hit.strength)
    ui.incident(hit)
  }
  traffic.onIncident(event=>event.type==='pedestrian'?personHit(event):ui.incident(event))
  const damage=destruction(world,city.lamps,ui.cargo.drop)
  world.strike=damage.strike
  effects.group.add(ui.cargo.group,damage.group)
  let shock=0
  const shake=!matchMedia("(prefers-reduced-motion: reduce)").matches
  let lastTime=0,hudUpdate=-100,pausedFrame=0,lastShadow=-100,cacheX=Infinity,cacheZ=Infinity
  loading.textContent='Preparing the streets'
  function draw(now:number){
    const interval=(now-lastTime)/1000
    const dt=Math.min(.1,interval)
    lastTime=now
    if(document.hidden)return
    ui.poll(dt)
    renderer.shadowMap.autoUpdate=detail==='high'||ui.arena.active
    if(ui.arena.render(renderer,dt))return
    if(ui.paused()){
      if(now-pausedFrame<180&&!renderer.shadowMap.needsUpdate)return
      pausedFrame=now
    }
    if(!ui.paused()){
      // Limit each relative displacement to ~1.4 m. Fast crossings still
      // resolve even if the browser drops a frame or a tab resumes.
      const input=ui.input(dt)
      const count=game.state.mode==='drone'?1:Math.max(1,Math.ceil(dt*Math.max(30,(game.state.speed+35)/1.14)))
      input.lookX/=count;input.lookY/=count;input.zoom/=count
      let impact=0,nx=0,nz=0
      personImpact=0
      for(let i=0;i<count;i++){
        game.update(dt/count,input)
        if(game.state.mode==='drive'&&game.state.impact>impact){
          impact=game.state.impact
          nx=game.state.impactX;nz=game.state.impactZ
        }
        if(game.state.interior)continue
        street.update(dt/count)
        const train=central?rail.update(dt/count,game.state):undefined
        const vehicle=traffic.update(dt/count,game.state,i===count-1)
        if(sidewalk.visible)walkers?.update(dt/count,i===count-1)
        for(const hit of [train,vehicle])if(hit){
          game.applyImpact(hit.spin)
          if(hit.strength>impact){impact=hit.strength;nx=hit.nx;nz=hit.nz}
        }
      }
      if(game.state.interior){
        const {interior,position}=game.state
        interior.update?.(dt,position.x,position.z)
        if(impact>2.4)ui.crash(impact)
        if(now-hudUpdate>40){hudUpdate=now;ui.refresh(now)}
      }else{
        if(impact>2.4){
          shock=Math.min(1,impact/20)
          ui.crash(impact)
          effects.strike(impact,nx,nz)
        }
        // Softer feedback than a vehicle collision, without metal debris.
        if(personImpact>0){
          shock=Math.max(shock,Math.min(.39,personImpact*.024))
          if(impact<=2.4)ui.crash(Math.min(8,personImpact*.52))
        }
        if(shock>.002&&shake){
          camera.rotation.z+=shock*.028*Math.sin(now*.044)
          camera.position.y+=shock*.145*Math.sin(now*.067)
          shock*=Math.exp(-8*dt)
        }
        const pos=game.state.position
        if(pos.x> -365&&pos.x< -120&&Math.abs(pos.z-1034)<105)city.tickMall?.(dt)
        effects.update(dt)
        damage.update(dt,game.state)
        run.tick(dt)
        ui.mission.update(dt)
        ui.cargo.update(dt)
        light.update(camera)
        if(now-hudUpdate>40) {
          hudUpdate=now
          ui.refresh(now)
          if(!grid.active)labels.update(game.state.position,map.selected(),game.state.mode==='drone')
          document.getElementById('labels')!.style.visibility=grid.active?'hidden':''
        }
      }
    }
    if(game.state.interior){
      document.getElementById('labels')!.style.visibility='hidden'
      renderer.render(game.state.interior.scene,camera)
      return
    }
    // Shadows follow a snapped light volume. Keep the shadow transform and
    // texture together when the camera crosses a cell or the car teleports.
    const {x,z}=game.state.position
    const due=now-lastShadow>(game.state.speed>.5?32:80)
    if(due||Math.abs(cacheX-x)+Math.abs(cacheZ-z)>2||renderer.shadowMap.needsUpdate){
      lastShadow=now;cacheX=x;cacheZ=z
      renderer.shadowMap.needsUpdate=true
      light.shadowCenter(game.state.position)
    }
    reflections.update(now,detail)
    renderer.render(scene,camera)
    if(!start.hidden&&!renderer.getContext().isContextLost())start.hidden=true
    if(detail==='auto'&&!ui.paused()) {
      const next=budget.sample(interval,scale,pixels())
      if(Math.abs(next-scale)>.003){scale=next;resize()}
    }
  }
  // Warm up the skinned character on the loading screen when cached.
  // Slow downloads still get the procedural player without blocking play.
  // The spawn camera faces north. Compile the materials behind the driver
  // too, so starting the southbound sprint doesn't stall on shader linking.
  // Allow the optional character download to overlap this work.
  if(mobile)await breathe()
  else await Promise.all([
    renderer.compileAsync(scene,camera),
    Promise.race([game.driverReady, new Promise<void>(done=>setTimeout(done,700))])
  ])
  // Link the downhill programs and upload their geometry before the clock
  // starts. A one-pixel scissor keeps the warm-up from shading a full frame.
  if(!mobile&&central&&game.state.position.z<220) {
    const downhill=camera.clone()
    downhill.lookAt(0,game.state.position.y-45,900)
    renderer.setScissor(0,0,1,1)
    renderer.setScissorTest(true)
    try{renderer.render(scene,downhill)}finally{renderer.setScissorTest(false)}
  }
  lastTime=performance.now()
  if(renderer.getContext().isContextLost())return
  draw(lastTime)
  renderer.setAnimationLoop(draw)
}
boot().catch(error=>{
  console.error(error)
  errorScreen('The city could not load. Check your connection and try again.')
})
