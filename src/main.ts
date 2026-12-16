import * as T from 'three'
import {createTraffic} from './game/traffic'
import { createCapitol, capitolFloor } from './capitol'
import { createGrounds } from './grounds'
import { createCity } from './city'
import { createGame, type World } from './game'
import { controls } from './interface'
import { mapView, places } from './map'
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
  if (!canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'})) {
    errorScreen('WebGL 2 is unavailable. Enable hardware acceleration and reload.')
    return
  }
  const renderer = new T.WebGLRenderer({canvas,antialias:true,alpha:false,logarithmicDepthBuffer:true,powerPreference:'high-performance'})
  canvas.addEventListener('webglcontextlost',()=>errorScreen('Graphics context lost. Reload to restart.'))
  renderer.outputColorSpace=T.SRGBColorSpace
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1
  renderer.shadowMap.type=T.PCFShadowMap
  const camera = new T.PerspectiveCamera(61,innerWidth/innerHeight,.12,49000)
  const scene = new T.Scene()
  const pixels=()=>Math.min(devicePixelRatio,innerWidth<760?1.25:1.46)
  let detail='auto',scale=pixels()
  function resize(){
    renderer.setPixelRatio(detail==='low'?.82:detail==='high'?Math.min(devicePixelRatio,2):scale)
    renderer.setSize(innerWidth,innerHeight,false)
    camera.aspect=innerWidth/innerHeight
    camera.updateProjectionMatrix()
  }
  function quality(value:string) {
    detail=value
    scale=pixels()
    renderer.shadowMap.enabled=detail!=='low'
    renderer.shadowMap.needsUpdate=true
    resize()
  }
  quality(detail)
  window.addEventListener('resize',resize)
  const loader=new T.TextureLoader()
  const sky=loader.loadAsync('/sky.webp')
  const ortho=await loader.loadAsync('/ortho.jpg')
  ortho.colorSpace=T.SRGBColorSpace
  ortho.anisotropy=4
  const cityPromise=createCity({texture:ortho,minX:-2304,maxX:2304,minZ:-1792,maxZ:3328})
  const capitol=createCapitol()
  const campus=createGrounds()
  loading.textContent='Building Salt Lake City'
  const [city,clouds]=await Promise.all([cityPromise,sky])
  const light=lightCity(scene,clouds,renderer)
  scene.add(city.group,campus.group,capitol)
  const world:World={
    heightAt:(x,z)=>Math.abs(x)<16&&z>=21&&z<=48 ? capitolFloor(x,z):city.heightAt(x,z),
    obstacles:[
      ...city.obstacles,...campus.obstacles,
      ...[-7,0,7].map(x=>({minX:x-1.1,maxX:x+1.1,minZ:59,maxZ:61,maxY:x===0?25:3.39})),
      {minX:-62.1,maxX:62.1,minZ:-27.1,maxZ:27.1,maxY:25},
      {minX:-18,maxX:18,minZ:-37,maxZ:-27,maxY:21},
      {minX:-66,maxX:66,minZ:-11.3,maxZ:11.3,maxY:24},
      ...Array.from({length:8},(_,i)=>{
        const x=(i-3.5)*4.2672
        return {minX:x-.7,maxX:x+.7,minZ:29.84,maxZ:31.2,maxY:21}
      }),
    ]
  }
  const game=createGame(scene,camera,world,places[0])
  const traffic=createTraffic(scene,world,city.roads,city.roadNames,city.roadRadii)
  const map=mapView(city.roads,city.roadNames,campus.paths,ortho.image as HTMLImageElement)
  const ui=controls(game,map,i=>{
    light.setTime(i)
    campus.lamps.emissiveIntensity=i===2?2.2:.1
  },quality)
  let lastTime=0, hudUpdate=-100, frames=0, elapsed=0
  loading.textContent='Preparing the streets'
  function draw(now:number){
    const dt=Math.min(.1,(now-lastTime)/1000)
    lastTime=now
    if(document.hidden)return
    if(!ui.paused()){
      game.update(dt,ui.input())
      traffic.update(dt,game.state)
      light.update(camera,game.state.position)
      if(now-hudUpdate>40) {
        hudUpdate=now
        ui.refresh(now)
      }
    }
    renderer.render(scene,camera)
    if(!start.hidden)start.hidden=true
    // Lower the pixel budget if a sustained movement sample is slow.
    if(detail==='auto'&&game.state.speed>.2&&!ui.paused()) {
      elapsed+=dt;frames++
      if(elapsed>3){
        const fps=frames/elapsed
        const next=fps<29?Math.max(.75,scale-.15):fps>54?Math.min(pixels(),scale+.12):scale
        if(next!==scale){scale=next;resize()}
        frames=elapsed=0
      }
    }
  }
  draw(performance.now())
  renderer.setAnimationLoop(draw)
}
boot().catch(error=>{
  console.error(error)
  errorScreen('The city could not load. Check your connection and try again.')
})
