import {limits} from './regions'
import type { Group } from 'three'
import type {createGame} from './game'
import type {createCity} from './city'
import type {Location} from './directory'

// Stable 256 m cells align to the 16 m elevation mesh. Columns start at
// the west edge of the raster and rows start at the north edge.
export function coordinates(p:Location){
  const col=Math.floor((p.x+2304)/256),row=Math.floor((p.z+1792)/256)
  const id=(col>=26?'A':'')+String.fromCharCode(65+col%26)+String(row+1).padStart(2,'0')
  const lat=40.77743235-p.z/111049.61,lon=-111.88821725+p.x/84417.566
  return {id,lat,lon,x:Math.round(p.x),z:Math.round(p.z)}
}

export function survey(game:ReturnType<typeof createGame>,city:Awaited<ReturnType<typeof createCity>>,extra:Group[]){
  const groups=[city.buildings,city.trees,city.lamps,game.carRoot,...extra]
  const ribbon=document.querySelector<HTMLElement>('#surveyRibbon')!
  const button=document.querySelector<HTMLButtonElement>('#survey')!
  let active=false,showWalker=false
  function leave(){
    if(!active)return
    for(const obj of groups)obj.visible=true
    game.avatarRoot.visible=showWalker
    city.setAerial(true)
    ribbon.hidden=true
    button.textContent='City grid'
    active=false
    if(game.state.mode==='drone')game.toggleDrone()
  }
  function toggle(p:Location){
    if(active){leave();return}
    showWalker=game.avatarRoot.visible
    game.avatarRoot.visible=false
    active=true
    for(const obj of groups)obj.visible=false
    city.setAerial(false)
    ribbon.hidden=false
    button.textContent='Return to city'
    game.flyTo(p.x,city.heightAt(p.x,p.z)+485,Math.min(limits.maxZ-5,p.z+207),0,-1.16)
  }
  function refresh(){
    if(!active)return
    if(game.state.mode!=='drone'){leave();return}
    const {id,lat,lon}=coordinates(game.state.position)
    ribbon.textContent='Grid '+id+'  ·  256 m  ·  '+lat.toFixed(5)+'° N  '+(-lon).toFixed(5)+'° W'
  }
  return {toggle,leave,refresh,get active(){return active}}
}
